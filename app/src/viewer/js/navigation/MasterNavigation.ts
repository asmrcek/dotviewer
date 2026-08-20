import {OrbitNavigation} from "./OrbitNavigation";
import {FlyNavigation} from "./FlyNavigation";
import {DragNavigation} from "./DragNavigation";
import {PointCloud} from "../pointcloud/PointCloud";
import {navigationTypeSelector} from "../../../store/selectors";
import {NavigationType} from "../../../types/enums";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {MasterCamera} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {Controller} from "../control/Controller";
import {Picking} from "../picking/Picking";
import {Store} from "redux";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {CameraNavigation} from "./CameraNavigation";
import {CameraTarget} from "../other/CameraTarget";
import {cameraWarnAboutTargetNearSelector} from "../../../store/selectors/cameraSelectors";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {CameraViewState} from "../view/CameraViewState";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that manages scene navigation and switching between different definition
 * of it (orbiting, flying, ...). Also contains methods for fitting a node
 * into the view, setting side views etc.
 */
class MasterNavigation
{
  /////////////////////////////////////////////////////////////
  // APP REFERENCES
  /////////////////////////////////////////////////////////////

  private readonly __name = "MasterNavigation";

  private readonly _masterCamera: MasterCamera;
  private readonly _pointCloud: PointCloud;
  private readonly _pointCloudInfo: PointCloudInfo;
  private readonly _uiInterfaceForViewer: UiInterfaceForViewer;
  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;
  private readonly _cameraTarget: CameraTarget;

  private readonly _picking: Picking;

  /////////////////////////////////////////////////////////////
  // CAMERA TARGET
  /////////////////////////////////////////////////////////////

  /**
   * (Squared!) distance between the current camera position and camera's
   * target position. Recomputed each frame.
   */
  private _cameraToTargetDistanceSquared = 0;

  /**
   * When (Squared!) distance between current camera position and camera's
   * target position is smaller than this threshold, a warning will appear.
   * (because it will be hard to zoom further to the target)
   */
  private _CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD = 0.25;

  /////////////////////////////////////////////////////////////////
  // NAVIGATION TYPES
  /////////////////////////////////////////////////////////////////

  /**
   * Currently active navigation type.
   */
  curNavigation: CameraNavigation;

  private readonly _orbitNavigation: OrbitNavigation;
  private readonly _flyNavigation: FlyNavigation;
  private readonly _dragNavigation: DragNavigation;

  /////////////////////////////////////////////////////////////////

