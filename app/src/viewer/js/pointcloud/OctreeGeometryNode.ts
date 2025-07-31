import {
  BufferGeometry,
  BufferAttribute,
  Sphere,
  Vector3,
  Box3,
} from "three";
import {downloadFile, FileDownloadDataTypes} from "../utils/NetUtils";
import {DataTypesToNativesMapping} from "../point/DataTypes";
import {
  BASE_NODE_DIRECTORY,
  HIERARCHY_FILES_EXTENSION,
  MAX_SIMULTANEOUSLY_LOADING_NODES,
  ROOT_NAME
} from "../app/constants/PointCloudDataLoadSettings";
import {
  ProcessedBufferDataInfo,
  ProcessedBuffersData
} from "../node_loading/types";
import {OctreeInfo} from "./OctreeInfo";
import {BoxVolumeManipulation} from "../volume/BoxVolumeManipulation";

////////////////////////////////////////////////////////////////////////////////

export type OctreeGeometryNodeDisposeHandler =
  {
    (): void;
  };

/**
 * Info extracted from node hierarchy file (*.hrc)
 */
type NodeHierarchy =
  {
    /**
     * Decadic number representing a bit mask of node's children.
     */
    childrenMask: number;

    /**
     * Number of points inside the node.
     */
    numPoints: number;

    /**
     * Name of the node (e.g. "r071").
     */
    name: string;
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains several definition of info (and associated methods) about an octree node:
 *
 * 1) Node info
 *    - node name, at which level (depth) is it stored in the octree,
 *      its bounding box, etc.
 *
 * 2) Geometry data
 *    - raw physical data about points in the node
 *      (point positions, colors, and potentially other attributes)
 *
 * 3) Application-related data
 *    - flags telling whether the geometry data was loaded, picking related
 *      info, ...
 *
 * Also provides methods for (down)loading the node from the server and for
 * creating a Three.js geometry from the downloaded data.
 */
class OctreeGeometryNode
{
  //////////////////////////////////////////
  // NODE IDENTIFICATION
  //////////////////////////////////////////

  /**
   * Name of the file with the octree node (the numbers denote octree levels).
   *
   * e.g. "r032".
   */
  private readonly _name: string;

  //////////////////////////////////////////
  // NODE INFO
  //////////////////////////////////////////

  /**
   * At which level of Octree this node lies. Inferred from node's name.
   *
   * e.g. "r032" -> 3, it's the count of characters in the name minus the "r".
   *
   * @see OctreeGeometryNode#_name
   */
  private readonly _level: number;

  /**
   * TRUE if the instance represents root of the point cloud.
   */
  private readonly _isRoot: boolean;

  /**
   * Index is the last number appearing in the filename, e.g. "r074" => index 4.
   * Since an octree is used, index ranges from 0 to 7.
   *
   * e.g. "r032" -> we will get 2
   */
  private readonly _index: number;

  /**
   * Number of points inside this node.
   */
  private _numPoints: number;

  //////////////////////////////////////////
  // PARENT-CHILDREN RELATIONSHIP
  //////////////////////////////////////////

  /**
   * Same for all OctreeGeometryNode instances of a point cloud.
   */
  private readonly _octreeInfo: OctreeInfo;

  /**
   * Reference to the parent node of this node. All OctreeGeometryNode
   * instances in .children has it set to this node.
   *
   * @see OctreeGeometryNode#_children
   */
  private readonly _parent: OctreeGeometryNode;

  /**
   * References to 8 children of the octree node (indexed from 0 to 7).
   */
  private readonly _children: OctreeGeometryNode[] = [];

  //////////////////////////////////////////
  // GEOMETRY DATA
  //////////////////////////////////////////

  /**
   * Bounding box around this octree node. Depends only on index and level
   * of the octree node, not on the actual points inside!
   *
   * Root node inherit bounding box of the entire point cloud.
   *
   * @see PointCloudManifestFile.boundingBox
   */
  private readonly _boundingBox: Box3;

  /**
   * Derived from .boundingBox.
   *
   * @see OctreeGeometryNode#_boundingBox
   */
  private readonly _boundingSphere: Sphere;

  /**
   * Bounding box around points inside the octree node. DOES depend on the
   * actual points of the octree node, so it's available only after the node
   * data file is loaded and processed!
   *
   * @see PointCloudManifestFile.tightBoundingBox
   */
  private _tightBoundingBox: Box3;

  /**
   * The first global point index that is stored in the (geometry) index
   * buffer. The first point in the node will have this index, the second point
   * will have index + 1 and so on. Used for picking purposes.
   *
   * It's set only once in the lifetime of the object!
   */
  private _firstPointIndex: number;

