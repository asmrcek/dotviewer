import {
  Object3D,
  Camera,
  WebGLRenderer,
  Sphere,
  Vector3,
} from "three";
import * as THREE from "three";
import {GeometricUtils} from "../utils/GeometricUtils.js";
import {PointCloudMaterial} from "../materials/PointCloudMaterial.js";
import {DepthPointCloudMaterial} from "../materials/DepthPointCloudMaterial.js";
import {LRU} from "../memory/LRU.js";
import {Limitbox} from "../volume/Limitbox.js";
import {Enums} from "../enums/Enums.js";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode.js";
import {OctreeRenderingNode} from "../pointcloud/OctreeRenderingNode.js";
import {MiscUtils} from "../utils/MiscUtils.js";
import {BinaryHeap} from "../other/BinaryHeap.js";
import {
  StoreObservation,
  StoreObservationUtils
} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {PointCloudDummyColorMaterial} from "../materials/PointCloudDummyColorMaterial";

////////////////////////////////////////////////////////////////////////////////

// TODO remove this someday, but watch out, used by DEM methods
var demTime = 0;

var dbg_nodesDisposed = 0;

////////////////////////////////////////////////////////////////////////////////

/**
 * Three.js object to which we can attach other objects as in a sense of a
 * scene graph.
 *
 * @typedef {Object3D|Group|Scene} SceneGraphNode
 */

/**
 * Represents an octal tree data structure that is used for efficient rendering
 * of the point cloud. Contains methods for determining which nodes shall be
 * rendered and which not, for tracking currently visible nodes, for updating
 * the main point cloud material based on the obtained visibility info and such.
 */
