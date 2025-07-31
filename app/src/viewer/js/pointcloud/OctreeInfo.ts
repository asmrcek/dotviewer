import {
  Sphere,
} from "three";
import {OctreeGeometryNode} from "./OctreeGeometryNode";
import {NodeLoader} from "../node_loading/loaders/NodeLoader";
import {PointCloudManifestFile} from "../point/PointCloudManifestFile";
import {PointAttributesInfo} from "../point/PointAttributesInfo";
import {ROOT_NAME} from "../app/constants/PointCloudDataLoadSettings";
import {PointCloudInfo} from "../point/PointCloudInfo";

////////////////////////////////////////////////////////////////////////////////

export type OctreeInfoOpts =
  {
    pointCloudAttributesInfo: OctreeInfo["_pointCloudAttributesInfo"],
    spacing: OctreeInfo["_spacing"],
    hierarchyStepSize: OctreeInfo["_hierarchyStepSize"],
    boundingBox: OctreeInfo["_boundingBox"],
    tightBoundingBox: OctreeInfo["_tightBoundingBox"],
    offset: OctreeInfo["_offset"],
    nodeLoader: OctreeInfo["_nodeLoader"],
    pointCloudInfo: OctreeInfo["_pointCloudInfo"],
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Information about the whole octree in the context of data structure,
 * i.e. general information about the octree.
 *
 * Only single instance is created!
 */
class OctreeInfo
{
  ///////////////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////////////

  private readonly _pointCloudInfo: PointCloudInfo;

  /**
   * Specification of attributes being present at each point, i.e. if it
   * has normals, colors, or some other attribute (intensity, ...).
   * It is written in the pointcloud specification file. In other words,
   * an ordered list used to identify how data is aligned
   * in a WebGL buffer.
   *
   * Note: the order in which are point attributes stored in this array
   * (in other words, order in which they are written in the file) matters!
   */
  private readonly _pointCloudAttributesInfo: PointAttributesInfo;

  /**
   * @see PointCloudManifestFile.spacing
   */
  private readonly _spacing: PointCloudManifestFile["spacing"];

  /**
   * Each hierarchy file (*.hrc) stores hierarchy info for hierarchyStepSize-th
   * levels.
   *
   * @see PointCloudManifestFile.hierarchyStepSize
   */
  private readonly _hierarchyStepSize: PointCloudManifestFile["hierarchyStepSize"];

  /**
   * @see PointCloudInfo#boundingBox
   */
  private readonly _boundingBox: PointCloudInfo["boundingBox"];

  /**
   * Derived from bounding box.
   *
   * @see OctreeInfo#_boundingBox
   */
  private readonly _boundingSphere: Sphere;

  /**
   * @see PointCloudInfo#tightBoundingBox
   */
  private readonly _tightBoundingBox: PointCloudInfo["tightBoundingBox"];

  /**
   * Derived from tight bounding box.
   *
   * @see OctreeInfo#_tightBoundingBox
   */
  private readonly _tightBoundingSphere: Sphere;

  /**
   * @see PointCloudInfo.offset
   */
  private readonly _offset: PointCloudInfo["offset"];

  ///////////////////////////////////////////////

  /**
   * Keys are node names (e.g. "r071"), values are references to them.
   */
  private readonly _octreeNodes: {[nodeName: string]: OctreeGeometryNode} = {};

  /**
   * Root node, i.e. the one at the top of the octree.
   */
  private readonly _root: OctreeGeometryNode;

  /**
   * Number of nodes which are currently being loaded. We limit number of
   * those, so we have to keep track of it.
   */
  private _numNodesLoading = 0;

  /**
   * Loader which will be used for downloading, parsing and creating octree
   * nodes.
   */
  private readonly _nodeLoader: NodeLoader;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////
  
  constructor (
    {
      pointCloudAttributesInfo,
      spacing,
      hierarchyStepSize,
      boundingBox,
      tightBoundingBox,
      offset,
      nodeLoader,
      pointCloudInfo,
    } : OctreeInfoOpts)
  {

    ///////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////

    if (OctreeInfo._instance)
    {
      throw new Error(`Tried to create an instance of OctreeInfo, but
      it already exists. You shouldn't create more than one instance 
      of OctreeInfo.`);
    }

    OctreeInfo._instance = this;

    ///////////////////////////////////////////////

    this._pointCloudInfo = pointCloudInfo;

    this._pointCloudAttributesInfo = pointCloudAttributesInfo;
    this._spacing = spacing;
    this._hierarchyStepSize = hierarchyStepSize;

    this._boundingBox = boundingBox;
    this._boundingSphere = this._boundingBox.getBoundingSphere(new Sphere());

    this._tightBoundingBox = tightBoundingBox;
    this._tightBoundingSphere = this._tightBoundingBox.getBoundingSphere(new Sphere());

    this._offset = offset;

    this._root = new OctreeGeometryNode (ROOT_NAME, this);

    this._nodeLoader = nodeLoader;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getOffset()
  {
    return this._offset;
  }

  getTightBoundingBox()
  {
    return this._tightBoundingBox;
  }

  getBoundingBox()
  {
    return this._boundingBox;
  }

  getHierarchyStepSize()
  {
    return this._hierarchyStepSize;
  }

  getSpacing()
  {
    return this._spacing;
  }

  getPointCloudAttributesInfo()
  {
    return this._pointCloudAttributesInfo;
  }

  getPointCloudInfo()
  {
    return this._pointCloudInfo;
  }

  getRoot()
  {
    return this._root;
  }

  getNodeLoader()
  {
    return this._nodeLoader;
  }

  getOctreeNodes()
  {
    return this._octreeNodes;
  }

  getOctreeNodeByName (nodeName: string)
  {
    return this._octreeNodes[nodeName];
  }

  addOctreeNode (node, nodeName)
  {
    this._octreeNodes[nodeName] = node;
  }

  getNumNodesLoading()
  {
    return this._numNodesLoading;
  }

  incrementNumNodesLoading()
  {
    this._numNodesLoading++;
  }

  decrementNumNodesLoading()
  {
    this._numNodesLoading--;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Loads the very first node of the point cloud. Must be called manually
   * somewhere in the application init (usually in main function).
   */
  loadRoot (afterRootLoadCallback: Function)
  {
    this._root.load (afterRootLoadCallback);
  }

  addNodeToListOfAllNodes (node: OctreeGeometryNode, nodeName: string)
  {
    this._octreeNodes[nodeName] = node;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  static _instance: OctreeInfo;
}

////////////////////////////////////////////////////////////////////////////////

export {OctreeInfo};
