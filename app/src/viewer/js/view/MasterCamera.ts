import {
  Box3,
  Camera, Frustum, Group,
  Math as _Math,
  Matrix4, Mesh,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera, Points,
  Sphere,
  Vector3,
} from "three";
import {findSceneThatOwnsTheObject} from "../utils/MiscUtils";
import {CameraViewState} from "./CameraViewState";
import {Picking} from "../picking/Picking";
import {
  cameraIsFlipYZSelector,
  currentCameraNavigationCameraRotationSelector,
  currentCameraNavigationCameraTargetSelector,
  currentCameraNavigationSelector
} from "../../../store/selectors/cameraSelectors";
import {PointCloud} from "../pointcloud/PointCloud";
import {ApplicationObjectsManager} from "../other/objects_management/ApplicationObjectsManager";
import {
  StoreWatcher
} from "../../../store/StoreWatcher";
import {Store} from "redux";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {
  CameraTypes
} from "../../../types/enums";
import {CAMERA_FAR_MAX_FOR_AUTOMATIC_DETECTION} from "../../../store/state/definition/default/defaultAppState";
import {
  isRenderableObject} from "../renderer/types";
import {
  isSceneGraphNode,
  MainScene,
  SceneGraphNode, SVector3,
  ThreeCamera
} from "../../../types/types";
import {proxifyThreeCameraForProjectionMatrixUpdates} from "./masterCameraUtils";
import {
  changeCurrentCameraNavigationCameraActiveType,
  changeCurrentCameraNavigationCameraFarOrtho,
  changeCurrentCameraNavigationCameraFarPerspective,
  changeCurrentCameraNavigationCameraFovPerspective,
  changeCurrentCameraNavigationCameraNearOrtho,
  changeCurrentCameraNavigationCameraNearPerspective,
  changeCurrentCameraNavigationCameraPosition,
  changeCurrentCameraNavigationCameraRotation,
} from "../../../store/actions/cameraActions";
import {
  currentCameraNavigationCameraSetNearAndFarAutomaticallySelector, currentCameraNavigationCameraFarOrthoSelector, currentCameraNavigationCameraFarPerspectiveSelector,
  currentCameraNavigationCameraFovPerspectiveSelector, currentCameraNavigationCameraNearOrthoSelector, currentCameraNavigationCameraNearPerspectiveSelector,
  currentCameraNavigationCameraPositionSelector,
  currentCameraNavigationCameraSetPoseAutomaticallySelector,
  currentCameraNavigationCameraActiveTypeSelector,
} from "../../../store/selectors/cameraSelectors";
import {
  CameraNavigationViewState,
} from "../../../store/state/types/camera/cameraTypes";
import {CameraTarget} from "../other/CameraTarget";
import {OctreeRenderingNode} from "../pointcloud/OctreeRenderingNode";
import {SQuaternion} from "../../../types/types";
import {CameraSideView} from "./masterCameraUtils";
import {
  updateStoreSyncedFromSerialized,
  updateStoreSyncedInStore
} from "../../../store/ReferencesRegistry";
import {CadModel} from "../../../../../tools/dotconverter/src/cad/cad_model/CadModel";
import {getObjectBoundingSphereWorld} from "../utils/GeometricUtils";
import {RenderableObject} from "../renderer/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * "Physical" limits for field of view in degrees. Beware - limit for setting
 * FOV from user interface may be (and probably is) different!
 */
export const FOV_LIMIT_DEGREES =
  {
    min: 1,
    max: 180,
  };

/**
 * The number threshold in ms after which we consider view to be not changing
 * if there were no changes to camera pose or projection in
 * the last (limit) ms.
 */
export const VIEW_NOT_CHANGING_THRESHOLD_MS = 400;

/**
 * The number threshold in ms after which we try to update camera pose in the
 * store.
 */
export const CAMERA_POSE_UPDATE_THRESHOLD_MS = 2000;

////////////////////////////////////////////////////////////////////////////////

/**
 * Manages camera for viewing the scene using currently active camera controls.
 * (the class itself is not in fact a camera).
 *
 * Also manages synchronization with store. The tricky properties to manage
 * are camera position and rotation, since they're changed very often and
 * from multiple places, multiple times in a single frame etc. That's why we
 * update them using a special method .updateCameraPoseInStore() periodically
 * after each 2s or something like that, and not each frame.
 */
class MasterCamera
{
  ///////////////////////////////////////////
  // APP
  ///////////////////////////////////////////

  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;
  private readonly _pointCloudInfo: PointCloudInfo;
  private readonly _scenePointCloud: MainScene;
  private readonly _applicationWindow: ApplicationWindow;

  /**
   * Reference to the coordinate reference frame of the point cloud. It's
   * purpose is to make world space origin to be exactly at the center of the
   * point cloud's bounding sphere.
   *
   * @see [documentation] scenes.md
   */
  private readonly _referenceFrame: Object3D;

  // Set via setter injections:
  private _pointCloud: PointCloud;
  private _applicationObjectsManager: ApplicationObjectsManager | null;
  private _cameraTarget: CameraTarget;

  ///////////////////////////////////////////
  // CAMERAS
  ///////////////////////////////////////////

  private readonly _cameraThreePerspective: PerspectiveCamera;
  private readonly _cameraThreeOrtho: OrthographicCamera;
  private _curCameraThree: PerspectiveCamera | OrthographicCamera;

  ///////////////////////////////////////////
  // CAMERA STATE
  ///////////////////////////////////////////

  /**
   * Counter of how many frames have elapsed in the application.
   */
  private _currentFrame: number = 0;

  /**
   * Configuration of the camera from the last frame (to be more precise,
   * from the last time the .update() was called).
   *
   * @see MasterCamera#update
   */
  private _viewStateLast: CameraViewState;