class PointCloud extends Object3D
{
  /**
   *
   * @param {Picking}             picking
   * @param {OctreeGeometryInfo}  octreeGeometryInfo
   * @param {MasterCamera}        masterCamera
   * @param {Object3D}            referenceFrame
   * @param {ApplicationWindow}   applicationWindow
   * @param {SettingsStore}       store
   * @param {CloudInfo}           pointCloudInfo
   */
  constructor (
    {
      picking, octreeGeometryInfo, masterCamera, referenceFrame,
      applicationWindow, store, pointCloudInfo,
    })
  {
    /////////////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////////////

    // since we currently don't allow rendering of multiple point clouds,
    // forbid creation of more than 1 instance
    if (PointCloud._instance)
    {
      throw new Error(`Tried to create an instance of PointCloud, but it
      already exists. Only one instance is allowed.`);
    }

    super();

    /////////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////////

    // [DEV]
    PointCloud._instance = this;

    /**
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    /**
     * @type {Picking}
     */
    this.picking = picking;

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {CloudInfo}
     */
    this.pointCloudInfo = pointCloudInfo;

    // important!
    picking.setReferenceToPointCloudOctree (this);
    picking.setReferenceToMasterCamera (masterCamera);

    /////////////////////////////////////////////////////////////
    // GEOMETRY INFO AND ROOT REFERENCE
    /////////////////////////////////////////////////////////////

    /**
     * Formerly "pcoGeometry".
     *
     * @type {OctreeGeometryInfo}
     */
    this.octreeGeometryInfo = octreeGeometryInfo;

    /**
     * Root node of the octree.
     *
     * @type {OctreeGeometryNode}
     */
    this.root = octreeGeometryInfo.root;

    /////////////////////////////////////////////////////////////
    // BOUNDING VOLUMES ASSIGNMENT
    /////////////////////////////////////////////////////////////

    // Note: since the class actually extends Three.js Object3D class,
    // we need to provide the bounding box (and sphere) for it.

    /**
     * @type {Box3}
     */
    this.boundingBox = this.octreeGeometryInfo.tightBoundingBox;

    /**
     * @type {Sphere}
     */
    this.boundingSphere = this.boundingBox.getBoundingSphere (new Sphere());

    // FIXME not used?
    /**
     * @type {BoxHelper}
     */
    this.boundingBoxNodes = [];

    /////////////////////////////////////////////////////////////
    // UPDATING MATRIX
    /////////////////////////////////////////////////////////////

    // Note: remember, this object is Object3D, so it has its matrix

    this.position.sub (octreeGeometryInfo.offset);
    this.updateMatrix ();

    /////////////////////////////////////////////////////////////
    // COMPUTING WORLD BOUNDING BOX
    /////////////////////////////////////////////////////////////

    /**
     * Bounding box in a world space. Used for finding absolute minimum and
     * maximum height present in the point cloud.
     *
     * @type {Box3}
     */
    this.boundingBoxWorld = GeometricUtils.computeTransformedBoundingBox (this.boundingBox, this.matrixWorld);

    /////////////////////////////////////////////////////////////
    // VISIBILITY LISTS AND VARIABLES
    /////////////////////////////////////////////////////////////

    /**
     * IMPORTANT: It's being computed and updated, but actually not used
     * anywhere!
     *
     * @type {Box3}
     */
    this.visibleBounds = new THREE.Box3 ();

    /**
     * Rendering nodes visible in the last frame. In other words, nodes that
     * were actually rendered.
     *
     * @type {OctreeRenderingNode[]}
     */
    this.visibleNodes = [];

    // TODO doc
    /**
     *
     * @type {OctreeRenderingNode[]}
     * @private
     */
    this._visibleNodesSortedLast = [];

    /**
     * Total number of points that should be visible (rendered). In other words,
     * number of points that would be visible if we could render all nodes right
     * away (i.e. without downloading them).
     *
     * It is NOT a sum of points from .visibleNodes!
     *
     * @type {number}
     */
    this.numVisiblePoints = 0;

    /////////////////////////////////////////////////////////////
    // MATERIALS
    /////////////////////////////////////////////////////////////

    // TODO if root is defined and loaded, execute the function
    // TODO if it's not, then register it as a callback that will be executed when that happens
    // TODO since we don't have a new event listening system yet, it's commented out and done i

    // FIXME currently we don't execute the function at all, since the root is not loaded at this point
    //this.findIntensityRange ();

    /**
     * The main material used for rendering the points in the point cloud.
     *
     * @type {PointCloudMaterial}
     */
    this.material = new PointCloudMaterial (
      {
        pointCloud: this,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      });

    this.materialDummyColor = new PointCloudDummyColorMaterial (
      {
        pointCloud: this,
        mainPointCloudMaterial: this.material,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      });

    /**
     * Material used for depth pass in some rendering modes (e.g. when splats
     * are on).
     *
     * @type {DepthPointCloudMaterial}
     */
    this.depthMaterial = new DepthPointCloudMaterial (
      {
        pointCloud: this,
        mainPointCloudMaterial: this.material,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      }
    );

    /////////////////////////////////////////////////////////////
    // MISC
    /////////////////////////////////////////////////////////////

    /**
     * Garbage collector (sort of) that tries to free unused data, i.e. nodes.
     * Currently a doubly-linked-list of the least recently used nodes.
     *
     * @type {LRU}
     */
    this.garbageCollector = new LRU(
      {
        store: store,
      }
    );

    // TODO beware, the setting of this option is grabbed each frame
    // TODO should link it to settings
    /**
     * Whether the bounding box of the Octree nodes shall be shown.
     *
     * @type {boolean}
     */
    this.showBoundingBox = false;

    /**
     * Scene graph node where are stored all meshes that visualize rendered
     * nodes' bounding boxes.
     *
     * @type {Group}
     */
    this.boundingBoxVisualizationHelpersSceneNode = new THREE.Group();
    this.add (this.boundingBoxVisualizationHelpersSceneNode);

    // TODO probably same as .showBoundingBox, also grabbed each frame
    // TODO should link it to settings
    /**
     * Whether a digital elevation model for the point cloud shall be created.
     *
     * @type {boolean}
     */
    this.generateDEM = false;

    /**
     * How much of the nodes have been downloaded yet from all nodes that should
     * be currently visible, e.g. if it's 0.75 then it means that 75% of nodes
     * that should be visible have been downloaded and also rendered.
     * The remaining 25% needs to be downloaded and thus cannot be rendered at
     * the moment. The values are in the range [0,1].
     *
     * @type {number}
     */
    this.nodesLoadProgress = 0;

    /////////////////////////////////
    // ADDING TO SCENE GRAPH
    /////////////////////////////////

    // connect the point cloud with the scene, or more precisely, to the
    // reference frame
    referenceFrame.add (this);

    // now that the point cloud octree has been created, don't forget to
    // perform setter injection into the master camera
    masterCamera.setPointcloud (this);

    /////////////////////////////////////////
    // STORE CALLBACKS
    /////////////////////////////////////////

    const flagVisualViewChange = () => masterCamera.flagVisualViewChange();

    // we need to flag that a view has visually changed when these two are
    // changed
    StoreObservation.subscribeProperties ({},
      {
        displayMinNodePixelSize:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayMinNodePixelSize,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagVisualViewChange,
          },

        displayMaxVisiblePoints:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayMaxVisiblePoints,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagVisualViewChange,
          },
      }
    );

  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Update function called each frame. Resolves visibility of nodes from the
   * point cloud octree, updates rendering materials appropriately and tries
   * to free memory by garbage collecting of unused nodes.
   *
   * @param {MasterCamera}   masterCamera
   * @param {MasterRenderer} masterRenderer
   */
  update (masterCamera, masterRenderer)
  {
    //if (this._masterCamera)

    // FIXME we don't need to update visibility if we're not rendering, but
    //       then load progress isn't updated etc.
    //if (masterRenderer.getRendererPointcloud().shouldRenderPointCloud())
    {
      this.updateVisibility (masterCamera.getCameraThree(), masterRenderer.getRendererThree());

      // TODO add to ctor
      //this._visibleNodesLast = this.visibleNodes;

      this.material.updateMaterial (this, this.visibleNodes, masterCamera.getCameraThree(), masterRenderer.getRendererThree());

      this.depthMaterial.updateMaterial (this, this.visibleNodes, masterCamera.getCameraThree(), masterRenderer.getRendererThree());

      this.updateVisibleBounds ();

      this.garbageCollector.freeMemory();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // NODE VISIBILITY ALGORITHM
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Decides which octree nodes from the point cloud will be rendered. It can be
   * considered as THE most important method involved in rendering. It's the main
   * thing which tries to make the rendering of the point cloud effective.
   * Nodes are chosen depending on various traits, most importantly on their
   * distance from the camera and projected size.
   *
   * @param {Camera}        camera    camera which is looking at the scene (viewer)
   * @param {WebGLRenderer} renderer  Three.js rendered reference
   */
  updateVisibility (camera, renderer)
  {
    // [DEV]
    //this.nodesClippedByLimitbox = [];

    // TODO [DEV]
    // if (DBG_devLockVisibleNodes)
    // {
    //   return;
    // }

    const {frustum, cameraPositionWorld} = this._computeFrustumAndCameraInObjectSpace (this.matrixWorld, camera);

    // [DEV]
    window.cameraPositionWorld = cameraPositionWorld;

    /**
     * New list of rendering nodes that are being rendered. This means that
     * corresponding geometry node is visible.
     *
     * Will replace member property .visibleNodes when the method is finished.
     *
     * (formerly "visibleNodes")
     *
     * @type {OctreeRenderingNode[]}
     */
    const visibleNodes = [];

    /**
     * Geometry nodes that should be visible (rendered), but we haven't yet
     * downloaded their data from the server. Nodes in the list are ordered
     * by their priority (most important first).
     *
     * (formerly "unloadedGeometry")
     *
     * @type {OctreeGeometryNode[]}
     */
    const geometryNodesToLoad = [];

    ////////////////////////////////////////////////////
    // PREPARATION STAGE
    ////////////////////////////////////////////////////

    /////////////////////////////////
    // BOX VISUALIZATION PREPARATION [DEV]
    /////////////////////////////////

    // make the entire sceen graph node with helpers visible and hide all
    // helpers; as we proceed with the visibility algorithm, displayed nodes
    // will turn visibility of their helpers on
    if (this.showBoundingBox)
    {
      this.boundingBoxVisualizationHelpersSceneNode.visible = true;

      for (let boundingBoxVisualizationHelper of this.boundingBoxVisualizationHelpersSceneNode.children)
      {
        boundingBoxVisualizationHelper.visible = false;
      }
    }
    // hide the entire scene graph node with helpers
    else
    {
      this.boundingBoxVisualizationHelpersSceneNode.visible = false;
    }

    /////////////////////////////////
    // ALGORITHM PREPARATION
    /////////////////////////////////

    this.numVisiblePoints = 0;

    // first, hide rendering nodes that were visible (rendered) in the last frame
    for (let visibleNode of this.visibleNodes)
    {
      visibleNode.sceneNode.visible = false;
    }

    /**
     * Counter of nodes that should be rendered (which doesn't necessarily means
     * that the node actually will be rendered).
     * All nodes that are inserted into the priority queue increase this counter.
     *
     * @type {number}
     */
    let cntNodesThatShouldBeRendered = 0;

    /**
     * Counter of nodes that should have been rendered, but were rejected from
     * rendering.
     *
     * @type {number}
     */
    let cntNodesRejectedFromRendering = 0;

    ////////////////////////////////////////////////////
    // DETERMINING CURRENTLY VISIBLE NODES
    ////////////////////////////////////////////////////

    // we will traverse nodes with the highest weight (importance) first
    // i.e. weight 0 = least importance, weight 1 = the most importance
    const priorityQueue = new BinaryHeap (element =>
    {
      // (the implementation is actually a min-heap, so we have to flip the
      // weight)
      return (1 / element.weight);
    });

    priorityQueue.push
                 (
                   {
                     node: this.root,
                     weight: 1,
                     parent: null,
                   },
                 );

    // traverse nodes based on their priority
    while (priorityQueue.size () > 0)
    {
      ///////////////////////////////////////////////////////////////////
      // INIT
      ///////////////////////////////////////////////////////////////////

      cntNodesThatShouldBeRendered++;

      const element = priorityQueue.pop ();

      /**
       * @type {OctreeRenderingNode|OctreeGeometryNode}
       */
      const geometryOrSceneNode = element.node;

      /**
       * @type {?OctreeRenderingNode|?OctreeGeometryNode}
       */
      const parent = element.parent; // who pushed the node to the queue

      ///////////////////////////////////////////////////////////////////
      // REJECTING THE NODE UPFRONT
      ///////////////////////////////////////////////////////////////////

      // check if the node is even visible from the camera
      const nodeInFrustum = frustum.intersectsBox (geometryOrSceneNode.boundingBox);

      // check if node is clipped out by the limitbox
      let nodeClippedByLimitbox = this._isNodeClippedOutByLimitbox (geometryOrSceneNode, Limitbox.getMainLimitbox());

      // [DEV]
      // if (nodeClippedByLimitbox)
      // {
      //   this.nodesClippedByLimitbox.push (geometryOrSceneNode);
      // }

      const visiblePointsTarget = this._store.getObservableStore().displaySettings.displayMaxVisiblePoints.getValue();

      // total number of visible points (currently visible + this node's points)
      // must not exceed budget, if it does, we consider node
      // not visible (we won't render it)
      const pointsFromNodeWithinBudget = (this.numVisiblePoints + geometryOrSceneNode.numPoints <= visiblePointsTarget);

      const visible = nodeInFrustum && !nodeClippedByLimitbox && pointsFromNodeWithinBudget;
      if (!visible)
      {
        cntNodesRejectedFromRendering++;

        continue;
      }

      // increase counter of points that should be rendered
      // it's important to increase the counter here at the beginning!
      // we don't care whether the node is actually rendered or not, for the
      // purposes of counting visible points, we consider each processed node
      // as rendered, since eventually even all nodes that appear in the queue
      // will be rendered.
      // If we would count only point from actually rendered
      // nodes, it would fuck up our system of rejecting nodes upfront based on
      // the exceeded point budget
      this.numVisiblePoints += geometryOrSceneNode.numPoints;

      ///////////////////////////////////////////////////////////////////
      // DOWNLOADING NODE DATA AND PREPARING FOR RENDERING, IF NECESSARY
      ///////////////////////////////////////////////////////////////////

      const geometryNode = (geometryOrSceneNode instanceof OctreeGeometryNode)  ? geometryOrSceneNode : null;
      let renderingNode  = (geometryOrSceneNode instanceof OctreeRenderingNode) ? geometryOrSceneNode : null;

      // The principle:
      // if we have a geometry node whose parent is rendering node, we
      // shall create a rendering node for it, if the geometry data is ready
      // if the geometry data is not ready, we schedule it for download
      // More precisely: we start with geometry node at the octree root,
      // that is transformed into rendering node,
      // then in the end we add all children to the queue (whether the current
      // node is geometry or rendering doesn't matter)
      // so soon after start, the root is rendering node and it has .children
      // who are geometry nodes as the time progresses, .children that are
      // geometry nodes became rendering nodes and the whole process is repeated
      // to the lower parts of the octree

      // when it's geometry node with rendering node as the parent (or when
      // it's geometry node and it's the root of the whole octree),
      // then it means we have parent's geometry data ready and we are rendering
      // it, and sice we reached this node, we want to render it as well,
      // but first, we need to check if its geometry data has been downloaded
      // if it was, we create rendering node for this geometry node, otherwise
      // we schedule download of the geometry data
      if (geometryNode && (!parent || parent instanceof OctreeRenderingNode))
      {
        // if geometry is loaded, create a rendering node
        if (geometryNode.loaded)
        {
          const threeSceneNode = this._createThreeSceneNode (geometryNode, this.material);

          // (formerly pcoNode)
          renderingNode = new OctreeRenderingNode (geometryNode, parent, threeSceneNode, this.boundingBoxVisualizationHelpersSceneNode);

          //console.log(`%c creating THREE scene node for ${node.name}, total cnt: ${dbg_sceneNodesCreated}`, "color: yellow");

          // is it a root?
          if (!parent)
          {
            this.root = renderingNode;

            // since the node is root, it will add it as a children to PointCloud
            // this is most likely for the purpose of some matrix transformations,
            // since PointCloud is actually Object3D;
            // other nodes need not to be added to the PointCloud since
            // they are below the root, so the transformations will apply to them
            // however, the will need to be added under their parents
            this.add (renderingNode.sceneNode);

            // set correct transformation for the three.js scene node
            threeSceneNode.matrixWorld.multiplyMatrices (this.matrixWorld, threeSceneNode.matrix);
          }
          // inner node
          else
          {
            // add newly created three.js scene node to the list of three.js
            // scene nodes in its parent
            parent.sceneNode.add (threeSceneNode);

            // add newly created rendering node to the array of children in its parent
            // !!! this replaces geometry node in its parent with the newly
            //     created rendering node !!!
            parent.children[renderingNode.index] = renderingNode;

            threeSceneNode.matrixWorld.multiplyMatrices (parent.sceneNode.matrixWorld, threeSceneNode.matrix);
          }

          // when a OctreeGeometryNode is disposed,
          // then replace reference to OctreeRenderingNode with OctreeGeometryNode
          // as it was before it was loaded
          const disposeListener = function (parent, renderingNode, geometryNode)
          {
            return function ()
            {
              // TODO temporary: added parent guard, because there was an eror in Neratov model where parent was undefined
              // TODO - probably ok now, it was because we were setting too few points
              // TODO: if point budget is less than number of points in all visible nodes, nothing is visible, warn against it
              if (parent)
              {
                parent.children[renderingNode.index] = geometryNode;

                parent.sceneNode.remove (renderingNode.sceneNode);
              }
            }
          } (parent, renderingNode, geometryNode);

          renderingNode.geometryNode.oneTimeDisposeHandlers.push (disposeListener);
        }

        // The unloaded list will be used for execution of geometry data download.
        // The should-be-visible list will be used to determine how much "incomplete"
        // our view is, since it contains number of nodes that SHOULD be visible.
        // Number of nodes that are visible is given by .visibleNode, see further.timecrisisii

        if (!geometryNode.loaded)
        {
          // (we don't have the geometry data for the node available - either it
          // has never been downloaded from the server yet, or it has but was
          // already disposed of since the node was not rendered for a long time)

          // schedule node for download
          geometryNodesToLoad.push (geometryNode);
        }
      }
      // else: when it's geometry node with another geometry node as the
      // parent, it means that the parent's node geometry data hasn't yet been
      // downloaded from the server (and thus also the parent node is not being
      // rendered, since otherwise the parent node would be rendering node and
      // not a geometry node)
      // how and when this can happen? well, for example at the start of the
      // application - since the visibility of nodes depends ONLY on the camera
      // position and nodes' bounding spheres, and since we know the camera
      // position AND bounding spheres of ALL nodes in the WHOLE octree,
      // the visibility algorithm knows exactly which nodes shall be visible
      // at every moment, even if we haven't downloaded any of those nodes!
      // (also be aware that such geometry node SHOULD NOT be visible and thus
      //  is also not counted into the visible geometry list)

      ///////////////////////////////////////////////////////////////////
      // RENDERING NODE (IF POSSIBLE)
      ///////////////////////////////////////////////////////////////////

      if (renderingNode)
      {
        // mark the node as recently used
        this.garbageCollector.touch (renderingNode.geometryNode);

        // make the node visible (necessary, since we hid all nodes
        // at the beginning)
        renderingNode.sceneNode.visible = true;

        // store rendering node into the visible list
        visibleNodes.push (renderingNode);

        if (renderingNode.parent)
        {
          renderingNode.sceneNode.matrixWorld.multiplyMatrices (renderingNode.parent.sceneNode.matrixWorld, renderingNode.sceneNode.matrix);
        }
        else
        {
          renderingNode.sceneNode.matrixWorld.multiplyMatrices (this.matrixWorld, renderingNode.sceneNode.matrix);
        }

        // show bounding box if requested
        if (this.showBoundingBox)
        {
          renderingNode.showBoundingBoxVisualizationHelper();
        }
        // else: the whole scene graph node with helpers is invisible, so we
        // don't need to do anything
      }

      ////////////////////////////////////////
      // ADDING NODE CHILDREN TO QUEUE
      ////////////////////////////////////////

      const node = renderingNode ? renderingNode : geometryNode;

      // TODO debug, we needed to have projected sphere pixel screen info written in node for some [DEV] experiments
      // if (node.name === "r")
      // {
      //   this._computeNodeVisibilityImportance (node, camera.fov, renderer.domElement.clientHeight, cameraPositionWorld);
      // }

      // add child nodes to priority queue
      for (let i = 0; i < 8; i++)
      {
        /**
         * @type {OctreeGeometryNode|OctreeRenderingNode}
         */
        const childNode = node.children[i];

        // i-th child does not exist
        if (!childNode)
        {
          continue;
        }

        // compute priority of the current child node
        const weight = this._computeNodeVisibilityImportance (childNode, camera.fov, renderer.domElement.clientHeight, cameraPositionWorld);
        if (weight === -1)
        {
          // the child node shall not be rendered
          continue;
        }

        priorityQueue.push
                     ({
                       node: childNode,
                       parent: node,
                       weight: weight,
                     });
      }
    } // end of priority queue processing



    ////////////////////////////////////////////////////
    // UPDATING VISIBLE LISTS AND VARIABLES
    ////////////////////////////////////////////////////

    this.visibleNodes = visibleNodes;

    // we know the total number of nodes that will be actually rendered, and we
    // know the number of nodes that should have been rendered (some of these
    // can't be rendered because their geometry data isn't downloaded yet), which
    // means we can compute the ratio that tells us "you have downloaded 0.75 of
    // data needed to display the point cloud in the current view", where 0.75
    // means 75%. For the computation to be absolutely right, we need to subtract
    // the number of nodes that should have been rendered, but were rejected
    // from rendering (because of the insufficient point budget or because the
    // projected node size was to small)

    const cntNodesYetToLoad = cntNodesThatShouldBeRendered - cntNodesRejectedFromRendering;
    if (cntNodesYetToLoad === 0)
    {
      // all nodes loaded (we need to keep the if condition, otherwise now
      // division by 0 would occur)
      this.nodesLoadProgress = 1;
    }
    else
    {
      this.nodesLoadProgress = visibleNodes.length / cntNodesYetToLoad;
    }

    // old and slightly wrong, since it doesn't take into account the geometry
    // nodes whose parent also geometry nodes (such nodes are obviously not
    // in visibleNodes, but also not in geometryNodesToLoad)
    //this.progress = visibleNodes.length / (visibleNodes.length + geometryNodesToLoad.length);

    ////////////////////////////////////////////////////
    // EXECUTING DOWNLOAD OF GEOMETRY DATA FOR NODES
    ////////////////////////////////////////////////////

    // load next few unloaded geometries that were scheduled for download
    // (we will load 5 unloaded geometries; if there are less than 5, we load all of them)
    // (note that since the nodes were processed based on the priority, the nodes
    //  in the scheduled list are also ordered by importance)
    for (let i = 0; i < Math.min (5, geometryNodesToLoad.length); i++)
    {
      geometryNodesToLoad[i].load ();
    }

    // [DEV]
    //DebugText.print (`saved limitbox pts: ${this.nodesClippedByLimitbox.map (node => node.numPoints).reduce ((acc, val) => acc + val, 0)}`);
  }

  /**
   * Computes the weight (aka importance) of the node for the visibility
   * algorithm (for inserting into the priority queue). If we simplify it, the
   * result depends on how many pixels node would cover when rendered on the
   * screen (more pixels covered = more important node; please be aware this was
   * a simplification, we actually don't count number of pixels, see the code).
   *
   * @param   {OctreeGeometryNode|OctreeRenderingNode}  node                  octree node (either geometry or rendering)
   * @param   {number}                                  fov                   camera's field of view (in degrees)
   * @param   {number}                                  screenHeight          height of the rendering area
   * @param   {Vector3}                                 cameraPositionWorld   position of the camera in the world space
   * @returns {number}                                  weight of the node that will be used for inserting into the priority queue in the visibility algorithm; -1 when we shouldn't render the node (too small rendered area) thus also we won't insert it into the priority queue, MAX when we definitely need to render the node (we're inside the node), otherwise value in [0,1]
   * @private
   */
  _computeNodeVisibilityImportance (node, fov, screenHeight, cameraPositionWorld)
  {
    // IMPORTANT: Bear in mind that we don't need rendering node for these
    // computations, geometry node suffices. What's more, we don't even
    // need for the geometry node to be loaded! That's because we use only
    // node's bounding sphere in the computation and that is known right
    // from the start for all nodes.

    // compute normalized length of radius of node's bounding sphere after
    // it is projected (rendered) on the screen (i.e. the length is in image
    // space, or to be more precise, some kind of normalized device space;
    // that doesn't matter, the important thing is that the length is not in
    // world space)
    const projectedRadius = GeometricUtils.computeRadiusOfProjectedSphereNormalized (node, fov, cameraPositionWorld);

    // TODO debug
    // node.boundingSphereProjectedRadius = projectedRadius;
    //
    // if (node.name === "r")
    // {
    //   console.log(`writing radius (${projectedRadius}) to node '${node.name}'`);
    // }

    // weight with what the child node will be inserted
    // into the priority queue
    let weight;

    // camera inside the bounding sphere of the node, assign MAXIMUM priority
    if (projectedRadius === -1)
    {
      weight = Number.MAX_VALUE;
    }
    else
    {
      // compute exact radius of bounding sphere in pixels
      // (if you render the sphere, take a screenshot and measure sphere
      // radius in the image, you would get the same value)
      const screenPixelRadius = GeometricUtils.computeRadiusOfProjectedSphereScreen (projectedRadius, screenHeight);

      const minNodePixelSize = this._store.getObservableStore().displaySettings.displayMinNodePixelSize.getValue();

      // radius of sphere projected on the screen is less than threshold,
      // so we WILL NOT draw the node
      if (screenPixelRadius < minNodePixelSize)
      {
        weight = -1;
      }
      // radius bigger than threshold, priority equals projected radius
      else
      {
        // UPDATE: node priorities usually between 0 and 1, but for a little
        // while "at the beginning" /i.e. after it's no longer -1/,
        // it can be much higher (e.g. 15)

        // (the node priorities are between [0,1] and priority is defined
        // in [0,1] as well, and bigger projected radius means that the node
        // covers more pixels /and also that it's quite near the camera/, so
        // using projected radius as a weight into the priority queue is
        // an obvious choice
        weight = projectedRadius;
      }
    }

    return weight;
  }

  /**
   * Creates a Three.js object that actually renders points in the node.
   *
   * @param   {OctreeGeometryNode}  geometryNode            geometry data for the node
   * @param   {PointCloudMaterial}  mainPointCloudMaterial  material used for rendering the node
   * @returns {Points}
   * @private
   */
  _createThreeSceneNode (geometryNode, mainPointCloudMaterial)
  {
    const threeSceneNode = new THREE.Points (geometryNode.geometry, mainPointCloudMaterial);

    // not sure if needed
    threeSceneNode.frustumCulled = false;

    threeSceneNode.visible = false;

    // (in Three.js, these properties doesn't natively exist on Points
    // /they do on BufferGeometry/)
    // (however, the application accesses them e.g. during DEM creation where
    // a Three.js scene node is passed)
    threeSceneNode.boundingBox = geometryNode.geometry.boundingBox;
    threeSceneNode.boundingSphere = geometryNode.geometry.boundingBox.getBoundingSphere(new Sphere());
    threeSceneNode.level = geometryNode.level;
    threeSceneNode.numPoints = geometryNode.numPoints; // it seems it's not accessed, but we leave it here just to be safe

    return threeSceneNode;
  }

  /**
   * Find out whether the node is clipped out by the limitbox, i.e. whether it
   * should NOT be displayed.
   *
   * @param   {OctreeRenderingNode|OctreeGeometryNode}  geometryOrSceneNode
   * @param   {BoxVolume}                                  limitbox
   * @returns {boolean}                                 TRUE if node shall be clipped out (shouldn't be rendered), FALSE if it should not be clipped out (which means that it should advance to the next stage of the visibility algorithm)
   * @private
   */
  _isNodeClippedOutByLimitbox (geometryOrSceneNode, limitbox)
  {
    ///////////////////////////////////////////
    // NO CLIP TESTS
    ///////////////////////////////////////////

    // clipping disabled, no nodes are ever clipped out
    if (this.material.materialSettings.clipMode === Enums.MaterialSettings.clipMode.DISABLED)
    {
      return false;
    }

    // limitbox isn't active, no nodes are ever clipped out
    if (!limitbox.canReceiveEvents)
    {
      return false;
    }

    ///////////////////////////////////////////
    // TRANSFORM BOXES TO SAME COORD SYSTEM
    ///////////////////////////////////////////

    const limitboxBox = limitbox.getBoundingBoxInPointCloudWorld ().clone ();

    // TODO optimize? We can probably store the point cloud inverse matrix, at least at the start of the whole method, since it's being used multiple times
    // compute limitbox coordinates in the world coordinates so we have
    // both limitbox and node box in the same coord system
    const limitboxBowWorld = limitboxBox.applyMatrix4 (new THREE.Matrix4 ().getInverse (this.matrixWorld));
    const nodeBoundingBox = geometryOrSceneNode.boundingBox;

    ///////////////////////////////////////////
    // FIND OUT WHETHER THE NODE IS CLIPPED OUT
    ///////////////////////////////////////////

    switch (this.material.materialSettings.clipMode)
    {
      case Enums.MaterialSettings.clipMode.OUTSIDE:
      {
        // we consider the node as being in the limitbox if they (their boxes)
        // intersect, or if node is inside the limitbox, OR - and that may not
        // be evident at the first sight - if the limitbox is inside the node
        // (because then some points, we don't know which /and can't know/, are
        // visible within limitbox)
        const nodeInLimitbox = nodeBoundingBox.containsBox (limitboxBowWorld) ||
          limitboxBowWorld.containsBox (nodeBoundingBox) ||
          nodeBoundingBox.intersectsBox (limitboxBowWorld);

        // if nodes isn't considered to be in the limitbox, we can clip it out
        return !nodeInLimitbox;
      }
        break;

      case Enums.MaterialSettings.clipMode.HIGHLIGHT_INSIDE:
      case Enums.MaterialSettings.clipMode.INSIDE:
      {
        // Unlike the previous case, when we're clipping stuff inside the
        // limitbox, we can clip only if the node is fully inside the limitbox.
        // If it intersects, then part of the node is also outside, which
        // means we cannot clip the while node; we must rely on vertex shader
        // to perform clipping of points that are really inside the limitbox.
        // And if the node is actually enveloping the limitbox, then it's
        // the same - yes, we know that part of the node should be clipped,
        // but since we can only clip whole nodes, we cannot do it here.
        const canClipNode = limitboxBowWorld.containsBox (nodeBoundingBox);

        return canClipNode;
      }
        break;
    }

  }

  /**
   * Computes viewing frustum and camera position in the world space.
   *
   * @param   {Matrix4} octreeMatrixWorld
   * @param   {Camera}  camera
   * @returns {{frustum: Frustum, cameraPositionWorld: Vector3}}  object containing frustum and camera position in world space
   * @private
   */
  _computeFrustumAndCameraInObjectSpace (octreeMatrixWorld, camera)
  {
    // frustum in object space
    camera.updateMatrixWorld ();
    const frustum = new THREE.Frustum ();
    const viewMatrixInv = camera.matrixWorldInverse;
    const worldMatrix = octreeMatrixWorld;
    const projectionMatrix = camera.projectionMatrix;
    const frustumMatrix = new THREE.Matrix4 ()
      .multiply (projectionMatrix)
      .multiply (viewMatrixInv)
      .multiply (worldMatrix);
    frustum.setFromMatrix (frustumMatrix);

    // camera position in object space
    const viewMatrix = camera.matrixWorld;
    const worldMatrixInv = new THREE.Matrix4 ().getInverse (worldMatrix);
    const cameraMatrix = new THREE.Matrix4 ()
      .multiply (worldMatrixInv)
      .multiply (viewMatrix);
    const cameraPositionWorld = new THREE.Vector3 ().setFromMatrixPosition (cameraMatrix);

    return {
      frustum,
      cameraPositionWorld,
    };
  }

  /**
   *
   * @param   {OctreeRenderingNode[]} nodes
   * @returns {OctreeRenderingNode[]}
   * @private
   */
  _sortNodesByLevelAndIndex (nodes)
  {
    // sort by level and index, e.g. r,r0,r1,r2,r3,r4,r6,r00,r01,r02,r03,r04
    const sortLevelAndIndexIncreasingly = (first, second) =>
    {
      // note: we cannot do just (return first.name.length - second.name.length),
      //       it will NOT sort correctly names with same length

      const firstName = first.name;
      const secondName = second.name;

      if (firstName.length !== secondName.length)
      {
        return (firstName.length - secondName.length);
      }

      // lexicographic comparisons
      if (firstName < secondName)
      {
        return -1;
      }
      if (firstName > secondName)
      {
        return 1;
      }

      return 0;
    };

    const nodesSorted = nodes.slice().sort(sortLevelAndIndexIncreasingly);

    return nodesSorted;
  }

  /**
   * Updates the visibility texture of the given material based on the
   * information about currently visible nodes.
   *
   * @param {PointCloudMaterial}      material      main point cloud material used for rendering
   * @param {OctreeRenderingNode[]}   visibleNodes  list of nodes that were resolved as visible in the current frame
   */
  updateVisibilityTexture (material, visibleNodes)
  {
    //var visibilityTexture = material.visibleNodesTexture;
    const visibilityTexture = material.uniforms.visibleNodes.value;
    const visibilityData = visibilityTexture.image.data;

    // // sort by level and index, e.g. r,r0,r1,r2,r3,r4,r6,r00,r01,r02,r03,r04
    // const sortLevelAndIndexIncreasingly = (first, second) =>
    // {
    //   // note: we cannot do just (return first.name.length - second.name.length),
    //   //       it will NOT sort correctly names with same length
    //
    //   const firstName = first.name;
    //   const secondName = second.name;
    //
    //   if (firstName.length !== secondName.length)
    //   {
    //     return (firstName.length - secondName.length);
    //   }
    //
    //   // lexicographic comparisons
    //   if (firstName < secondName)
    //   {
    //     return -1;
    //   }
    //   if (firstName > secondName)
    //   {
    //     return 1;
    //   }
    //
    //   return 0;
    // };
    //
    // // copy array
    // const visibleNodesSorted = visibleNodes.slice().sort(sortLevelAndIndexIncreasingly);

    const visibleNodesSorted = this._sortNodesByLevelAndIndex (visibleNodes);

    //this.visibleNodeTextureOffsets = new Map(); // vnStart and level upgrade in shaders, but it was giving weird results

    const visibleNodesChangedFromLastFrame = !MiscUtils.areArraysEqual (visibleNodesSorted, this._visibleNodesSortedLast);
    this._visibleNodesSortedLast = visibleNodesSorted;

    if (visibleNodesChangedFromLastFrame)
    {
      this._masterCamera.flagVisualViewChange();

      console.log("updating texture");

      const colorChannelsPerPixelOfTextureRGB = 3;

      for (let i = 0, curIdxIntoData = 0; i < visibleNodesSorted.length; i++, curIdxIntoData += colorChannelsPerPixelOfTextureRGB)
      {
        const curVisibleSceneNode = visibleNodesSorted[i];

        //this.visibleNodeTextureOffsets.set(curVisibleSceneNode, i); // vnStart and level upgrade in shaders, but it was giving weird results

        // curIdxIntoData always points to the R channel of the pixel where we
        // store data associated with the current visible node
        // (remember that values in RGB texture are stored like: R G B R G B R G B)
        const RED = curIdxIntoData;
        const GREEN = curIdxIntoData+1;
        const BLUE = curIdxIntoData+2;

        // collects child nodes that are rendering nodes and are visible
        const visibleChildren = [];
        for (let j = 0; j < 8; j++)
        {
          const curChild = curVisibleSceneNode.children[j];

          // .visibleNode contains only scene nodes, but remember
          // that scene nodes can have either scene nodes OR geometry nodes as children
          if (curChild instanceof OctreeRenderingNode &&
            //curChild.sceneNode.visible && // it seems that each OctreeRenderingNode that is in visibleNodesSorted has sceneNode.visible = true
            visibleNodesSorted.indexOf (curChild) >= 0)
          {
            // speedup!
            visibleChildren.push (curChild);
          }
        }

        // no need to sort children by names, since they are inserted in
        // the correct order
        //const sortChildren = (first, second) => (first.name - second.name);
        //visibleChildren.sort (sortChildren);

        // reset values in all channels of the current pixel where we save
        // data that contains info about the node
        visibilityData[RED] = 0;
        visibilityData[GREEN] = 0;
        visibilityData[BLUE] = 0;

        // go through all visible scene node children of the visible node
        // and create a bit mask that encodes their indices
        // (we don't have to care whether the visible node itself is geometry
        // or scene node, because we only want to encode scene nodes. And if
        // a visible node is a scene node, then it surely will be a children of some
        // visible node that is a scene node. Why? Because root octree node is
        // always a scene node, and if visible nodes list is not empty, then root
        // is always present.
        for (let j = 0; j < visibleChildren.length; j++)
        {
          const child = visibleChildren[j];

          // get the last digit (index of the child)
          const index = parseInt (child.name.substr (-1));
          //var index = parseInt(child.name.substring(child.name.length-1));

          // the bit mask creation (just flips on the byte which index corresponds to)
          // example for bit mask:
          //   if children of the node have indices 0, 4 and 7, the mask will be: 10001001
          //   (because: Math.pow (2,0) + Math.pow (2,4) + Math.pow (2,7) =
          //   = 1 + 16 + 128 = 145 as decimal = 10001001 in binary
          visibilityData[RED] += Math.pow (2, index);

          // we also save the offset of the 0-th visible child at which
          // it's stored in the .visibleNodesSorted array (offset = diff between node
          // position and child position)
          if (j === 0)
          {
            // find index of the child in the .visibleNodesSorted array
            const vArrayIndex = visibleNodesSorted.indexOf (child);

            // how much indices we must add to the index of the node in order to
            // get to the position of its 0-th visible child?
            const offset = vArrayIndex - i;

            // old version: 1 channel for encoding, probably could cause problems
            // when the number is > 256
            //visibilityData[GREEN] = offset;

            // new version: use 2 channels for encoding
            visibilityData[GREEN] = offset >> 8;
            visibilityData[BLUE] = offset % 256;
          }

        } // end iteration through visible children of visible node

      } // end iteration through all visible nodes

      visibilityTexture.needsUpdate = true;
    }

  }

  /**
   * IMPORTANT:
   * The result of this method, i.e. values of .visibleBounds, is nowhere used.
   *
   * Also there seems to be an error with the leaf determination.
   */
  updateVisibleBounds ()
  {
    const leafNodes = [];

    for (let i = 0; i < this.visibleNodes.length; i++)
    {
      const node = this.visibleNodes[i];

      let isLeaf = true;

      // FIXME
      // the determination of leaf is maybe wrong since it seems that it depends
      // on the order of children

      // case 1: leaf
      // second-last child is scene node that has visible three.scene node -> no leaf
      // last child is geometry -> leaf

      // case 2: no leaf
      // second-last child is geometry -> leaf
      // last child is scene node that has visible three.scene node -> no leaf

      for (let j = 0; j < node.children.length; j++)
      {
        const child = node.children[j];

        if (child instanceof OctreeRenderingNode)
        {
          isLeaf = isLeaf && !child.sceneNode.visible;
        }
        else if (child instanceof OctreeGeometryNode)
        {
          isLeaf = true;
        }

        // I think that the correct solution would be to delete the if/else if above
        // and replace with just the following:

        // if (child instanceof OctreeRenderingNode && child.sceneNode.visible)
        // {
        //   isLeaf = false;
        //   break;
        // }
      }

      if (isLeaf)
      {
        leafNodes.push (node);
      }
    }

    this.visibleBounds.min = new THREE.Vector3 (Infinity, Infinity, Infinity);
    this.visibleBounds.max = new THREE.Vector3 (-Infinity, -Infinity, -Infinity);

    for (let i = 0; i < leafNodes.length; i++)
    {
      const node = leafNodes[i];

      this.visibleBounds.expandByPoint (node.boundingBox.min);
      this.visibleBounds.expandByPoint (node.boundingBox.max);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // MOVING THE WHOLE POINT CLOUD
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Moves the whole octree to the coordinate origin [0,0,0] ?
   */
  moveToOrigin ()
  {
    this.position.set (0, 0, 0);

    this.updateMatrixWorld (true);

    const box = this.boundingBox;
    const transform = this.matrixWorld;
    const tBox = GeometricUtils.computeTransformedBoundingBox (box, transform);

    this.position.set (0, 0, 0).sub (tBox.getCenter (new Vector3()));
  }

  /**
   * ??? Seems like this moves the whole octree to the same Y level as is
   * the minimum Y of the octree bounding box.
   */
  moveToGroundPlane ()
  {
    this.updateMatrixWorld (true);

    // TODO same 3 lines as in moveToOrigin() and as in function getBoundingBoxWorld(), can be replaced
    const box = this.boundingBox;
    const transform = this.matrixWorld;
    const tBox = GeometricUtils.computeTransformedBoundingBox (box, transform);

    console.log("MOVE: ", tBox.min.y);

    this.position.y += -tBox.min.y;
  }

  /**
   * ??? Transforms bounding box of the octree to the world coordinates?
   */
  getBoundingBoxWorld ()
  {
    this.updateMatrixWorld (true);

    const box = this.boundingBox;
    const transform = this.matrixWorld;
    const tBox = GeometricUtils.computeTransformedBoundingBox (box, transform);

    return tBox;
  }

  //////////////////////////////////////////////////////////////////////////////
  //
  //////////////////////////////////////////////////////////////////////////////

  getVisibleExtent ()
  {
    return this.visibleBounds.applyMatrix4 (this.matrixWorld);
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV] experiments
  //////////////////////////////////////////////////////////////////////////////

  // _dbg_visibilityTextureOffsets()
  // {
  //   // saves data like this:
  //   //    visibilityData[GREEN] = vArrayIndex - i;
  //
  //   // shader interprets like this:
  //   //    iOffset += (value.g * 255.0) + numberOfOnes(mask, index - 1.0);
  //   function oldOffset(vArrayIndex, i)
  //   {
  //     let offset = ((vArrayIndex - i) * 255.0);
  //     return offset;
  //   }
  //
  //   // saves data like this:
  //   //    visibilityData[GREEN] = (vArrayIndex - i) >> 8;
  //   //    visibilityData[BLUE] = (vArrayIndex - i) % 256;
  //
  //   // shader interprets like this:
  //   //    iOffset += (value.g * 255.0) * 256.0 + (value.b * 255.0) + numberOfOnes(mask, index - 1.0);
  //   function newOffset(vArrayIndex, i)
  //   {
  //     let offset = (((vArrayIndex - i) >> 8) * 255.0) * 256.0 + (((vArrayIndex - i) % 256) * 255.0);
  //     return offset;
  //   }
  //
  //   function testOffsets(vArrayIndex, i)
  //   {
  //     const oldRes = oldOffset(vArrayIndex,i);
  //     const newRes = newOffset(vArrayIndex,i);
  //
  //     const res = oldRes === newRes;
  //
  //     if (res)
  //     {
  //       console.log(`%c ${newRes}, OK!`, "color: lime");
  //     }
  //     else
  //     {
  //       console.log(`%c !!! new = ${newRes}, old = ${oldRes}, FAIL !`, "color: red");
  //     }
  //   }
  //
  //   // Gives same results for I think all numbers up to 2^32.
  //   // However, the reason why new version was created is, I suppose, that when
  //   // we store number in a channel, then we can store only values up to 256
  //   // since one channel has 8b precision.
  //   // The new version uses 2 channels, so that's 16b available (around 65 000)
  //   // Our test giving the same results is probably due to the fact that
  //   // the test isn't run on CPU+GPU, but just on CPU in JavaScript.
  // }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 *
 * @type {PointCloud}
 * @private
 */
PointCloud._instance = null;


////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

export {PointCloud};
