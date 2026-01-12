import * as THREE from "three";
import {WorkerPool} from "../memory/WorkerPool.js";
import {NetFileLoader} from "../net/NetFileLoader.js";
import {PointCloudFileFormats} from "../point/PointCloudFileFormats";
import {Picking} from "../picking/Picking.js";
import {NodeProcessing} from "./NodeProcessing.js";
import {WorkersSettings} from "../memory/WorkerPool";

////////////////////////////////////////////////////////////////////////////////

/**
 * Constant (!) settings associated with loading of point cloud nodes and
 * point data in general.
 *
 * @type {Object}
 */
const PointCloudDataLoadSettings =
  {
    HIERARCHY_FILES_EXTENSION: ".hrc",

    ROOT_NAME: "r",
    BASE_NODE_DIRECTORY: "r/",

    MAX_SIMULTANEOUSLY_LOADING_NODES: 3,

    // e.g. value of 2 means that we can preload at most twice the value
    // of visiblePointsTarget points; affects memory,
    // higher = higher memory requirements (possibly can cause less
    // performance), lower = lower memory requirements
    // (possibly more performance);
    MAX_POINT_LOAD_LIMIT_COEFFICIENT: 2,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Used for loading point cloud (i.e. octree) nodes. The class actually performs
 * 3 steps:
 *
 * 1) First we download the node,
 *
 * 2) Then we prepare it for processing (the processing is done inside a Web Worker),
 *
 * 3) When the processing is done (usually performed by a Web Worker), we
 * obtain the result, pull the necessary info and forward it to the next stage
 * (creating node geometry from the result).
 *
 * @abstract
 */
