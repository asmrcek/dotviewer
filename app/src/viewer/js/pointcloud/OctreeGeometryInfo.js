import {
  Box3,
  Sphere,
} from "three";
import {OctreeGeometryNode} from "./OctreeGeometryNode.js";
import {PointCloudDataLoadSettings} from "../loader/NodeLoader";

////////////////////////////////////////////////////////////////////////////////

/**
 * Information about the whole octree in the context of data structure,
 * i.e. general information about the Octree.
 *
 * Only single instance is created!
 *
 * Formerly "PointCloudOctreeGeometry"
 */
class OctreeGeometryInfo
{
  /**
   * @param {PointAttributesInfo} pointCloudAttributesInfo
   * @param {number}              spacing
   * @param {number}              hierarchyStepSize
   * @param {Box3}                boundingBox
   * @param {Box3}                tightBoundingBox
   * @param {number}              offset
   * @param {NodeLoader}          nodeLoader
   * @param {CloudInfo}           pointCloudInfo
   */
  constructor (
    {
      pointCloudAttributesInfo, spacing, hierarchyStepSize, boundingBox,
      tightBoundingBox, offset, nodeLoader, pointCloudInfo
    })
  {

    ///////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////

    if (OctreeGeometryInfo._instance)
    {
      throw new Error(`Tried to create an instance of OctreeGeometryInfo, but
      it already exists. You shouldn't create more than one instance 
      of OctreeGeometryInfo`);
    }

    ///////////////////////////////////////////////

    this.pointCloudInfo = pointCloudInfo;

    /**
     * Specification of attributes being present at each point, i.e. if it
     * has normals, colors, or some other attribute (intensity, ...).
     * It is written in the pointcloud specification file. In other words,
     * an ordered list used to identify how data is aligned
     * in a WebGL buffer.
     *
     * Note: the order in which are point attributes stored in this array
     * (in other words, order in which they are written in the file) matters!
     *
     * @type {PointAttributesInfo}
     */
    this.pointCloudAttributesInfo = pointCloudAttributesInfo;

    /**
     *
     * @type {number}
     */
    this.spacing = spacing;

    /**
     * Each hierarchy file (*.hrc) stores hierarchy info for hierarchyStepSize-th
     * levels. The full explanation is somewhere in the code.
     *
     * @type {number}
     */
    this.hierarchyStepSize = hierarchyStepSize;

    /**
     *
     * @type {Box3}
     */
    this.boundingBox = boundingBox;

    /**
     * @type {Sphere}
     */
    this.boundingSphere = this.boundingBox.getBoundingSphere(new Sphere());

    /**
     *
     * @type {Box3}
     */
    this.tightBoundingBox = tightBoundingBox;

    /**
     * @type {Sphere}
     */
    this.tightBoundingSphere = this.tightBoundingBox.getBoundingSphere(new Sphere());

    /**
     * @type {number}
     */
    this.offset = offset;

    ///////////////////////////////////////////////

    /**
     * Keys are node names (e.g. "r071"), values are references to them.
     *
     * @type {Object.<string,OctreeGeometryNode>}
     */
    this.nodes = {};
    // (note: must be defined before .root is defined)

    /**
     * Root node, i.e. the one at the top of the octree.
     *
     * @type {OctreeGeometryNode}
     */
    this.root = new OctreeGeometryNode (PointCloudDataLoadSettings.ROOT_NAME, this);

    /**
     * Number of nodes which are currently being loaded. We limit number of
     * those, so we have to keep track of it.
     *
     * @type {number}
     */
    this.numNodesLoading = 0;

    /**
     * Loader which will be used for downloading, parsing and creating octree
     * nodes.
     *
     * @type {NodeLoader}
     */
    this.nodeLoader = nodeLoader;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Loads the very first node of the point cloud. Must be called manually
   * somewhere in the application init (usually in main function).
   *
   * @param {Function} afterRootLoadCallback
   */
  loadRoot (afterRootLoadCallback)
  {
    this.root.load (afterRootLoadCallback);
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 *
 * @type    {OctreeGeometryInfo}
 * @private
 */
OctreeGeometryInfo._instance = null;

////////////////////////////////////////////////////////////////////////////////

export {OctreeGeometryInfo};
