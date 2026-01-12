////////////////////////////////////////////////////////////////////////////////

import {LaszUtils} from "../utils/LaszUtils";
import {ArrayBufferUtils} from "../utils/ArrayBufferUtils";
import {WorkerUtils} from "../utils/WorkerUtils";

/**
 * TRUE if laz-perf.js can print messages (e.g. "Got data 1400 bytes blabla"),
 * FALSE if it shall shut up.
 *
 * @type {boolean}
 */
let ALLOW_LAZ_PERF_PRINTING_OF_INFO = false;

////////////////////////////////////////////////////////////////////////////////

// TODO I don't know why, but e.g. Firefox seems not to cache (asm.js code of)
// the laz-perf.js, so the asm.js is compiled every time (about 1000ms).
// Inlining the code here using importScripts() instead of traditional
// require/import doesn't help either.

const Module = require("./laz-perf.js");
Module.setPrintInfo (ALLOW_LAZ_PERF_PRINTING_OF_INFO);
Module.run();

////////////////////////////////////////////////////////////////////////////////

/**
 * An instance of laz-perf.js emscripten script.
 *
 * @typedef   {Object}    LazPerf
 * @property  {function}  open
 * @property  {function}  getPoint
 * @property  {function}  delete
 */

////////////////////////////////////////////////////////////////////////////////

/**
 * Web worker which is used for processing LAZ files. It's similar to class in
 * the main JS app which processes LAS files.
 */
