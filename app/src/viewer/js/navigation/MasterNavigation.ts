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
  private readonly _uiInterfaceForViewer: UiInterfaceForViewer;
  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;
  private readonly _cameraTarget: CameraTarget;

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
    this._uiInterfaceForViewer = uiInterfaceForViewer;
    this._store = store;
    this._storeWatcher = new StoreWatcher (store);
    this._cameraTarget = cameraTarget;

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
   * @param navigationType   navigation type enum or directly the navigation instance that will became active
   */
  switchToNavigation (navigationType: CameraNavigation | NavigationType)
  {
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
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  private static _instance: MasterNavigation;
}

////////////////////////////////////////////////////////////////////////////////

export {MasterNavigation};
