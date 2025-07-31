import {Box3, Matrix4, Points, Sphere} from "three";
import {OctreeGeometryNode} from "./OctreeGeometryNode";
import {SceneGraphNode} from "../../../types/types";

// @ts-ignore the type for Box3Helper isn't included in definition, but it's here in three.js
import {Box3Helper} from "three";
import {PointCloudMaterial} from "../materials/PointCloudMaterial";
import {MainPointCloudMaterial} from "../materials/MainPointCloudMaterial";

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
 * @see OctreeGeometryNode
 */
class OctreeRenderingNode
{
  private readonly _geometryNode: OctreeGeometryNode;
  private readonly _name: OctreeGeometryNode["_name"];
  private readonly _numPoints: OctreeGeometryNode["_numPoints"];
  private readonly _boundingBox: Box3;
  private readonly _boundingSphere: Sphere;

  private readonly _parent: OctreeRenderingNode;

  /**
   * At the beginning, all children are geometry nodes.
   */
  private readonly _children: OctreeGeometryNode[] | OctreeRenderingNode[];

  /**
   * The node is childIndex-th child of its parent.
   */
  private readonly _index: OctreeGeometryNode["_index"];

  /**
   * Reference to the THREE.Points instance. This object is actually used for
   * rendering of the node.
   */
  private readonly _sceneNode: Points;

  /**
   * Helper mesh that visualizes bounding box around the node.
   */
  private readonly _boundingBoxVisualizationHelper: Box3Helper;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 geometryNode,
                 parent,
                 sceneGraphNodeForBoundingBoxVisualization,
                 mainPointCloudMaterial,
               }:
                 {
                   geometryNode: OctreeGeometryNode,
                   parent: OctreeRenderingNode,
                   sceneGraphNodeForBoundingBoxVisualization: SceneGraphNode,
                   mainPointCloudMaterial: MainPointCloudMaterial
                 })
  {
    this._name = geometryNode.getName();
    this._numPoints = geometryNode.getNumPoints();
    this._boundingBox = geometryNode.getGeometry().boundingBox;
    this._boundingSphere = geometryNode.getGeometry().boundingSphere;

    this._geometryNode = geometryNode;
    this._parent = parent;
    this._children = geometryNode.getChildren().slice(); // deep copy!

    this._index = geometryNode.getIndex();
    this._boundingBoxVisualizationHelper = this._createBoundingBoxVisualizationHelper (sceneGraphNodeForBoundingBoxVisualization);

    this._sceneNode = this._createSceneNode (geometryNode, mainPointCloudMaterial);
  }

  /**
   * Creates a Three.js object that actually renders points in the node.
   *
   * @param   geometryNode            geometry data for the node
   * @param   mainPointCloudMaterial  material used for rendering the node
   */
  private _createSceneNode (geometryNode: OctreeGeometryNode, mainPointCloudMaterial: MainPointCloudMaterial)
  {
    const threeSceneNode = new Points (geometryNode.getGeometry(), mainPointCloudMaterial);

    // not sure if needed
    threeSceneNode.frustumCulled = false;
    threeSceneNode.visible = false;

    return threeSceneNode;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getName()
  {
    return this._name;
  }

  getNumPoints()
  {
    return this._numPoints;
  }

  getBoundingBox()
  {
    return this._boundingBox;
  }

  getBoundingSphere()
  {
    return this._boundingSphere;
  }

  getIndex()
  {
    return this._index;
  }

  hasParent()
  {
    return Boolean (this._parent);
  }

  getParent()
  {
    return this._parent;
  }

  getChildren()
  {
    return this._children;
  }

  getSceneNode()
  {
    return this._sceneNode;
  }

  getSceneNodeWorldMatrix()
  {
    return this._sceneNode.matrixWorld;
  }

  getGeometryNode()
  {
    return this._geometryNode;
  }

  setSceneNodeVisibility (visible: boolean)
  {
    this._sceneNode.visible = visible;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a helper mesh that visualizes bounding box around the node.
   *
   * @param   sceneGraphNode    to which scene graph node we will add the helper mesh
   */
  private _createBoundingBoxVisualizationHelper (sceneGraphNode)
  {
    //const helper = new Box3Helper (this.sceneNode.boundingBox);
    const helper = new Box3Helper (this._boundingBox);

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
   */
  private _setBoundingBoxVisualizationHelperVisibility (visible: boolean)
  {
    this._boundingBoxVisualizationHelper.visible = visible;
  }

  updateSceneNodeWorldMatrix (parentMatrixWorld: Matrix4)
  {
    this._sceneNode.matrixWorld
        .multiplyMatrices (
          parentMatrixWorld,
          this._sceneNode.matrix
        );
  }

  /**
   * Used when geometry of OctreeGeometryNode is loaded. Replaces reference
   * to geometry node (OctreeGeometryNode) with rendering node that holds
   * the loaded geometry.
   *
   * Inverse to the .removeChildRenderingNode()
   *
   * @see OctreeRenderingNode#removeChildRenderingNode
   *
   * @param {OctreeRenderingNode} octreeRenderingNodeChild
   */
  addChildRenderingNode (octreeRenderingNodeChild: OctreeRenderingNode)
  {
    // add newly created three.js scene node to the list of three.js
    // scene nodes in its parent
    this._sceneNode.add (octreeRenderingNodeChild.getSceneNode());

    // add newly created rendering node to the array of children in its parent
    // !!! this replaces geometry node in its parent with the newly
    //     created rendering node !!!
    this._children[octreeRenderingNodeChild.getIndex()] = octreeRenderingNodeChild;
  }

  /**
   * Used when geometry of OctreeGeometryNode is disposed. Replaces reference
   * to rendering node (OctreeRenderingNode) that was holding the disposed
   * geometry with geometry node (OctreeGeometryNode) as it was before the
   * geometry was loaded.
   *
   * Inverse to the .addChildRenderingNode()
   *
   * @see OctreeRenderingNode#addChildRenderingNode
   *
   * @param {OctreeRenderingNode} octreeRenderingNodeChild
   */
  removeChildRenderingNode (octreeRenderingNodeChild: OctreeRenderingNode)
  {
    this._sceneNode.remove (octreeRenderingNodeChild.getSceneNode());

    this._children[octreeRenderingNodeChild.getIndex()] = octreeRenderingNodeChild.getGeometryNode();
  }
}

////////////////////////////////////////////////////////////////////////////////

export {OctreeRenderingNode};
