import {
  BufferGeometry,
  BufferAttribute,
  Sphere,
  Vector3,
  Box3,
  EventDispatcher,
} from "three";
import {NetFileLoader} from "../net/NetFileLoader.js";
import {DataTypesToNativesMapping} from "../workers/DataTypesToNativesMapping.js";
import {PointCloudDataLoadSettings} from "../loader/NodeLoader";
import {PointCloudGeneralSettings} from "../app/PointCloudGeneralSettings";

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains several types of info (and associated methods) about an octree node:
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
 *
 * @mixes {EventDispatcher}
 */
class OctreeGeometryNode
{
  /**
   *
   * @param {string}                name                identificator of the node, e.g. "r071", the numbers denote octree levels
   * @param {OctreeGeometryInfo}    octreeGeometryInfo
   * @param {number}                [numPoints]
   */
  constructor (name, octreeGeometryInfo, numPoints)
  {
    //////////////////////////////////////////
    // NODE IDENTIFICATION
    //////////////////////////////////////////

    /**
     * Unique ID of the node.
     *
     * @type {number}
     */
    this.id = OctreeGeometryNode.IDCount++;

    // e.g. "r032"
    /**
     * Name of the file with the octree node.
     *
     * @type {string}
     */
    this.name = name;

    //////////////////////////////////////////
    // NODE INFO
    //////////////////////////////////////////

    // e.g. "r032" -> 3, it's the count of characters in the name minus the "r"
    /**
     * At which level of Octree this node lies. Inferred from node's name.
     *
     * @type {number}
     */
    this.level = this.name.length - PointCloudDataLoadSettings.ROOT_NAME.length;

    /**
     *
     * @type {boolean}
     */
    this.isRoot = (this.level === 0);

    // e.g. "r032" -> we will get 2
    /**
     * Index is the last number appearing in the filename, e.g. "r074" => index 4.
     * Since an octree is used, index ranges from 0 to 7.
     *
     * @type {number}
     */
    this.index = this.isRoot ? -1 : parseInt (this.name.substr(-1), 10);

    /**
     * Number of points inside this node.
     *
     * @type {number}
     */
    this.numPoints = numPoints || 0;

    //////////////////////////////////////////
    // PARENT-CHILDREN RELATIONSHIP
    //////////////////////////////////////////

    /**
     * Reference to the OctreeGeometryInfo instance.
     * Same for all OctreeGeometryNode instances of a point cloud.
     *
     * @type {OctreeGeometryInfo}
     */
    this.octreeGeometryInfo = octreeGeometryInfo;

    // save into list of all octree nodes
    this.octreeGeometryInfo.nodes[this.name] = this;

    // e.g. "r032" -> we will get "r03"
    const parentName = this.isRoot ? null : this.name.substring (0, this.name.length - 1);

    /**
     * Reference to the parent node of this node. All OctreeGeometryNode
     * instances in .children has it set to this node.
     *
     * @type {OctreeGeometryNode}
     */
    this.parent = this.isRoot ? null : this.octreeGeometryInfo.nodes[parentName];

    // link this node to its parent
    if (this.parent)
    {
      this.parent.children[this.index] = this;
    }

    /**
     * References to 8 children of the octree node (indexed from 0 to 7).
     *
     * @type {OctreeGeometryNode[]}
     */
    this.children = [];

    //////////////////////////////////////////
    // GEOMETRY DATA
    //////////////////////////////////////////

    /**
     *
     * @type {Box3}
     */
    this.boundingBox = this.isRoot ? this.octreeGeometryInfo.boundingBox
                                   : OctreeGeometryNode.createChildAABB (this.parent.boundingBox, this.index);
    // (root node inherits bounding box of the entire pointcloud)

    /**
     *
     * @type {Sphere}
     */
    this.boundingSphere = this.boundingBox.getBoundingSphere(new Sphere());

    /**
     * The first global point index that is stored in the (geometry) index
     * buffer. Used for picking purposes.
     *
     * @type {number}
     */
    this.firstPointIndex = null;

    /**
     * IMPORTANT: Since we try to dispose of unused nodes to save RAM,
     * it can happen that even after the node's geometry is downloaded,
     * it will be disposed of, thus the geometry can be null again and must
     * be downloaded again.
     *
     * (Fortunately, the data should be in the browser cache so downloading again
     * should be a matter of a few ms)
     *
     * @type {?BufferGeometry}
     */
    this.geometry = null;

    /**
     * Callbacks called on node geometry disposal.
     *
     * @type {function[]}
     */
    this.oneTimeDisposeHandlers = [];

    //////////////////////////////////////////
    // LOAD INFO
    //////////////////////////////////////////

    /**
     * Indicates whether geometry data for the node has been downloaded and is
     * available.
     *
     * @type {boolean}
     */
    this.loaded = false;

    /**
     * Indciates whether geometry data for the node is currently being
     * downloaded.
     *
     * @type {boolean}
     */
    this.loading = false;

    /**
     * Callback executed after the node is loaded. It's being cleared after
     * the callback finishes execution.
     *
     * @type {Function}
     */
    this._afterNodeLoadCallback = null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // GETTERS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns whether the node has children.
   *
   * @returns {boolean}
   */
  get hasChildren()
  {
    // IMPORTANT: we assume that once a node acquires a child, the child is
    // never removed (if this invariant wouldn't hold, then we would have to
    // do a more thorough check)
    return (this.isRoot || this.children.length > 0)
  }

  //////////////////////////////////////////////////////////////////////////////
  // NODE LOADING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves full URL to the file of this node where points are stored.
   *
   * @returns {string}    e.g. "../pointclouds/development/pointcloud_data/data/r/07123/45671/r0712345671213"
   */
  getURL ()
  {
    const url = PointCloudGeneralSettings.pointCloudPath +
      this.octreeGeometryInfo.pointCloudInfo.pointCloudOctreeNodesDirectoryName +
      this.getHierarchyPath () +
      this.name;

    return url;

    // Note - example:
    // node with name        "r0712345671213"
    // its hierarchy path is "r/07123/45671"
    // ... that means that the node file is stored inside the "r/07123/45671" folder,
    // i.e. supossing that octree directory (where all data is stored) is "data"
    // and the file format of point cloud is binary,
    // the file of this node is stored like "data/r/07123/45671/r0712345671213.bin"
    // The result url returned would be something
    // like "../pointclouds/development/pointcloud_data/data/r/07123/45671/r0712345671213.bin",
    // or "http://www.something.com/somethingother/data/r/07123/45671/r0712345671213.bin" etc.

    // Note: If there are less than 5 levels of Octree, than there are no
    //       hierarchy directories, i.e. all names are short,
    //       like "r0712", and all node files are in the same directory ("data/r/")
  }

  /**
   * Constructs filepath to the hierarchy file where hierarchy info for the
   * current node and several levels of its children is stored.
   *
   * Example:
   * For node with name "r0712345671213", this method will return "r/07123/45671/".
   *
   * @returns {string}      filepath to the hierarchy file (e.g. "r/07123/45671/")
   */
  getHierarchyPath ()
  {
    const hierarchyStepSize = this.octreeGeometryInfo.hierarchyStepSize;

    // e.g. from "r0712345671213" we get "0712345671213"
    const indices = this.name.substring (1);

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

    // (note: no need to call StringUtils.ensureCorrectDirectoryFilepathFormat(),
    // since the returned string always ends with "/" - check the code if you don't believe :)
    return (PointCloudDataLoadSettings.BASE_NODE_DIRECTORY + path);
  }

  /**
   * Downloads geometry data for this node.
   *
   * @param {Function} [afterNodeLoadCallback]
   */
  load (afterNodeLoadCallback)
  {
    // node is already being loaded, or we are loading too much nodes at
    // the same time -> don't load
    if (this.loading || (this.octreeGeometryInfo.numNodesLoading > PointCloudDataLoadSettings.MAX_SIMULTANEOUSLY_LOADING_NODES))
    {
      return;
    }

    this.loading = true;

    this.octreeGeometryInfo.numNodesLoading++;

    this._afterNodeLoadCallback = afterNodeLoadCallback;

    // One hierarchy file contains hierarchy for several Octree levels, so we
    // have to check if we actually shall download new hierarchy file yet or
    // not (we download each hierarchyStepSize-th level)
    // (obviously, we try to load hierarchy only if node has some children;
    // if it hasn't, then there is no hierarchy file, since there is nothing
    // under this node)
    if (this.hasChildren && ((this.level % this.octreeGeometryInfo.hierarchyStepSize) === 0))
    {
      this.loadHierachyAndPoints ();
    }
    // hierarchy info known, we can skip to loading points
    else
    {
      this.loadPoints ();
    }
  }

  /**
   * Executes downloading of the node's point data (after download, it is
   * processed and then it can be displayed).
   */
  loadPoints ()
  {
    this.octreeGeometryInfo.nodeLoader.downloadNodeFromServer (this);
  }

  /**
   * Loads hierarchy info for the current node (= this) and its children.
   * After the hierarchy info is known, we (can) load points for the current
   * node as well.
   */
  async loadHierachyAndPoints ()
  {
    const hierarchyDirectoryPath = PointCloudGeneralSettings.pointCloudPath +
      this.octreeGeometryInfo.pointCloudInfo.pointCloudOctreeNodesDirectoryName +
      this.getHierarchyPath ();

    const hierarchyFileName = this.name + PointCloudDataLoadSettings.HIERARCHY_FILES_EXTENSION;
    const hieararchyFilePath = hierarchyDirectoryPath + hierarchyFileName;

    let hierarchyFile;
    try
    {
      hierarchyFile = await NetFileLoader.downloadFile (hieararchyFilePath, "binary");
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
   *
   * @param   {ArrayBuffer} hierarchyFile
   * @private
   */
  _processHierarchyFileAndLoadPoints (hierarchyFile)
  {
    this._processHierarchy (hierarchyFile);
    this.loadPoints ();
  }

  /**
   * Processes downloaded data which contain info about octree node hierarchy.
   *
   * @param   {ArrayBuffer} bufferWithHierarchyData   buffer with hierarchy data
   * @private
   */
  _processHierarchy (bufferWithHierarchyData)
  {
    /**
     *
     * @typedef   {Object}    NodeHierarchy
     * @property  {number}    childrenMask    decadic number representing a bit mask of node's children
     * @property  {number}    numPoints       number of points inside the node
     * @property  {string}    name            name of the node (e.g. "r071")
     */

    /**
     * @type {DataView}
     */
    const view = new DataView (bufferWithHierarchyData);

    ///////////////////////////////////////////////////////
    // PROCESSING HIERARCHY INFO OF THIS NODE
    ///////////////////////////////////////////////////////

    // 1st byte = mask of children, e.g. 00000101 means the node has children r1 and r2
    // note: the value is represented as a decadic number, i.e. 6 for the mask 00000110 (2^1 + 2^2 = 6)
    const childrenMask = view.getUint8 (0);

    // 2-5th byte = number of points
    const numPoints = view.getUint32 (1, true);

    this.numPoints = numPoints;

    // Note: Watch out - it's an Array, so basically a Stack. To remove and
    //       get the front element, we have to call .shift().
    /**
     * Queue for Breadth-First Search.
     *
     * @type {NodeHierarchy[]}
     */
    const queueNodesToParse = [];

    // root (start) of BFS is this node
    queueNodesToParse.push (
      {
        childrenMask: childrenMask,
        numPoints: numPoints,
        name: this.name,
      });

    /**
     * This is actually the result of BFS traversal of the hierarchy.
     *
     * @type {NodeHierarchy[]}
     */
    const nodesWithParsedHierarchy = [];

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

          const childInfo =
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

    this.octreeGeometryInfo.nodes[this.name] = this;

    for (let nodeInfo of nodesWithParsedHierarchy)
    {
      // note: yeah, we really create a new object and don't save it anywhere,
      //       since that is handled in the constructor
      new OctreeGeometryNode (nodeInfo.name, this.octreeGeometryInfo, nodeInfo.numPoints);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  //
  //////////////////////////////////////////////////////////////////////////////

  /**
   * It creates a geometry for the node and initializes attributes in it.
   * After receiving buffers for each attribute, this function is all what
   * is needed to be called in order for node to be created.
   *
   * @param   {ProcessedBufferDataInfo}   newSeparateBuffersDataFromNode    object which holds reference to the raw buffer data (e.g. positions) and to the type of that data (point attribute)
   * @private
   * @returns {BufferGeometry}            THREE.js geometry representing the node with obtained data
   */
  _createGeometryForNode (newSeparateBuffersDataFromNode)
  {
    const nodeGeometry = new BufferGeometry ();

    for (let processedBufferDataInfo of Object.values (newSeparateBuffersDataFromNode))
    {
      const bufferData = processedBufferDataInfo.buffer;

      const curAttribute = processedBufferDataInfo.attribute;
      const curAttributeBufferName = curAttribute.bufferName._enumName;

      //const curAttributeType = CustomView.mappingToTypedArrays[curAttribute.type._enumName];

      const curAttributeType = DataTypesToNativesMapping[curAttribute.type._enumName];

      // kill the old version of attribute if present (case of attributes like "position" etc.)
      nodeGeometry.removeAttribute (curAttributeBufferName);

      //nodeGeometry.addAttribute (currentAttributeBufferName, new THREE.BufferAttribute (new Float32Array (bufferData), currentAttributeItemSizeFloats));
      // TODO isn't it kind of redundant to create a view for the buffer?
      //    We have probably created such view earlier. But maybe it's better this way,
      //    to pass ArrayBuffers into the function signatures rather than
      //    copying Float32Array|Float64Array|etc. long list of possible type of buffer view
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

      nodeGeometry.attributes[curAttributeBufferName].needsUpdate = true;
    }

    return nodeGeometry;
  }

  /**
   * Creates and assigns new THREE.js Geometry object which contains points
   * whose data are stored in given buffer.
   *
   * @param {ProcessedBufferDataInfo} newSeparateBuffersDataFromNode
   * @param {Box3}                    tightBoundingBox
   */
  createGeometry (newSeparateBuffersDataFromNode, tightBoundingBox)
  {
    this.geometry = this._createGeometryForNode (newSeparateBuffersDataFromNode);

    this.tightBoundingBox = tightBoundingBox;

    this.geometry.boundingBox = this.boundingBox;

    // TODO maybe we will have to add dummy normal attribute for LAZ files?

    // this was important when we were experimenting with big buffer,
    // since frustum culling fucked everything up, cause it culls using sphere...
    // but it cannot compute it if the data are not nicely in separate buffers
    // now it's probably not vital, but it's a good practice nevertheless
    this.geometry.boundingSphere = this.boundingBox.getBoundingSphere (new Sphere());

    this._onNodeLoaded();
  }

  _onNodeLoaded()
  {
    this.loaded = true;

    this.loading = false;

    this.octreeGeometryInfo.numNodesLoading--;

    if (this._afterNodeLoadCallback)
    {
      this._afterNodeLoadCallback (this);

      this._afterNodeLoadCallback = null;
    }

    // TODO HERE

    this.dispatchEvent(
      {
        type: "ev_nodeLoaded",
        
      });
  }

  //////////////////////////////////////////////////////////////////////////////
  // MEMORY DEALLOCATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Tries to free the memory by disposing of the Three.js' BufferGeometry
   * instances that hold data of this node's points. With this, we hope that
   * JavaScript's Garbage Collector frees the memory occupied by the ".geometry".
   *
   * Just to be sure - summary:
   * We don't try to garbage collect this, i.e. instance of OctreeGeometryNode.
   * We try to garbage collect instance of BufferGeometry, since that
   * occupies A LOT of space.
   */
  dispose ()
  {
    if (this.geometry)
    {
      this.geometry.dispose ();
      this.geometry = null;

      // since we have no longer access to the the geometry data, we mark
      // the node as not loaded
      this.loaded = false;

      //window.dbg_nodesDisposed++;
      //console.log("node disposed of cnt: ", window.dbg_nodesDisposed);

      for (let disposeHandler of this.oneTimeDisposeHandlers)
      {
        disposeHandler();
      }

      this.oneTimeDisposeHandlers = [];
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Computes bounding box around the node.
   *
   * @param   {Box3}    parentBoundingBox   bounding box of parent node
   * @param   {number}  childIndex          index of this node (0..7), denotes exact positioning of the node
   * @returns {Box3}                        bounding box of this node
   */
  static createChildAABB (parentBoundingBox, childIndex)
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

}

Object.assign (OctreeGeometryNode.prototype,
  EventDispatcher.prototype,
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 *
 * @type {number}
 */
OctreeGeometryNode.IDCount = 0;

export {OctreeGeometryNode};