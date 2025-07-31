import {
  LaszFileLoader,
  LaszFileLoaderOpts,
  LazFileLoaderOpts
} from "./LaszFileLoader";
import {WorkerPool} from "../../../../memory/worker_pool/WorkerPool";
import {
  LazFileLoader_InputMessage_Header,
  LazFileLoader_InputMessage_Read,
  LazFileLoader_InputMessage_Close,
  LazFileLoader_InputMessage_Open,
  LazFileLoader_InputMessage,
  LazWorker_OutputMessage_Open,
  LazWorker_OutputMessage_Error,
  LazWorker_OutputMessage_Header,
  LazWorker_OutputMessage_Read,
  LaszLoader_readInfo,
  LazWorker_OutputMessage_Close, LasHeaderInfo,
} from "../types";
import {
  WORKERS_MODE_ACTIVE,
} from "../../../../app/constants/WorkerSettings";
import {WorkerMessageStatus} from "../../../../workers/utils/workerUtils";
import {PoolWorker} from "../../../../memory/worker_pool/PoolWorker";

////////////////////////////////////////////////////////////////////////////////

/**
 * Loader that is able to read LAZ files (parse header, read points).
 * Unlike LasFileLoader, this one always uses Web Workers to parse contents
 * of LAZ files (we make use of the laz-perf.js emscripten script).
 *
 * @see LazWorker
 */
class LazFileLoader extends LaszFileLoader
{
  /**
   * Worker pool that is used to execute LAZ workers that are able to decompress
   * LAZ files.
   */
  private readonly _lazWorkerPool: WorkerPool;

  /**
   * (Handle to) Pool worker that is used for executing LAZ worker.
   */
  private readonly _lazWorkerHandler: PoolWorker;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 laszFileArrayBuffer,
                 version,
                 versionAsString,
                 pointFormatId,
                 isCompressed,
                 lazDecompressorWorkerPool,
               })
  {
    super ({
      laszFileArrayBuffer,
      version,
      versionAsString,
      pointFormatId,
      isCompressed,
    });

    this._lazWorkerPool = lazDecompressorWorkerPool;

    //////////////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////////////

    // We need web workers for decompressing of LAZ files.
    // (ok, we could do it without them, but it would be pain to
    // include laz-perf.js normally, it would be slow, and what's more - since
    // LAZ file decompression is very memory intensive, maybe LAZ files won't be
    // opened in production version at all)
    if (!WORKERS_MODE_ACTIVE)
    {
      throw new Error("LAZ files cannot be opened when Web Workers are turned off.");
    }

    //////////////////////////////////////////

    this._lazWorkerHandler = this._lazWorkerPool.request();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Executes LAZ worker with given message as input data for the worker.
   * When the worker finishes, the provided callback will be executed.
   *
   * @param messageWithInput              input data for the LAZ worker
   * @param onLazWorkerFinishedCallback   function that will be executed when LAZ worker finishes
   */
  private _runLazWorker (messageWithInput: LazFileLoader_InputMessage, onLazWorkerFinishedCallback: PoolWorker["_onmessageCallback"])
  {
    // executes laslaz worker (contains laz-perf.js with Emscripten code,
    // and LazFileDecompressorWorker.js with our code)
    this._lazWorkerHandler.runWorker (
      {
        message: messageWithInput,

        // note: it's weird, but it's not necessary to set laz array buffer
        // as transferable
        //transferables: [messageWithInput._laszFileArrayBuffer],

        onmessageCallback: onLazWorkerFinishedCallback,
      });
  }

  open (): Promise<boolean>
  {
    return new Promise ((resolve, reject) =>
    {
      const messageWithInput: LazFileLoader_InputMessage_Open =
        {
          type: "open",

          laszFileArrayBuffer: this._laszFileArrayBuffer,
        };

      const onLazWorkerFinishedCallback = (messageEvent: MessageEvent) =>
      {
        const messageFromWorker: LazWorker_OutputMessage_Open | LazWorker_OutputMessage_Error = messageEvent.data;

        if (messageFromWorker.status !== WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to open the file."));
        }

        this._isOpen = true;

        resolve (true);
      };

      this._runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }

  getHeader (): Promise<LasHeaderInfo>
  {
    return new Promise ((resolve, reject) =>
    {
      const messageWithInput: LazFileLoader_InputMessage_Header =
        {
          type: "header",
        };

      const onLazWorkerFinishedCallback = (messageEvent: MessageEvent) =>
      {
        const messageFromWorker: LazWorker_OutputMessage_Header | LazWorker_OutputMessage_Error = messageEvent.data;

        if (messageFromWorker.status !== WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to get header of the file."));
        }

        const messageWithHeader = messageFromWorker as LazWorker_OutputMessage_Header;

        // save header into member variable on each method invocation
        this._header = messageWithHeader.header;

        resolve (messageWithHeader.header);
      };

      this._runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }

  readData (pointsCount, skip): Promise<LaszLoader_readInfo>
  {
    return new Promise ((resolve, reject) =>
    {
      const messageWithInput: LazFileLoader_InputMessage_Read =
        {
          type: "read",

          pointsCount: pointsCount,
          skip: skip,
        };

      const onLazWorkerFinishedCallback = (messageEvent: MessageEvent) =>
      {
        const messageFromWorker: LazWorker_OutputMessage_Read | LazWorker_OutputMessage_Error = messageEvent.data;

        if (messageFromWorker.status !== WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to read data from the file."));
        }

        const messageWithReadData = messageFromWorker as LazWorker_OutputMessage_Read;

        const readDataInfo: LaszLoader_readInfo =
          {
            buffer: messageWithReadData.buffer,
            pointsCount: messageWithReadData.pointsCount,
            hasMoreData: messageWithReadData.hasMoreData,
          };

        this._updateHeaderInfoAboutReadPoints (messageWithReadData.pointsCount);

        resolve (readDataInfo);
      };

      this._runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }

  close (): Promise<boolean>
  {
    return new Promise ((resolve, reject) =>
    {
      const messageWithInput: LazFileLoader_InputMessage_Close =
        {
          type: "close",
        };

      const onLazWorkerFinishedCallback = (messageEvent: MessageEvent) =>
      {
        const messageFromWorker: LazWorker_OutputMessage_Close | LazWorker_OutputMessage_Error = messageEvent.data;

        if (messageFromWorker.status !== WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to close the file."));
        }

        // don't forget to release the worker upon file close
        this._lazWorkerPool.release (this._lazWorkerHandler);

        this._isOpen = false;

        resolve (true);
      };

      this._runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LazFileLoader};