  /**
   * What was the last time when a view has changed (i.e. camera pose or
   * projection changed, or external event affecting view has occurred /e.g.
   * list of visible nodes changed/).
   */
  private _lastViewChangeTime: number = Date.now();

  /**
   * What was the last time when we tried to synchronize camera pose of
   * active three.js camera with store.
   */
  private _lastCameraPoseSyncWithStoreTime: number = Date.now();

  /**
   * Indicates whether the view configuration or projection has changed in
   * the last X ms, where X is some threshold, e.g. 500ms. The X threshold
   * is currently set to VIEW_NOT_CHANGING_THRESHOLD_MS.
   *
   * @see VIEW_NOT_CHANGING_THRESHOLD_MS
   */
  private _viewIsChanging = true;

  /**
   * Indicates whether the view configuration (position, orientation) has
   * changed in the current frame.
   */
  private _viewStateChanged = true;

  /**
   * Indicates whether the view has changed visually in the current frame.
   * View is considered changed if the camera configuration has changed
   * or when some external event that affects view happens, e.g. when
   * list of visible nodes changes.
   */
  private _viewVisuallyChanged = true;

  /**
   * Flag that is used for indicating that some external event that affect
   * view has happened (e.g. list of visible nodes changed).
   */
  private _flagViewVisualChange = true;

  /**
   * Indicates that camera has changed its position or orientation in the
   * current frame (i.e. its world matrix was changed).
   */
  private _poseChanged = true;

  /**
   * Indicates that camera has changed its projection in the
   * current frame (i.e. its projection matrix was changed).
   */
  private _projectionChanged = true;

