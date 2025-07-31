import {parseLASHeader} from "../../node_loading/loaders/lasz/utils/LaszUtils";
import {ALLOW_LAZ_PERF_PRINTING_OF_INFO} from "../../app/constants";
import {
  LasHeaderInfo,
  LazFileLoader_InputMessage,
  LazWorker_OutputMessage_Close,
  LazWorker_OutputMessage_Error,
  LazWorker_OutputMessage_Header,
  LazWorker_OutputMessage_Open,
  LazWorker_OutputMessage_Read
} from "../../node_loading/loaders/lasz/types";
import Module from "./laz-perf.js" ;
import {WorkerMessageStatus} from "../utils/workerUtils";

////////////////////////////////////////////////////////////////////////////////
// LAZ-PERF INIT
////////////////////////////////////////////////////////////////////////////////

const lazPerfModule: LazPerfModule = Module;

lazPerfModule.setPrintInfo (ALLOW_LAZ_PERF_PRINTING_OF_INFO);
lazPerfModule.run();

////////////////////////////////////////////////////////////////////////////////

/**
 * Module that can instantiate LazPerfInstance for processing LAZ files.
 * It's actually a C/C++ compiled into JavaScript (achieved through tool
 * called emscripten).
 *
 * @link http://kripken.github.io/emscripten-site/
 * @link https://en.wikipedia.org/wiki/Emscripten
 */
type LazPerfModule =
  {
    /**
     * Initializes laz-perf module for usage. Should be called once after
     * the import.
     */
    run(),

    _malloc (cntBytes: number),

    LASZip: new () => LazPerfInstance,

    HEAPU8:
      {
        buffer: ArrayBuffer,
        set (uint8View, ArrayBuffer),
      },

    _free (ArrayBuffer),

    /**
     * Controls turning on/off printing of info from laz-perf. In other words,
     * TRUE if laz-perf.js can print messages (e.g. "Got data 1400 bytes blabla"),
     * FALSE if it shall shut up.
     */
    setPrintInfo (allowLazPerfPrintingOfInfo: boolean),
  };

/**
 * An instance of laz-perf.js (emscripten) script.
 * Instantiated by LazPerfModule.LASZip().
 *
 * @see LazPerfModule#LASZip
 */