class NodeLoader
{
  /**
   * @param {number}  version   version used for converting the point cloud
   * @param {number}  [scale]   only for binary loader; used to multiply parsed X, Y, Z coordinates to convert them into real coordinates
   * @param {Picking} picking   reference to the Picking instance
   */
  constructor ({version, scale, picking})
  {
    ////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////

    /**
     * Reference to the Picking class.
     *
     * @type {Picking}
     */
    this.picking = picking;

    ////////////////////////////////////////
    // CONSTRUCTOR
    ////////////////////////////////////////

    // TODO from now on, version is always int!! i.e. 1, 4, 14, 41 etc.
    // TODO really?
    this.version = parseInt (version);

    /**
     * How much are coordinates scaled when converting
     * from original -> application coordinates.
     *
     * Only for binary files - LAS/LAZ files have this info inside the currently
     * loaded node.
     *
     * @type {number}
     */
    this.scale = scale;

    // TODO pass in ctor?
    /**
     * Pool of WebWorkers which can be used to process downloaded node data
     * into application objects.
     *
     * @type {WorkerPool}
     */
    this.nodeProcessingWorkerPool = WorkerPool.workerPools.DecoderWorker;

    /**
     * For differentiating part of processing script for BIN, LAS, LAZ;
     * BinaryNodeLoader, LaszNodeLoader etc. has to define inside their constructors.
     *
     * @type {PointCloudFileFormats}
     */
    this.dataType = null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // DOWNLOADING NODES FROM SERVER, PREPARING FOR PROCESSING, AFTER PROCESSING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Downloads node data from the server and executes pre-processing function
   * which prepares the data for a further processing. Multiple downloads of the
   * same node are prevented.
   *
   * @param {OctreeGeometryNode} node    node which shall be downloaded
   */
  async downloadNodeFromServer (node)
  {
    ///////////////////////////////////////////////////////////
    // PREVENTS MULTIPLE LOAD
    ///////////////////////////////////////////////////////////

    if (node.loaded)
    {
      return;
    }

    ///////////////////////////////////////////////////////////
    // DOWNLOADING NODE DATA FROM SERVER
    ///////////////////////////////////////////////////////////

    const nodeFileUrl = node.getURL () + this.dataType.extension;

    let bufferWithNodeData;
    try
    {
      bufferWithNodeData = await NetFileLoader.downloadFile (nodeFileUrl, "binary");
    }
    catch (err)
    {
      console.error (`Error while downloading node at ${nodeFileUrl}: `, err);
      throw new Error ("Error while downloading node.");
    }

    this.prepareInputDataForProcessing (node, bufferWithNodeData);
  }

  /**
   * Prepares given octree node (which has just been downloaded) for processing
   * via Web Worker and send the necessary data into the Worker.
   *
   * Called by child classes after they finish execution of their own
   * implementation of .prepareInputDataForProcessing()
   *
   * @param {OctreeGeometryNode}      node        definition of currently loaded octree node
   * @param {ArrayBuffer|LaszFileInfo}  nodeData    raw data of points for given node, must be processed; or LaszFileInfo object with chunk of LAS/LAZ
   */
  prepareInputDataForProcessing (node, nodeData)
  {
    const dataInLasz = (this.dataType === PointCloudFileFormats.LAS) ||
                       (this.dataType === PointCloudFileFormats.LAZ);

    const lasBuffer           = dataInLasz ? nodeData : null;
    const bufferWithNodeData  = dataInLasz ? null     : nodeData;

    ///////////////////////////////////////////////////////////
    // CONFIGURING INPUT DATA FOR PROCESSING FUNCTION
    ///////////////////////////////////////////////////////////

    const numPoints = dataInLasz ? lasBuffer.pointsCount
                                 : bufferWithNodeData.byteLength / (node.octreeGeometryInfo.pointCloudAttributesInfo.byteSizeInput);

    const pointCloudAttributesInfo = node.octreeGeometryInfo.pointCloudAttributesInfo;

    /**
     * Input passed to the function which processes the buffer data (either
     * worker script or classic function).
     *
     * @typedef   {Object}                        MessageInputForProcessingDataFromNode
     * @property  {string}                        dataType                  file type of the node, i.e. binary ("bin"), LAS ("las") or LAZ ("laz"); resolved automatically depending on the loader class type
     * @property  {boolean}                       dataInLasz                TRUE if dataType is LAS or LAZ, FALSE if it is something different
     *
     * @property  {number}                        numPoints                 number of points inside the node
     * @property  {ArrayBuffer}                   bufferWithNodeData        raw unprocessed byte data of the node
     * @property  {number}                        [pointsStructSize]        number of bytes per 1 point record (LAS/LAZ only)
     * @property  {number}                        [pointFormatID]           format of point records (LAS/LAZ only)
     *
     * @property  {number}                        scale                     ? how much is node scaled compared to the real world coordinates
     * @property  {Vector3AsArray}                offset                    ? displacement of the node against the real world coordinates
     * @property  {Vector3AsArray}                boundingBoxOffset         used with LAS/LAZ only
     *
     * @property  {PointAttributesInfo}           pointCloudAttributesInfo  instance with information about active point attributes of the pointcloud TODO or string with "LAZ" ?
     * @property  {number}                        startPointIndexingFrom    the first index written in the node's point index buffer
     * @property  {number}                        maxPickingId              maximum allowed picking ID in the application
     *
     * @property  {boolean}                       WORKERS_ACTIVE            is processing of raw node data by web workers active?
     * @property  {string}                        nodeUrl                   URL address of the node data, for debug purposes
     */
    const messageWithInput =
      {
        dataType: this.dataType,
        dataInLasz: dataInLasz,

        numPoints: numPoints,
        bufferWithNodeData: dataInLasz ? lasBuffer.laszFileArrayBuffer    : bufferWithNodeData,
        pointsStructSize:   dataInLasz ? lasBuffer.pointsStructSize : -1,
        pointFormatID:      dataInLasz ? 2                   : -1,

        scale:              dataInLasz ? lasBuffer.scale     : this.scale,
        offset:             dataInLasz ? lasBuffer.offset    : node.boundingBox.min.toArray (),
        boundingBoxOffset: dataInLasz ? node.octreeGeometryInfo.offset.toArray () : null,

        pointCloudAttributesInfo: pointCloudAttributesInfo,

        startPointIndexingFrom: this.picking._currentPickingIndex,

        // we pass also maximum picking id, this is mainly for code maintenance
        // purposes (so if we change the number, we won't have to change it at
        // million places in the code)
        maxPickingId: Picking.Settings.MAXIMUM_PICKING_ID,

        WORKERS_ACTIVE: WorkersSettings.WORKERS_ACTIVE,

        nodeUrl: node.getURL (),

        // note: if we use separate buffers (which we now always do; previously we
        // experimented with big buffer which is why this variable was created),
        // then whether workers are active or not, we start from the beginning of
        // the buffer (and we create the output buffers directly in the processing
        // function)
        // so it could seem that this variable is useless, however we decided to keep
        // it for the future (maybe we will try to experiment with big buffer or
        // something like that again)
        //processingOutputBufferFloatIdxStart: 0,
      };

    // create mapping for points which have been just created to the current
    // octree node (this function can be actually called even before
    // the first postMesage(), i.e. before the worker starts, since we know
    // all needed arguments beforehand, but whatever...)
    this.picking.registerNodeForPicking (messageWithInput.startPointIndexingFrom, numPoints, node);

    ///////////////////////////////////////////////////////////
    // EXECUTING THE PROCESSING FUNCTION FOR THE DATA
    ///////////////////////////////////////////////////////////

    try
    {
      if (WorkersSettings.WORKERS_ACTIVE)
      {
        ///////////////////////////////////////////
        // PASSING DATA TO WORKER
        ///////////////////////////////////////////

        const transferables = [];

        // raw node data is always passed
        transferables.push (messageWithInput.bufferWithNodeData);

        // Note: Currently, we commented this out, since we have removed big buffer
        // implementation. However, we have decided to keep it here, maybe we
        // will re-implement in in the future.
        // if (messageWithInput.processingOutputBuffer)
        // {
        //   transferables.push (messageWithInput.processingOutputBuffer);
        // }

        /**
         * @type {WorkerPool.PoolWorker}
         */
        const loaderWorkerInfo = this.nodeProcessingWorkerPool.request ();

        // process the raw node data
        loaderWorkerInfo.runWorker (
          {
            message: messageWithInput,
            transferables: transferables,

            onmessageCallback: (event) =>
            {
              this.nodeProcessingWorkerPool.release (loaderWorkerInfo);

              this.onNodeDataProcessed (node, messageWithInput, event);
            },
          });
      }
      // synchronous (i.e. single threaded, no workers) version
      else
      {
        this.onNodeDataProcessed (node, messageWithInput, NodeProcessing.processNodeData (messageWithInput));
      }
    }
    catch (err)
    {
      console.error (err);
    }

  }

  /**
   * Receives results from Web Workers that were initiated in
   * the .prepareInputDataForProcessing(). It takes WebGL buffer/s filled with
   * point data and creates Three.js geometry using these buffers so we can
   * actually be able to render the node.
   *
   * @param {OctreeGeometryNode}                        node                          definition of currently loaded octree node
   * @param {MessageInputForProcessingDataFromNode}     messageUnprocessedInputData   contains information about loaded node
   * @param {MessageProcessedDataFromNode|MessageEvent} messageProcessedData          message returned from the processing function (contains processed data)
   */
  onNodeDataProcessed (node, messageUnprocessedInputData, messageProcessedData)
  {
    ///////////////////////////////////////////////////////////
    // INFORMATION ABOUT THE DATA
    ///////////////////////////////////////////////////////////

    // Note: keep in mind that this function is not parallel (unlike worker thread),
    // so that is why we don't process the data there; we only assign the buffers
    // to correct variables and create Three.js objects (that cannot be done in worker)
    // SO DO NOT DO ANY COMPUTATIONS/DATA ARRANGEMENT SHIT THERE! THIS FUNCTION
    // IS ONLY FOR MAKING STUFF FUNCTIONAL.

    let processedInputData;
    if (WorkersSettings.WORKERS_ACTIVE)
    {
      // if WORKERS are on, then messageProcessedData is an event message from
      // worker and we have to look into .data to access the message
      processedInputData = messageProcessedData.data;
    }
    else
    {
      processedInputData = messageProcessedData;
    }
    // note: in any case, now processedInputData is of MessageProcessedDataFromNode type

    /**
     * @type {ProcessedBufferDataInfo}
     */
    const processedBufferData = processedInputData.processedBufferData;

    // note: we use tight bbox computed from the data (returned from worker),
    //       not written in the file
    const tightBoundingBox = new THREE.Box3
                                    (
                                      new THREE.Vector3 ().fromArray (processedInputData.tightBoundingBox.min),
                                      new THREE.Vector3 ().fromArray (processedInputData.tightBoundingBox.max),
                                    );

    ///////////////////////////////////////////////////////////
    // CREATING THREE.JS GEOMETRY
    ///////////////////////////////////////////////////////////

    node.createGeometry (processedBufferData, tightBoundingBox);

    ///////////////////////////////////////////////////////////

    // TODO when we have new even system available, emit event like "nodeXXX loaded"
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] Unzips the data in the given zipped arraybuffer. Experimental.
   *
   * @param   {ArrayBuffer} zippedArrayBuffer
   * @param   {function}    unzipCallback
   * @private
   */
  static _dev_unzipArrayBuffer (zippedArrayBuffer, unzipCallback)
  {
    zip.createReader (new zip.ArrayBufferReader (zippedArrayBuffer), function (reader)
    {
      // get all entries from the zip
      reader.getEntries (function (entries)
      {
        if (entries.length)
        {
          // get first entry content as text
          entries[0].getData (new zip.ArrayBufferWriter (), function (unzippedArrayBuffer)
          {
            // text contains the entry data as a String
            //console.log(text);

            // close the zip reader
            reader.close (function ()
            {
              // onclose callback
            });

            unzipCallback (unzippedArrayBuffer);

            //return unzippedArrayBuffer;

          }, function (current, total)
          {
            // onprogress callback
          });
        }
      });
    }, function (error)
    {
      // onerror callback
    });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {NodeLoader, PointCloudDataLoadSettings};