  /**
   * Flag indicating that we should update projection matrix during the next
   * call to .update(). Used for updating projection after a property that
   * affects projection is changed (e.g. after fov is changed).
   *
   * @see MasterCamera#update
   */
  private _shouldRecomputeProjectionMatrix = false;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      scenePointCloud,
      picking,
      applicationWindow,
      pointCloudInfo,
      referenceFrame,
      store
    }:
      {
        scenePointCloud: MasterCamera["_scenePointCloud"],
        picking: Picking,
        applicationWindow: MasterCamera["_applicationWindow"],
        pointCloudInfo: MasterCamera["_pointCloudInfo"],
        referenceFrame: MasterCamera["_referenceFrame"],
        store: MasterCamera["_store"],
      })
  {
    ///////////////////////////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////////////////////////

    // [DEV]
    MasterCamera._instance = this;

    this._store = store;
    this._storeWatcher = new StoreWatcher (store);
    this._pointCloudInfo = pointCloudInfo;
    this._applicationWindow = applicationWindow;

    this._scenePointCloud = scenePointCloud;
    this._referenceFrame = referenceFrame;

    ///////////////////////////////////////////////////////////////////
    // THREE.JS CAMERAS INITIALIZATION
    ///////////////////////////////////////////////////////////////////

    this._viewStateLast = new CameraViewState();

    // the default is XYZ, but then our FlyNavigation doesn't work as
    // it should, so we stick to this
    const camerasRotationOrder = "ZYX";

    //////////////////////////////////////
    // PERSPECTIVE CAMERA
    //////////////////////////////////////

    // just create a new instance without any parameters, these will be updated
    // later, we can't know them at this time
    this._cameraThreePerspective = new PerspectiveCamera ();

    this._cameraThreePerspective.rotation.order = camerasRotationOrder;

    //////////////////////////////////////
    // ORTHOGRAPHIC CAMERA
    //////////////////////////////////////

    // Note: If you experience weird "jerking" while ortho camera moves, make
    // sure that far plane isn't too large (like 1000000 or something, but maybe
    // it can do problems even with smaller far). It can cause fucked up
    // rendering.

    // again, just create a new instance (use dummy values for left, right etc.
    // planes to satisfy type checker)
    this._cameraThreeOrtho = new OrthographicCamera (-1, 1, 1, -1);

    this._cameraThreeOrtho.rotation.order = camerasRotationOrder;

    //////////////////////////////////////
    // ATTACHING CAMERAS TO SCENE
    //////////////////////////////////////

    // TODO attach only if CAD model is available?

    // We attach both camera to the scene (to the main scene with point cloud).
    // This isn't necessary for point cloud rendering at all, but it's important
    // for rendering of CAD models (CAD rendering module adds a point light as
    // a child of both cameras, so we need the cameras to be present in the
    // scene graph in order for point light to affect the scene /the CAD model
    // is inserted into the same scene, i.e. also into the main scene with point
    // cloud).

    const camerasSceneGraphNode = new Group();
    camerasSceneGraphNode.name = "Node with cameras (for CAD rendering)";
    camerasSceneGraphNode.add (this._cameraThreePerspective);
    camerasSceneGraphNode.add (this._cameraThreeOrtho);

    this._scenePointCloud.add (camerasSceneGraphNode);

    ///////////////////////////////////////////////////////////////////
    // PROXIFY FOR PROJECTION MATRIX UPDATES
    ///////////////////////////////////////////////////////////////////

    // We need to wrap cameras into a proxy object that intercepts calls to
    // attributes that "trigger" projection matrix update, i.e. if such
    // attribute is changed, we should recompute the projection matrix.
    this._cameraThreePerspective = proxifyThreeCameraForProjectionMatrixUpdates (this, this._cameraThreePerspective);
    this._cameraThreeOrtho = proxifyThreeCameraForProjectionMatrixUpdates (this, this._cameraThreeOrtho);

    // store watcher callback will take care of properly setting current active
    // camera type, but for now, we must assign some camera because a lot of
    // objects access it, so assign the perspective one
    this._curCameraThree = this._cameraThreePerspective;

    ///////////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ///////////////////////////////////////////////////////////////////

    //////////////////////////////////////////////////
    // BOTH CAMERAS
    //////////////////////////////////////////////////

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraActiveTypeSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraActiveTypeSelector>) =>
        {
          this._changeCameraType (value);
        },
        fireOnInit: false,
        propertyName: "cameraType in master camera",
      });

    this._storeWatcher.watchChange(
      {
        selector: cameraIsFlipYZSelector,
        changeCallback: (value: ReturnType<typeof cameraIsFlipYZSelector>) =>
        {
          this.flipYZ (value);
        },
        fireOnInit: false,
        propertyName: "isFlipYZ in master camera",
      });

    // maybe not necessary
    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraTargetSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraTargetSelector>) =>
        {
          this.flagVisualViewChange();

          // when the camera target position is updated, we also update pose
          this.updateCameraPoseInStore();
        },
        fireOnInit: false,
        propertyName: "camera target in master camera",
      });

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraPositionSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraPositionSelector>) =>
        {
          updateStoreSyncedFromSerialized (this._curCameraThree.position, value);

          this.flagVisualViewChange();
        },
        fireOnInit: false,
        propertyName: "camera position in master camera",
      });

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraRotationSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraRotationSelector>) =>
        {
          updateStoreSyncedFromSerialized (this._curCameraThree.quaternion, value);

          this.flagVisualViewChange();
        },
        fireOnInit: false,
        propertyName: "camera rotation in master camera",
      });

    //////////////////////////////////////////////////
    // PERSPECTIVE CAMERA
    //////////////////////////////////////////////////

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraNearPerspectiveSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraNearPerspectiveSelector>) =>
        {
          this._cameraThreePerspective.near = value;
        },
        // Don't fire on init! We have already initialized manually by
        // inspecting the store. Similarly for other properties.
        fireOnInit: false,
        propertyName: "cameraNearPerspective in master camera",
      });

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraFarPerspectiveSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraFarPerspectiveSelector>) =>
        {
          this._cameraThreePerspective.far = value;
        },
        fireOnInit: false,
        propertyName: "cameraFarPerspective in master camera",
      });

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraFovPerspectiveSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraFovPerspectiveSelector>) =>
        {
          // value is FOV given in degrees (no need to convert to radians, since
          // three.js camera accepts degrees)
          this._cameraThreePerspective.fov = value;
        },
        fireOnInit: false,
        propertyName: "cameraFovPerspective in master camera",
      });

    //////////////////////////////////////////////////
    // ORTHO CAMERA
    //////////////////////////////////////////////////

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraNearOrthoSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraNearOrthoSelector>) =>
        {
          this._cameraThreeOrtho.near = value;
        },
        fireOnInit: false,
        propertyName: "cameraNearOrtho in master camera",
      });

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraFarOrthoSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraFarOrthoSelector>) =>
        {
          this._cameraThreeOrtho.far = value;
        },
        fireOnInit: false,
        propertyName: "cameraFarOrtho in master camera",
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZATION ---
////////////////////////////////////////////////////////////////////////////////

  setReferenceToApplicationObjectsManager (applicationObjectsManager: ApplicationObjectsManager)
  {
    this._applicationObjectsManager = applicationObjectsManager;
  }

  setReferenceToPointCloud (pointCloud: PointCloud)
  {
    if (this._pointCloud)
    {
      throw new Error("The setter injection was already performed once.");
    }

    this._pointCloud = pointCloud;

    // the flip YZ callback couldn't have been executed earlier since reference
    // to the point cloud wasn't available, so we execute it now manually
    this.flipYZ (cameraIsFlipYZSelector(this._store.getState()));
  }

  setReferenceToCameraTarget (cameraTarget: CameraTarget)
  {
    this._cameraTarget = cameraTarget;
  }

  /**
   * It's super important to call this method in the initialization phase
   * of the application. We must, however, ensure to call this only after
   * all variables used in .changeCameraNavigationView() and in associated
   * methods are available (this includes also reference to pointCloud etc.).
   */
  initalizeInitialCameraNavigationView()
  {
    this.changeCameraNavigationView (currentCameraNavigationSelector (this._store.getState()));
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isViewChanged()
  {
    return this._viewVisuallyChanged;
  }

  isViewChanging()
  {
    return this._viewIsChanging;
  }

  getCurrentFrame()
  {
    return this._currentFrame;
  }

  increaseCurrentFrame()
  {
    this._currentFrame++;
  }

  /**
   * Retrieves the currently active underlying Three.js camera.
   */
  getCameraThree ()
  {
    return this._curCameraThree;
  }

  getOrthoCameraThree()
  {
    return this._cameraThreeOrtho;
  }
  getPerspectiveCameraThree()
  {
    return this._cameraThreePerspective;
  }

  getLastViewChangeTime()
  {
    return this._lastViewChangeTime;
  }

  /**
   * Returns an instance of three.js camera that corresponds to the given
   * camera type enum.
   */
  getThreeCameraForCameraType (cameraType: CameraTypes)
  {
    switch (cameraType)
    {
      case CameraTypes.PERSPECTIVE_CAMERA:
      {
        return this._cameraThreePerspective;
      }
        break;

      case CameraTypes.ORTHO_CAMERA:
      {
        return this._cameraThreeOrtho;
      }
        break;

      default:
      {
        throw new Error("Unknown camera type.");
      }
        break;
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // RESIZING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Resizes three.js cameras. Called when a renderer resolution is changed (so
   * also when a browser window is resized).
   *
   * @see MasterRenderer#resizeRenderer
   */
  resizeCameras (renderWindowWidth: number, renderWindowHeight: number)
  {
    // it's important we resize perspective camera as the first one, because
    // ortho camera depends on perspective camera properties
    this._resizePerspectiveCamera (renderWindowWidth, renderWindowHeight);

    this._resizeOrthoCamera (renderWindowWidth, renderWindowHeight);
  }

  private _resizePerspectiveCamera (renderWindowWidth: number, renderWindowHeight: number)
  {
    this._cameraThreePerspective.aspect = renderWindowWidth / renderWindowHeight;

    this._cameraThreePerspective.updateProjectionMatrix ();
  }

  private _resizeOrthoCamera (renderWindowWidth: number, renderWindowHeight: number)
  {
    // Normally, we would set ortho camera planes to something like
    // left = renderWindowWidth / -2, top = renderWindowHeight / 2, etc., but
    // in our case, we always have to initialize from perspective camera.
    // It's the only way to have camera "in sync" (i.e. when we switch camera
    // definition forth and back, view is same).
    this._resizeOrthoCameraBasedOnPerspectiveCamera();
  }

  /**
   * Initializes (resizes) ortho camera based on the perspective camera
   * (its position and fov), render window dimensions and camera target position.
   * This makes it possible to have cameras "synchronized", i.e.
   * if we change camera type from perspective to orthographic, and then back
   * to perspective, the view (image) will be same. In other words, "transforming"
   * between camera definition preserves view (position, rotation etc.) - which is,
   * maybe a little surprisingly, not a sure thing!
   */
  private _resizeOrthoCameraBasedOnPerspectiveCamera()
  {
    ///////////////////////////////////////
    // SET ORTHO CAMERA FROM PERSPECTIVE
    ///////////////////////////////////////

    // When we're switching from perspective to ortho camera, we need to
    // compute appropriate values for some camera properties that affect
    // projection.

    // The solution below is adapted from:
    // https://stackoverflow.com/questions/48758959/what-is-required-to-convert-threejs-perspective-camera-to-orthographic

    const orthoCamera = this._cameraThreeOrtho;
    const perspectiveCamera = this._cameraThreePerspective;

    // look into store for camera target, if not available (happens at the
    // application init)
    const targetPosition = this._cameraTarget
      ? this._cameraTarget.position
      : new Vector3().fromArray (currentCameraNavigationCameraTargetSelector (this._store.getState()));

    const focusObject = targetPosition.clone ();
    const cameraPosition = perspectiveCamera.position.clone ();

    const camDirectionVectorWorld = perspectiveCamera.getWorldDirection (new Vector3());

    const camToFocusObjectVector = focusObject.clone ().sub (cameraPosition);

    // aka distance to focus object
    const depth = camToFocusObjectVector.dot (camDirectionVectorWorld);

    const aspect = this._applicationWindow.renderWindowAspect;

    const orthoHeight = depth * 2 * Math.atan (perspectiveCamera.fov * (Math.PI / 180) / 2);
    const orthoWidth = orthoHeight * aspect;

    orthoCamera.left = orthoWidth / -2;
    orthoCamera.right = orthoWidth / 2;
    orthoCamera.top = orthoHeight / 2;
    orthoCamera.bottom = orthoHeight / -2;

    // [CAM_PROBLEM]
    //orthoCamera.zoom = 1;

    // Note: Not directly related, but important to note is that the near plane
    // of orthographic camera should be set to something like -far of perspective
    // (and far plane should be something like far of perspective),
    // otherwise it could happen that objects won't render correctly (since
    // ortho camera planes are computed based on camera target, if there are
    // objects before camera target whose parts extend beyond /or should we
    // say before/ camera position, they will be clipped out if the near
    // plane would be 0.1 or some other typical value; this problem manifest only
    // with orthographic camera)

    orthoCamera.updateProjectionMatrix();
  }

  /*
  reduxActions.changeCurrentCameraNavigationCameraNearOrtho(-400000);
  reduxActions.changeCurrentCameraNavigationCameraFarOrtho(400000);
  reduxActions.changeCurrentCameraNavigationCameraFarPerspective(400000);
  app.masterCamera.fitObjectToScreen({fittedObject: cadModel});

  79606.246, zoom = 0.203
  16232.257, zoom = 1.000
   4277.525, zoom = 3.794

  app.masterCamera._cameraThreeOrtho.position.distanceTo(app.masterNavigation._cameraTarget.position)



  for zoom > 1:
  app.masterCamera._cameraThreeOrtho.position.clone().sub(app.masterNavigation._cameraTarget.position).multiplyScalar(app.masterCamera._cameraThreeOrtho.zoom-1)


  app.masterCamera._cameraThreeOrtho.position.add( app.masterCamera._cameraThreeOrtho.position.clone().sub(app.masterNavigation._cameraTarget.position).multiplyScalar(app.masterCamera._cameraThreeOrtho.zoom-1) );


  app.masterCamera._cameraThreeOrtho.zoom = 1;
   */

  //////////////////////////////////////////////////////////////////////////////
  // SWITCHING CAMERA TYPES
  //////////////////////////////////////////////////////////////////////////////

  private _dev_switchCams()
  {
    const otherCameraType = (this._curCameraThree === this._cameraThreePerspective) ? CameraTypes.ORTHO_CAMERA : CameraTypes.PERSPECTIVE_CAMERA;

    // we want to change value in UI, and we want change callback to fire
    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraActiveTypeSelector,
      changeCurrentCameraNavigationCameraActiveType(otherCameraType)
    );
  }

//

  private _changeCameraType (newCameraType: CameraTypes)
  {
    let previousCamera = this._curCameraThree;

    this._curCameraThree = this.getThreeCameraForCameraType (newCameraType);

    console.log("--> prev cam: ", previousCamera, " | cur cam: ", newCameraType);

    // If we're changing to Orthographic camera (i.e. we're going from
    // Perspective camera to Orthographic), we need to call a special function
    // for resizing.
    if (this._curCameraThree === this._cameraThreeOrtho)
    //if (this._curCameraThree === this._cameraThreePerspective)
    {
      this._resizeOrthoCameraBasedOnPerspectiveCamera();

      //window.cadRendering._pointLightAtCameraCenter.parent.remove(window.cadRendering._pointLightAtCameraCenter);

      if (window.cadRendering)
      {
        this._cameraThreeOrtho.add (window.cadRendering._pointLightAtCameraCenter);
      }


      //window.cadRendering._pointLightAtCameraCenter.parent.remove(window.cadRendering._pointLightAtCameraCenter);

      console.log("| Ortho camera active.");
    }
    else
    {
      //app.masterCamera._cameraThreeOrtho.position.add( app.masterCamera._cameraThreeOrtho.position.clone().sub(app.masterNavigation._cameraTarget.position).multiplyScalar(app.masterCamera._cameraThreeOrtho.zoom-1) );
      //app.masterCamera._cameraThreeOrtho.zoom = 1;

      if (window.cadRendering)
      {
        this._cameraThreePerspective.add (window.cadRendering._pointLightAtCameraCenter);
      }


      // active: ortho -> persp OK, persp -> ortho bad | but only if reseting zoom to 1
      // if not reseting zoom to 1, bad
      if (app.masterCamera._cameraThreeOrtho.zoom !== 1)
      {
        // [CAM_PROBLEM]
        //app.masterCamera._cameraThreeOrtho.position.copy (app.masterNavigation._orbitNavigation._dbg_orthoPositionZoomOne);
      }

      console.log("\\/ Persp camera active.");
    }

    ////////////////////////////////////////
    // TRANSFER POSE AND UPDATE MATRIX WORLD
    ////////////////////////////////////////

    // Transfer pose from the previous camera to the current one.
    this._transferCameraPose (previousCamera, this._curCameraThree);

    this._curCameraThree.updateProjectionMatrix();
  }

  /**
   * Transfers camera pose from source to target camera.
   */
  private _transferCameraPose (sourceCamera: Camera, targetCamera: Camera)
  {
    targetCamera.position.copy (sourceCamera.position);
    targetCamera.quaternion.copy (sourceCamera.quaternion);
    targetCamera.updateMatrixWorld (true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // CAMERA VIEW CHANGES
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Changes current camera navigation view to the one passed into the method.
   * Note that the passed view object is NOT modified.
   */
  changeCameraNavigationView (cameraNavigation: Readonly<CameraNavigationViewState>)
  {
    //////////////////////////////////
    // FOV
    //////////////////////////////////

    this._cameraThreePerspective.fov = cameraNavigation.cameraFovPerspective;
    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraFovPerspectiveSelector,
      changeCurrentCameraNavigationCameraFovPerspective (cameraNavigation.cameraFovPerspective)
    );

    //////////////////////////////////
    // NEAR, FAR
    //////////////////////////////////

    // Assign correct nears and fars to the three.js cameras

    if (cameraNavigation.cameraSetNearAndFarAutomatically === true)
    {
      const nearsAndFars = this._computeNearAndFarAutomatically();

      this._cameraThreePerspective.near = nearsAndFars.nearPerspective;
      this._cameraThreePerspective.far = nearsAndFars.farPerspective;

      this._cameraThreeOrtho.near = nearsAndFars.nearOrtho;
      this._cameraThreeOrtho.far = nearsAndFars.farOrtho;
    }
    else
    {
      this._cameraThreePerspective.near = cameraNavigation.cameraNearPerspective;
      this._cameraThreePerspective.far = cameraNavigation.cameraFarPerspective;

      this._cameraThreeOrtho.near = cameraNavigation.cameraNearOrtho;
      this._cameraThreeOrtho.far = cameraNavigation.cameraFarOrtho;
    }

    // Update nears and fars in the store

    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraNearPerspectiveSelector,
      changeCurrentCameraNavigationCameraNearPerspective (this._cameraThreePerspective.near)
    );

    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraFarPerspectiveSelector,
      changeCurrentCameraNavigationCameraFarPerspective (this._cameraThreePerspective.far)
    );

    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraNearOrthoSelector,
      changeCurrentCameraNavigationCameraNearOrtho (this._cameraThreeOrtho.near)
    );

    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraFarOrthoSelector,
      changeCurrentCameraNavigationCameraFarOrtho (this._cameraThreeOrtho.far)
    );

    //////////////////////////////////
    // POSE (POSITION, ROTATION, TARGET)
    //////////////////////////////////

    if (cameraNavigation.cameraSetPoseAutomatically === true)
    {
      const curCamera = this.getThreeCameraForCameraType (cameraNavigation.cameraActiveType);

      // we'll always have to call the method first for the perspective camera,
      // because ortho camera depends on perspective camera stuff
      this.fitObjectToScreen ({threeCamera: curCamera});

      // Since we call ._changeCameraType() later in this whole method (which
      // transfers camera pose to ortho cam), we don't
      // have to call .fitNodeToScreen() for orthographic camera here.
    }

    //////////////////////////////////
    // CAMERA TYPE
    //////////////////////////////////

    // It's important that we set camera type here in the end. It's because
    // if camera pose was being set automatically, it also computed new target
    // which is used in resize methods that are called from ._changeCameraType()

    this._changeCameraType (cameraNavigation.cameraActiveType);
    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraActiveTypeSelector,
      changeCurrentCameraNavigationCameraActiveType (cameraNavigation.cameraActiveType)
    );

    //////////////////////////////////
    // APPLICATION STRUCTURES UPDATE
    //////////////////////////////////

    this.flagVisualViewChange();

    this._cameraThreePerspective.updateMatrixWorld (true);
    this._cameraThreePerspective.updateProjectionMatrix();

    this._cameraThreeOrtho.updateMatrixWorld (true);
    this._cameraThreeOrtho.updateProjectionMatrix();
  }

  /**
   * Focuses on the given object (usually the whole point cloud), i.e. it makes
   * the object to appear fully in the window. Useful e.g. if you drift away from
   * the point cloud and you want to return to some sensible view.
   *
   * It's possible to define under which angle the camera should look at the
   * object.
   *
   * @param threeCamera         the camera whose pose will be altered during fitting
   * @param node                usually the whole point cloud, but can be any object that is either three.js Object3D or has .boundingBox (three.js Box3) or .boundingSphere (three.js Sphere)
   * @param displacementFactor  how much away will be camera positioned (offsetted) from the object; larger = camera is further away, smaller = camera is closer; used to fine-tune the displacement, you don't need to provide any value
   * @param angleInDegrees      the angle under which the camera will look at the object after the fitting operation is finished
   */
  fitObjectToScreen ({
                     threeCamera,
                     fittedObject = this._pointCloud,
                     displacementFactor,
                     angleInDegrees = MasterCamera._FIT_NODE_TO_SCREEN_ANGLE_DEFAULT,
                   }:
                     {
                       threeCamera?: ThreeCamera,
                       fittedObject?: PointCloud | OctreeRenderingNode | CadModel | SceneGraphNode,
                       displacementFactor?: number,
                       angleInDegrees?: number,
                     } = {})
  {

    //////////////////////////////////////
    // CONSTRUCTING DISPLACEMENT VECTOR
    //////////////////////////////////////

    // Before we use the internal fitting function, we need to construct
    // the displacement vector for it that will make the camera look at the
    // object under the specified angle.

    const angleInRadians = _Math.degToRad (angleInDegrees);

    // use the standard camera look direction
    // (in right-hand coord system)
    const displacementVector = new Vector3 (0, 0, -1);

    // make rotation around Y and Z by 45 degrees
    // (note: the order of multiplication doesn't matter, since those are
    // pure rotational matrices and we apply only 2 /if we apply 3, order would matter. I think/)
    displacementVector.applyMatrix4 (new Matrix4 ().makeRotationY (angleInRadians));
    displacementVector.applyMatrix4 (new Matrix4 ().makeRotationZ (angleInRadians));

    //////////////////////////////////////
    // FITTING NODE TO THE SCREEN
    //////////////////////////////////////

    this._fitObjectToScreenAlongVector
        ({
          threeCamera,
          fittedObject,
          displacementVector,
          displacementFactor,
        });
  }

  /**
   * Focuses on the given object (usually the whole point cloud).
   *
   * This method changes both position and rotation of the camera.
   *
   * The new position of the camera is determined by the so-called displacement
   * vector, which can be provided as an argument. If it's not provided,
   * camera's current rotation vector is used. The position is obtained by
   * setting the center of the coordinate space to the center of the node's
   * bounding sphere, and then putting the displacement (direction) vector to
   * that center. In other words, the displacement vector starts at the
   * bounding sphere center. The camera is (dis)placed along this vector.
   * Now, the amount of displacement, i.e. how near/far the camera will be from
   * the object, is computed automatically depending on the radius of the node
   * and camera's fov BUT it can be further fine-tuned by
   * the displacementFactor argument.
   *
   * The new rotation is determined automatically - we make the bounding sphere
   * center the new camera target, and we make the camera to look at it.
   *
   * Note that the computation itself is always carried out on the perspective
   * camera, regardless of which threeCamera was passed into the method (that's
   * because ortho camera is always "derived" from perspective, so if we pass
   * ortho camera, the computation happens on the perspective camera and then
   * results are transferred to the ortho cam).
   *
   * Used internally by .fitNodeToScreen().
   *
   * @param threeCamera           three.js camera for which we want to fit the screen
   * @param node                  usually the whole point cloud, but can be any object that is either three.js Object3D or has .boundingBox (three.js Box3) or .boundingSphere (three.js Sphere)
   * @param displacementVector    direction vector that will be used as the displacement, should be normalized (but not necessary); if not given, the vector represented by the camera's current rotation will be used
   * @param displacementFactor    how much away will be camera positioned (offsetted) from the object; larger = camera is further away, smaller = camera is closer; used to fine-tune the displacement, you don't need to provide any value
   */
  private _fitObjectToScreenAlongVector ({
                                         threeCamera = this.getCameraThree (),
                                         fittedObject,
                                         displacementVector,
                                         displacementFactor = 1
                                       }:
                                         {
                                           threeCamera?: ThreeCamera,
                                           fittedObject: PointCloud | OctreeRenderingNode | CadModel | SceneGraphNode,
                                           displacementVector: Vector3,
                                           displacementFactor?: number,
                                         }
  )
  {
    // if we're fitting and the passed camera is ortho, we first need to
    // transfer pose to the perspective camera, since computation is carried out
    // always on the perpsective camera
    if (threeCamera === this._cameraThreeOrtho)
    {
      this._transferCameraPose (this._cameraThreeOrtho, this._cameraThreePerspective);
    }

    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    if (!fittedObject)
    {
      console.error ("No object to fit view at was given.");

      return;
    }

    if (fittedObject instanceof OctreeRenderingNode)
    {
      // ok, but we need the underlying scene node (THREE.Points)
      fittedObject = fittedObject.getSceneNode();
    }

    const boundingSphereWorld = getObjectBoundingSphereWorld (fittedObject);

    if (!boundingSphereWorld)
    {
      console.warn("Cannot fit view - bounding sphere of fitted object couldn't have been retrieved.");

      return;
    }

    const sphereWorldRadius = boundingSphereWorld.radius;

    const newTargetPosition = boundingSphereWorld.center;

    ////////////////////////////////////////////
    // COMPUTE DISTANCE DISPLACEMENT FACTOR
    ////////////////////////////////////////////

    // We will displace position of the camera by this factor.
    // Working with bounding sphere makes sure that it will work
    // for all point clouds. If we had set some fixed value instead, e.g. 5,
    // it wouldn't be good - it would for smaller point clouds, but for not
    // for bigger ones.
    // Note that we're working explicitly with perspective camera in this block,
    // which is intentional.

    let fovRad = _Math.degToRad (this._cameraThreePerspective.fov);

    // if height of window is bigger than width (rare, but could happen)
    if (this._cameraThreePerspective.aspect < 1)
    {
      fovRad = fovRad * this._cameraThreePerspective.aspect;
    }

    const distanceFactor = Math.abs (sphereWorldRadius / Math.sin (fovRad / 2)) * displacementFactor;

    ////////////////////////////////////////////
    // SETTING NEW POSITION
    ////////////////////////////////////////////

    let usedDisplacementVector: Vector3;

    // use the given displacement vector if given
    if (displacementVector)
    {
      usedDisplacementVector = displacementVector.clone();
    }
    // if not, or use the current camera's rotation vector as displacement
    else
    {
      // (0,0,-1) is the camera's default direction in
      // standard right-coordinate system
      usedDisplacementVector = new Vector3 (0, 0, -1)
        .applyQuaternion (this._cameraThreePerspective.quaternion);
    }

    // account for size of the point cloud
    const offset = usedDisplacementVector.multiplyScalar (-distanceFactor);

    // set new camera position (that's the "focus" operation)
    this._cameraThreePerspective.position.copy (newTargetPosition.clone ().add (offset));

    ////////////////////////////////////////////
    // SETTING NEW ROTATION
    ////////////////////////////////////////////

    this._cameraTarget.updateTargetPosition (newTargetPosition);

    this._cameraThreePerspective.lookAt (this._cameraTarget.getTargetReadonly());

    ////////////////////////////////////////////
    // UPDATE STORE
    ////////////////////////////////////////////

    const position = this._cameraThreePerspective.position.toArray() as SVector3;
    const rotation = this._cameraThreePerspective.quaternion.toArray() as SQuaternion;

    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraPositionSelector,
      changeCurrentCameraNavigationCameraPosition (position)
    );

    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraRotationSelector,
      changeCurrentCameraNavigationCameraRotation (rotation)
    );

    // if we're fitting and the passed camera was ortho, we now need to
    // transfer pose back from the perspective camera (where the actual fitting
    // happened) to the ortho and also resize (update) the ortho cam
    if (threeCamera === this._cameraThreeOrtho)
    {
      this._transferCameraPose (this._cameraThreePerspective, this._cameraThreeOrtho);

      this._resizeOrthoCameraBasedOnPerspectiveCamera();
    }
  }

  //////////////////////////////////////////////////////
  // SIDE VIEW SWITCHING
  //////////////////////////////////////////////////////

  /**
   * Switches current application camera to one of the side view
   * (e.g. top, left, ...).
   */
  setSideView (sideViewType: CameraSideView, threeCamera = this.getCameraThree())
  {
    this._fitObjectToScreenAlongVector
        ({
          threeCamera,
          fittedObject      : this._pointCloud,
          displacementVector: sideViewType.displacementVector,
        });
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes reasonable near and far planes values for both perspective
   * and ortho camera.
   */
  private _computeNearAndFarAutomatically()
  {
    const pointCloudDiagonal = this._pointCloudInfo.tightBoundingBox.max.distanceTo (this._pointCloudInfo.tightBoundingBox.min);

    // reasonable classic near value
    const nearPerspective = 0.1;

    const farPerspectiveCandidate = pointCloudDiagonal * 12; // should be large enough
    const farPerspective = Math.min (farPerspectiveCandidate, CAMERA_FAR_MAX_FOR_AUTOMATIC_DETECTION);

    // the trick of setting near to -far solves the problem with objects not
    // being rendered while ortho cam is active and those objects extend beyond
    // (or, more precisely, before) the ortho cam near plane
    const nearOrtho = -farPerspective;
    const farOrtho = farPerspective;

    return {
      nearPerspective,
      farPerspective,
      nearOrtho,
      farOrtho,
    };
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING CAMERA
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called each frame. Updates limitbox and camera definition (potentially
   * recomputes projection), determines whether view has changed.
   */
  update ()
  {
    ///////////////////////////////////////////////
    // RESET
    ///////////////////////////////////////////////

    this._poseChanged = false;
    this._projectionChanged = false;

    ///////////////////////////////////////////////
    // POSE
    ///////////////////////////////////////////////

    // compare current camera pose and the last one to find out whether the
    // pose has changed
    this._poseChanged = !this._viewStateLast.isMatrixWorldAndProjectionSameAsObjects(this);

    if (this._poseChanged)
    {
      this._viewStateLast.updateMatrixWorldFromObject (this);
    }

    ///////////////////////////////////////////////
    // PROJECTION
    ///////////////////////////////////////////////

    if (this._shouldRecomputeProjectionMatrix)
    {
      this.getCameraThree().updateProjectionMatrix();

      this._projectionChanged = true;

      // note: the ._shouldRecomputeProjectionMatrix flag is set to false
      // in the Proxy for the camera
    }
    else
    {
      // the projection may have changed even when _shouldRecomputeProjectionMatrix
      // is false, so we check for that by comparing current camera projection
      // with the last one
      this._projectionChanged = !this._viewStateLast.isProjectionMatrixSameAsObjects(this);
    }

    if (this._projectionChanged)
    {
      this._viewStateLast.updateProjectionMatrixFromObject(this);
    }

    ///////////////////////////////////////////////
    // CAMERA STATE
    ///////////////////////////////////////////////

    this._viewStateChanged = this._projectionChanged || this._poseChanged;

    this._viewVisuallyChanged = this._viewStateChanged || this._flagViewVisualChange;

    const now = Date.now();

    if (this._viewVisuallyChanged)
    {
      this._lastViewChangeTime = now;
    }

    this._viewIsChanging = (now - this._lastViewChangeTime < VIEW_NOT_CHANGING_THRESHOLD_MS);

    // if the view isn't changing and we haven't tried to sync camera pose
    // with the store in a while, try syncing it
    if (!this._viewIsChanging && (now - this._lastCameraPoseSyncWithStoreTime > CAMERA_POSE_UPDATE_THRESHOLD_MS))
    {
      this.updateCameraPoseInStore();
    }

    ///////////////////////////////////////////////
    // RESET
    ///////////////////////////////////////////////

    this._flagViewVisualChange = false;
  }

  /**
   * Tries to update (sync) camera pose from the application to the store.
   */
  updateCameraPoseInStore()
  {
    this._lastCameraPoseSyncWithStoreTime = Date.now();

    updateStoreSyncedInStore (
      {
        storeWatcher: this._storeWatcher,
        selector: currentCameraNavigationCameraPositionSelector,
        actionCreator: changeCurrentCameraNavigationCameraPosition,
        value: this._curCameraThree.position,

        testForDeepEquality: true,
      }
    );

    updateStoreSyncedInStore (
      {
        storeWatcher: this._storeWatcher,
        selector: currentCameraNavigationCameraRotationSelector,
        actionCreator: changeCurrentCameraNavigationCameraRotation,
        value: this._curCameraThree.quaternion,

        testForDeepEquality: true,
      }
    );
  }

  //////////////////////////////////////////////////////////////////////////////
  // PROJECTION MATRIX CHANGE FLAGGING
  //////////////////////////////////////////////////////////////////////////////

  flagProjectionMatrixChange()
  {
    this._shouldRecomputeProjectionMatrix = true;
  }

  unflagProjectionMatrixChange()
  {
    this._shouldRecomputeProjectionMatrix = false;
  }

  //////////////////////////////////////////////////////////////////////////////
  // VIEW CHANGE FLAGGING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Records that an external event that influence view has occurred. Called
   * e.g. when list of visible nodes change.
   */
  flagVisualViewChange()
  {
    this._flagViewVisualChange = true;
  }

  /**
   * Similar to .flagVisualViewChange() - we use this method instead if we don't
   * know beforehand whether the object is in the main scene with the point cloud
   * or not. If it is, view is flagged as visually changed, if it isn't, nothing
   * happens. Used e.g. by highlighting methods of Glyphs.
   *
   * @see MasterCamera#flagVisualViewChange
   * @see Glyph#highlight
   */
  flagPotentialVisualViewChangeByObject (renderableObject: RenderableObject)
  {
    if (findSceneThatOwnsTheObject(renderableObject) === this._scenePointCloud)
    {
      console.log("flagPotentialVisualViewChangeByObject", renderableObject);

      this.flagVisualViewChange();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  flipYZ (isFlipYZ: boolean)
  {
    if (isFlipYZ)
    {
      // important: due to the fact how three.js is implemented, we cannot
      // just .copy() a new matrix to the reference frame and call .updateMatrix(),
      // because then position, rotation and scale wouldn't be extracted
      // from the matrix and wouldn't be saved in the frame, which would make
      // things not to work; we'll have to do it in a roundabout way

      // first, assign an identity matrix (using .copy() is ok here)
      this._referenceFrame.matrix.copy (new Matrix4 ());

      // now the important part:
      // we call .applyMatrix() which multiplies the current matrix with the
      // provided one AND extracts position, rotation and scale
      // (and since the current matrix is identity matrix, the multiplication
      // actually does nothing and these 2 commands are
      this._referenceFrame.applyMatrix (new Matrix4 ().set (
        1, 0, 0, 0,
        0, 0, 1, 0,
        0, -1, 0, 0,
        0, 0, 0, 1,
      ));
    }
    else
    {
      this._referenceFrame.matrix.copy (new Matrix4 ());
    }

    this.updatePointCloudReferenceFrame();

    this.flagVisualViewChange();
  }

  updatePointCloudReferenceFrame ()
  {
    // yes, it's necessary even at the start because we are
    // computing with the point cloud's bounding sphere below, and we must be
    // sure it's up-to-date
    this._referenceFrame.updateMatrixWorld (true);

    // we don't actually need the sphere, we just need to transform the center of the bounding volume (box)
    const boundingCenter = this._pointCloud.getBoundingBox()
                               .getCenter (new Vector3())
                               .applyMatrix4 (this._pointCloud.matrixWorld);

    // move the origin of reference coordinate system to the
    // center of the point cloud's transformed bounding sphere
    this._referenceFrame.position.copy (boundingCenter).multiplyScalar (-1);

    // since we are computing with the point cloud's world position below,
    // we have to update the reference world matrix again
    this._referenceFrame.updateMatrixWorld (true);

    // move the origin of reference coordinate system once again
    // (??? we can say the origin is still the same, but it's shifted "below"
    // the bounding sphere)
    // again, no idea why we're doing this, but this is necessary so the
    // world origin is at [0,0,0]
    this._referenceFrame.position.y -= this._pointCloud.getWorldPosition (new Vector3()).y;
    this._referenceFrame.updateMatrixWorld (true);
  }

  /////////////////////////////////////////



  /*
  const camera = this._masterCamera.getCameraThree();

    ///////////////////////////////////////////
    // FRUSTUM IN OBJECT SPACE
    ///////////////////////////////////////////

    camera.updateMatrixWorld (true);

    const frustumInPointCloudSpace = new Frustum ();

    const viewMatrixInv = camera.matrixWorldInverse;
    const worldMatrix = this.matrixWorld;
    const projectionMatrix = camera.projectionMatrix;

    const frustumMatrix = new Matrix4 ()
      .multiply (projectionMatrix)
      .multiply (viewMatrixInv)
      .multiply (worldMatrix);
    frustumInPointCloudSpace.setFromMatrix (frustumMatrix);
   */

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV]
   */
  static _instance: MasterCamera;

  /**
   * The default value of the angle (in degrees) under which the camera will
   * look at the node after the fit to screen operation.
   */
  private static _FIT_NODE_TO_SCREEN_ANGLE_DEFAULT = 45;
}

////////////////////////////////////////////////////////////////////////////////

export {MasterCamera};