  /**
   * IMPORTANT: Since we try to dispose of unused nodes to save RAM,
   * it can happen that even after the node's geometry is downloaded,
   * it will be disposed of, thus the geometry can be null again and must
   * be downloaded again.
   *
   * (Fortunately, the data should be in the browser cache so downloading again
   * should be a matter of a few ms)
   */
  private _geometry: BufferGeometry;

  /**
   * Callbacks called on node geometry disposal.
   */
  private _oneTimeDisposeHandlers: OctreeGeometryNodeDisposeHandler[] = [];

  //////////////////////////////////////////
  // LOAD INFO
  //////////////////////////////////////////

  /**
   * Indicates whether geometry data for the node has been downloaded and is
   * available.
   */
  private _loaded = false;

  /**
   * Indicates whether geometry data for the node is currently being
   * downloaded.
   */
  private _loading = false;

  /**
   * Callback executed after the node is loaded. It's being cleared after
   * the callback finishes execution.
   */
  private _afterNodeLoadCallback: Function;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (name: OctreeGeometryNode["_name"], octreeInfo: OctreeGeometryNode["_octreeInfo"], numPoints = 0)
  {
    //////////////////////////////////////////
    // NODE IDENTIFICATION
    //////////////////////////////////////////

    this._name = name;

    //////////////////////////////////////////
    // NODE INFO
    //////////////////////////////////////////

    // TODO rewire to exported functions at the bottom
    this._level = this._name.length - ROOT_NAME.length;
    this._isRoot = (this._level === 0);
    this._index = this._isRoot ? -1 : parseInt (this._name.substr(-1), 10);

    this._numPoints = numPoints;

    //////////////////////////////////////////
    // PARENT-CHILDREN RELATIONSHIP
    //////////////////////////////////////////

    this._octreeInfo = octreeInfo;

    octreeInfo.addNodeToListOfAllNodes (this, this._name);

    this._parent = this._isRoot ? null : octreeInfo.getOctreeNodeByName (this.getParentName());

    // link this node to its parent
    if (this._parent)
    {
      this._parent.addNodeAsChild (this, this._index);
    }

    //////////////////////////////////////////
    // GEOMETRY DATA
    //////////////////////////////////////////

    this._boundingBox = this._computeOctreeBoundingBox();
    this._boundingSphere = this._boundingBox.getBoundingSphere(new Sphere());
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getName()
  {
    return this._name;
  }

  getLevel()
  {
    return this._level;
  }

  isNodeRoot()
  {
    return this._isRoot;
  }

  getIndex()
  {
    return this._index;
  }

  getNumPoints()
  {
    return this._numPoints;
  }

  getOctreeInfo()
  {
    return this._octreeInfo;
  }

  getParent()
  {
    return this._parent;
  }

  // TODO rewire to exported function getOctreeNodeParentName at the bottom
  getParentName()
  {
    // e.g. "r032" -> we'll get "r03"
    return this._isRoot ? null : this._name.substring (0, this._name.length - 1);
  }

  getChildren()
  {
    return this._children;
  }

  /**
   * Returns whether the node has children.
   */
  hasChildren()
  {
    // IMPORTANT: we assume that once a node acquires a child, the child is
    // never removed (if this invariant wouldn't hold, then we would have to
    // do a more thorough check)
    // FIXME maybe just leave the check with children? Node being root doesn't guarantee it has children (although in 99,99% it should)
    return (this._isRoot || this._children.length > 0)
  }

  getBoundingBox()
  {
    return this._boundingBox;
  }

  getBoundingSphere()
  {
    return this._boundingSphere;
  }

  getTightBoundingBox()
  {
    return this._tightBoundingBox;
  }

  getFirstPointIndex()
  {
    return this._firstPointIndex;
  }

  setFirstPointIndex (firstPointIndex: OctreeGeometryNode["_firstPointIndex"])
  {
    this._firstPointIndex = firstPointIndex;
  }

  getGeometry()
  {
    return this._geometry;
  }

  isLoaded()
  {
    return this._loaded;
  }

  isLoading()
  {
    return this._loading;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Registers given node as a child of this node.
   *
   * nodeIndex:
   * @see OctreeGeometryNode#_index
   */
  addNodeAsChild (node: OctreeGeometryNode, nodeIndex: number)
  {
    this._children[nodeIndex] = node;
  }

  //////////////////////////////////////////////////////////////////////////////
  // OCTREE BOUNDING BOX COMPUTATION
  //////////////////////////////////////////////////////////////////////////////

  // TODO rewire to exported function computeOctreeBoundingBox at the bottom, i.e.
  // keep top of this function's logic (which deals with the fact whether node is root or not etc.) and
  // then call the computeOctreeBoundingBox
  /**
   * Computes axis-aligned bounding box around the (octree) node. It doesn't
   * depend on actual points inside the node!!! See the difference between
   * .boundingBox and .tightBoundingBox in PointCloudManifestFile, if you want to
   * know more.
   *
   * @see PointCloudManifestFile.boundingBox
   * @see PointCloudManifestFile.tightBoundingBox
   *
   * @returns   bounding box of this node
   */
  private _computeOctreeBoundingBox(): Box3
  {
    if (this._isRoot)
    {
      // root node "inherits" the bounding box of the whole point cloud
      return this._octreeInfo.getBoundingBox();
    }

    const parentBoundingBox = this._parent.getBoundingBox();

    // index of this node (0..7), denotes exact positioning of the node
    const childIndex = this._index;

    /////////////////////////////////////////////////////////
    // PREPARATION FOR COMPUTATION OF CHILD NODES POSITIONS
    /////////////////////////////////////////////////////////

    const min = parentBoundingBox.min.clone ();
    const max = parentBoundingBox.max.clone ();

    // half of the diagonal length, i.e. (max - min) / 2
    // (vector going from point min to point max)
    const boxDiagonalHalf = max.clone ().sub (min).multiplyScalar (0.5);

    // X, Y, Z axis vectors with half length
    const xHalfLength = new Vector3 (boxDiagonalHalf.x, 0, 0);
    const yHalfLength = new Vector3 (0, boxDiagonalHalf.y, 0);
    const zHalfLength = new Vector3 (0, 0, boxDiagonalHalf.z);

    // first, we compute position of the node with child index 0
    // the positions of other nodes will be derived from it (its easier this way)
    const childMin_node0 = min;
    const childMax_node0 = min.clone ().add (boxDiagonalHalf);

    // Child nodes "arrangement" (https://github.com/potree/potree/blob/master/docs/file_format.md)
    //
    //      3         7
    //      /--------/
    //     / |      /|
    //  2 /__|_____/6|
    //    | 1|_____|_| 5
    //    |  /     | /
    //    | /      |/
    //    |/_______/
    //    0        4
    //
    // *** Coordinate system ***
    //
    // How the docs says it is:
    //
    // +y
    // |   -z
    // |  /
    // | /
    // |/______ +x
    // o
    //
    //
    // Watch out. In the docs, it says that the z goes to -z direction, which
    // would be also the same as WebGl coordinate system, but it is evident
    // that when computing nodes 1, 3, 5, 7 we ADD z-value length, rather than
    // subtract it, so it is more likely +z???
    //
    // How it probably really is ???:
    //
    // +y
    // |   z
    // |  /
    // | /
    // |/______ +x
    // o
    //
    //
    // Maybe it doesn't matter if we add or subtract z-length, i.e. it
    // doesn't matter whether the z goes +z or -z in the picture, but what does
    // matter is that every computation involving this bounding box stuff uses
    // the same z direction as well.

    /////////////////////////////////////////////////////////
    // COMPUTING CHILD NODES POSITIONS
    /////////////////////////////////////////////////////////

    // Note: In case you forgot, there are 8 nodes in each octree node.
    //       Since we are in 3D, we have 2 "floors" above each other,
    //       each floor with 4 nodes.
    //
    //       The ASCII art is not exactly perfect, but I hope you get the idea:
    //       __________
    //      /   //   / |
    //     /___//___/  |
    //    /   //   /| /|
    //   /___//___/ |/ |
    //   |   ||   | /| /
    //   |___||___|/ |/
    //   |   ||   |  /
    //   |___||___| /
    //
    // With child nodes indices:
    //       __________
    //      /3  // 7 / |
    //     /___//___/ 7|
    //    / 2 // 6 /| /|
    //   /___//___/6|/5|
    //   | 2 || 6 | /| /
    //   |___||___|/ |/
    //   | 0 || 4 |4 /
    //   |___||___| /
    //

    let childMin;
    let childMax;

    // (see the picture if you do not understand why we are adding the vectors we add)
    switch (childIndex)
    {
      case 1:
      {
        // TODO why is it not -???
        childMin = childMin_node0.add (zHalfLength);
        childMax = childMax_node0.add (zHalfLength);
      }
        break;

      case 3:
      {
        childMin = childMin_node0.add (zHalfLength).add (yHalfLength);
        childMax = childMax_node0.add (zHalfLength).add (yHalfLength);
      }
        break;

      // no need to do anything
      case 0:
      {
        childMin = childMin_node0;
        childMax = childMax_node0;
      }
        break;

      case 2:
      {
        childMin = childMin_node0.add (yHalfLength);
        childMax = childMax_node0.add (yHalfLength);
      }
        break;


      case 5:
      {
        childMin = childMin_node0.add (zHalfLength).add (xHalfLength);
        childMax = childMax_node0.add (zHalfLength).add (xHalfLength);
      }
        break;

      case 7:
      {
        // (we can add diagonal)
        childMin = childMin_node0.add (boxDiagonalHalf);
        childMax = childMax_node0.add (boxDiagonalHalf);
      }
        break;

      case 4:
      {
        childMin = childMin_node0.add (xHalfLength);
        childMax = childMax_node0.add (xHalfLength);
      }
        break;

      case 6:
      {
        childMin = childMin_node0.add (xHalfLength).add (yHalfLength);
        childMax = childMax_node0.add (xHalfLength).add (yHalfLength);
      }
        break;
    }

    return new Box3 (childMin, childMax);
  }

  //////////////////////////////////////////////////////////////////////////////
  // NODE LOADING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves full URL to the file of this node where points are stored.
   *
   * @returns e.g. "../pointclouds/development/pointcloud_data/data/r/07123/45671/r0712345671213"
   */
  getURL ()
  {
    const url = this._octreeInfo.getPointCloudInfo().modelInfo.pointcloudDir +
      this._octreeInfo.getPointCloudInfo().pointCloudOctreeNodesDirectoryName +
      this._getHierarchyPath () +
      this._name;

    return url;

    // Note - example:
    // node with name        "r0712345671213"
    // its hierarchy path is "r/07123/45671"
    // ... that means that the node file is stored inside the "r/07123/45671" folder,
    // i.e. supposing that octree directory (where all data is stored) is "data",
    // and the file format of point cloud is binary,
    // the file of this node is stored like "data/r/07123/45671/r0712345671213.bin",
    // The result url returned would be something
    // like "../pointclouds/development/pointcloud_data/data/r/07123/45671/r0712345671213.bin",
    // or "http://www.something.com/somethingother/data/r/07123/45671/r0712345671213.bin" etc.

    // Note: If there are less than like 5 levels of octree (generally less than .hierarchyStepSize),
    // then there are no hierarchy directories, i.e. all names are short,
    // like "r0712", and all node files are in the same directory ("data/r/")
  }

  /**
   * Constructs file path to the hierarchy file where hierarchy info for the
   * current node and several levels of its children is stored.
   *
   * Example:
   * For node with name "r0712345671213", this method will return "r/07123/45671/".
   *
   * @returns filepath to the hierarchy file (e.g. "r/07123/45671/")
   */
  private _getHierarchyPath ()
  {
    const hierarchyStepSize = this._octreeInfo.getHierarchyStepSize();

    // e.g. from "r0712345671213" we get "0712345671213"
    const indices = this._name.substring (1);

    // Now, we need to construct string that will represent directory structure.
    // We do that by inserting "/" every hierarchyStepSize-th character
    // (so, if step size is e.g. 5, we insert "/" after each 5 characters)
    // into the node name

    //   Example (suppose that step size = 5):
    //   name          = "r0712345671213"
    //   indices       = "0712345671213"
    //   result string = "07123/45671"

    // As you can see, the 213 has been omitted. That's because size was 5.
    // Hierarchy for the 213 part is inside the 45671 subdirectory

    let path = "";

    // Continuing with our example:
    // 0712345671213, whose length is 13, and step size 5
    // we would get floor (13 / 5) = floor (2.6) = 2, meaning we will be inserting 2 "/" in total
    const numParts = Math.floor (indices.length / hierarchyStepSize);
    for (let i = 0; i < numParts; i++)
    {
      path += indices.substr (i * hierarchyStepSize, hierarchyStepSize) + "/";
    }

    return (BASE_NODE_DIRECTORY + path);
  }

  /**
   * Downloads geometry data for this node.
   */
  load (afterNodeLoadCallback?: Function)
  {
    // node is already being loaded, or we are loading too much nodes at
    // the same time -> don't load
    if (this._loading || (this._octreeInfo.getNumNodesLoading() > MAX_SIMULTANEOUSLY_LOADING_NODES))
    {
      return;
    }

    this._loading = true;

    this._octreeInfo.incrementNumNodesLoading();

    this._afterNodeLoadCallback = afterNodeLoadCallback;

    // One hierarchy file contains hierarchy for several Octree levels, so we
    // have to check if we actually shall download new hierarchy file yet or
    // not (we download each hierarchyStepSize-th level)
    // (obviously, we try to load hierarchy only if node has some children;
    // if it hasn't, then there is no hierarchy file, since there is nothing
    // under this node)
    if (this.hasChildren() && ((this._level % this._octreeInfo.getHierarchyStepSize()) === 0))
    {
      this._loadHierachyAndPoints ();
    }
    // hierarchy info known, we can skip to loading points
    else
    {
      this._loadPoints ();
    }
  }

  /**
   * Executes downloading of the node's point data (after download, it is
   * processed and then it can be displayed).
   */
  private _loadPoints ()
  {
    this._octreeInfo.getNodeLoader().downloadNodeFromServer (this);
  }

  /**
   * Loads hierarchy info for the current node (= this) and its children.
   * After the hierarchy info is known, we (can) load points for the current
   * node as well.
   */
  private async _loadHierachyAndPoints ()
  {
    const hierarchyDirectoryPath = this._octreeInfo.getPointCloudInfo().modelInfo.pointcloudDir +
      this._octreeInfo.getPointCloudInfo().pointCloudOctreeNodesDirectoryName +
      this._getHierarchyPath ();

    const hierarchyFileName = this._name + HIERARCHY_FILES_EXTENSION;
    const hieararchyFilePath = hierarchyDirectoryPath + hierarchyFileName;

    let hierarchyFile;
    try
    {
      hierarchyFile = await downloadFile (hieararchyFilePath, FileDownloadDataTypes.BINARY);
      console.log("hierarchyFile: ", hierarchyFile, hieararchyFilePath);

    }
    catch (err)
    {
      console.error("Hierarchy file at " + hieararchyFilePath + " couldn't have been downloaded.", err);
      throw new Error (err);
    }

    this._processHierarchyFileAndLoadPoints (hierarchyFile);
  }

  /**
   * Parses the downloaded hierarchy file and starts downloading data for this
   * node.
   */
  private _processHierarchyFileAndLoadPoints (hierarchyFile: ArrayBuffer)
  {
    this._processHierarchy (hierarchyFile);
    this._loadPoints ();
  }

  /**
   * Processes downloaded data which contain info about octree node hierarchy.
   */
  private _processHierarchy (bufferWithHierarchyData: ArrayBuffer)
  {

    if (!bufferWithHierarchyData)
    {
      console.trace();
      throw new Error("shhhit");
    }
    const view = new DataView (bufferWithHierarchyData);

    ///////////////////////////////////////////////////////
    // PROCESSING HIERARCHY INFO OF THIS NODE
    ///////////////////////////////////////////////////////

    // 1st byte = mask of children, e.g. 00000101 means the node has children r1 and r2
    // note: the value is represented as a decadic number, i.e. 6 for the mask 00000110 (2^1 + 2^2 = 6)
    const childrenMask = view.getUint8 (0);

    // 2-5th byte = number of points
    const numPoints = view.getUint32 (1, true);

    // update
    this._numPoints = numPoints;

    // Note: Watch out - it's an Array, so basically a Stack. To remove and
    //       get the front element, we have to call .shift().
    /**
     * Queue for Breadth-First Search.
     */
    const queueNodesToParse: NodeHierarchy[] = [];

    // root (start) of BFS is this node
    queueNodesToParse.push (
      {
        childrenMask: childrenMask,
        numPoints: numPoints,
        name: this._name,
      });

    /**
     * This is actually the result of BFS traversal of the hierarchy.
     */
    const nodesWithParsedHierarchy: NodeHierarchy[] = [];

    ///////////////////////////////////////////////////////
    // BREADTH-FIRST TRAVERSAL
    ///////////////////////////////////////////////////////

    const ONE_RECORD_BYTE_LENGTH = 5;

    let offset = ONE_RECORD_BYTE_LENGTH;
    while (queueNodesToParse.length > 0)
    {
      const curNode = queueNodesToParse.shift ();

      // Note:
      // values of "i" and "mask" appearing in the FOR cycle:
      // i = 0: mask = 1 (00000001)
      // i = 1: mask = 2 (00000010) ... also take note of the fact that mask value is always 2^i
      // i = 2: mask = 4 (00000100)
      // ...
      // i = 7: mask = 128 (10000000)
      for (let i = 0, mask = 1; i < 8; i++, mask = mask << 1) // alternatively: mask = mask * 2
      {
        // Example for explaining the next if condition with bit &:
        // current node children mask: 0100101 (same for the entire FOR cycle)
        //                       mask: 0000100 (i.e. i = 2, third iteration, mask = 4)
        //                             &&&&&&&
        //                             0000100 (value of result mask = 4; it will differ from 0 only if current node has i-th children)

        // the current node has i-th children
        if ((curNode.childrenMask & mask) !== 0)
        {
          const childName = curNode.name + i;

          const childChildrenMask = view.getUint8 (offset);
          const childNumPoints = view.getUint32 (offset + 1, true);

          const childInfo: NodeHierarchy =
            {
              childrenMask: childChildrenMask,
              numPoints: childNumPoints,
              name: childName,
            };

          // add i-th children node to the queue (we need to inspect descendants of children)
          queueNodesToParse.push (childInfo);

          // add to the list of processed nodes as well
          nodesWithParsedHierarchy.push (childInfo);

          // move "pointer" for reading in the hierarchy file further
          offset += ONE_RECORD_BYTE_LENGTH;
        }
      }

      // Because the hierarchy file only contains masks for inner nodes, we can
      // stop processing the hierarchy file when we reach the file size,
      // because now there are only leaves left in the queue (being leaves, they
      // all have children mask 00000000).
      // (we don't need to do the break, since the FOR cycle doesn't do anything
      // when a leaf is being processed, but we save time by breaking now)
      if (offset === bufferWithHierarchyData.byteLength)
      {
        break;
      }

    }

    ///////////////////////////////////////////////////////
    // CREATING OCTREE NODES FOR THE NODES OF HIERARCHY
    ///////////////////////////////////////////////////////

    this._octreeInfo.addOctreeNode (this, this._name);

    for (let nodeInfo of nodesWithParsedHierarchy)
    {
      // note: yeah, we really create a new object and don't save it anywhere,
      //       since that is handled in the constructor
      new OctreeGeometryNode (nodeInfo.name, this._octreeInfo, nodeInfo.numPoints);
    }
  }

  /**
   * Called when the node is finished loading.
   */
  private _onNodeLoaded()
  {
    this._loaded = true;
    this._loading = false;

    this._octreeInfo.decrementNumNodesLoading();

    if (this._afterNodeLoadCallback)
    {
      this._afterNodeLoadCallback (this);

      this._afterNodeLoadCallback = null;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // CREATING THREE.JS GEOMETRY FROM PROCESSED NODE DATA FILE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * It creates a geometry for the node and initializes attributes in it.
   * After receiving buffers for each attribute, this function is all what
   * is needed to be called in order for node to be created.
   *
   * @param   processedBuffersData  object which holds reference to the raw buffer data (e.g. positions) and to the type of that data (point attribute)
   * @returns                       THREE.js geometry representing the node with obtained data
   */
  private _createGeometryFromProcessedBuffersData (processedBuffersData: ProcessedBuffersData): BufferGeometry
  {
    const nodeGeometry = new BufferGeometry ();

    Object.values (processedBuffersData).forEach ((processedBufferDataInfo: ProcessedBufferDataInfo) =>
    {
      const bufferData = processedBufferDataInfo.buffer;

      const curAttribute = processedBufferDataInfo.pointAttributeDefinition;
      const curAttributeBufferName = curAttribute.bufferToUse.threeJsBufferName;

      const curAttributeType = DataTypesToNativesMapping[curAttribute.type.typeName];

      // kill the old version of attribute if present (case of attributes like "position" etc.)
      nodeGeometry.removeAttribute (curAttributeBufferName);

      nodeGeometry.addAttribute
                  (
                    curAttributeBufferName,
                    new BufferAttribute
                    (
                      new curAttributeType (bufferData),
                      curAttribute.itemSize,
                      curAttribute.normalize
                    )
                  );

      (nodeGeometry.attributes[curAttributeBufferName] as BufferAttribute).needsUpdate = true;
    });

    // TODO Why don't we assign tight bounding box?
    // assign the bounding box of octree node also to the geometry
    nodeGeometry.boundingBox = this._boundingBox;
    nodeGeometry.boundingSphere = this._boundingBox.getBoundingSphere (new Sphere());

    return nodeGeometry;
  }

  /**
   * Creates and assigns new THREE.js geometry object which contains points
   * whose data are stored in the given buffer.
   */
  createGeometry (processedBuffersData: ProcessedBuffersData, tightBoundingBox: Box3, numPoints: number)
  {
    this._geometry = this._createGeometryFromProcessedBuffersData (processedBuffersData);

    // There was a bug in potree - sometimes, node never get its number of points
    // assigned. I think it happens when a node is last in the hierarchy step
    // and doesn't have any children (i.e. its children mask is 0, see
    // the ._processHierarchy() method), but I'm not sure. Anyway, this makes
    // it sure that if that was the case, the node gets its number of points
    // correctly updated. It should probably work also without the if guard,
    // since if the info about number of points was known, it should have been
    // correct, but just to be safe.
    if (this._numPoints === 0)
    {
      this._numPoints = numPoints;
    }

    // TODO We don't need to compute tight bounding box in the node data file
    //      processing if the node was loaded in the past, since we will still
    //      have it stored in this variable.
    this._tightBoundingBox = tightBoundingBox;

    this._onNodeLoaded();
  }

  //////////////////////////////////////////////////////////////////////////////
  // MEMORY DE-ALLOCATION
  //////////////////////////////////////////////////////////////////////////////

  addOneTimeDisposeHandler (disposeHandler: OctreeGeometryNodeDisposeHandler)
  {
    this._oneTimeDisposeHandlers.push (disposeHandler);
  }

  /**
   * Tries to free the memory by disposing of the Three.js' BufferGeometry
   * instances that hold data of this node's points. With this, we hope that
   * JavaScript's Garbage Collector frees the memory occupied by the ".geometry".
   *
   * Just to be sure - summary:
   * We don't try to garbage collect this, i.e. instance of OctreeGeometryNode.
   * We try to garbage collect instance of BufferGeometry, since that
   * occupies A LOT of space.
   *
   * Also, it's important that OctreeRenderingNode
   * that was holding the geometry will be removed from scene graph (it cannot
   * render anything now); this is achieved by registering dispose handler
   * using the .addOneTimeDisposeHandler() from PointCloud.updateVisibility()
   *
   * @see OctreeGeometryNode#addOneTimeDisposeHandler
   * @see PointCloud#updateVisibility
   */
  dispose ()
  {
    if (this._geometry)
    {
      this._geometry.dispose ();
      this._geometry = null;

      // since we have no longer access to the the geometry data, we mark
      // the node as not loaded
      this._loaded = false;

      this._oneTimeDisposeHandlers.forEach (disposeHandler => disposeHandler());

      this._oneTimeDisposeHandlers = [];
    }
  }
}

export function getOctreeNodeLevel (nodeName: string, rootNodeName: string = ROOT_NAME)
{
  return (nodeName.length - rootNodeName.length);
}

export function isOctreeNodeRoot (nodeName: string, octreeNodeLevel: number = getOctreeNodeLevel (nodeName))
{
  return (octreeNodeLevel === 0);
}

export function getOctreeNodeIndex (nodeName: string, isNodeRoot: boolean = isOctreeNodeRoot (nodeName))
{
  return isNodeRoot ? -1 : parseInt (nodeName.substr(-1), 10);
}

export function getOctreeNodeParentName (nodeName: string, isRoot: boolean = isOctreeNodeRoot (nodeName))
{
  // e.g. "r032" -> we'll get "r03"
  return isRoot ? null : nodeName.substring (0, nodeName.length - 1);
}

/**
 * Computes axis-aligned bounding box around the (octree) node. It doesn't
 * depend on actual points inside the node!!! See the difference between
 * .boundingBox and .tightBoundingBox in PointCloudManifestFile, if you want to
 * know more.
 *
 * @see PointCloudManifestFile.boundingBox
 * @see PointCloudManifestFile.tightBoundingBox
 *
 * @returns   bounding box of this node
 */

/**
 * Computes axis-aligned bounding box around the (octree) node. It doesn't
 * depend on actual points inside the node!!! See the difference between
 * .boundingBox and .tightBoundingBox in PointCloudManifestFile, if you want to
 * know more.
 *
 * @param   parentBoundingBox   bounding box of the node's parent (by the way, root node "inherits" the bounding box of the whole point cloud)
 * @param   childIndex          aka node index, index of this node (0..7), denotes exact positioning of the node
 *
 * @returns bounding box of this node
 */
export function computeOctreeBoundingBox (parentBoundingBox: Box3, childIndex: number): Box3
{
  /////////////////////////////////////////////////////////
  // PREPARATION FOR COMPUTATION OF CHILD NODES POSITIONS
  /////////////////////////////////////////////////////////

  const min = parentBoundingBox.min.clone ();
  const max = parentBoundingBox.max.clone ();

  // half of the diagonal length, i.e. (max - min) / 2
  // (vector going from point min to point max)
  const boxDiagonalHalf = max.clone ().sub (min).multiplyScalar (0.5);

  // X, Y, Z axis vectors with half length
  const xHalfLength = new Vector3 (boxDiagonalHalf.x, 0, 0);
  const yHalfLength = new Vector3 (0, boxDiagonalHalf.y, 0);
  const zHalfLength = new Vector3 (0, 0, boxDiagonalHalf.z);

  // first, we compute position of the node with child index 0
  // the positions of other nodes will be derived from it (its easier this way)
  const childMin_node0 = min;
  const childMax_node0 = min.clone ().add (boxDiagonalHalf);

  // Child nodes "arrangement" (https://github.com/potree/potree/blob/master/docs/file_format.md)
  //
  //      3         7
  //      /--------/
  //     / |      /|
  //  2 /__|_____/6|
  //    | 1|_____|_| 5
  //    |  /     | /
  //    | /      |/
  //    |/_______/
  //    0        4
  //
  // *** Coordinate system ***
  //
  // How the docs says it is:
  //
  // +y
  // |   -z
  // |  /
  // | /
  // |/______ +x
  // o
  //
  //
  // Watch out. In the docs, it says that the z goes to -z direction, which
  // would be also the same as WebGl coordinate system, but it is evident
  // that when computing nodes 1, 3, 5, 7 we ADD z-value length, rather than
  // subtract it, so it is more likely +z???
  //
  // How it probably really is ???:
  //
  // +y
  // |   z
  // |  /
  // | /
  // |/______ +x
  // o
  //
  //
  // Maybe it doesn't matter if we add or subtract z-length, i.e. it
  // doesn't matter whether the z goes +z or -z in the picture, but what does
  // matter is that every computation involving this bounding box stuff uses
  // the same z direction as well.

  /////////////////////////////////////////////////////////
  // COMPUTING CHILD NODES POSITIONS
  /////////////////////////////////////////////////////////

  // Note: In case you forgot, there are 8 nodes in each octree node.
  //       Since we are in 3D, we have 2 "floors" above each other,
  //       each floor with 4 nodes.
  //
  //       The ASCII art is not exactly perfect, but I hope you get the idea:
  //       __________
  //      /   //   / |
  //     /___//___/  |
  //    /   //   /| /|
  //   /___//___/ |/ |
  //   |   ||   | /| /
  //   |___||___|/ |/
  //   |   ||   |  /
  //   |___||___| /
  //
  // With child nodes indices:
  //       __________
  //      /3  // 7 / |
  //     /___//___/ 7|
  //    / 2 // 6 /| /|
  //   /___//___/6|/5|
  //   | 2 || 6 | /| /
  //   |___||___|/ |/
  //   | 0 || 4 |4 /
  //   |___||___| /
  //

  let childMin;
  let childMax;

  // (see the picture if you do not understand why we are adding the vectors we add)
  switch (childIndex)
  {
    case 1:
    {
      // TODO why is it not -???
      childMin = childMin_node0.add (zHalfLength);
      childMax = childMax_node0.add (zHalfLength);
    }
      break;

    case 3:
    {
      childMin = childMin_node0.add (zHalfLength).add (yHalfLength);
      childMax = childMax_node0.add (zHalfLength).add (yHalfLength);
    }
      break;

    // no need to do anything
    case 0:
    {
      childMin = childMin_node0;
      childMax = childMax_node0;
    }
      break;

    case 2:
    {
      childMin = childMin_node0.add (yHalfLength);
      childMax = childMax_node0.add (yHalfLength);
    }
      break;


    case 5:
    {
      childMin = childMin_node0.add (zHalfLength).add (xHalfLength);
      childMax = childMax_node0.add (zHalfLength).add (xHalfLength);
    }
      break;

    case 7:
    {
      // (we can add diagonal)
      childMin = childMin_node0.add (boxDiagonalHalf);
      childMax = childMax_node0.add (boxDiagonalHalf);
    }
      break;

    case 4:
    {
      childMin = childMin_node0.add (xHalfLength);
      childMax = childMax_node0.add (xHalfLength);
    }
      break;

    case 6:
    {
      childMin = childMin_node0.add (xHalfLength).add (yHalfLength);
      childMax = childMax_node0.add (xHalfLength).add (yHalfLength);
    }
      break;
  }

  return new Box3 (childMin, childMax);
}

////////////////////////////////////////////////////////////////////////////////

export {OctreeGeometryNode};
