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
  cameraIsFlipYZSelector, cameraOrthoNearTypeSelector,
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
  CameraTypes, NavigationType, OrthoCameraNearType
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
import {
  createOrthographicCameraInitializedToDummyValues,
  isOrthographicCameraWithDummyValues,
  proxifyThreeCameraForProjectionMatrixUpdates
} from "./masterCameraUtils";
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
import {
  navigationTypeSelector,
  pointShapeSelector, pointSizeTypeSelector
} from "../../../store/selectors";
import {
  Notification
} from "../../../ui/js/components/Notification/Notification";
import {changeNavigationType} from "../../../store/actions";
import {DebugText} from "../other/DebugText";
import {MasterNavigation} from "../navigation/MasterNavigation";
import {OrbitNavigation} from "../navigation/OrbitNavigation";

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
 * Note that ortho camera's far plane is always the same as the perspective
 * far plane. Ortho camera's near plane is either the same as perspective
 * near plane, or negative with a value depending on
 * the {@link OrthoCameraNearType} value in the {@link AppState}.
 *
 * The class also manages synchronization with store. The tricky properties to manage
 * are camera position and rotation, since they're changed very often and
 * from multiple places, multiple times in a single frame etc. That's why we
 * update them using a special method .updateCameraPoseInStore() periodically
 * after each 2s or something like that, and not each frame.
 */
export class MasterCamera
{
  /**
   * In the Camera Settings menu in UI (`SettingsCameraWindow.ts`), it's possible
   * to turn on "near clipping" for the orthographic camera. If the near clipping
   * is on, ortho camera has positive near (typically same as perspective camera),
   * so everything behind it is clipped out.
   *
   * It technically works by changing the **ortho camera near type**
   * ({@link AppState.options.cameraSettings.general.cameraOrthoNearType}), which
   * directly changes camera's `near` value.
   *
   * However, certain features in the app (specifically Balanced EDL pass type,
   * i.e. {@link EdlPassType.BALANCED}) need to know the near value of the ortho
   * camera when it's not clipped. But since the camera's near value is changed
   * directly, we have no (easy) way of knowing the not-clipped near plane
   * value when near-clipping is turned on, since then `near` is something like
   * `0.1` and `cameraOrthoNearType` is set to
   * {@link OrthoCameraNearType.SAME_NEAR_AS_PERSPECTIVE_CAMERA}.
   *
   * So that's why we use this variable to represent the chosen
   * {@link OrthoCameraNearType cameraOrthoNearType} which will be used in
   * the app as the not-clipped ortho camera near type.
   */
  static readonly ORTHO_CAMERA_NEAR_TYPE_WHEN_NOT_CLIPPED: OrthoCameraNearType
    = OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE;

  getCurCameraType()
  {
    if (this._curCameraThree === this._cameraThreePerspective)
    {
      return CameraTypes.PERSPECTIVE_CAMERA;
    }
    else
    {
      return CameraTypes.ORTHO_CAMERA;
    }
  }

  ///////////////////////////////////////////
  // APP
  ///////////////////////////////////////////

  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;
  private readonly _pointCloudInfo: PointCloudInfo;
  private readonly _scenePointCloud: MainScene;
  private readonly _applicationWindow: ApplicationWindow;
  private readonly _picking: Picking;

  private readonly _getMasterNavigation: () => MasterNavigation | null;
  private get _masterNavigation(): MasterNavigation | null
  {
    return this._getMasterNavigation?.();
  }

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
   * @see {@link _viewStateLast}
   * @returns a **clone** of the configuration of the camera from the last frame
   */
  getLastViewState()
  {
    return this._viewStateLast.clone();
  }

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

  private get currentCameraOrthoNearType()
  {
    return cameraOrthoNearTypeSelector(this._store.getState());
  }

  /**
   * View direction of the camera (normalized, in world coordinate system,
   * obtained via {@link Camera.getWorldDirection}) in the last frame,
   * specifically the last time when {@link update} ran, which is where
   * this value is always updated.
   */
  private lastCameraViewDirectionWorld = new Vector3();

  /**
   * Last "depth" (~ signed distance from camera to camera target) used for
   * resizing orthographic camera (in
   * {@link _resizeOrthoCameraBasedOnPerspectiveCamera}).
   */
  private lastDepthUsedForResizingOrthographicCamera: number | null = null;

  ///////////////////////////////////////////

  private get isOrbitNavigationActive()
  {
    if (!this._masterNavigation)
    {
      // happens when master navigation reference is not available yet (may
      // theoretically happen during app init) - consider that case as if the
      // Orbit navigation is not active
      return false;
    }

    return this._masterNavigation.curNavigation instanceof OrbitNavigation;
  }

