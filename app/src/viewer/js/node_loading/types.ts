import {
  PointCloudFileFormat,
} from "../point/PointCloudFileFormats";
import {SVector3} from "../../../types/types";
import {PointAttributesInfo} from "../point/PointAttributesInfo";
import {LasHeaderInfo} from "./loaders/lasz/types";
import {TypedArray} from "three";
import {PointAttributeDefinition} from "../point/PointAttributesDefinitions";
import {ThreeJsBufferNames} from "../point/ThreeJsBufferInfo";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {OctreeInfo} from "../pointcloud/OctreeInfo";

////////////////////////////////////////////////////////////////////////////////
// MESSAGE INPUT (FROM APP -> TO WORKER)
////////////////////////////////////////////////////////////////////////////////

/**
 * Common properties for messages of all data definition.
 */
export type MessageInputForProcessingDataFromNodeCommon =
  {
    /**
     * File format type of the node. Well, since all nodes in a point cloud
     * have same file type, it's actually also a file type of the entire
     * point cloud.
     */
    dataType: PointCloudFileFormat,

    // Note: some of the following properties are made optional and some of
    // them have any as type - that's because although they're common for all
    // data definition, each loader for data type assigns the value differently,
    // and the value may have different definition in different loaders

    /**
     * Number of points inside the node.
     */
    numPoints?: number,

    /**
     * Raw, unprocessed byte data of the node. In other wrods, buffer from which
     * we read and parse values (i.e. contents of files with *.bin, *.laz
     * extension etc.).
     */
    bufferWithNodeData?: ArrayBuffer,

    /**
     * Scale factor that is used to multiply position coordinates in node files.
     */
    scale?: any,

    /**
     * Displacement of the node against the real world coordinates.
     */
    offset?: SVector3,

    /**
     * Information about active point attributes of the point cloud.
     */
    pointCloudAttributesInfo: PointAttributesInfo,

    /**
     * The first number index that will in written into the node's point
     * index buffer. For picking purposes.
     */
    startPointIndexingFrom: number,

    /**
     * Maximum allowed number index (picking ID) that could be assigned to
     * any point. Usually something around 2^32. For picking purposes.
     */
    maxPickingId: number,

    /**
     * [DEV] URL address of the node data, for debug purposes.
     */
    nodeUrl: string,
  };

/**
 * Overrides of common properties (or, more precisely, their more concrete
 * specification) and properties that are exclusive only for nodes in binary
 * format.
 */
export type MessageInputSpecificForProcessingDataFromBinaryNode =
  {
    /**
     * @see MessageInputForProcessingDataFromNodeCommon.numPoints
     */
    numPoints: MessageInputForProcessingDataFromNodeCommon["numPoints"],

    /**
     * @see MessageInputForProcessingDataFromNodeCommon.bufferWithNodeData
     */
    bufferWithNodeData: MessageInputForProcessingDataFromNodeCommon["bufferWithNodeData"],

    /**
     * Displacement of the node against the real world coordinates.
     * Equals to .min of their cubic (octree) bounding box.
     *
     * @see OctreeGeometryNode#_boundingBox
     */
    offset: SVector3,

    /**
     * @see PointCloudManifestFile.scale
     */
    scale: number,
  }

export type MessageInputForProcessingDataFromBinaryNode = MessageInputForProcessingDataFromNodeCommon & MessageInputSpecificForProcessingDataFromBinaryNode;

/**
 * Overrides of common properties (or, more precisely, their more concrete
 * specification) and properties that are exclusive only for nodes in LAS/LAZ
 * format.
 */
export type MessageInputSpecificForProcessingDataFromLaszNode =
  {
    /**
     * @see MessageInputForProcessingDataFromNodeCommon.numPoints
     */
    numPoints: MessageInputForProcessingDataFromNodeCommon["numPoints"],

    /**
     * @see MessageInputForProcessingDataFromNodeCommon.bufferWithNodeData
     */
    bufferWithNodeData: MessageInputForProcessingDataFromNodeCommon["bufferWithNodeData"],

    /**
     * Extracted from within LAS/LAZ files itself (from their headers).
     *
     * @see LasHeaderInfo.offset
     */
    offset: SVector3,

    /**
     * @see LasHeaderInfo.scale
     */
    scale: SVector3,

    /**
     * Number of bytes per 1 point record .
     */
    pointsStructSize?: number,

    /**
     * Format of point records.
     */
    pointFormatId?: number,

    /**
     * I'm not entirely sure, but based on tracking from where the value comes
     * from, it should be equal to the offset of the point cloud.
     *
     * @see PointCloudInfo#offset
     * @see OctreeInfo#_offset
     */
    boundingBoxOffset: SVector3,
  };

export type MessageInputForProcessingDataFromLaszNode = MessageInputForProcessingDataFromNodeCommon & MessageInputSpecificForProcessingDataFromLaszNode;

export type MessageInputSpecificForProcessingDataFromNodeAll = MessageInputSpecificForProcessingDataFromBinaryNode | MessageInputSpecificForProcessingDataFromLaszNode;

export type MessageInputForProcessingDataFromNodeAll = MessageInputForProcessingDataFromBinaryNode | MessageInputForProcessingDataFromLaszNode;

////////////////////////////////////////////////////////////////////////////////
// MESSAGE OUTPUT (FROM WORKER -> TO APP)
////////////////////////////////////////////////////////////////////////////////

/**
 * Container with results of the node's binary data processing - contains
 * processed data.
 */
export type MessageProcessedDataFromNode =
  {
    processedBuffersData: ProcessedBuffersData,
    tightBoundingBox:
      {
        min: SVector3,
        max: SVector3,
      },
  };

/**
 * Several ArrayBuffers keyed by their WebGL names ("position", "normal",
 * etc.)
 */
export type ProcessedBuffersData =
  {
    [threeJsBufferName in ThreeJsBufferNames]: ProcessedBufferDataInfo
  };

export type ProcessedBufferDataInfo =
  {
    /**
     * Buffer with processed data (converted from binary to application format
     * and stored in the WebGL buffer how it should be).
     */
    buffer: ArrayBuffer,

    /**
     * View on buffer, used only for writing (during data processing) into
     * the buffer; not transferred back to the application.
     */
    outputBufferView: TypedArray,

    /**
     * First free index in the output buffer, modified when working
     * with LAZ/LAS; when working with BIN, it is initialized at start and
     * then never changed.
     */
    outputBufferViewFirstFreeIdx: number,

    /**
     * To which attribute does the data in the buffer
     * refer to (e.g. POSITION_CARTESIAN for positions etc.).
     */
    pointAttributeDefinition: PointAttributeDefinition,
  };
