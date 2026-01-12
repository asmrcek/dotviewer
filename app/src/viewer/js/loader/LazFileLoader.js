import {LaszFileLoader} from "./LaszFileLoader.js";
import {WorkerPool} from "../memory/WorkerPool.js";
import {WorkerUtils} from "../utils/WorkerUtils.js";
import {WorkersSettings} from "../memory/WorkerPool";

////////////////////////////////////////////////////////////////////////////////

/**
 * Loader that is able to read LAZ files (parse header, read points).
 * Unlike LasFileLoader, this one always uses Web Workers to parse contents
 * of LAZ files (we make use of the laz-perf.js emscripten script).
 */
class LazFileLoader extends LaszFileLoader
{
  /**
   * @param {ArrayBuffer} laszFileArrayBuffer   array buffer with contents of LAS/LAZ file
   * @param {number}      version               LAS/LAZ file version as two-digit
   * @param {string}      versionAsString       LAS/LAZ file version in the usual format like "1.3"
   * @param {number}      formatId              storage format of points in the LAS/LAZ file
   * @param {boolean}     isCompressed          TRUE for LAZ files, FALSE for LAS
   */
  constructor ({laszFileArrayBuffer, version, versionAsString, formatId, isCompressed})
  {
    //////////////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////////////

    // we need web workers for decompressing of LAZ files
    // (ok, we could do it without them, but it would be pain to
    // include laz-perf.js normally, it would be slow, and what's more - since
    // LAZ file decompression is very memory intensive, maybe LAZ files won't be
    // opened in production version at all)
    if (!WorkersSettings.WORKERS_ACTIVE)
    {
      throw new Error("LAZ files cannot be opened when Web Workers are turned off.");
    }

    //////////////////////////////////////////
    // CONSTRUCTOR
    //////////////////////////////////////////

    super ({laszFileArrayBuffer, version, versionAsString, formatId, isCompressed});

    // TODO pass in ctor?
    this._lazWorkerPool = WorkerPool.workerPools.LazFileDecompressorWorker;

    this._lazWorkerHandler = this._lazWorkerPool.request();
  }

  /**
   * Executes LAZ worker with given message as input data for the worker.
   * When the worker finishes, the provided callback will be executed.
   *
   * @param {LazFileLoader_InputMessage}  messageWithInput              input data for the LAZ worker
   * @param {function}                    onLazWorkerFinishedCallback   function that will be execute when LAZ worker finishes
   */
  runLazWorker (messageWithInput, onLazWorkerFinishedCallback)
  {
    // executes laslaz worker (contains laz-perf.js with Emscripten code,
    // and LazFileDecompressorWorker.js with our code)
    this._lazWorkerHandler.runWorker (
      {
        message: messageWithInput,

        // note: it's weird, but it's not necessary to set laz array buffer
        // as transferable
        //transferables: [messageWithInput.laszFileArrayBuffer],

        onmessageCallback: onLazWorkerFinishedCallback,
      });
  }

  open ()
  {
    return new Promise ((resolve, reject) =>
    {
      /**
       * @type {LazFileLoader_InputMessage_Open}
       */
      const messageWithInput =
        {
          type: "open",

          laszFileArrayBuffer: this.laszFileArrayBuffer,
        };

      const onLazWorkerFinishedCallback = (messageFromWorkerWrapper) =>
      {
        /**
         * @type {LazWorker_OutputMessage_Open|LazWorker_OutputMessage_Error}
         */
        const messageFromWorker = messageFromWorkerWrapper.data;

        if (messageFromWorker.status !== WorkerUtils.WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to open file."));
        }

        resolve (true);
      };

      this.runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }

  getHeader ()
  {
    return new Promise ((resolve, reject) =>
    {
      /**
       * @type {LazFileLoader_InputMessage_Header}
       */
      const messageWithInput =
        {
          type: "header",
        };

      const onLazWorkerFinishedCallback = (messageFromWorkerWrapper) =>
      {
        /**
         * @type {LazWorker_OutputMessage_Header|LazWorker_OutputMessage_Error}
         */
        const messageFromWorker = messageFromWorkerWrapper.data;

        if (messageFromWorker.status !== WorkerUtils.WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to get header."));
        }

        // save header into member variable on each method invocation
        this.header = messageFromWorker.header;

        resolve (messageFromWorker.header);
      };

      this.runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }

  readData (pointsCount, skip)
  {
    return new Promise ((resolve, reject) =>
    {
      /**
       * @type {LazFileLoader_InputMessage_Read}
       */
      const messageWithInput =
        {
          type: "read",

          pointsCount: pointsCount,
          skip: skip,
        };

      const onLazWorkerFinishedCallback = (messageFromWorkerWrapper) =>
      {
        /**
         * @type {LazWorker_OutputMessage_Read|LazWorker_OutputMessage_Error}
         */
        const messageFromWorker = messageFromWorkerWrapper.data;

        if (messageFromWorker.status !== WorkerUtils.WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to read data."));
        }

        /**
         * @type {LaszLoader_readInfo}
         */
        const readDataInfo =
          {
            buffer: messageFromWorker.buffer,
            pointsCount: messageFromWorker.pointsCount,
            hasMoreData: messageFromWorker.hasMoreData,
          };

        resolve (readDataInfo);
      };

      this.runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }

  close ()
  {
    return new Promise ((resolve, reject) =>
    {
      /**
       * @type {LazFileLoader_InputMessage_Close}
       */
      const messageWithInput =
        {
          type: "close",
        };

      const onLazWorkerFinishedCallback = (messageFromWorkerWrapper) =>
      {
        /**
         * @type {LazWorker_OutputMessage_Close|LazWorker_OutputMessage_Error}
         */
        const messageFromWorker = messageFromWorkerWrapper.data;

        if (messageFromWorker.status !== WorkerUtils.WorkerMessageStatus.OK)
        {
          return reject (new Error ("LAZ error: Failed to close file."));
        }

        // don't forget to release the worker upon file close
        this._lazWorkerPool.release (this._lazWorkerHandler);

        resolve (true);
      };

      this.runLazWorker (messageWithInput, onLazWorkerFinishedCallback);
    });
  }
}

////////////////////////////////////////////////////////////////////////////////
// TYPEDEFS
////////////////////////////////////////////////////////////////////////////////

/**
 * @typedef   {LazFileLoader_InputMessage_Open|LazFileLoader_InputMessage_Header|LazFileLoader_InputMessage_Read|LazFileLoader_InputMessage_Close}  LazFileLoader_InputMessage
 */

/**
 * @typedef   {Object}        LazFileLoader_InputMessage_Open
 * @property  {string}        type                    always "open"
 * @property  {ArrayBuffer}   laszFileArrayBuffer     array buffer with LAZ file contents
 */

/**
 * @typedef   {Object}        LazFileLoader_InputMessage_Header
 * @property  {string}        type    always "header"
 */

/**
 * @typedef   {Object}        LazFileLoader_InputMessage_Read
 * @property  {string}        type          always "read"
 * @property  {number}        pointsCount   total number of (pointsCount * skip) points will be read
 * @property  {number}        skip          only every skip-th point from total of (pointsCount * skip)-th points will be included in returned result
 */

/**
 * @typedef   {Object}        LazFileLoader_InputMessage_Close
 * @property  {string}        type    always "close"
 */

export {LazFileLoader};