  /**
   * View state of the camera when the navigation was switched into the Fly
   * navigation mode the last time.
   */
  private _cameraViewStateWhenLastEnteredFlyNavigation?: CameraViewState;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      masterCamera,
      applicationWindow,
      appControl,
      picking,
      pointCloud,
      pointCloudInfo,
      store,
      uiInterfaceForViewer,
      cameraTarget,
    }:
      {
        masterCamera: MasterCamera,
        applicationWindow: ApplicationWindow,
        appControl: Controller,
        picking: Picking,
        pointCloud: PointCloud,
        pointCloudInfo: PointCloudInfo,
        store: Store,
        uiInterfaceForViewer: UiInterfaceForViewer,
        cameraTarget: CameraTarget,
      })
  {
    /////////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////////

    this._masterCamera = masterCamera;
    this._pointCloud = pointCloud;
    this._pointCloudInfo = pointCloudInfo;
    this._uiInterfaceForViewer = uiInterfaceForViewer;
    this._store = store;
    this._storeWatcher = new StoreWatcher (store);
    this._cameraTarget = cameraTarget;
    this._picking = picking;

    appControl.setMasterNavigation (this);

    MasterNavigation._instance = this;

    /////////////////////////////////////////////////////////////////
    // NAVIGATION TYPES INIT
    /////////////////////////////////////////////////////////////////

    // Notice we pass target to navigation constructors. This way, all
    // navigations will share the same target, which is what we want.

    this._orbitNavigation = new OrbitNavigation (
      {
        masterCamera,
        applicationWindow,
        appControl,
        store,
        uiInterfaceForViewer,
        cameraTarget,
        masterNavigation: this,
        picking,
      });

    this._flyNavigation = new FlyNavigation (
      {
        masterCamera,
        applicationWindow,
        appControl,
        store,
        uiInterfaceForViewer,
        cameraTarget,
        masterNavigation: this,
        picking,
      });

    this._dragNavigation = new DragNavigation ({
      masterCamera,
      applicationWindow,
      appControl,
      store,
      uiInterfaceForViewer,
      cameraTarget,
      masterNavigation: this,
      picking,
    });

    /////////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    /////////////////////////////////////////////////////////////////

    this._storeWatcher.watchChange(
      {
        selector: navigationTypeSelector,
        changeCallback: (value) =>
        {
          this.switchToNavigation (value);
        },
        fireOnInit: true,
        propertyName: "navigationType",
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING CAMERA
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called each frame.
   */
  update ()
  {
    ///////////////////////////////////////
    // TARGET PROXIMITY WARNING
    ///////////////////////////////////////

    // Check if we're too near the camera target and if we are,
    // display a warning.

    const oldDistanceSquared = this._cameraToTargetDistanceSquared;

    this._cameraToTargetDistanceSquared = this._masterCamera.getCameraThree().position
                                              .distanceToSquared (this._cameraTarget.getTargetReadonly());

    // TODO this will probably make problems in case when we will have warning off and
    //      then we turn it on while we're in the target proximity
    if (cameraWarnAboutTargetNearSelector(this._store.getState()))
    {
      // I'm doing it like this because I'm not sure whether updating definition
      // of React main UI component (where notification resides) each frame
      // won't slow down the app heavily.

      if (this._cameraToTargetDistanceSquared <= this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD)
      {
        // display target proximity warning if it isn't displayed yet
        if (oldDistanceSquared > this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD)
        {
          this._uiInterfaceForViewer.setTargetProximityWarningNotificationVisibility (true);
        }
      }
      else
      {
        // hide proximity warning if it isn't hidden yet
        if (oldDistanceSquared <= this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD)
        {
          this._uiInterfaceForViewer.setTargetProximityWarningNotificationVisibility (false);
        }
      }
    }
  }

  updateCurrentNavigation (delta: number)
  {
    this.curNavigation.update (delta);
  }

  /**
   * Switches type of the current navigation.
   *
   * When switching from Fly navigation, we update the camera target
   * position so that the view will be similar when the user later switches to Orbit
   * navigation:
   * - We ensure that the new camera target will be always at least
   * a certain amount away from the amount (this avoids the problem with cumbersome
   * zooming if the target is too near the camera).
   * - First, we try to set target's position to the position of the point which
   * currently lies at the center of the screen. If no point is there, we just
   * place the target a certain amount of units away from the camera (along
   * the camera's view direction).
   * - Note that the camera target is updated only if camera view state actually
   * changed during Fly navigation - this prevents "losing" the current camera
   * target when just switching between navigation modes and not doing anything
   * (this is not an optimization - we do that so we won't lose e.g. a target
   * which was obtained by panning the view in Orbit navigation; if we always
   * update target when leaving Fly navigation, such target won't be preserved
   * since it probably doesn't corespond to a point from the pointcloud /due to panning/).
   *
   * @param navigationType   navigation type enum or directly the navigation instance that will become active
   */
  switchToNavigation (navigationType: CameraNavigation | NavigationType)
  {
    const prevNavigation = this.curNavigation;

    if (navigationType instanceof CameraNavigation)
    {
      this.curNavigation = navigationType as CameraNavigation;
    }
    // enum type given
    else
    {
      switch (navigationType)
      {
        case NavigationType.ORBIT_NAVIGATION:
        {
          this.curNavigation = this._orbitNavigation;
        }
          break;

        case NavigationType.FLY_NAVIGATION:
        {
          this.curNavigation = this._flyNavigation;
        }
          break;

        case NavigationType.DRAG_NAVIGATION:
        {
          this.curNavigation = this._dragNavigation;
        }
          break;

        default:
        {
          throw new Error("Unrecognized navigation type: " + navigationType);
        }
      }
    }

    // navigation hasn't actually changed
    if (prevNavigation === this.curNavigation)
    {
      return;
    }

    // save camera state at the time when we enter Fly navigation
    if (this.curNavigation === this._flyNavigation)
    {
      this._cameraViewStateWhenLastEnteredFlyNavigation = this._masterCamera.getLastViewState();
    }

    // when leaving Fly navigation, update camera target to the point from
    // the pointcloud which lies at the center of the view (potentially
    // shifted so it's not too near the camera), but only if the camera
    // state changed during Fly navigation.
    if (prevNavigation === this._flyNavigation)
    {
      const cameraStateChangedDuringFlyNavigation =
        !this._cameraViewStateWhenLastEnteredFlyNavigation?.isMatrixWorldAndProjectionSameAsObjects(this._masterCamera, 0.001);

      if (cameraStateChangedDuringFlyNavigation)
      {
        this._updateCameraTargetWhenLeavingFlyControls();
      }
      else
      {
        console.log("Camera view hasn't changed since the last time a navigation type has changed, not updating camera target for Fly navigation.");
      }
    }
  }

  private _updateCameraTargetWhenLeavingFlyControls()
  {
    // in order for the new target not to end too near the camera (which
    // would make zooming cumbersome), we impose a minimal distance which
    // the camera must be from the new target
    const MIN_DISTANCE_FROM_TARGET = 70;

    // adjustment for small point clouds (not tested, but should be fine...)
    const minDistFromTargetToUse =
      Math.min(MIN_DISTANCE_FROM_TARGET, this._pointCloudInfo.getPointCloudDiagonalLength());

    const pointAtWindowCenter = this._picking.pickPointAtTheWindowCenter();

    console.log(`Leaving Fly navigation and updating camera target position; ensuring it's at least ${minDistFromTargetToUse} away from the camera).`);

    // use position of the picked point, otherwise use the current camera
    // position (thanks to `minDistFromTargetToUse`, the target won't actually
    // be set to the camera position, but will be `minDistFromTargetToUse` units
    // away from it along the view direction)
    this._cameraTarget.updateTargetPosition(
      pointAtWindowCenter?.position ?? "CURRENT_CAMERA_POSITION", minDistFromTargetToUse
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  private static _instance: MasterNavigation;
}

////////////////////////////////////////////////////////////////////////////////

export {MasterNavigation};