type LazPerfInstance =
  {
    /**
     * "Opens" the array buffer for specified byte count (or something like that).
     * Called at the start, before work.
     */
    open (buffer: ArrayBuffer, cntBytes: number),

    /**
     * Reads the point into the supplied array buffer.
     *
     * @param bufferWhereToSavePoint  output parameter (think C/C++)!
     */
    getPoint(bufferWhereToSavePoint: ArrayBuffer),

    /**
     * Deletes the instance. Called after work is done.
     */
    delete(),
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Web worker which is used for processing LAZ files. It's similar to class in
 * the main JS app which processes LAS files.
 *
 * @see LasFileLoader
 */
class LazWorker
{
  /////////////////////////////////////
  // LAZ FILE INFO
  /////////////////////////////////////

  /**
   * Array buffer with LAZ file contents.
   */
  private _laszFileArrayBuffer: ArrayBuffer;

  /**
   * Counter how many points have been read from the file so far.
   * All these points were not necessarily returned, some of these may have
   * been skipped.
   */
  private _cntPointsReadSoFar = 0;

  /**
   * Header information about the LAZ file.
   */
  private _header: LasHeaderInfo;

  /////////////////////////////////////
  // LAZ-PERF EMSCRIPTEN SCRIPT
  /////////////////////////////////////

  private _lazPerfModule: LazPerfModule;

  /**
   * Instance of the laz-perf.js emscripten script that is used to decompress
   * the LAZ file.
   */
  private _lazPerfInstance: LazPerfInstance | null = null;

  /**
   * Array buffer used by lazPerf (probably).
   */
  private _lazPerfBuffer: ArrayBuffer;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (lazPerfModule: LazPerfModule)
  {
    this._lazPerfModule = lazPerfModule;
  }

////////////////////////////////////////////////////////////////////////////////
// --- WORKER INPUT HOOK ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Callback which handles input to the web worker from the main JS app.
   *
   * @param inputMessageWrapper    object passed from the main JS app
   */
  onmessage (inputMessageWrapper: MessageEvent)
  {
    try
    {
      this.handleInputMessage (inputMessageWrapper.data);
    }
    catch (err)
    {
      const outputMessage: LazWorker_OutputMessage_Error =
        {
          type: inputMessageWrapper.data.type,

          status: WorkerMessageStatus.ERROR,
          details: err,
        };

      console.error (outputMessage);
      console.trace();

      postMessage (outputMessage);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // WORKER ACTION PERFORMING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Function that performs an action (by delegating onto appropriate methods)
   * specified by the input message passed to the web worker.
   *
   * @param inputMessage   message passed from the main JS app that contains instructions for the worker
   */
  handleInputMessage (inputMessage: LazFileLoader_InputMessage)
  {
    switch (inputMessage.type)
    {
      //////////////////////////////////////
      // FILE OPEN
      //////////////////////////////////////

      case "open":
      {
        this.open (inputMessage.laszFileArrayBuffer);
      }
        break;

      //////////////////////////////////////
      // HEADER READ
      //////////////////////////////////////

      case "header":
      {
        this.getHeader();
      }
        break;

      //////////////////////////////////////
      // DATA READ
      //////////////////////////////////////

      case "read":
      {
        this.readData (inputMessage.pointsCount, inputMessage.skip);
      }
        break;

      //////////////////////////////////////
      // FILE CLOSE
      //////////////////////////////////////

      case "close":
      {
        this.close();
      }
        break;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // WORKER ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  // Note: Notice the similarity between following methods and methods of
  // LaszFileLoader.

  /**
   * Opens the LAZ file whose contents are in the given array buffer.
   * Also initializez laz-perf emscripten script.
   */
  open (laszFileArrayBuffer: ArrayBuffer)
  {
    try
    {
      ////////////////////////////
      // INIT INFO AND LAZ-PERF
      ////////////////////////////

      this._laszFileArrayBuffer = laszFileArrayBuffer;

      const laszFileUint8View = new Uint8Array (laszFileArrayBuffer);
      const lazPerfBuffer = this._lazPerfModule._malloc (laszFileArrayBuffer.byteLength);

      // memory leak fix
      this._lazPerfBuffer = lazPerfBuffer;

      // create an instance of laz-perf.js
      this._lazPerfInstance = new this._lazPerfModule.LASZip ();

      // init laz-perf.js
      this._lazPerfModule.HEAPU8.set (laszFileUint8View, lazPerfBuffer);
      this._lazPerfInstance.open (lazPerfBuffer, laszFileArrayBuffer.byteLength);

      ////////////////////////////
      // OUTPUT MESSAGE
      ////////////////////////////

      const outputMessage: LazWorker_OutputMessage_Open =
        {
          type: "open",

          status: WorkerMessageStatus.OK,
        };

      postMessage (outputMessage);
    }
    catch (err)
    {
      const outputMessage: LazWorker_OutputMessage_Open =
        {
          type: "open",

          status: WorkerMessageStatus.ERROR,
          details: err,
        };

      postMessage (outputMessage);
    }
  }

  /**
   *
   * Retrieves the header of the LAZ file, and posts it back to the main
   * JS app in the output message.
   */
  getHeader()
  {
    ////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////

    if (!this._lazPerfInstance)
    {
      throw new Error ("LAZ error: You need to open the file before trying to read header.");
    }

    ////////////////////////////
    // PARSE HEADER
    ////////////////////////////

    const header = parseLASHeader (this._laszFileArrayBuffer);

    this._header = header;

    // this is important to reset!
    this._cntPointsReadSoFar = 0;

    ////////////////////////////
    // OUTPUT MESSAGE
    ////////////////////////////

    const outputMessage: LazWorker_OutputMessage_Header =
      {
        type: "header",

        status: WorkerMessageStatus.OK,
        header: header,
      };

    postMessage (outputMessage);
  }

  /**
   * Reads (pointsCount * skip) points in total, but returned buffer will
   * contain only every skip-th point.
   *
   * @see LaszFileLoader#readData
   *
   * @property  pointsCount   total number of (pointsCount * skip) points will be read
   * @property  skip          only every skip-th point from total of (pointsCount * skip)-th points will be included in returned result
   */
  readData (pointsCount: number, skip: number)
  {
    ////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////

    if (!this._lazPerfInstance)
    {
      throw new Error ("You need to open the file before trying to read stuff.");
    }

    const header = this._header;
    if (!header)
    {
      throw new Error ("You need to query header before reading, I maintain definition that way, sorry :(");
    }

    ////////////////////////////
    // READING
    ////////////////////////////

    // Note: Very similar to code in read method
    // of LAS loader (LasNodeLoader.js)

    const pointsToRead = Math.min (pointsCount * skip, header.pointsCount - this._cntPointsReadSoFar);
    const bufferSize = Math.ceil (pointsToRead / skip);

    let pointBufferUint8View = new Uint8Array (bufferSize * header.pointsStructSize);
    let pointBuffer = this._lazPerfModule._malloc (header.pointsStructSize);

    let cntPointsRead = 0;

    for (let i = 0; i < pointsToRead; i++)
    {
      // ? moves buffer to the next point ?
      this._lazPerfInstance.getPoint (pointBuffer);

      // ? shall include every skip-th point from all points in the file
      if (i % skip === 0)
      {
        // ? creates view containing (next) point
        const curPointViewUint8 = new Uint8Array (this._lazPerfModule.HEAPU8.buffer, pointBuffer, header.pointsStructSize);

        // ? copies (next) point to the point buffer
        pointBufferUint8View.set (curPointViewUint8, cntPointsRead * header.pointsStructSize);

        cntPointsRead++;
      }

      this._cntPointsReadSoFar++;
    }

    // memory leak fix
    this._lazPerfModule._free (pointBuffer);

    ////////////////////////////
    // OUTPUT MESSAGE
    ////////////////////////////

    // memory leak fix
    const transferables = [pointBufferUint8View.buffer];

    const outputMessage: LazWorker_OutputMessage_Read =
      {
        type: "read",

        status: WorkerMessageStatus.OK,

        buffer: pointBufferUint8View.buffer,
        pointsCount: cntPointsRead,
        hasMoreData: this._cntPointsReadSoFar < header.pointsCount,
      };

    // memory leak fix
    postMessage (outputMessage, transferables);
  }

  /**
   * Terminates the laz-perf emscripten script, which closes the LAZ file.
   */
  close()
  {
    ////////////////////////////
    // CLEAN UP
    ////////////////////////////

    if (this._lazPerfInstance)
    {
      // memory leak fix
      this._lazPerfModule._free (this._lazPerfBuffer);

      this._lazPerfInstance.delete ();
      this._lazPerfInstance = null;
    }

    ////////////////////////////
    // OUTPUT MESSAGE
    ////////////////////////////

    const outputMessage: LazWorker_OutputMessage_Close =
      {
        type: "close",

        status: WorkerMessageStatus.OK,
      };

    postMessage (outputMessage);
  }
}

////////////////////////////////////////////////////////////////////////////////
// INIT WORKER
////////////////////////////////////////////////////////////////////////////////

const lazWorker = new LazWorker (lazPerfModule);

onmessage = lazWorker.onmessage.bind (lazWorker);

////////////////////////////////////////////////////////////////////////////////

// (We don't need to export anything, webpack worker-loader will take care of
// correct import of this file when we import it in application. But we do this
// so TypeScript shuts up with its warnings)
export default null as any;