class LazWorker
{
  constructor (lazPerfModule)
  {
    /////////////////////////////////////
    // LAZ FILE INFO
    /////////////////////////////////////

    /**
     * Array buffer with LAZ file contents.
     *
     * @type {ArrayBuffer}
     */
    this.laszFileArrayBuffer = null;

    /**
     * Counter how many points have been read from the file so far.
     * All these points were not necessarily returned, some of these may have
     * been skipped.
     *
     * @type {number}
     */
    this.cntPointsReadSoFar = null;

    /**
     * Header information about the LAZ file.
     *
     * @type {LasHeaderInfo}
     */
    this.header = null;

    /////////////////////////////////////
    // LAZ-PERF EMSCRIPTEN SCRIPT
    /////////////////////////////////////

    this.lazPerfModule = lazPerfModule;

    /**
     * Instance of the laz-perf.js emscripten script that is used to decompress
     * the LAZ file.
     *
     * @type {LazPerf}
     */
    this.lazPerf = null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- WORKER INPUT HOOK ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Callback which handles input to the web worker from the main JS app.
   *
   * @param {Object} inputMessageWrapper    object passed from the main JS app
   */
  onmessage (inputMessageWrapper)
  {
    try
    {
      this.handleInputMessage (inputMessageWrapper.data);
    }
    catch (err)
    {
      /**
       * @type {LazWorker_OutputMessage_Error}
       */
      const outputMessage =
        {
          type: inputMessageWrapper.data.type,

          status: WorkerUtils.WorkerMessageStatus.ERROR,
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
   * @param {LazFileLoader_InputMessage} inputMessage   message passed from the main JS app that contains instructions for the worker
   */
  handleInputMessage (inputMessage)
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
   *
   * @param {ArrayBuffer} laszFileArrayBuffer
   */
  open (laszFileArrayBuffer)
  {
    try
    {
      ////////////////////////////
      // INIT INFO AND LAZ-PERF
      ////////////////////////////

      this.laszFileArrayBuffer = laszFileArrayBuffer;

      const laszFileUint8View = new Uint8Array (laszFileArrayBuffer);
      const lazPerfBuffer = this.lazPerfModule._malloc (laszFileArrayBuffer.byteLength);

      // memory leak fix
      this._lazPerfBuffer = lazPerfBuffer;

      // create an instance of laz-perf.js
      this.lazPerf = new this.lazPerfModule.LASZip ();

      // init laz-perf.js
      this.lazPerfModule.HEAPU8.set (laszFileUint8View, lazPerfBuffer);
      this.lazPerf.open (lazPerfBuffer, laszFileArrayBuffer.byteLength);

      ////////////////////////////
      // OUTPUT MESSAGE
      ////////////////////////////

      /**
       * @type {LazWorker_OutputMessage_Open}
       */
      const outputMessage =
        {
          type: "open",

          status: WorkerUtils.WorkerMessageStatus.OK,
        };

      postMessage (outputMessage);
    }
    catch (err)
    {
      /**
       * @type {LazWorker_OutputMessage_Open}
       */
      const outputMessage =
        {
          type: "open",

          status: WorkerUtils.WorkerMessageStatus.ERROR,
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

    if (!this.lazPerf)
    {
      throw new Error ("LAZ error: You need to open the file before trying to read header.");
    }

    ////////////////////////////
    // PARSE HEADER
    ////////////////////////////

    const header = LaszUtils.parseLASHeader (this.laszFileArrayBuffer);

    // don't know why we're doing this, but
    // it's usually 130 before (in decimal), and after applying
    // the 0x3f mask (63 in decimal), it's 2 (in decimal)
    header.pointsFormatId &= 0x3f;

    this.header = header;

    // this is important to reset!
    this.cntPointsReadSoFar = 0;

    ////////////////////////////
    // OUTPUT MESSAGE
    ////////////////////////////

    /**
     * @type {LazWorker_OutputMessage_Header}
     */
    const outputMessage =
      {
        type: "header",

        status: WorkerUtils.WorkerMessageStatus.OK,
        header: header,
      };

    postMessage (outputMessage);
  }

  /**
   * Reads (pointsCount * skip) points in total, but returned buffer will contain only
   * every skip-th point. See LaszNodeLoader.js for more info.
   *
   * @property  {number}    pointsCount   total number of (pointsCount * skip) points will be read
   * @property  {number}    skip          only every skip-th point from total of (pointsCount * skip)-th points will be included in returned result
   * @returns   {LaszLoader_readInfo}
   */
  readData (pointsCount, skip)
  {
    ////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////

    if (!this.lazPerf)
    {
      throw new Error ("You need to open the file before trying to read stuff.");
    }

    const header = this.header;
    if (!header)
    {
      throw new Error ("You need to query header before reading, I maintain state that way, sorry :(");
    }

    ////////////////////////////
    // READING
    ////////////////////////////

    // Note: Very similar to code in read method
    // of LAS loader (LasNodeLoader.js)

    const pointsToRead = Math.min (pointsCount * skip, header.pointsCount - this.cntPointsReadSoFar);
    const bufferSize = Math.ceil (pointsToRead / skip);

    //console.log("bufferSize * header.pointsStructSize:", bufferSize * header.pointsStructSize, bufferSize, header.pointsStructSize);
    let pointBufferUint8View = new Uint8Array (bufferSize * header.pointsStructSize);
    let pointBuffer = this.lazPerfModule._malloc (header.pointsStructSize);

    let cntPointsRead = 0;

    for (let i = 0; i < pointsToRead; i++)
    {
      // ? moves buffer to the next point ?
      this.lazPerf.getPoint (pointBuffer);

      // ? shall include every skip-th point from all points in the file
      if (i % skip === 0)
      {
        // ? creates view containing (next) point
        const curPointViewUint8 = new Uint8Array (this.lazPerfModule.HEAPU8.buffer, pointBuffer, header.pointsStructSize);

        // ? copies (next) point to the point buffer
        pointBufferUint8View.set (curPointViewUint8, cntPointsRead * header.pointsStructSize);

        cntPointsRead++;
      }

      this.cntPointsReadSoFar++;
    }

    // memory leak fix
    this.lazPerfModule._free (pointBuffer);

    ////////////////////////////
    // OUTPUT MESSAGE
    ////////////////////////////

    // memory leak fix
    const transferables = [pointBufferUint8View.buffer];

    /**
     * @type {LazWorker_OutputMessage_Read}
     */
    const outputMessage =
      {
        type: "read",

        status: WorkerUtils.WorkerMessageStatus.OK,

        buffer: pointBufferUint8View.buffer,
        pointsCount: cntPointsRead,
        hasMoreData: this.cntPointsReadSoFar < header.pointsCount,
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

    if (this.lazPerf)
    {
      // memory leak fix
      this.lazPerfModule._free (this._lazPerfBuffer);

      this.lazPerf.delete ();
      this.lazPerf = null;
    }

    ////////////////////////////
    // OUTPUT MESSAGE
    ////////////////////////////

    const outputMessage =
      {
        type: "close",

        status: WorkerUtils.WorkerMessageStatus.OK,
      };

    /**
     * @type {LazWorker_OutputMessage_Close}
     */
    postMessage (outputMessage);
  }
}

////////////////////////////////////////////////////////////////////////////////
// TYPEDEFS
////////////////////////////////////////////////////////////////////////////////

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when an error occurrs.
 *
 * @typedef   {Object}    LazWorker_OutputMessage_Error
 * @property  {string}    type        always "error"
 * @property  {number}    status      worker success/error status
 * @property  {string}    details     contains error info
 */

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes open (of the file) action.
 *
 * @typedef   {Object}    LazWorker_OutputMessage_Open
 * @property  {string}    type        always "open"
 * @property  {number}    status      worker success/error status
 * @property  {string}    [details]   only when an error occurred; contains error info
 */

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes opening/retrieveing header action.
 *
 * @typedef   {Object}              LazWorker_OutputMessage_Header
 * @property  {string}              type      always "header"
 * @property  {WorkerMessageStatus} status    worker success/error status
 * @property  {LasHeaderInfo}       header    LAZ header
 */

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes read action.
 *
 * @typedef   {Object}              LazWorker_OutputMessage_Read
 * @property  {string}              type            always "read"
 * @property  {WorkerMessageStatus} status          worker success/error status
 * @property  {ArrayBuffer}         buffer          buffer which contains points that have been read
 * @property  {number}              pointsCount     number of points which have been read
 * @property  {boolean}             hasMoreData     TRUE if there are some points in the LAZ file which has not yet been read
 */

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes close (of the file) action.
 *
 * @typedef   {Object}        LazWorker_OutputMessage_Close
 * @property  {string}        type    always "close"
 */

////////////////////////////////////////////////////////////////////////////////

const lazWorker = new LazWorker(Module);
onmessage = lazWorker.onmessage.bind (lazWorker);

////////////////////////////////////////////////////////////////////////////////

// (no export)