  private get isOrthoCameraActive()
  {
    return (this._curCameraThree === this._cameraThreeOrtho);
  }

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
      store,
      getMasterNavigation,
    }:
      {
        scenePointCloud: MasterCamera["_scenePointCloud"],
        picking: Picking,
        applicationWindow: MasterCamera["_applicationWindow"],
        pointCloudInfo: MasterCamera["_pointCloudInfo"],
        referenceFrame: MasterCamera["_referenceFrame"],
        store: MasterCamera["_store"],
        getMasterNavigation: () => MasterNavigation | null,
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
    this._getMasterNavigation = getMasterNavigation;

    this._scenePointCloud = scenePointCloud;
    this._referenceFrame = referenceFrame;

    this._picking = picking;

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

    // Just like for perspective, just create a new camera with "dummy"
    // parameters - it will be updated later when we know parameters. We
    // explicitly call a function for obtaining a new instance with such initial
    // dummy parameters because in case of ortho camera, we'll later be detecting
    // whether the ortho camera is still in its initial dummy state or not (used
    // for syncing between ortho and perspective view).
    this._cameraThreeOrtho = createOrthographicCameraInitializedToDummyValues();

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

    const updateOrthoNearAndFarInStore = () =>
    {
      const {near: nearOrtho, far: farOrtho} =
        this._getNearAndFarForOrthoCamera(this.currentCameraOrthoNearType);

      this._storeWatcher.dispatchNoGuard (
        currentCameraNavigationCameraNearOrthoSelector,
        changeCurrentCameraNavigationCameraNearOrtho (nearOrtho)
      );

      this._storeWatcher.dispatchNoGuard (
        currentCameraNavigationCameraFarOrthoSelector,
        changeCurrentCameraNavigationCameraFarOrtho (farOrtho)
      );
    };

    this._storeWatcher.watchChange(
      {
        selector: cameraOrthoNearTypeSelector,
        changeCallback: (value: ReturnType<typeof cameraOrthoNearTypeSelector>) =>
        {
          updateOrthoNearAndFarInStore();
        },
        fireOnInit: false,
        propertyName: "cameraOrthoNearType in master camera",
      });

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

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraTargetSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraTargetSelector>, oldValue: typeof value) =>
        {
          this.flagVisualViewChange();

          // when the camera target position is updated, we also update pose
          this.updateCameraPoseInStore();

          this.ensureConsistentZoomAndOrientationForOrthoCameraOnCameraTargetChange();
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
          const perspectiveNear = value;

          this._cameraThreePerspective.near = perspectiveNear;

          updateOrthoNearAndFarInStore();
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
          const perspectiveFar = value;

          this._cameraThreePerspective.far = perspectiveFar;

          updateOrthoNearAndFarInStore();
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

    //////////////////////////////////////////////////
    // MISC
    //////////////////////////////////////////////////

    // warn the user when ortho camera + splats + adaptive sizing is active
    // at the same time (ortho camera is not rendering fully properly in this
    // case - no idea how to fix that)
    this._storeWatcher.watchChanges(
      {
        selectors: [
          currentCameraNavigationCameraActiveTypeSelector,
          pointShapeSelector,
          pointSizeTypeSelector,
        ],
        changeCallback: (...args) =>
        {
          const camType =
            currentCameraNavigationCameraActiveTypeSelector(this._store.getState());

          const pointShape = pointShapeSelector(this._store.getState());

          const pointSizeType = pointSizeTypeSelector(this._store.getState());

          if ((camType === "ortho") && (pointShape === "SPLAT") && (pointSizeType === "ADAPTIVE"))
          {
            Notification.displayNotification (
              "Orthographic camera may not render fully properly when 'Very High' point shape quality and 'Adaptive' point sizing type are active at the same time. Decrease point shape quality or switch to 'Constant' point sizing in Display Settings to avoid visual glitches.",
              {
                timeUntilVisible: 300,
                timeBeingVisible: 16000,
                timeUntilHidden: 600,
              });
          }
        },
        fireOnInit: true,
        propertyNames: [
          "camera type in master camera",
          "point shape type in master camera",
          "point size type in master camera",
        ],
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

    if (this._curCameraThree === this._cameraThreeOrtho)
    {
      // ortho camera actually doesn't need render window dimensions, it just
      // needs info from perspective camera, and we need to resize it only
      // when it's active
      this._resizeOrthoCamera (renderWindowWidth, renderWindowHeight);
    }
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
   *
   * Synchronization between cameras when in Orbit mode is fine. When in Fly mode,
   * it's just approximate. Drag navigation is currently not supported for ortho
   * camera, so we don't care about that.
   *
   * Note that this function may have a side-effect of changing the camera target's
   * position in certain situation (in practice, when Fly controls are active).
   *
   * Also, not related directly to this function, but still related and important:
   * beware that when camera target changes (while ortho camera and Orbit navigation
   * are both active), {@link ensureConsistentZoomAndOrientationForOrthoCameraOnCameraTargetChange}
   * is called to ensure consistent zoom and orientation. It will also change
   * the camera's position to achieve it.
   *
   * @param orthoCamera ortho camera to resize; if not given, the main orthographic camera used for rendering is used (typically, you pass a dummy ortho camera when calling from inside {@link _adjustPerspectiveCameraPositionBasedOnOrthographicCamera})
   */
  private _resizeOrthoCameraBasedOnPerspectiveCamera(orthoCamera = this._cameraThreeOrtho)
  {
    ///////////////////////////////////////
    // SET ORTHO CAMERA FROM PERSPECTIVE
    ///////////////////////////////////////

    // When we're switching from perspective to ortho camera, we need to
    // compute appropriate values for some camera properties that affect
    // projection.

    // The solution below is adapted from:
    // https://stackoverflow.com/questions/48758959/what-is-required-to-convert-threejs-perspective-camera-to-orthographic

    // The main challenge with the solution/formula is that it NEEDS some position
    // which it will "focus" on. The ideal candidate for that position is
    // position of the camera target. Unfortunately, this works nice only when
    // the view of the camera looks into the target directly (i.e. in Orbit
    // navigation). In other navigation modes (i.e. Fly navigation), where
    // the camera can look anywhere, we have to resort to approximations.

    const perspectiveCamera = this._cameraThreePerspective;

    // we have a function for this since at some branches, we update the target
    // and we need to grab its up-to-date version again
    const getUpToDateTargetPosition = ()=>
    {
      // look into store for camera target, if not available (happens at the
      // application init)
      return this._cameraTarget
        ? this._cameraTarget.position
        : new Vector3().fromArray (currentCameraNavigationCameraTargetSelector (this._store.getState()));
    };

    // depth/"distance" which will be used in the formula for computing ortho
    // view from the perspective
    const depth = (() =>
    {
      let {
        camToFocusObjectDist: camToTargetDist,
        camToFocusObjectDepth: origDepth,
      } = computeDepthAndDistanceFromCameraToFocusObjectPosition (
        perspectiveCamera,
        getUpToDateTargetPosition()
      );

      //DebugText.print(`Cam to target dist: ${camToTargetDist.toFixed(2)}`, "depth-persp-to-ortho--camToFocusObjectDist");
      //DebugText.print(`Depth orig: ${origDepth.toFixed(2)}`, "depth-persp-to-ortho--orign-depth");

      // When the depth and distance to the camera target are the same, just use
      // the original depth (~ distance to the camera target). This happens e.g.
      // in Orbit navigation and it's our happy case - the camera directly
      // looks at the target and computing ortho view from perspective view works
      // fine. (btw we could also have used the distance to target, since they're
      // equivalent)
      if (camToTargetDist - origDepth <= 0.1)
      {
        //DebugText.print("orig depth used", "depth-persp-to-ortho--source");

        return origDepth;
      }

      // Unfortunately, they can differ. This happens e.g. in Fly navigation,
      // because in that navigation, the camera generally doesn't look directly
      // at the camera target (it can look anywhere).
      // In that case, computing ortho view is harder, and it's an approximation.

      // Constraint for the final used depth so that it's always at least
      // the specified minimal depth - so that we won't end up too near points
      // (see later for more info).
      const MIN_APPROXIMATE_DEPTH_TO_USE = 10.0;

      // First approximation attempt is based on picking the scene at the pixel
      // in the center of the screen, and using the position of the picked point
      // as the focus object (instead of the camera target). In other words, we
      // kinda treat the current view like if we were using an Orbit navigation
      // and try to find out what would roughly/probably be the camera target for
      // that view in practice (if a living user set it).

      // (Beware that if the whole resize function is called before the app
      // had change to capture new picking map of the view, the picked point may
      // be incorrect, and thus our point at center may be incorrect... but in
      // practice, this shouldn't be an issue, since we update picking maps
      // each 1s or so when the view stabilizes)
      const pointAtCenter = this._picking.pickPointAtTheWindowCenter();

      // There is some point at the center of the screen, so basically we treat
      // it like if it was a camera target.
      if (pointAtCenter)
      {
        // it's vital to set a new camera target (similarly like we do when we're
        // switching away from Fly controls), otherwise manipulating with the view
        // will feel clunky in Fly controls since they internally compute some
        // stuff against camera target; use the minimal depth as a constraint
        // for minimum distance which the new camera target must be from
        // the camera
        this._cameraTarget.updateTargetPosition(pointAtCenter.position, MIN_APPROXIMATE_DEPTH_TO_USE);

        // important to fetch the fresh camera target position again, since `updateTargetPosition`
        // may not have used `pointAtCenter.position` in the end (because we
        // passed `MIN_APPROXIMATE_DEPTH_TO_USE` distance limit)
        const newCameraTargetBasedOnPointAtCenter = getUpToDateTargetPosition();

        // no need to compute "depth", use the distance directly
        const newCameraTargetToCamDist =
          newCameraTargetBasedOnPointAtCenter.distanceTo(perspectiveCamera.position);

        //DebugText.print("adjusted depth used (picking)", "depth-persp-to-ortho--source");

        return newCameraTargetToCamDist;
      }
      else
      {
        //DebugText.print("adjusted depth used", "depth-persp-to-ortho--source");
      }

      // If no point was picked, th camera doesn't look on the pointcloud. So,
      // we're left with just one last crude approximation attempt. It's based
      // on not using the distance to the target, but the computed "depth".

      // negative depths totally mess things up (occurs e.g. in Fly navigation
      // when we're looking at the opposite direction than where the camera target
      // is), don't use them
      const absDepth = Math.abs(origDepth);

      // Constrain the final used depth so that it's always at least the specified
      // minimal depth.
      // The problem is that the absolute depth may end up very
      // small in certain views (e.g. 0.5, 3.4 etc.) and if we apply such depth,
      // our view may - depending on the pointcloud - end up extremely near points
      // of the pointcloud (image laying on your stomach and looking down at
      // the ground below you), which is confusing.
      // By using a minimal depth to apply, we try to alleviate the problem,
      // though it's still just an attempt, not a robust solution.
      const crudeDepth = Math.max(absDepth, MIN_APPROXIMATE_DEPTH_TO_USE);

      return crudeDepth;
    })();

    //DebugText.print(`Depth final: ${depth.toFixed(2)}`, "depth-persp-to-ortho--final");

    const aspect = this._applicationWindow.renderWindowAspect;

    const orthoHeight = depth * 2 * Math.tan (perspectiveCamera.fov * (Math.PI / 180) / 2);
    const orthoWidth = orthoHeight * aspect;

    orthoCamera.left = orthoWidth / -2;
    orthoCamera.right = orthoWidth / 2;
    orthoCamera.top = orthoHeight / 2;
    orthoCamera.bottom = orthoHeight / -2;

    // important to reset the zoom!
    orthoCamera.zoom = 1;

    this.lastDepthUsedForResizingOrthographicCamera = depth;

    orthoCamera.updateProjectionMatrix();
  }

  /**
   * Ensures that the orthographic view maintains consistent "zoom" and
   * orientation when the camera target changes **while in Orbit navigation**
   * (zoom mismatch when switching to perspective is managed by
   * {@link _adjustPerspectiveCameraPositionBasedOnOrthographicCamera}).
   *
   * Why do we need this:
   *
   * The computation of orthographic camera from perspective (in
   * {@link _resizeOrthoCameraBasedOnPerspectiveCamera}) involves
   * a "depth" (~ distance) from the camera to the target:
   *
   * `orthoHeight = cameraToTargetDepth * 2 * Math.tan (...)`
   *
   * The value of `cameraToTargetDepth` actually affects the zoom of the view.
   *
   * When we zoom in/out, everything is okay. Controls actually perform zooming
   * by dollying, i.e. moving camera along the vector from camera to target.
   * So camera is moved, distance between camera and target change, and
   * `orthoHeight` changes accordingly.
   *
   * However, when we change the camera target, then the new view will have
   * mismatched zoom. The mismatch directly equals to the difference between
   * old distance between camera and target vs current distance between camera
   * and target. It may seem strange that changing camera position (zooming
   * in/out) was okay, but changing camera target position is not.
   *
   * (We'll be using the term "depth" instead of "distance" from now on).
   *
   * It's a bit hard to put it into words. Imagine that changing camera position
   * (due to zooming) is a "relative zoom" – the computed depth decreases/increases
   * from some base depth (initial zoom). But what is the base depth? Well, it's
   * the depth from camera to the target! So if we change the target, we change
   * that base depth, which is why we get the zoom-mismatched view. Zooming
   * in such mismatched view will work as expected (because it's "relative zoom"),
   * but the view is mismatched from the beginning.
   *
   * To avoid zoom-mismatch, we must ensure that the base depth for the new view
   * is the same as the depth (not base depth!) of the old view. This means that
   * the depth between a changed (new) target and camera should remain the same
   * as in the old view. In order to do achieve it, we may move either target
   * or camera towards each other such that they have desired depth between them.
   *
   * Since we should honor the changed target position (because when we set a camera
   * target, we really want it to be the exact point we picked), our only option
   * is to move the camera. Or, to be more precise, compute an appropriate new
   * position for the camera. We take the changed camera target as the starting point,
   * and displace it along the view direction of the old camera by that depth
   * from the old view. The result is our new position for the current camera.
   *
   * (It's very important that we displace along the view direction, and not
   * direction from camera to target. It's also one of the reasons why we're
   * working with "depth" (~ signed distance) from camera to target and not
   * just Euclidean distance.)
   *
   * This approach (displacing from changed camera target by old depth) has
   * a major advantage that it doesn't just solve zoom-mismatch, but it also
   * solves other issues which would be necessary to address - mostly flipping of
   * camera orientation for changed targets that lie behind the camera, which is
   * perfectly correct behavior and a consequence how controls work, but
   * confusing UX in orthographic case.
   *
   * Note that this means that UX of picking a new camera target is different
   * from how it's working for perspective camera. Essentially, it visually
   * looks like panning where the new camera target ends up at the center
   * of the screen (but unlike in panning which changes only "X" and "Y" portions
   * of target in the context of camera plane, the new camera target will have
   * all coordinates changed and will be set to the exact picked point).
   */
  private ensureConsistentZoomAndOrientationForOrthoCameraOnCameraTargetChange()
  {
    // not in ortho, terminate
    if (!this.isOrthoCameraActive)
    {
      return;
    }

    // We want to do something only for navigations where a camera target is
    // a major "thing" and where it's possible for the user to arbitrarily change
    // position of the target. In our case, that's currently only
    // the Orbit navigation, because we don't support Drag navigation for ortho.
    // For other navigations (actually, there's only Fly navigation left), we
    // don't want to do anything because the target may have been set by us
    // to a specific value to ensure appropriate view, and we don't want to mess
    // with it.
    if (!this.isOrbitNavigationActive)
    {
      return;
    }

    const {camToFocusObjectDepth: curCameraToTargetDepth}
      = computeDepthAndDistanceFromCameraToFocusObjectPosition(
      this._cameraThreeOrtho,
      this._cameraTarget.getTargetReadonly()
    );

    // when Orbit navigation is active, then depth used for resizing ortho camera
    // is camera-to-target depth
    const lastCameraToTargetDepth =
      this.lastDepthUsedForResizingOrthographicCamera;

    const depthToCurCameraIsSameAsToLastCamera
      = Math.abs(lastCameraToTargetDepth - curCameraToTargetDepth) < 1e-6;

    // the camera target has changed, but its depth to camera has not - no need
    // to adjust (this happens when panning with the navigation)
    if (depthToCurCameraIsSameAsToLastCamera) return;

    const cameraToTargetDepthWeWantToMaintain =
      this.lastDepthUsedForResizingOrthographicCamera;

    // Notice we use the last (old) camera target and view direction - that's
    // because when this function runs, navigation already changed
    // the camera orientation. In other words, the current camera orientation
    // is messed up, and we're fixing it now.
    const targetDisplacedTowardsLastCamera =
      this._cameraTarget.getTargetReadonly().clone().addScaledVector(
        this.lastCameraViewDirectionWorld,
        -cameraToTargetDepthWeWantToMaintain
      );

    const cameraPositionWhichEnsuresConsistentZoomAndOrientation =
      targetDisplacedTowardsLastCamera;

    this.updateCameraPositionAndLetNavigationRecomputeOrientation(
      this._cameraThreeOrtho,
      cameraPositionWhichEnsuresConsistentZoomAndOrientation
    );
  }

  /**
   * Changes the camera's position and updates the navigation, which
   * causes the camera's orientation to be re-computed, since (navigation compute
   * orientation based on the camera's position and the current target).
   *
   * Note: Camera view direction vector computed before calling this function
   * (i.e. via {@link Camera.getWorldDirection}) will become outdated. If you
   * need it, you **must compute it again** (don't reuse the old one).
   *
   * @param camera      camera whose position should be changed
   * @param newPosition new camera position
   */
  private updateCameraPositionAndLetNavigationRecomputeOrientation (
    camera: Camera,
    newPosition: Vector3
  )
  {
    camera.position.copy(newPosition);

    if (this._masterNavigation)
    {
      // (the `delta` passed inside is not important in this case, so just pass
      // zero)
      this._masterNavigation.updateCurrentNavigation(0);
    }
    else
    {
      // (I don't think we may run into this in practice)
      console.warn(`Master navigation not available - cannot let controls recompute orientation.`);
    }

    // just to be sure...
    camera.updateMatrix();
  }

  //////////////////////////////////////////////////////////////////////////////
  // SWITCHING CAMERA TYPES
  //////////////////////////////////////////////////////////////////////////////

  _cameraTypeLastSwitchedFrame = 0;

  get cameraTypesSwitchedInCurrentFrame()
  {
    return this._cameraTypeLastSwitchedFrame === this._currentFrame;
  }

  // used for changing the value from UI... we had problems changing it
  // in the usual way (the change callback here in master camera won't always
  // fire, dunno why)
  changeCameraTypePublic(newCameraType: CameraTypes)
  {
    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraActiveTypeSelector,
      changeCurrentCameraNavigationCameraActiveType(newCameraType)
    );
  }

  private _dev_switchCams()
  {
    const otherCameraType = (this._curCameraThree === this._cameraThreePerspective) ? CameraTypes.ORTHO_CAMERA : CameraTypes.PERSPECTIVE_CAMERA;

    // we want to change value in UI, and we want change callback to fire
    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraActiveTypeSelector,
      changeCurrentCameraNavigationCameraActiveType(otherCameraType)
    );
  }

  private _changeCameraType (newCameraType: CameraTypes)
  {
    this._cameraTypeLastSwitchedFrame = this._currentFrame;

    const curNavigationType = navigationTypeSelector(this._store.getState());
    if (curNavigationType === "drag" && (newCameraType === CameraTypes.ORTHO_CAMERA))
    {
      Notification.displayNotification (
        "Drag navigation is not available for orthographic camera. Switching to orbit navigation.",
        {
          timeUntilVisible: 300,
          timeBeingVisible: 3000,
          timeUntilHidden: 600,
        });

      this._storeWatcher.dispatchNoGuard (
        navigationTypeSelector,
        changeNavigationType(NavigationType.ORBIT_NAVIGATION)
      );
    }

    let previousCamera = this._curCameraThree;

    this._curCameraThree = this.getThreeCameraForCameraType (newCameraType);

    // Transfer pose from the previous camera to the current one.
    this._transferCameraPose (previousCamera, this._curCameraThree);

    if (this._curCameraThree === this._cameraThreeOrtho)
    {
      // If we're changing to Orthographic camera (i.e. we're going from
      // Perspective camera to Orthographic), we need to call a special function
      // for resizing to ensure that the ortho view will match the perspective view.
      this._resizeOrthoCameraBasedOnPerspectiveCamera();

      if (window.cadRendering)
      {
        this._cameraThreeOrtho.add (window.cadRendering._pointLightAtCameraCenter);
      }
    }
    else
    {
      // If we're changing to Perspective camera (i.e. going from
      // Orthographic -> Perspective), we also need to call a special function.
      // This time, to ensure that after the view is switched to perspective, and
      // then back again to ortho, the exact view is retained (if we don't do this,
      // view zoom could be different if the camera target has changed during
      // orthographic view).
      this._adjustPerspectiveCameraPositionBasedOnOrthographicCamera();

      if (window.cadRendering)
      {
        this._cameraThreePerspective.add (window.cadRendering._pointLightAtCameraCenter);
      }
    }

    // probably needed only when ortho camera is active, but whatever...
    this._curCameraThree.updateProjectionMatrix();
  }

  /**
   * When the view is switched from orthographic to perspective, we need to
   * potentially adjust camera's position so that zoom in the perspective view
   * will match the ortho view exactly.
   *
   * If we don't do this and camera target position has been changed during ortho
   * view, then the views will be zoom-mismatched. The mismatch is directly equal
   * to difference between old target's distance to the camera and new target's
   * distance to the camera. You won't likely notice the zoom mismatch when
   * the view is switched to perspective, but if you immediately switch back to
   * ortho view again, you'll see it.
   *
   * **Caution**: This function assumes that {@link _transferCameraPose} was called
   * before, i.e. perspective camera has already obtained/synced position (and
   * rotation/quaternion, though that is not important now) from the orthographic
   * camera.
   *
   * Long story:
   *
   * When we change view from perspective to orthographic, ortho camera parameters
   * (namely its `left`, `right`, `top`, `bottom` values) are computed based on:
   * - perspective camera's pose (position and quaternion/rotation) and FOV
   * - (!) distance/"depth" of the camera target to perspective camera's position
   *
   * When orthographic camera is active, navigation controls ensure that
   * manipulations with the view (pan, zoom, rotate) modify orthographic camera's
   * pose in such way that when we transfer the pose back to perspective camera
   * and make it active, we'll get a correct corresponding perspective view.
   *
   * However, remember that computation of orthographic view from perspective
   * always involves camera target position.
   *
   * To simplify explanation, we'll say that it depends on the distance between
   * the camera target position to the camera target position, even though in
   * practice, it's more like about "depth" along the camera's view direction
   * to the camera target position (which may be equal to that distance);
   * you can read more about the concept of "depth" in docs and comments of
   * {@link _resizeOrthoCameraBasedOnPerspectiveCamera}, and also in docs and
   * comments of {@link FlyNavigation}.
   *
   * Okay, back to the explanation. Computation of orthographic view from
   * perspective depends on the distance from the camera target to the camera
   * position, because the formula used for deriving ortho view
   * height is `ortho height = distance * 2 * tan (FOV in radians / 2)` (ortho
   * view width is then trivially obtained using ortho height and aspect ratio
   * of render area).
   *
   * Now, the problem is if we change camera target while in orthographic view.
   * If you then switch to the perspective view, it will likely look fine to
   * you and corresponding to the previous orthographic view, however, if you
   * immediately switch back to the orthographic view, you'll see that it's not
   * exactly the same as it was before. Specifically, it'll be either a bit
   * zoomed in or zoomed out.
   *
   * The reason for this zoom-mismatch is that change in the camera target
   * position. You see, while we were in orthographic view, we were using
   * an orthographic camera which was computed using a previous (old) camera
   * target position (the one which was current at the time of the switch from
   * perspective to orthographic view).
   *
   * The amount of zoom-mismatch is directly equal to the difference between
   * old vs new camera target distance to the camera, as follows from
   * the equation `ortho height = distance * 2 * tan (FOV in radians / 2)`
   * mentioned earlier.
   *
   * Now that we understand what is the problem, what do we do with it? Well,
   * we could move the camera position along the direction
   * camera <-> target so that the new distance between camera and target is such
   * that when the new distance is plugged into the equation, it will produce
   * our orthographic view (which we're leaving). How much should we move
   * the camera along the direction (to "get" that new distance)?
   *
   * Conceptually, it's simple - multiply by the difference (ratio) between
   * the "computation" distance (which was used in the formula when computing
   * the orthographic camera, i.e. when we switched into orthographic view) and
   * the current distance (current distance between the camera position and camera target).
   *
   * However, I'm worried that keeping a track of "computation" distance may be
   * trickier than it seems. We would also need to save "computation" distance
   * into state when producing share link. Also, what would happen if we initialize
   * ortho camera not from perspective, but somehow manually (dunno if that can
   * happen in practice)? So it may seem weird, but I have decided not to keep
   * track of "computation" distance and work with what we already have. I have
   * discovered that we can find out the ratio in a different way – we can pass
   * a dummy orthographic camera into the function which computes orthographic
   * camera from perspective ({@link _resizeOrthoCameraBasedOnPerspectiveCamera})
   * and compare its computed `top` (or other side, shouldn't matter) with
   * the `top` of our orthographic camera. It's worth noting that I'm a bit
   * worried about the fact that the function may have a side-effect of changing
   * camera target position (may happen when in Fly navigation mode), but it seems
   * it's okay, i.e. it doesn't mess things up (and retaining views when in Fly
   * navigation is approximate anyway).
   *
   * So that's it. With the known ratio, we slide the camera along the direction
   * to the (current) target and we're done.
   *
   * Note: Alternatively, we could probably call this function while in
   * orthographic view every time the camera target is changed. However, I have
   * decided not to (and call it once when the view changes from orthographic to
   * perspective), as I feel it may be surprising if a camera's position changes
   * as a reaction to the camera target change. I think that camera's position
   * change during switch between orthographic to perspective is less surprising,
   * and we could argue that one may expect some funky stuff to happen when
   * camera types are switched.
   */
  private _adjustPerspectiveCameraPositionBasedOnOrthographicCamera()
  {
    const orthoCamera = this._cameraThreeOrtho;
    const perspectiveCamera = this._cameraThreePerspective;

    if (isOrthographicCameraWithDummyValues(orthoCamera))
    {
      // when the ortho camera has actually never changed its initial left, top
      // etc., it means that ortho view was never active yet, so we must not
      // continue, because it would be wrong to adjust perspective camera based
      // on "non-existing" ortho view

      return;
    }

    // If the camera target has changed while in orthographic view, then we need
    // to move the camera position along the direction to the target, otherwise
    // views will have zoom-mismatch (distance from camera to target is used in
    // formula for obtaining ortho view).
    // The camera should be moved by the ratio between the distance from camera
    // to camera target which was used for computing our ortho camera and
    // the distance between the camera to the current camera target. However, for
    // reasons, we don't keep track of the distance used for computing ortho
    // camera. We can find the ratio in another way - we'll compute a (dummy) ortho
    // camera using the current target and compare its `top` with our orthographic
    // camera's `top`.
    const tmpOrthoCamera = createOrthographicCameraInitializedToDummyValues();

    this._resizeOrthoCameraBasedOnPerspectiveCamera(tmpOrthoCamera);

    // we could choose any other side (left, bottom etc.), it doesn't matter
    // (as long as ortho camera is initialized in the standard way,
    // i.e. left === -right, top === -bottom)
    const oldOrthoTop = orthoCamera.top;
    const newOrthoTop = tmpOrthoCamera.top;

    // Compute how much is the side size different in our ortho camera vs in
    // ortho camera resized based on the perspective (don't forget to adjust by
    // our ortho camera zoom, since resized ortho camera has always zoom 1).
    // The difference in ratios will tell us how much we should move camera along
    // the vector from target to camera (i.e. how much to shift camera back) so
    // that the zoom of the view will match exactly.
    const oldToNewTopRatio = (oldOrthoTop / newOrthoTop) / orthoCamera.zoom;

    // Note that resize function may have changed camera target, so we must grab
    // it AFTER the resize. In practice, this happens when in Fly navigation mode.
    // The fact that camera target may change because of "dummy" invocation of
    // resize function worries me (because we're not switching into ortho view,
    // we just need to know what values it computed), but seems like it's
    // okay. Keeping view in sync while in Fly is approximate anyway...
    const mostUpToDateCameraTarget = this._cameraTarget.getTargetReadonly();

    const targetToCam = perspectiveCamera.position.clone().sub(mostUpToDateCameraTarget);

    const targetToCamAlteredByRatio = targetToCam.clone().multiplyScalar(oldToNewTopRatio);

    const adjustedPerspectiveCameraPos = mostUpToDateCameraTarget.clone().add(targetToCamAlteredByRatio);

    perspectiveCamera.position.copy(adjustedPerspectiveCameraPos);
  }

  /**
   * Called before producing config via share link. Since ortho camera is
   * partly derived from perspective, we need to ensure that both camera's poses
   * are equal.
   */
  syncCameraPoses()
  {
    if (this._curCameraThree === this._cameraThreePerspective)
    {
      this._resizeOrthoCameraBasedOnPerspectiveCamera();
    }

    if (this._curCameraThree === this._cameraThreePerspective)
    {
      this._transferCameraPose (this._cameraThreePerspective, this._cameraThreeOrtho);

      this._cameraThreeOrtho.updateProjectionMatrix();
    }
    else
    {
      this._transferCameraPose (this._cameraThreeOrtho, this._cameraThreePerspective);

      this._cameraThreePerspective.updateProjectionMatrix();
    }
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
    if (cameraNavigation.cameraPosition != null)
    {
      this._cameraThreePerspective.position.set(...cameraNavigation.cameraPosition);
    }

    if (cameraNavigation.cameraRotation != null)
    {
      this._cameraThreePerspective.quaternion.set(...cameraNavigation.cameraRotation);
    }

    //////////////////////////////////
    // FOV
    //////////////////////////////////

    if (cameraNavigation.cameraFovPerspective != null)
    {
      this._cameraThreePerspective.fov = cameraNavigation.cameraFovPerspective;
      this._storeWatcher.dispatchNoGuard (
        currentCameraNavigationCameraFovPerspectiveSelector,
        changeCurrentCameraNavigationCameraFovPerspective (cameraNavigation.cameraFovPerspective)
      );
    }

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
      if (cameraNavigation.cameraNearPerspective != null)
      {
        this._cameraThreePerspective.near = cameraNavigation.cameraNearPerspective;
      }

      if (cameraNavigation.cameraFarPerspective != null)
      {
        this._cameraThreePerspective.far = cameraNavigation.cameraFarPerspective;
      }

      if (cameraNavigation.cameraNearOrtho != null)
      {
        this._cameraThreeOrtho.near = cameraNavigation.cameraNearOrtho;
      }

      if (cameraNavigation.cameraFarOrtho != null)
      {
        this._cameraThreeOrtho.far = cameraNavigation.cameraFarOrtho;
      }
    }

    // Update nears and fars in the store

    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraNearPerspectiveSelector,
      changeCurrentCameraNavigationCameraNearPerspective (this._cameraThreePerspective.near)
    );

    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraFarPerspectiveSelector,
      changeCurrentCameraNavigationCameraFarPerspective (this._cameraThreePerspective.far)
    );

    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraNearOrthoSelector,
      changeCurrentCameraNavigationCameraNearOrtho (this._cameraThreeOrtho.near)
    );

    this._storeWatcher.dispatchNoGuard (
      currentCameraNavigationCameraFarOrthoSelector,
      changeCurrentCameraNavigationCameraFarOrtho (this._cameraThreeOrtho.far)
    );

    //////////////////////////////////
    // POSE (POSITION, ROTATION, TARGET)
    //////////////////////////////////

    if (cameraNavigation.cameraTarget != null)
    {
      this._cameraTarget.updateTargetPosition (new Vector3(...cameraNavigation.cameraTarget));
    }

    const cameraActiveTypeToUse = (() =>
    {
      if (cameraNavigation.cameraActiveType != null)
      {
        return cameraNavigation.cameraActiveType;
      }

      if (this._curCameraThree === this._cameraThreeOrtho)
      {
        return CameraTypes.ORTHO_CAMERA;
      }

      return CameraTypes.PERSPECTIVE_CAMERA;
    })();

    if (cameraNavigation.cameraSetPoseAutomatically === true)
    {
      const curCamera = this.getThreeCameraForCameraType (cameraActiveTypeToUse);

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

    this._changeCameraType (cameraActiveTypeToUse);
    this._storeWatcher.dispatchWithGuard (
      currentCameraNavigationCameraActiveTypeSelector,
      changeCurrentCameraNavigationCameraActiveType (cameraActiveTypeToUse)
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
   * See {@link MasterCamera.ORTHO_CAMERA_NEAR_TYPE_WHEN_NOT_CLIPPED} for related
   * info.
   *
   * @returns near value of the ortho camera when "near clipping" is turned off (the usual setting)
   */
  getOrthoCameraNearWhenNotClipped()
  {
    const {near: nearOrthoWhenNotClipped} =
      this._getNearAndFarForOrthoCamera(MasterCamera.ORTHO_CAMERA_NEAR_TYPE_WHEN_NOT_CLIPPED);

    return nearOrthoWhenNotClipped;
  }

  private _getNearAndFarForOrthoCamera(orthoNearType: OrthoCameraNearType)
  {
    const perspectiveCam = this._cameraThreePerspective;

    const {near: nearPerspective, far: farPerspective} = perspectiveCam;

    switch (orthoNearType)
    {
      default:
      case OrthoCameraNearType.SAME_NEAR_AS_PERSPECTIVE_CAMERA:
      {
        if (orthoNearType !== OrthoCameraNearType.SAME_NEAR_AS_PERSPECTIVE_CAMERA)
        {
          console.error(`Unknown ortho camera near type '${orthoNearType}'. Using the 'SAME_NEAR_AS_PERSPECTIVE_CAMERA' setting.`);
        }

        return {near: nearPerspective, far: farPerspective};
      }

      case OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_FAR_OF_PERSPECTIVE_CAMERA:
      {
        return {near: -farPerspective, far: farPerspective};
      }

      case OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE:
      {
        return {near: -this._pointCloudInfo.getPointCloudDiagonalLength() * 1.2, far: farPerspective};
      }
    }
  }

  /**
   * Computes reasonable near and far planes values for both perspective
   * and ortho camera.
   */
  private _computeNearAndFarAutomatically()
  {
    const pointCloudDiagonal = this._pointCloudInfo.getPointCloudDiagonalLength();

    // reasonable classic near value
    const nearPerspective = 0.1;

    const farPerspectiveCandidate = pointCloudDiagonal * 12; // should be large enough
    const farPerspective = Math.min (farPerspectiveCandidate, CAMERA_FAR_MAX_FOR_AUTOMATIC_DETECTION);

    // Currently, ortho far is always the same as perspective far.
    // Orto near depends on the chosen mode.
    // Note that this is just the initial init - in practice, keeping nears and
    // fars of cameras "in sync" is done throughout reacting to changes in
    // perspective camera's near and far (store watching somewhere in this file).
    const {near: nearOrtho, far: farOrtho} =
      this._getNearAndFarForOrthoCamera (this.currentCameraOrthoNearType);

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
    // OTHER CAMERA-RELATED STATE
    ///////////////////////////////////////////////

    this._curCameraThree.getWorldDirection(this.lastCameraViewDirectionWorld);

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

/**
 * Computes "depth" and distance from the camera to the given focus object position:
 * - distance = classic Euclidean distance, computed as usual.
 * - "depth" = computed using a dot product between camera-to-focus-object vector
 * and camera view direction (it's like a signed distance between camera and
 * target, though not exactly; essentially, it's a distance along the view
 * direction)
 */
function computeDepthAndDistanceFromCameraToFocusObjectPosition(
  camera: Camera,
  focusObjectPosition: Vector3
)
{
  const cameraPosition = camera.position.clone();

  const camDirectionVectorWorld = camera.getWorldDirection(new Vector3());

  const camToFocusObjectVector = focusObjectPosition.clone().sub(cameraPosition);
  const camToFocusObjectDist = camToFocusObjectVector.length();

  // aka "distance" to focus object (camera target in our case), but along
  // the camera view direction (see `FlyControls.encodeZoomIntoPositionOfTmpCamera()`
  // for more info)
  const camToFocusObjectDepth = camToFocusObjectVector.dot (camDirectionVectorWorld);

  return {
    camToFocusObjectDist,
    camToFocusObjectDepth,
  };
}
