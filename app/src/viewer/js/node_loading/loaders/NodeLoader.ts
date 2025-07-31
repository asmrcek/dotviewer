import {WorkerPool} from "../../memory/worker_pool/WorkerPool";
import {downloadFile} from "../../utils/NetUtils";
import {
  PointCloudFileFormat,
} from "../../point/PointCloudFileFormats";
import {Picking} from "../../picking/Picking";
import {OctreeGeometryNode} from "../../pointcloud/OctreeGeometryNode";
import {LaszFileInfo} from "./lasz/utils/LaszFileInfo";
import {
  MessageInputForProcessingDataFromNodeAll,
  MessageInputForProcessingDataFromNodeCommon,
  MessageInputSpecificForProcessingDataFromNodeAll,
  MessageProcessedDataFromNode,
} from "../types";
import {Omit, Transferable} from "../../../../types/types";
import {Box3, Vector3} from "three";
import {createNodeProcessingForDataType} from "../processing/utils/processingUtils";
import {
  WORKERS_MODE_ACTIVE,
} from "../../app/constants/WorkerSettings";
import {PointAttributesInfo} from "../../point/PointAttributesInfo";
import {MAXIMUM_PICKING_ID} from "../../app/constants/PickingSettings";

////////////////////////////////////////////////////////////////////////////////

export type NodeLoaderOpts =
  {
    /**
     * Version of the converter program used for converting the point cloud.
     *
     * @see PointCloudManifestFile#version
     */
    version: NodeLoader["_version"],

    /**
     * @see PointCloudManifestFile#scale
     */
    scale?: NodeLoader["_scale"],

    picking: Picking,

    /**
     * @see NodeLoader#_dataType
     */
    dataType: PointCloudFileFormat,

    /**
     * @see NodeLoader#_nodeProcessingWorkerPool
     */
    nodeProcessingWorkerPool: WorkerPool,
  };

export type NodeLoaderImplementationOpts = Omit<NodeLoaderOpts, "dataType">;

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
 */
abstract class NodeLoader
{
  ////////////////////////////////////////
  // APP REFERENCES
  ////////////////////////////////////////

  protected readonly _picking: Picking;

  ////////////////////////////////////////

  /**
   * @see PointCloudManifestFile.version
   */
  protected readonly _version: string;

  /**
   * How much are coordinates scaled when converting
   * from original -> application coordinates.
   *
   * Only for binary files - LAS/LAZ files have this info inside the currently
   * loaded node.
   *
   * @see PointCloudManifestFile.scale
   */
  protected readonly _scale: number;

  /**
   * Pool of WebWorkers which can be used to process downloaded node data
   * into application objects.
   */
  protected readonly _nodeProcessingWorkerPool: WorkerPool;

