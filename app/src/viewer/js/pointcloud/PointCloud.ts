import {
  Object3D,
  Sphere,
  Vector3,
  Box3,
  Group,
  PerspectiveCamera,
  Matrix4,
  Frustum,
  DataTexture,
} from "three";
import {
  CAMERA_INSIDE_SPHERE,
  computeRadiusOfProjectedSphereNormalized,
  computeRadiusOfProjectedSphereScreen,
  computeRadiusOfProjectedSphereScreenOrtho,
  computeTransformedBoundingBox,
} from "../utils/GeometricUtils";
import {PointCloudMaterial} from "../materials/PointCloudMaterial";
import {DepthPointCloudMaterial} from "../materials/DepthPointCloudMaterial";
import {GarbageCollectorLRU} from "../memory/GarbageCollectorLRU";
import {Limitbox} from "../volume/Limitbox";
import {OctreeGeometryNode, OctreeGeometryNodeDisposeHandler} from "./OctreeGeometryNode";
import {OctreeRenderingNode} from "./OctreeRenderingNode";
import {areArraysEqual} from "../utils/MiscUtils";
import {BinaryHeap} from "../other/BinaryHeap";
import {PointCloudDummyColorMaterial} from "../materials/PointCloudDummyColorMaterial";
import {
  clipModeSelector,
  devLockVisibleNodesSelector,
  devShowOctreeBoundingBoxSelector,
  displayMaxVisiblePointsSelector,
  displayMinNodePixelSizeSelector,
  orbitNavDollySpeedSelector,
  pointColorTypeSelector,
  pointShapeSelector,
  StateSelector, useEDLSelector,
} from "../../../store/selectors";
import {ClipMode, PointColorType, PointShape} from "../../../types/enums";
import {SelectorsOverride, StoreWatcher} from "../../../store/StoreWatcher";
import {OctreeInfo} from "./OctreeInfo";
import {Picking} from "../picking/Picking";
import {MasterCamera} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {Store} from "redux";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {MAX_SIMULTANEOUSLY_LOADING_NODES} from "../app/constants/PointCloudDataLoadSettings";
import {BoxVolume} from "../volume/BoxVolume";
import {sortNodesByLevelAndIndex} from "./pointCloudUtils";
import {AppState} from "../../../store/state/definition/AppState";
import {DebugText} from "../other/DebugText";
import {MainPointCloudMaterial} from "../materials/MainPointCloudMaterial";
import {ApplicationObjectsManager} from "../other/objects_management/ApplicationObjectsManager";
import {computeFrustumInObjectSpace} from "../utils/RenderingUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * @see PointCloud#_computeNodeVisibilityImportance
 */
const NODE_VISIBILITY_IMPORTANCE_WEIGHT_DONT_DRAW = -1;

/**
 * Orthographic camera should modify minimum node pixel size value used in
 * node visibility algorithm. This value multiplies the minimum node pixel
 * size from store, and result value is used as min node pixel size for ortho
 * camera.
 *
 * Update: Currently set to `1` so it actually doesn't modify anything,
 * seems like it's working better.
 *
 * @see AppState.options.displaySettings.displayMinNodePixelSize
 * @see PointCloud#updateVisibility
 */
const MIN_NODE_PIXEL_SIZE_FACTOR_FOR_ORTHO_CAMERA = 1;

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents an octal tree data structure that is used for efficient rendering
 * of the point cloud. Contains methods for determining which nodes shall be
 * rendered and which not, for tracking currently visible nodes, for updating
 * the main point cloud material based on the obtained visibility info and such.
 */
class PointCloud extends Object3D
{
  /////////////////////////////////////////////////////////////
  // APP REFERENCES
  /////////////////////////////////////////////////////////////

  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;
  private readonly _picking: Picking;
  private readonly _masterCamera: MasterCamera;
  private readonly _applicationWindow: ApplicationWindow;

  private _masterRenderer: MasterRenderer;

  private readonly _pointCloudInfo: PointCloudInfo;

  /////////////////////////////////////////////////////////////
  // GEOMETRY INFO AND ROOT REFERENCE
  /////////////////////////////////////////////////////////////

  private readonly _octreeInfo: OctreeInfo;

  /**
   * Root node of the octree.
   */
  private _root: OctreeGeometryNode | OctreeRenderingNode;

  /////////////////////////////////////////////////////////////
  // BOUNDING VOLUMES ASSIGNMENT
  /////////////////////////////////////////////////////////////

  // TODO this isn't true, Object3D doesn't have box and sphere...
  // Since the class actually extends Three.js Object3D class,
  // we need to provide the bounding box (and sphere) for it.
  // Do not rename those, or the stuff would get broken.

  boundingBox: Box3;
  boundingSphere: Sphere;

  /////////////////////////////////////////////////////////////
  // COMPUTING WORLD BOUNDING BOX
  /////////////////////////////////////////////////////////////

  /**
   * Bounding box in a world space. Used for finding absolute minimum and
   * maximum height present in the point cloud.
   */
  private readonly _boundingBoxWorld: Box3;

  /////////////////////////////////////////////////////////////
  // VISIBILITY LISTS AND VARIABLES
  /////////////////////////////////////////////////////////////

  /**
   * Rendering nodes visible in the last frame. In other words, nodes that
   * were actually rendered.
   */
  private _visibleNodes: OctreeRenderingNode[] = [];

