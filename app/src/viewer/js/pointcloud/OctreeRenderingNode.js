import * as THREE from "three";
import {Sphere} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains practically the same info about an octree node as OctreeGeometryNode.
 * However, unlike OctreeGeometryNode, it doesn't contain other
 * data (i.e. application-related) or methods for downloading, since its only
 * purpose is rendering, so it contains a Three.js scene node (THREE.Points)
 * that is used for rendering of the node.
 *
 * OctreeRenderingNode is always created based on the OctreeGeometryNode.
 *
 * Formerly "PointCloudOctreeNode".
 */
class OctreeRenderingNode
{
  /**
   *
   * @param {OctreeGeometryNode}    geometryNode
   * @param {?OctreeRenderingNode}  parent
   * @param {Points}                sceneNode                                   (instance of THREE.Points)
   * @param {Object3D|Group|Scene}  sceneGraphNodeForBoundingBoxVisualization    scene graph node where visualization meshes for bounding boxes will be inserted (useful mainly for [DEV])
   */
  constructor (geometryNode, parent, sceneNode, sceneGraphNodeForBoundingBoxVisualization)
  {
    // TODO would be cleaner to access those through reference to the geometry node,
    // TODO but we leave it like this because when original app gets update, we could get lost in it if we change this
    // (copy info from the associated geometry node)
    this.name = geometryNode.name;
    this.level = geometryNode.level;
    this.numPoints = geometryNode.numPoints;
    this.boundingBox = geometryNode.geometry.boundingBox;
    this.tightBoundingBox = geometryNode.geometry.tightBoundingBox;
    this.boundingSphere = geometryNode.geometry.boundingBox.getBoundingSphere (new Sphere());

    /**
     *
     * @type {OctreeGeometryNode}
     */
    this.geometryNode = geometryNode;

    /**
     *
     * @type {OctreeRenderingNode}
     */
    this.parent = parent;

    /**
     * At the beginning, all children are geometry nodes.
     *
     * @type    {OctreeGeometryNode[]|OctreeRenderingNode[]}
     */
    this.children = geometryNode.children.slice(); // deep copy!
    //this.children = geometryNode.children; // shallow copy, would modify geometry node's array which we don't want to!

    /**
     * The node is childIndex-th child of its parent.
     *
     * @type {Number}
     */
    this.index = geometryNode.index;

    /**
     * Reference to the THREE.Points instance. This object is actually used for
     * rendering of the node.
     *
     * @type {Points}
     */
    this.sceneNode = sceneNode;

    /**
     * Helper mesh that visualizes bounding box around the node.
     *
     * @type {Box3Helper}
     * @private
     */
    this._boundingBoxVisualizationHelper = this._createBoundingBoxVisualizationHelper (sceneGraphNodeForBoundingBoxVisualization);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a helper mesh that visualizes bounding box around the node.
   *
   * @param   {Object3D|Group|Scene}  sceneGraphNode    to which scene graph node we will add the helper mesh
   * @returns {Box3Helper}
   * @private
   */
  _createBoundingBoxVisualizationHelper (sceneGraphNode)
  {
    const helper = new THREE.Box3Helper (this.sceneNode.boundingBox);

    sceneGraphNode.add (helper);

    // we assume that it won't be ever necessary to update matrix of the helper,
    // since point cloud nodes are static, non-moving...
    helper.updateMatrixWorld (true);
    helper.matrixAutoUpdate = false;

    // make invisible by default
    helper.visible = false;

    return helper;
  }

  /**
   * Shows the helper visualization mesh for the node's bounding box.
   */
  showBoundingBoxVisualizationHelper()
  {
    this._setBoundingBoxVisualizationHelperVisibility (true);
  }

  /**
   * Sets visibility for the helper visualization mesh for the node's bounding
   * box.
   *
   * @param   {boolean} visible
   * @private
   */
  _setBoundingBoxVisualizationHelperVisibility (visible)
  {
    this._boundingBoxVisualizationHelper.visible = visible;
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] experimental
   * Callback which must be registered on three.js scene node when visible node
   * texture offsets and level are used. However, it didn't work quite right, so
   * it's currently not used.
   *
   * @param   {PointCloud} pointCloud
   * @private
   */
  _experimental_setOnBeforeRenderCallback (pointCloud)
  {
    // (currently off, rendering with level and vnStart doesn't look right)
    this.sceneNode.onBeforeRender = (_this, scene, camera, geometry, material, group) =>
    {
      if (material.program)
      {
        _this.getContext ().useProgram (material.program.program);

        if (material.program.getUniforms ().map.level)
        {
          let level = this.geometryNode.level;
          material.uniforms.level.value = level;
          material.program.getUniforms ().map.level.setValue (_this.getContext (), level);
        }

        if (pointCloud.visibleNodeTextureOffsets && material.program.getUniforms ().map.vnStart)
        {
          let vnStart = pointCloud.visibleNodeTextureOffsets.get (this);
          material.uniforms.vnStart.value = vnStart;
          material.program.getUniforms ().map.vnStart.setValue (_this.getContext (), vnStart);
        }
      }
    };

    // to experiment with this feature, following things must be met:
    // 1) call this method so the onBeforeRender is registered
    // 2) .vnStart and .level uniforms must be present on the main point cloud material
    // 3) vertex shader for point cloud rendering must be modified, namely the
    //    function for determining tree depth (level of detail), and of course
    //    the uniforms must be declared
    // 4) I don't remember where, I think it was in visibility updating method
    //    of PointCloud - we actually need to save something into
    //    the .vnStart, so don't forget it. Look to the original source code.

    // Problems encountered: some points are looking off, i.e. they are too
    // big, but they shouldn't. That's why the feature is not used.
    // It's supposed to be faster, but what can you do..
  }
}

export {OctreeRenderingNode};