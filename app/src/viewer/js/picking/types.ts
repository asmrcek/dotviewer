import {ThreeJsBufferInfo} from "../point/ThreeJsBufferInfo";
import {Vector3} from "three";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";

////////////////////////////////////////////////////////////////////////////////

// FIXME try to narrow somehow?
export type PickableObject = any;

// FIXME make some properties optional or uncomment them since some attributes aren't supported yet?
/**
 Object which hold information about the point. Properties of the object
 * are ThreeJsBufferInfos, for example:
 *
 * {
 *    "position": new THREE.Vector3 (24, 57.9, 264.9),
 *    "intensity": 0.7
 * }
 *
 * This object is returned by Picking#_getPointByIndex() method.
 */
export type PointInformation =
  {
    // Point attributes (note that except for position, they're all optional):
    position: Vector3,
    color?: Vector3,
    normal?: Vector3,
    intensity?: number,
    returnNumber?: number,
    numberOfReturns?: number,
    scanDirectionFlag?: number,
    edgeOfFlightLine?: number,
    classification?: number,
    scanAngleRank?: number,
    userData?: number,
    pointSourceId?: number,

    // Special properties:

    /**
     * Global index of the point, we shall always include it, because then we
     * can later easily look up attributes which were not obtained
     * originally (i.e. when this object was created) if we need to.
     */
    globalPointIndex: number,

    /**
     * The node where the point is stored.
     */
    octreeNodeWithPoint: OctreeGeometryNode,

    /**
     * Position of the point how it's stored in the buffer, before the potential
     * multiplication by world point cloud matrix.
     */
    positionRaw: Vector3,

    /**
     * Position of the point in its original coordinates (how it's stored
     * in input file/s). Available only if pointCloudWorldMatrixApplied = true.
     */
    positionOriginal?: Vector3,

    /**
     * TRUE if the position was transformed by the point cloud world matrix.
     */
    pointCloudWorldMatrixApplied: boolean,
  };

// TODO comment
export type PickedPointInformation =
  {
    pointInformation: PointInformation,
    positionBrowserCoordX: number,
    positionBrowserCoordY: number,
  };

/**
 * This object specifies which point attributes will be returned when we request
 * some point by index. It is used mainly for picking.
 *
 * For example, if we want to include information about point's position and
 * normal vector, the object will be:
 *
 * const configuration: PickInfoConfiguration =
 * {
 *    bufferInfosOfAttributesToInclude: [ThreeJsBufferInfos.position, ThreeJsBufferInfos.normal]
 * }
 *
 * The reason why there are ThreeJsBufferInfo objects and
 * not references to PointAttribute (or PointAttributeDefinition) objects
 * is simple: for example, we can have many different PointAttributeDefinition
 * definition for normals (NORMAL, NORMAL_SPHEREMAPPED etc.), but buffers are unique,
 * e.g. both NORMAL and NORMAL_SPHEREMAPPED will be stored in buffer named
 * "normal".
 *
 * However, you can use convenience method .createPickInfoConfiguration()
 * for creating pick configurations from list of PointAttribute[].
 *
 * @see createPickInfoConfiguration
 */
export type PickInfoConfiguration =
  {
    bufferInfosOfAttributesToInclude: ThreeJsBufferInfo[],
  };