  /**
   * Nodes visible in the last frame, sorted lexicographically by their names,
   * (for example, such sorting by name could look like [r,r0,r1,r2,r3,r4,r6,r00,r01,r02,r03,r04],
   * but of course the actual elements of the array are node references, not
   * the names).
   *
   * Contains same elements as are in ._visibleNodes, but sorted.
   *
   * @see PointCloud#_visibleNodes
   */
  private _visibleNodesSortedLast: OctreeRenderingNode[] = [];

  /**
   * Total number of points that should be visible (rendered). In other words,
   * number of points that would be visible if we could render all nodes right
   * away (i.e. without downloading them).
   *
   * It is NOT a sum of points from ._visibleNodes!
   */
  private _numVisiblePoints = 0;

  /////////////////////////////////////////////////////////////
  // NODES LOADING INFO
  /////////////////////////////////////////////////////////////

  /**
   * Number of nodes that were currently being loaded after the last .update()
   * call (and thus also .updateVisibility()) finished.
   *
   * @see PointCloud#update
   * @see PointCloud#updateVisibility
   * @see OctreeInfo#getNumNodesLoading
   */
  private _cntNodesLoadingAfterLastUpdate = 0;

  /**
   * How much of the nodes have been downloaded yet from all nodes that should
   * be currently visible, e.g. if it's 0.75 then it means that 75% of nodes
   * that should be visible have been downloaded and also rendered.
   * The remaining 25% needs to be downloaded and thus cannot be rendered at
   * the moment. The values are in the range [0,1].
   */
  private _nodesLoadProgress = 0;

  /////////////////////////////////////////////////////////////
  // MATERIALS
  /////////////////////////////////////////////////////////////

  // TODO rename to mainMaterial?
  /**
   * The main material used for rendering the points in the point cloud.
   */
  private readonly _material: MainPointCloudMaterial;

  private readonly _materialDummyColor: PointCloudDummyColorMaterial;

  /**
   * Material used for depth pass in some rendering modes (e.g. when splats
   * are on).
   */
  private readonly _depthMaterial: DepthPointCloudMaterial;

  /////////////////////////////////////////////////////////////
  // MISC
  /////////////////////////////////////////////////////////////

  private _applicationObjectsManager: ApplicationObjectsManager;

  /**
   * Garbage collector (sort of) that tries to free unused data, i.e. nodes.
   * Currently a doubly-linked-list of the least recently used nodes.
   */
  private readonly _garbageCollector: GarbageCollectorLRU;

  /**
   * Scene graph node where are stored all meshes that visualize rendered
   * nodes' bounding boxes. The visualization on/off definition is controlled from
   * the store.
   *
   * @see AppState.options.devSettings.devShowOctreeBoundingBox
   */
  private readonly _boundingBoxVisualizationHelpersSceneNode = new Group();