  /**
   * For differentiating part of processing script for BIN, LAS, LAZ;
   * BinaryNodeLoader, LaszNodeLoader etc. has to define inside their constructors.
   */
  protected readonly _dataType: PointCloudFileFormat;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor (
    {
      version,
      scale,
      picking,
      dataType,
      nodeProcessingWorkerPool,
    } : NodeLoaderOpts)
  {
    ////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////

    this._picking = picking;

    ////////////////////////////////////////

    this._version = version;
    this._scale = scale;
    this._dataType = dataType;

    this._nodeProcessingWorkerPool = nodeProcessingWorkerPool;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // DOWNLOADING NODES FROM SERVER, PREPARING FOR PROCESSING, AFTER PROCESSING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Constructs an URL where a given node file is saved.
   *
   * @returns e.g. something like "../../pointclouds/autzen_laz/data/r/r40.laz"
   */
  protected _getNodeFileUrl (node: OctreeGeometryNode)
  {
    return `${node.getURL()}${this._dataType.extension}`;
  }

  /**
   * Downloads node data from the server and executes pre-processing function
   * which prepares the data for a further processing. Multiple downloads of the
   * same node are prevented.
   *
   * @param node    node which shall be downloaded
   */
  async downloadNodeFromServer (node: OctreeGeometryNode)
  {
    ///////////////////////////////////////////////////////////
    // PREVENTS MULTIPLE LOAD
    ///////////////////////////////////////////////////////////

    if (node.isLoaded())
    {
      return;
    }

    ///////////////////////////////////////////////////////////
    // DOWNLOADING NODE DATA FROM SERVER
    ///////////////////////////////////////////////////////////

    const nodeFileUrl = this._getNodeFileUrl (node);

    let bufferWithNodeData: ArrayBuffer | LaszFileInfo;
    try
    {
      bufferWithNodeData = await downloadFile (nodeFileUrl, "binary") as ArrayBuffer | LaszFileInfo;
    }
    catch (err)
    {
      console.error (`Error while downloading node at ${nodeFileUrl}: `, err);

      throw new Error ("Error while downloading node.");
    }

    this._prepareInputDataForProcessing (node, bufferWithNodeData);
  }

  /**
   * Prepares given octree node (which has just been downloaded) for processing
   * via Web Worker and send the necessary data into the Worker.
   *
   * Called by child classes after they finish execution of their own
   * implementation of .prepareInputDataForProcessing()
   *
   * @param node        definition of currently loaded octree node
   * @param nodeData    raw data of points for given node, must be processed; or LaszFileInfo object with a chunk of LAS/LAZ
   */
  protected _prepareInputDataForProcessing (node: OctreeGeometryNode, nodeData: ArrayBuffer | LaszFileInfo)
  {
    const pointCloudAttributesInfo = node.getOctreeInfo().getPointCloudAttributesInfo();

    const messageWithInputSpecificToDataType = this._prepareMessageInputForProcessingDataFromNode ({
      node,
      nodeData,
      pointCloudAttributesInfo,
    });

    // create mapping for points (which will be created during node processing)
    // to the current octree node
    const startPointIndexingFrom = this._picking.registerNodeForPicking (node, messageWithInputSpecificToDataType.numPoints);

    const messageWithInputCommon: MessageInputForProcessingDataFromNodeCommon =
      {
        dataType: this._dataType,

        pointCloudAttributesInfo,
        startPointIndexingFrom,

        // we pass also maximum picking id, this is mainly for code maintenance
        // purposes (so if we change the number, we won't have to change it at
        // million places in the code)
        maxPickingId: MAXIMUM_PICKING_ID,

        nodeUrl: node.getURL (),
      };

    const messageWithInput: MessageInputForProcessingDataFromNodeAll =
      {
        ...messageWithInputCommon,
        ...messageWithInputSpecificToDataType,
      };

    ///////////////////////////////////////////////////////////
    // EXECUTING THE PROCESSING FUNCTION FOR THE DATA
    ///////////////////////////////////////////////////////////

    if (WORKERS_MODE_ACTIVE)
    {
      ///////////////////////////////////////////
      // PASSING DATA TO WORKER
      ///////////////////////////////////////////

      const transferables: Transferable[] = [
        // raw node data is always passed
        messageWithInput.bufferWithNodeData,
      ];

      const nodeProcessingWorker = this._nodeProcessingWorkerPool.request ();

      // process the raw node data
      nodeProcessingWorker.runWorker (
        {
          message      : messageWithInput,
          transferables: transferables,

          onmessageCallback: (messageEvent: MessageEvent) =>
          {
            this._nodeProcessingWorkerPool.release (nodeProcessingWorker);

            const messageProcessedDataFromNode = messageEvent.data as MessageProcessedDataFromNode;

            this._onNodeDataProcessed (node, messageWithInput, messageProcessedDataFromNode);
          },
        });
    }
    // synchronous (i.e. single threaded, no workers) version (only rarely in [DEV])
    else
    {
      // TODO It would be more performant not to create a new instance each time, but since no-workers version is used only in dev and rarely, fuck that
      const nodeProcessing = createNodeProcessingForDataType (messageWithInput.dataType);
      const messageProcessedDataFromNode = nodeProcessing.processNodeDataSync (messageWithInput);

      this._onNodeDataProcessed (node, messageWithInput, messageProcessedDataFromNode);
    }
  }

  protected abstract _prepareMessageInputForProcessingDataFromNode(
    {
      node,
      nodeData,
      pointCloudAttributesInfo,
    }:
      {
        node: OctreeGeometryNode,
        nodeData: ArrayBuffer | LaszFileInfo,
        pointCloudAttributesInfo: PointAttributesInfo,
      }
  ) : MessageInputSpecificForProcessingDataFromNodeAll;

  /**
   * Receives results from Web Workers that were initiated in
   * the .prepareInputDataForProcessing(). It takes WebGL buffer/s filled with
   * point data and creates Three.js geometry using these buffers so we can
   * actually be able to render the node.
   *
   * @see NodeLoader#_prepareInputDataForProcessing
   *
   * @param node                          definition of currently loaded octree node
   * @param messageUnprocessedInputData   contains information about loaded node
   * @param messageProcessedData          message returned from the processing function (contains processed data)
   */
  protected _onNodeDataProcessed (node: OctreeGeometryNode, messageUnprocessedInputData: MessageInputForProcessingDataFromNodeAll, messageProcessedData: MessageProcessedDataFromNode)
  {
    ///////////////////////////////////////////////////////////
    // INFORMATION ABOUT THE DATA
    ///////////////////////////////////////////////////////////

    // Note: keep in mind that this function is not parallel (unlike worker thread),
    // so that is why we don't process the data there; we only assign the buffers
    // to correct variables and create Three.js objects (that cannot be done in worker)
    // SO DO NOT DO ANY COMPUTATIONS/DATA ARRANGEMENT THERE! THIS FUNCTION
    // IS ONLY FOR MAKING STUFF FUNCTIONAL.

    // note: we use tight bounding box computed from the data
    // (returned from node processing script), not written in the point cloud info file, since
    // that box is relevant only for root node
    const tightBoundingBox = new Box3
                                    (
                                      new Vector3 ().fromArray (messageProcessedData.tightBoundingBox.min),
                                      new Vector3 ().fromArray (messageProcessedData.tightBoundingBox.max),
                                    );

    ///////////////////////////////////////////////////////////
    // CREATING THREE.JS GEOMETRY
    ///////////////////////////////////////////////////////////

    node.createGeometry (messageProcessedData.processedBuffersData, tightBoundingBox, messageUnprocessedInputData.numPoints);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {NodeLoader};