  /**
   * Inversion of the world matrix of the point cloud. Computed in .update().
   *
   * @see PointCloud#update
   */
  private _worldMatrixInverse = new Matrix4();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      picking,
      octreeInfo,
      masterCamera,
      referenceFrame,
      applicationWindow,
      store,
      pointCloudInfo,
    }:
      {
        picking: PointCloud["_picking"],
        octreeInfo: PointCloud["_octreeInfo"],
        masterCamera: PointCloud["_masterCamera"],
        referenceFrame: Object3D,
        applicationWindow: PointCloud["_applicationWindow"],
        store: PointCloud["_store"],
        pointCloudInfo: PointCloud["_pointCloudInfo"],
      }
  )
  {
    super();

    /////////////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////////////

    // Since we currently don't allow rendering of multiple point clouds,
    // forbid creation of more than 1 instance.
    if (PointCloud._instance)
    {
      throw new Error(`Tried to create an instance of PointCloud, but it
      already exists. Only one instance is allowed.`);
    }

    /////////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////////

    // [DEV]
    PointCloud._instance = this;

    this._store = store;
    this._storeWatcher = new StoreWatcher (store);
    this._picking = picking;
    this._masterCamera = masterCamera;
    this._applicationWindow = applicationWindow;
    this._pointCloudInfo = pointCloudInfo;

    this._octreeInfo = octreeInfo;

    // important!
    picking.setReferenceToPointCloudOctree (this);
    picking.setReferenceToMasterCamera (masterCamera);

    /////////////////////////////////////////////////////////////
    // GEOMETRY INFO AND ROOT REFERENCE
    /////////////////////////////////////////////////////////////

    this._root = octreeInfo.getRoot();

    /////////////////////////////////////////////////////////////
    // BOUNDING VOLUMES ASSIGNMENT
    /////////////////////////////////////////////////////////////

    // Note: since the class actually extends Three.js Object3D class,
    // we need to provide the bounding box (and sphere) for it.

    this.boundingBox = this._octreeInfo.getTightBoundingBox();
    this.boundingSphere = this.boundingBox.getBoundingSphere (new Sphere());

    /////////////////////////////////////////////////////////////
    // SCENE GRAPH
    /////////////////////////////////////////////////////////////

    this.add (this._boundingBoxVisualizationHelpersSceneNode);

    /////////////////////////////////////////////////////////////
    // UPDATING MATRIX
    /////////////////////////////////////////////////////////////

    // Note: remember, this object is Object3D, so it has its matrix

    this.position.sub (octreeInfo.getOffset());

    // to be sure, call both
    this.updateMatrix ();
    this.updateMatrixWorld (true);

    /////////////////////////////////
    // ADDING TO SCENE GRAPH
    /////////////////////////////////

    // note: must be before modifying .position with offset and updating matrix,
    // otherwise e.g. box volumes handles scales are messed up

    // connect the point cloud with the scene, or more precisely, to the
    // reference frame
    referenceFrame.add (this);

    // now that the point cloud octree has been created, don't forget to
    // perform setter injection into the master camera
    masterCamera.setReferenceToPointCloud (this);

    /////////////////////////////////////////////////////////////
    // COMPUTING WORLD BOUNDING BOX
    /////////////////////////////////////////////////////////////

    // TODO Maybe we should compute this dynamically?
    this._boundingBoxWorld = computeTransformedBoundingBox (this.boundingBox, this.matrixWorld);

    /////////////////////////////////////////////////////////////
    // MATERIALS
    /////////////////////////////////////////////////////////////

    this._material = new MainPointCloudMaterial (
      {
        pointCloud: this,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      });

    this._materialDummyColor = new PointCloudDummyColorMaterial (
      {
        pointCloud: this,
        mainPointCloudMaterial: this._material,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      });

    this._depthMaterial = new DepthPointCloudMaterial (
      {
        pointCloud: this,
        mainPointCloudMaterial: this._material,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      }
    );

    /////////////////////////////////////////////////////////////
    // MISC
    /////////////////////////////////////////////////////////////

    this._garbageCollector = new GarbageCollectorLRU(
      {
        store: store,
      });

    /////////////////////////////////////////
    // SUBSCRIPTIONS
    /////////////////////////////////////////

    const flagVisualViewChange = () => masterCamera.flagVisualViewChange();

    // we need to flag that a view has visually changed when these two are
    // changed
    this._storeWatcher.watchChange(
      {
        selector: displayMinNodePixelSizeSelector,
        changeCallback: (value) =>
        {
          flagVisualViewChange();
        },
        fireOnInit: true,
        propertyName: "displayMinNodePixelSize",
      });

    this._storeWatcher.watchChange(
      {
        selector: displayMaxVisiblePointsSelector,
        changeCallback: (value) =>
        {
          flagVisualViewChange();
        },
        fireOnInit: true,
        propertyName: "displayMaxVisiblePoints",
      });
  }

  //////////////////////////////////////////////////////////////////////////////
  // INITIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Setter injection.
   */
  setReferenceToMasterRenderer (masterRenderer: MasterRenderer)
  {
    this._masterRenderer = masterRenderer;
  }

  /**
   * Setter injection.
   */
  setReferenceToApplicationObjectsManager (applicationObjectsManager: ApplicationObjectsManager)
  {
    this._applicationObjectsManager = applicationObjectsManager;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getNodesLoadProgress()
  {
    return this._nodesLoadProgress;
  }

  getBoundingBox()
  {
    return this.boundingBox;
  }

  getBoundingSphere()
  {
    return this.boundingSphere;
  }

  getDepthMaterial()
  {
    return this._depthMaterial;
  }

  getMaterialDummyColor()
  {
    return this._materialDummyColor;
  }

  getMaterial()
  {
    return this._material;
  }

  getOctreeInfo()
  {
    return this._octreeInfo;
  }

  getPointCloudInfo()
  {
    return this._pointCloudInfo;
  }

  getBoundingBoxWorld()
  {
    return this._boundingBoxWorld;
  }

  getVisibleNodes()
  {
    return this._visibleNodes;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Update function called each frame. Potentially resolves visibility of nodes
   * from the point cloud octree, updates rendering materials appropriately and
   * tries to free memory by garbage collecting of unused nodes.
   */
  update ()
  {
    this._material.updateMaterial ();
    this._depthMaterial.updateMaterial ();

    // Update only if rendering is allowed to happen (which is practically same
    // as: update only if view has changed) OR if number of nodes that are being
    // currently loaded changes. When the number changes, it means that some nodes
    // finished loading and were added to the scene, thus they can affect
    // the visibility.
    if (
      this._masterRenderer.getRendererPointcloud().shouldRenderMainScene() ||
      (this._octreeInfo.getNumNodesLoading() !== this._cntNodesLoadingAfterLastUpdate)
    )
    {
      this._worldMatrixInverse.getInverse (this.matrixWorld);

      this._applicationObjectsManager.limitboxManager.updateLimitboxesInMaterialShaders ([
        this._material,
        this._depthMaterial,
        this._materialDummyColor,
      ]);

      this.updateVisibility();

      this._material.tryUpdateVisibilityTexture ();

      this._garbageCollector.freeMemory();

      this._cntNodesLoadingAfterLastUpdate = this._octreeInfo.getNumNodesLoading();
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
   */
  updateVisibility()
  {
    // [DEV]
    //this.nodesClippedByLimitbox = [];

    if (devLockVisibleNodesSelector (this._store.getState()) === true)
    {
      return;
    }

    const {frustumInPointCloudSpace, cameraPositionInPointCloudSpace} = this._computeFrustumAndCameraInPointCloudSpace();

    /**
     * New list of rendering nodes that are being rendered. This means that
     * corresponding geometry node is visible.
     *
     * Will replace ._visibleNodes when the method is finished.
     *
     * @see PointCloud#_visibleNodes
     */
    const visibleNodesNew: OctreeRenderingNode[] = [];

    /**
     * Geometry nodes that should be visible (rendered), but we haven't yet
     * downloaded their data from the server. Nodes in the list are ordered
     * by their priority (the most important first).
     */
    const geometryNodesToLoad: OctreeGeometryNode[] = [];

    ////////////////////////////////////////////////////
    // PREPARATION STAGE
    ////////////////////////////////////////////////////

    ///////////////////////////////////////
    // BOX VISUALIZATION PREPARATION [DEV]
    ///////////////////////////////////////

    const showBoundingBox = devShowOctreeBoundingBoxSelector (this._store.getState());

    // make the entire screen graph node with helpers visible and hide all
    // helpers; as we proceed with the visibility algorithm, displayed nodes
    // will turn visibility of their helpers on
    if (showBoundingBox)
    {
      this._boundingBoxVisualizationHelpersSceneNode.visible = true;

      this._boundingBoxVisualizationHelpersSceneNode.children.forEach (boundingBoxVisualizationHelper =>
      {
        boundingBoxVisualizationHelper.visible = false;
      });
    }
    // hide the entire scene graph node with helpers
    else
    {
      this._boundingBoxVisualizationHelpersSceneNode.visible = false;
    }

    /////////////////////////////////
    // ALGORITHM PREPARATION
    /////////////////////////////////

    this._numVisiblePoints = 0;

    // first, hide rendering nodes that were visible (rendered) in the last frame
    for (let visibleNode of this._visibleNodes)
    {
      visibleNode.setSceneNodeVisibility (false);
    }

    /**
     * Counter of nodes that "should be rendered" (which doesn't necessarily means
     * that the node actually will be rendered) for the current view.
     * All nodes that are inserted into the priority queue increase this counter.
     */
    let cntNodesFromCurrentViewTotal = 0;

    /**
     * Counter of nodes that "should have been rendered", but were rejected from
     * rendering.
     */
    let cntNodesRejectedFromCurrentView = 0;

    ////////////////////////////////////////////////////
    // DETERMINING CURRENTLY VISIBLE NODES
    ////////////////////////////////////////////////////

    // we will traverse nodes with the highest weight (importance) first
    // i.e. weight 0 = least importance,
    // weight 1 = bigger importance,
    // weight 100 = even bigger importance etc.
    const priorityQueue = new BinaryHeap
      <{
        node: OctreeGeometryNode | OctreeRenderingNode,
        weight: number,
        parent: OctreeRenderingNode | OctreeGeometryNode | null,
      }> (heapElement =>
    {
      // (the implementation is actually a min-heap, so we have to flip the
      // weight, so the heap element with highest weight will get processed
      // as the next one)
      return (1 / heapElement.weight);
    });

    priorityQueue.push
                 (
                   {
                     node: this._root,
                     weight: Number.MAX_VALUE,
                     parent: null,
                   },
                 );

    // traverse nodes based on their priority
    while (priorityQueue.size () > 0)
    {
      ///////////////////////////////////////////////////////////////////
      // INIT
      ///////////////////////////////////////////////////////////////////

      cntNodesFromCurrentViewTotal++;

      const element = priorityQueue.pop ();

      const geometryOrSceneNode = element.node;

      const parent = element.parent;

      ///////////////////////////////////////////////////////////////////
      // REJECTING THE NODE UPFRONT
      ///////////////////////////////////////////////////////////////////

      // check if the node is even visible from the camera
      const nodeInFrustum = frustumInPointCloudSpace.intersectsBox (geometryOrSceneNode.getBoundingBox());

      // check if node is clipped out by the limitbox
      let nodeClippedByLimitbox = this._isNodeClippedOutByLimitbox (geometryOrSceneNode, this._applicationObjectsManager.limitboxManager.getMainLimitbox());

      // [DEV]
      // if (nodeClippedByLimitbox)
      // {
      //   this.nodesClippedByLimitbox.push (geometryOrSceneNode);
      // }

      const visiblePointsTarget: number = displayMaxVisiblePointsSelector(this._store.getState());

      // total number of visible points (currently visible + this node's points)
      // must not exceed budget, if it does, we consider the node
      // not visible and won't render it
      const pointsFromNodeWithinBudget = (this._numVisiblePoints + geometryOrSceneNode.getNumPoints() <= visiblePointsTarget);

      const visible = nodeInFrustum && !nodeClippedByLimitbox && pointsFromNodeWithinBudget;
      if (!visible)
      {
        cntNodesRejectedFromCurrentView++;

        continue;
      }

      // Increase counter of points that should be rendered.
      // It's important to increase the counter here at the beginning!
      // We don't care whether the node is actually rendered or not, for the
      // purposes of counting visible points, we consider each processed node
      // as rendered, since eventually even all nodes that appear in the queue
      // will be rendered.
      // If we would count only point from actually rendered nodes, it would
      // fuck up our system of rejecting nodes upfront based on
      // the exceeded point budget.
      this._numVisiblePoints += geometryOrSceneNode.getNumPoints();

      ///////////////////////////////////////////////////////////////////
      // DOWNLOADING NODE DATA AND PREPARING FOR RENDERING, IF NECESSARY
      ///////////////////////////////////////////////////////////////////

      const geometryNode: OctreeGeometryNode | null = (geometryOrSceneNode instanceof OctreeGeometryNode)  ? geometryOrSceneNode : null;
      let renderingNode: OctreeRenderingNode | null = (geometryOrSceneNode instanceof OctreeRenderingNode) ? geometryOrSceneNode : null;

      // The principle:
      // If we have a geometry node whose parent is rendering node, we
      // shall create a rendering node for it, if the geometry data is ready
      // if the geometry data is not ready, we schedule it for download.
      // More precisely: we start with geometry node at the octree root,
      // that is transformed into rendering node,
      // then in the end we add all children to the queue (whether the current
      // node is geometry or rendering doesn't matter).
      // So soon after start, the root is rendering node and it has .children
      // who are geometry nodes and as the time progresses, .children that are
      // geometry nodes became rendering nodes and the whole process is repeated
      // to the lower parts of the octree.

      // When it's geometry node with rendering node as the parent (or when
      // it's geometry node and it's the root of the whole octree),
      // then it means we have parent's geometry data ready and we are rendering
      // it, and since we reached this node, we want to render it as well,
      // but first, we need to check if its geometry data has been downloaded.
      // If it was, we create rendering node for this geometry node, otherwise
      // we schedule (request) download of the geometry data.
      if (geometryNode && (!parent || parent instanceof OctreeRenderingNode))
      {
        // if geometry is loaded, create a rendering node
        if (geometryNode.isLoaded())
        {
          renderingNode = new OctreeRenderingNode ({
            geometryNode                             : geometryNode,
            parent                                   : parent as OctreeRenderingNode,
            sceneGraphNodeForBoundingBoxVisualization: this._boundingBoxVisualizationHelpersSceneNode,
            mainPointCloudMaterial                   : this._material,
          });

          // is it a root?
          if (!parent)
          {
            this._addRenderingNodeAsRoot (renderingNode);
          }
          // inner node
          else
          {
            this._addRenderingNodeAsInnerNode (parent as OctreeRenderingNode, renderingNode);
          }

          // When a OctreeGeometryNode is disposed, replace reference
          // to OctreeRenderingNode with OctreeGeometryNode as it was before
          // it was loaded.
          const disposeHandler: OctreeGeometryNodeDisposeHandler = ((parentRenderingNode: OctreeRenderingNode, renderingNode: OctreeRenderingNode) =>
          {
            return () =>
            {
              // TODO temporary: added parent guard, because there was an eror in Neratov model where parent was undefined
              // TODO - probably ok now, it was because we were setting too few points
              // TODO: if point budget is less than number of points in all visible nodes, nothing is visible, warn against it
              if (parentRenderingNode)
              {
                parentRenderingNode.removeChildRenderingNode (renderingNode);

                this._picking.invalidatePickingMap();
              }
            }
          })(parent as OctreeRenderingNode, renderingNode);

          renderingNode.getGeometryNode().addOneTimeDisposeHandler (disposeHandler);
        }

        // The unloaded list will be used for execution of geometry data download.
        // The should-be-visible list will be used to determine how much "incomplete"
        // our view is, since it contains number of nodes that SHOULD be visible.
        // Number of nodes that are visible is given by .visibleNode, see further
        if (!geometryNode.isLoaded())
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

      // How and when this can happen? Well, for example at the start of the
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
        this._garbageCollector.markNodeAsRecentlyUsed (renderingNode.getGeometryNode());

        // make the node as visible (necessary, since we hid all nodes
        // at the beginning)
        renderingNode.setSceneNodeVisibility (true);

        // store rendering node into the visible list
        visibleNodesNew.push (renderingNode);

        // root
        if (!renderingNode.hasParent())
        {
          renderingNode.updateSceneNodeWorldMatrix (this.matrixWorld);
        }
        // inner node
        else
        {
          renderingNode.updateSceneNodeWorldMatrix (renderingNode.getParent().getSceneNodeWorldMatrix());
        }

        // show bounding box if requested
        if (showBoundingBox)
        {
          renderingNode.showBoundingBoxVisualizationHelper();
        }
        // else: the whole scene graph node with helpers is invisible, so we
        // don't need to do anything
      }

      ////////////////////////////////////////
      // ADDING NODE CHILDREN TO QUEUE
      ////////////////////////////////////////

      const node = renderingNode || geometryNode;

      // add child nodes to priority queue
      for (let i = 0; i < 8; i++)
      {
        const childNode: OctreeGeometryNode | OctreeRenderingNode = node.getChildren()[i];

        // i-th child does not exist
        if (!childNode)
        {
          continue;
        }

        // compute priority of the current child node
        const weight = this._computeNodeVisibilityImportance ({
          node                           : childNode,
          screenWidth                    : this._applicationWindow.displayWindowWidth,
          screenHeight                   : this._applicationWindow.displayWindowHeight,
          cameraPositionInPointCloudSpace: cameraPositionInPointCloudSpace,
        });

        if (weight === NODE_VISIBILITY_IMPORTANCE_WEIGHT_DONT_DRAW)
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
    // UPDATING VISIBLE LISTS AND NODES LOADING INFO
    ////////////////////////////////////////////////////

    this._visibleNodes = visibleNodesNew;

    this._updateNodesLoadProgress (cntNodesFromCurrentViewTotal, visibleNodesNew.length, cntNodesRejectedFromCurrentView);

    ////////////////////////////////////////////////////
    // EXECUTING DOWNLOAD OF GEOMETRY DATA FOR NODES
    ////////////////////////////////////////////////////

    this._loadRequestedGeometries (geometryNodesToLoad);

    // [DEV]
    //DebugText.print (`saved limitbox pts: ${this.nodesClippedByLimitbox.map (node => node.numPoints).reduce ((acc, val) => acc + val, 0)}`);
  }

  /**
   * Updates % progress indicating how much we yet have to load until the current
   * view is completely loaded.
   *
   * @param cntNodesFromCurrentViewTotal      number of nodes that were tried to be rendered for the current view (were in the priority queue in .updateVisibility())
   * @param cntNodesRenderedFromCurrentView   number of nodes that were actually rendered (on the screen) for the current view
   * @param cntNodesRejectedFromCurrentView   some of cntNodesFromCurrentViewTotal were rejected from rendering (because of the insufficient point budget or because the projected node size was too small)
   */
  private _updateNodesLoadProgress (cntNodesFromCurrentViewTotal: number, cntNodesRenderedFromCurrentView: number, cntNodesRejectedFromCurrentView: number)
  {
    // We know the total number of nodes that were/will be actually
    // rendered (cntNodesRenderedFromCurrentView), and we know the number of nodes
    // that "should have been" rendered (cntNodesFromCurrentViewTotal); some
    // of these cntNodesFromCurrentViewTotal can't be rendered (are rejected)
    // e.g. because their geometry data isn't downloaded yet.
    // Knowing all this info means we can compute the ratio that tells us
    // "you have downloaded 0.75 of data needed to display the point cloud
    // in the current view", where 0.75 means 75%.
    // For the computation to be absolutely right, we subtract
    // the number of nodes that should have been rendered, but were rejected
    // from rendering. Why? Because those do not affect the view, so the user
    // doesn't need to know about them. He needs to know about the progress of
    // nodes that affect the view.

    const cntNodesAffectingView = cntNodesFromCurrentViewTotal - cntNodesRejectedFromCurrentView;

    // (no nodes visible on the screen - happens e.g. when user pans with
    // the view such that whole point cloud goes out of the screen)
    if (cntNodesAffectingView === 0)
    {
      // We assign 1, since we can say that 100% of nodes (that are necessary
      // for the current view to be complete) are loaded :)

      // (we need to keep the if condition, otherwise we would get Infinity
      // result in the progress because of the division by 0)
      this._nodesLoadProgress = 1;
    }
    else
    {
      this._nodesLoadProgress = cntNodesRenderedFromCurrentView / cntNodesAffectingView;
    }
  }

  /**
   * Loads next few unloaded geometries that were scheduled (requested) for
   * download during the .updateVisibility().
   *
   * @see PointCloud#updateVisibility
   * @param requestedGeometries       we'll start loading some or all of those nodes; note that since the nodes were processed in .updateVisibility() based on the priority, they are also ordered by importance in the list, i.e. the first node in the list is the most important
   */
  private _loadRequestedGeometries (requestedGeometries: OctreeGeometryNode[])
  {
    // (we will load like 3-5 unloaded geometries; if there are less than 3-5,
    // we load all of them)
    for (let i = 0; i < Math.min (MAX_SIMULTANEOUSLY_LOADING_NODES, requestedGeometries.length); i++)
    {
      requestedGeometries[i].load ();
    }
  }

  private _addRenderingNodeAsRoot (octreeRenderingNode: OctreeRenderingNode)
  {
    this._root = octreeRenderingNode;

    // Since the node is root, it will add it as a children to PointCloud.
    // This is most likely for the purpose of some matrix transformations,
    // since PointCloud is actually Object3D;
    // Other nodes need not to be added to the PointCloud since
    // they are below the root, so the transformations will apply to them
    // however, the will need to be added under their parents.
    this.add (octreeRenderingNode.getSceneNode());

    // set correct transformation for the three.js scene node
    octreeRenderingNode.updateSceneNodeWorldMatrix (this.matrixWorld);
  }

  private _addRenderingNodeAsInnerNode (octreeRenderingNodeParent: OctreeRenderingNode, octreeRenderingNode: OctreeRenderingNode)
  {
    octreeRenderingNodeParent.addChildRenderingNode (octreeRenderingNode);

    octreeRenderingNode.updateSceneNodeWorldMatrix (octreeRenderingNodeParent.getSceneNodeWorldMatrix());
  }

  /**
   * Computes the weight (aka importance) of the node for the visibility
   * algorithm (for inserting into the priority queue). If we simplify it, the
   * result depends on how many pixels node would cover when rendered on the
   * screen (more pixels covered = more important node; please be aware this was
   * a simplification, we actually don't count number of pixels, see the code).
   *
   * @param   node                  octree node (either geometry or rendering)
   * @param   screenWidth           width of the rendering area
   * @param   screenHeight          height of the rendering area
   * @param   cameraPositionWorld   position of the camera in the world space
   * @returns                       weight of the node that will be used for inserting into the priority queue in the visibility algorithm; -1 when we shouldn't render the node (too small rendered area) thus also we won't insert it into the priority queue, MAX when we definitely need to render the node (we're inside the node), otherwise a number
   */
  private _computeNodeVisibilityImportance (
    {
      node,
      screenWidth,
      screenHeight,
      cameraPositionInPointCloudSpace,
    }:
      {
        node: OctreeGeometryNode | OctreeRenderingNode,
        screenWidth: number,
        screenHeight: number,
        cameraPositionInPointCloudSpace: Vector3,
      }
  ): number
  {
    // weight with what the child node will be inserted into the priority queue
    let weight;

    let minNodePixelSize;
    let screenPixelRadius;

    const camera = this._masterCamera.getCameraThree();

    if (camera instanceof PerspectiveCamera)
    {
      // IMPORTANT: Bear in mind that we don't need rendering node for these
      // computations, geometry node suffices. What's more, we don't even
      // need for the geometry node to be loaded! That's because we use only
      // node's bounding sphere in the computation and that is known right
      // from the start for all nodes.

      // Compute normalized length of radius of node's bounding sphere after
      // it is projected (rendered) on the screen (i.e. the length is in image
      // space, or to be more precise, some kind of normalized device space;
      // that doesn't matter, the important thing is that the length is not in
      // world space)
      const projectedRadius = computeRadiusOfProjectedSphereNormalized (node, camera.fov, cameraPositionInPointCloudSpace);

      // camera inside the bounding sphere of the node, assign MAXIMUM priority
      if (projectedRadius === CAMERA_INSIDE_SPHERE)
      {
        weight = Number.MAX_VALUE;

        return weight;
      }
      else
      {
        // compute exact radius of bounding sphere in pixels
        // (if you render the sphere, take a screenshot and measure sphere
        // radius in the image, you would get the same value)
        screenPixelRadius = computeRadiusOfProjectedSphereScreen (projectedRadius, screenHeight);

        minNodePixelSize = displayMinNodePixelSizeSelector (this._store.getState());
      }
    }
    else
    {
      minNodePixelSize = displayMinNodePixelSizeSelector (this._store.getState()) * MIN_NODE_PIXEL_SIZE_FACTOR_FOR_ORTHO_CAMERA;

      screenPixelRadius = computeRadiusOfProjectedSphereScreenOrtho (node.getBoundingSphere().radius,
        camera,
        screenWidth,
        screenHeight
      );

      //DebugText.print("weight: " + weight, "orto_w");
    }

    // radius of sphere projected on the screen is less than threshold,
    // so we WILL NOT draw the node
    if (screenPixelRadius < minNodePixelSize )
    {
      weight = NODE_VISIBILITY_IMPORTANCE_WEIGHT_DONT_DRAW;
    }
    // radius bigger than threshold, priority equals screen radius
    else
    {
      // note: bigger radius means that the node covers more
      // pixels /and also that it's quite near the camera/, so that's why we use
      // value of radius for weight into priority queue

      weight = screenPixelRadius;
    }

    return weight;
  }

  /**
   * Find out whether the node is clipped out by the limitbox, i.e. whether it
   * should NOT be displayed.
   *
   * @returns TRUE if node shall be clipped out (shouldn't be rendered), FALSE if it should not be clipped out (which means that it should advance to the next stage of the visibility algorithm)
   */
  private _isNodeClippedOutByLimitbox (geometryOrSceneNode: OctreeRenderingNode | OctreeGeometryNode, limitbox: Limitbox)
  {
    ///////////////////////////////////////////
    // NO CLIP TESTS
    ///////////////////////////////////////////

    // no limitbox given
    if (!limitbox)
    {
      return false;
    }

    const clipMode: ClipMode = this._material.getValueForSelector (clipModeSelector, this._store.getState());

    // clipping disabled, no nodes are ever clipped out
    if (clipMode === ClipMode.DISABLED)
    {
      return false;
    }

    // limitbox isn't active, no nodes are ever clipped out
    if (!limitbox.isLimitboxActive())
    {
      return false;
    }

    ///////////////////////////////////////////
    // TRANSFORM BOXES TO SAME COORD SYSTEM
    ///////////////////////////////////////////

    const limitboxBox = limitbox.getBoundingBoxInWorld ().clone ();

    // convert limitbox coordinates so we have both limitbox and node box in
    // the same coord system (point cloud coord system)
    const limitboxBoxWorld = limitboxBox.applyMatrix4 (this._worldMatrixInverse);
    const nodeBoundingBox = geometryOrSceneNode.getBoundingBox();

    ///////////////////////////////////////////
    // FIND OUT WHETHER THE NODE IS CLIPPED OUT
    ///////////////////////////////////////////

    switch (clipMode)
    {
      case ClipMode.OUTSIDE:
      {
        // We consider the node as being in the limitbox if they (their boxes)
        // intersect, or if node is inside the limitbox, OR - and that may not
        // be evident at the first sight - if the limitbox is inside the node
        // (because then some points, we don't know which /and can't know/, are
        // visible within limitbox).
        const nodeInLimitbox = nodeBoundingBox.containsBox (limitboxBoxWorld) ||
          limitboxBoxWorld.containsBox (nodeBoundingBox) ||
          nodeBoundingBox.intersectsBox (limitboxBoxWorld);

        // if node isn't considered to be in the limitbox, we can clip it out
        return !nodeInLimitbox;
      }
        break;

      case ClipMode.HIGHLIGHT_INSIDE:
      case ClipMode.INSIDE:
      {
        // Unlike the previous case, when we're clipping stuff inside the
        // limitbox, we can clip only if the node is fully inside the limitbox.
        // If it intersects, then part of the node is also outside, which
        // means we cannot clip the while node; we must rely on vertex shader
        // to perform clipping of points that are really inside the limitbox.
        // And if the node is actually enveloping the limitbox, then it's
        // the same - yes, we know that part of the node should be clipped,
        // but since we can only clip whole nodes, we cannot do it here.
        const canClipNode = limitboxBoxWorld.containsBox (nodeBoundingBox);

        return canClipNode;
      }
        break;
    }

  }

  /**
   * Computes viewing frustum and camera position in the point cloud coordinate
   * space.
   *
   * @returns object containing frustum and camera position in the point cloud space
   */
  private _computeFrustumAndCameraInPointCloudSpace ()
  {
    const camera = this._masterCamera.getCameraThree();

    ///////////////////////////////////////////
    // FRUSTUM IN OBJECT SPACE
    ///////////////////////////////////////////

    camera.updateMatrixWorld (true);

    // FIXME delete
    // const frustumInPointCloudSpace = new Frustum ();
    //
    // const viewMatrixInv = camera.matrixWorldInverse;
    // const worldMatrix = this.matrixWorld;
    // const projectionMatrix = camera.projectionMatrix;
    //
    // const frustumMatrix = new Matrix4 ()
    //   .multiply (projectionMatrix)
    //   .multiply (viewMatrixInv)
    //   .multiply (worldMatrix);
    // frustumInPointCloudSpace.setFromMatrix (frustumMatrix);

    const frustumInPointCloudSpace = computeFrustumInObjectSpace({
      camera: camera,
      objectMatrixWorld: this.matrixWorld,
    });

    ///////////////////////////////////////////
    // CAMERA POSITION IN OBJECT SPACE
    ///////////////////////////////////////////

    const viewMatrix = camera.matrixWorld;
    const worldMatrixInv = this._worldMatrixInverse;

    const cameraMatrix = new Matrix4 ()
      .multiply (worldMatrixInv)
      .multiply (viewMatrix);

    const cameraPositionInPointCloudSpace = new Vector3 ().setFromMatrixPosition (cameraMatrix);

    ///////////////////////////////////////////

    // const frustumTest = computeFrustumInObjectSpace({
    //   camera: camera,
    //   objectMatrixWorld: this.matrixWorld,
    // });
    //
    // let frustEquals = true;
    // for ( var i = 0; i < 6; i ++ ) {
    //
    //   if ( !frustumInPointCloudSpace.planes[ i ].equals(frustumInPointCloudSpace2.planes[i])) {
    //
    //     frustEquals = false;
    //     break;
    //   }
    // }
    //
    // console.log("%c Frustum equals: ", "color: orange", frustEquals);

    return {
      frustumInPointCloudSpace       : frustumInPointCloudSpace,
      cameraPositionInPointCloudSpace: cameraPositionInPointCloudSpace,
    };
  }

  /**
   * Updates the visibility texture based on the information about currently
   * visible nodes.
   */
  updateVisibilityTexture (visibilityTexture: DataTexture)
  {
    const visibleNodesSorted = sortNodesByLevelAndIndex (this._visibleNodes);

    const visibleNodesChangedFromLastFrame = !areArraysEqual (visibleNodesSorted, this._visibleNodesSortedLast);

    this._visibleNodesSortedLast = visibleNodesSorted;

    if (visibleNodesChangedFromLastFrame)
    {
      this._masterCamera.flagVisualViewChange();

      const visibilityData: Uint8ClampedArray = visibilityTexture.image.data;

      console.log("updating texture");

      const COLOR_CHANNELS_PER_PIXEL_OF_RGB_TEXTURE = 3;

      for (let i = 0, curIdxIntoData = 0; i < visibleNodesSorted.length; i++, curIdxIntoData += COLOR_CHANNELS_PER_PIXEL_OF_RGB_TEXTURE)
      {
        const curVisibleSceneNode = visibleNodesSorted[i];

        // curIdxIntoData always points to the R channel of the pixel where we
        // store data associated with the current visible node
        // (remember that values in RGB texture are stored like: R G B R G B R G B)
        const RED = curIdxIntoData+0;
        const GREEN = curIdxIntoData+1;
        const BLUE = curIdxIntoData+2;

        // collects child nodes that are rendering nodes and are visible
        const visibleChildren: OctreeRenderingNode[] = [];
        for (let j = 0; j < 8; j++)
        {
          const curChild = curVisibleSceneNode.getChildren()[j];

          // .visibleNode contains only scene nodes, but remember
          // that scene nodes can have either scene nodes OR geometry nodes as children
          if (curChild instanceof OctreeRenderingNode && visibleNodesSorted.indexOf (curChild) >= 0)
          {
            // speedup!
            visibleChildren.push (curChild);
          }
        }
        // note: no need to sort .visibleChildren by names, since they are
        // inserted in the correct order

        // reset values in all channels of the current pixel where we save
        // data that contains info about the node
        visibilityData[RED] = 0;
        visibilityData[GREEN] = 0;
        visibilityData[BLUE] = 0;

        // Go through all visible scene node children of the visible node
        // and create a bit mask that encodes their indices.
        // (we don't have to care whether the visible node itself is geometry
        // or scene node, because we only want to encode scene nodes. And if
        // a visible node is a scene node, then it surely will be a children of some
        // visible node that is a scene node. Why? Because root octree node is
        // always a scene node, and if visible nodes list is not empty, then root
        // is always present.
        for (let j = 0; j < visibleChildren.length; j++)
        {
          const child = visibleChildren[j];

          const index = child.getIndex();

          // This should never happen, since only root doesn't have positive
          // index. But just to be sure.
          if (index < 0)
          {
            console.warn("Problem occurred during the update of visibility texture - negative node index.");
            continue;
          }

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

  //////////////////////////////////////////////////////////////////////////////
  // MOVING THE WHOLE POINT CLOUD
  //////////////////////////////////////////////////////////////////////////////

  // TODO find out whether these are actually useful

  /**
   * Moves the whole octree to the coordinate origin [0,0,0] ?
   */
  moveToOrigin ()
  {
    this.position.set (0, 0, 0);

    this.updateMatrixWorld (true);

    const box = this.boundingBox;
    const transform = this.matrixWorld;
    const tBox = computeTransformedBoundingBox (box, transform);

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
    const tBox = computeTransformedBoundingBox (box, transform);

    console.log("MOVE: ", tBox.min.y);

    this.position.y += -tBox.min.y;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  static _instance: PointCloud;
}

////////////////////////////////////////////////////////////////////////////////

export {PointCloud};
