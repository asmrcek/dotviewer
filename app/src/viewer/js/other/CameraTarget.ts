import {
  Vector3,
  Raycaster,
} from "three";
import {GlyphManagerMixin} from "../glyphs/GlyphManagerMixin";
import {EventsForMovableObject} from "./EventsForMovableObject";
import {MasterNavigation} from "../navigation/MasterNavigation";
import {ObjectManipulation} from "./ObjectManipulation";
import {TextGlyph} from "../glyphs/TextGlyph";
import {SpriteGlyph} from "../glyphs/SpriteGlyph";
import {EventfulMixin} from "../control/EventfulMixin";
import {Controller} from "../control/Controller";
import {Picking} from "../picking/Picking";
import {MasterCamera} from "../view/MasterCamera";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {Store} from "redux";
import {Positionable, SceneGraphNode, StoreSynced} from "../../../types/types";
import {Glyph} from "../glyphs/Glyph";
import {ThreeObjectStoreWrapper} from "../../../store/ThreeObjectStoreWrapper";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {
  cameraTargetVisibleSelector,
  currentCameraNavigationCameraActiveTypeSelector,
  currentCameraNavigationCameraTargetSelector
} from "../../../store/selectors/cameraSelectors";
import {SVector3} from "../../../types/types";
import {changeCurrentCameraNavigationCameraTarget} from "../../../store/actions/cameraActions";

////////////////////////////////////////////////////////////////////////////////

// TODO sprite glyph used to visualize the camera target becomes a little hard to see in smaller resolutions and weird aspect ratios
//    don't know what to do with that, that's just how sprites work, maybe make the whole sprite mesh bigger when in those resolutions?

////////////////////////////////////////////////////////////////////////////////

/**
 * Implements camera target behavior - i.e. changing it.
 *
 * @mixes {EventsForMovableObject}
 */
class CameraTarget extends GlyphManagerMixin(EventfulMixin()) implements Positionable
{
  ///////////////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////////////

  private readonly _masterCamera: MasterCamera;
  private readonly _appControl: Controller;
  private readonly _picking: Picking;
  private readonly _target: StoreSynced<Vector3>;
  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;

  ///////////////////////////////////////////////
  // CAMERA TARGET VARIABLES
  ///////////////////////////////////////////////

  /**
   * Interface object for manipulation with the camera target position.
   */
  private _objectManipulation: ObjectManipulation;

  /**
   * The current position of camera target visual representation.
   *
   * Note:
   * We cannot link this to the actual camera target position because then,
   * if we are moving the camera target glyph, the actual camera target
   * would be immediately changed; we don't want this. We want to be able
   * to confirm the camera target position change and THEN we want to change
   * the camera target.
   */
  position: Vector3;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      appControl,
      picking,
      masterCamera,
      target,
      uiInterfaceForViewer,
      applicationWindow,
      store,
      scene,
    }:
      {
        appControl: Controller,
        picking: Picking,
        masterCamera: MasterCamera,
        target: StoreSynced<Vector3>,
        uiInterfaceForViewer: UiInterfaceForViewer,
        applicationWindow: ApplicationWindow,
        store: Store,
        scene: SceneGraphNode,
      })
  {
    super();

    ///////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////

    this._masterCamera = masterCamera;
    this._appControl = appControl;
    this._picking = picking;
    this._target = target;
    this._store = store;
    this._storeWatcher = new StoreWatcher (store);

    ///////////////////////////////////////////////
    // CAMERA TARGET VARIABLES
    ///////////////////////////////////////////////

    this._objectManipulation = new ObjectManipulation (
      {
        masterCamera: masterCamera,
        picking: picking,
        appControl: appControl,
        scene: scene,
      });

    this.position = target.clone();

    ///////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////

    this.initEventfulMixin (appControl,
      {
        // TODO really?
        alwaysTestForPickableEvents: true,

        // we want camera target to receive events from input devices, since
        // it's a "high-level" object like graphs, box volumes etc.
        addToReceiversList: true,
      });

    // FIXME replace with mixin
    EventsForMovableObject.call (this,
      {
        appControl: appControl,
        picking: picking,

        objectManipulation: new ObjectManipulation (
          {
            masterCamera: masterCamera,
            picking: picking,
            appControl: appControl,
            scene: scene,
          }
        ),
      });

    // TODO do we need the caption glyph on cam target? maybe yes..
    const captionGlyph =
      new TextGlyph (
        {
          ownerObject: this,
          placement: this,
          masterCamera: masterCamera,
          appControl: appControl,
          uiInterfaceForViewer: uiInterfaceForViewer,
          applicationWindow: applicationWindow,
          store: store,
          options: TextGlyph.Options.DefaultTextGlyphOptions,
          textOptions: TextGlyph.Options.AreaMeasurementCaptionFontOptions,
          caption: "CAM TARGET",
        });

    const material = SpriteGlyph.Options.CameraTargetOptions;

    this.initGlyphManagerMixin (
      {
        sceneNodeForGlyphs: scene,

        caption: "|cam target|",
        displayCaption: false,
        captionGlyph: captionGlyph,

        // FIXME extract to constant, the material.glyphType is fucks up searches and refactoring
        visualizationGlyph: new material.glyphType (
          {
            ownerObject: this,
            placement: this,
            masterCamera: masterCamera,
            appControl: appControl,
            uiInterfaceForViewer: uiInterfaceForViewer,
            applicationWindow: applicationWindow,
            store: store,
            options: SpriteGlyph.Options.CameraTargetOptions,
          }),
      });

    ///////////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ///////////////////////////////////////////////////////////////////

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraTargetSelector,
        changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraTargetSelector>) =>
        {
          this._target.fromArray(value);

          this.updatePosition (value);
        },
        fireOnInit: false,
        propertyName: "camera target",
      });

    this._storeWatcher.watchChange(
      {
        selector: cameraTargetVisibleSelector,
        changeCallback: (value) =>
        {
          this.visualizationGlyph.visible = value;
        },
        fireOnInit: true,
        propertyName: "cameraTargetVisibleSelector viewer",
      });

    ///////////////////////////////////////////////
    // ENSURING VISUAL UPDATE
    ///////////////////////////////////////////////

    // Ensure that camera target glyph is updated when target position is
    // changed, for both cases (case when the change is initiated from UI, case
    // when the change is initiated from viewer app)

    // const updatePositionVisuallyCallback = (value: Vector3) =>
    // {
    //   this.updatePosition (value);
    // };

    //this._target.setUpdateValueFromChangeObjectFromUiActionCreatorCallback (updatePositionVisuallyCallback);
    //this._target.setUpdateValueInAppCallback (updatePositionVisuallyCallback);

    ///////////////////////////////////////////////



    masterCamera.setReferenceToCameraTarget (this);

    console.log("Camera target is no longer raycasted, so it cannot be dragged (use double-click to change position, or activate camera change mode from tool menu).");
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getTargetReadonly()
  {
    return this._target;
  }

  /**
   * Checks whether we're currently manipulating with the camera target, i.e.
   * whether we're currently changing its position.
   */
  isObjectBeingManipulated()
  {
    if (this._objectManipulation.canReceiveEvents &&
      (this._objectManipulation._activeObject === this)
    )
    {
      return true;
    }

    return false;
  }

  // FIXME this is probably an interface method
  /**
   * If some glyphs sticks to this object, it will be positioned at the
   * coordinates returned by this method.
   */
  getStickedPositionForGlyph (glyph: Glyph)
  {
    return this.position;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // CAMERA TARGET MANIPULATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Starts the manipulation with the camera target, i.e. changing its position.
   */
  startCameraTargetPositionManipulationMode ()
  {
    this._objectManipulation.onManipulationStart ({}, {
      activeObject: this,
      manipulationType: ObjectManipulation.ManipulationTypes.POSITION_CHANGE,
    });
  }

  /**
   * Called after manipulation with the camera target, i.e. changing its
   * position, is finished.
   */
  onAfterManipulationEnd ()
  {
    this.updateTargetPosition (this.position);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates camera target position. Always use this method if you want to
   * change camera target position.
   *
   * @param newPosition                   new position for the camera (if not given, calling of the function is no-op); you can use the special value `"CURRENT_CAMERA_POSITION"`, which will set new camera target exactly `minRequiredDistanceFromCamera` units away from the current camera position along its view direction (note that you MUST supply `minRequiredDistanceFromCamera` - if it's not given or `0`, it's a no-op)
   * @param minRequiredDistanceFromCamera optional minimum required distance between the new camera position and the camera itself; the new camera position will be potentially adjusted (shifted along the vector from camera to target) to conform to this requirement
   */
  updateTargetPosition (newPosition?: Vector3 | "CURRENT_CAMERA_POSITION", minRequiredDistanceFromCamera?: number)
  {
    if (!newPosition)
    {
      return;
    }

    if ((newPosition === "CURRENT_CAMERA_POSITION") && !minRequiredDistanceFromCamera)
    {
      console.warn(`Will not update target position - not possible to place target required distance away from the current camera position because the distance was either not provided or was zero (which is forbidden). Provided distance: ${minRequiredDistanceFromCamera}.`);

      return;
    }

    const newPositionFinal = (() =>
    {
      function computeCameraTargetPlacedMinDistanceFromCamera(
        cameraToNewTargetDirection: Vector3
      )
      {
        return cameraPosition.clone()
        .addScaledVector(cameraToNewTargetDirection, minRequiredDistanceFromCamera);
      }

      const cameraPosition = this._masterCamera.getCameraThree().position;

      if (newPosition === "CURRENT_CAMERA_POSITION")
      {
        // the new target lies in the view direction of the camera
        const cameraToNewTargetDirection =
          this._masterCamera.getCameraThree().getWorldDirection(new Vector3());

        const placedNewCameraTargetPos =
          computeCameraTargetPlacedMinDistanceFromCamera(cameraToNewTargetDirection);

        console.log(`Updating camera target position so it's placed at least ${minRequiredDistanceFromCamera} units from the camera: ${placedNewCameraTargetPos.toArray()} (camera position: ${cameraPosition.toArray()})`);

        return placedNewCameraTargetPos;
      }
      else
      {
        // position and min distance given, verify the position is
        // min distance away from the camera
        if (minRequiredDistanceFromCamera)
        {
          const camToNewPosDistance = cameraPosition.distanceTo(newPosition);

          if (camToNewPosDistance >= minRequiredDistanceFromCamera)
          {
            console.log(`Updating camera target position to the given position: ${newPosition.toArray()}`);

            return newPosition;
          }
          else
          {
            // adjust the new camera target position so it conforms to the minimal
            // required distance from the camera

            const cameraToNewTargetDirection = newPosition.sub(cameraPosition).normalize();

            const shiftedNewCameraTarget =
              computeCameraTargetPlacedMinDistanceFromCamera(cameraToNewTargetDirection);

            console.log(`Updating camera target position to the adjusted given position (shifted so it's at least ${minRequiredDistanceFromCamera} units from the camera): ${shiftedNewCameraTarget.toArray()} (unshifted: ${newPosition.toArray()})`);

            return shiftedNewCameraTarget;
          }
        }
        else
        {
          console.log(`Updating camera target position to the given position: ${newPosition.toArray()}`);

          return newPosition;
        }
      }
    })();

    // update in app
    // dispatch action to update in store

    this._target.copy (newPositionFinal);
    this.updatePosition (newPositionFinal);
    this._storeWatcher.dispatchWithGuard(
      currentCameraNavigationCameraTargetSelector,
      changeCurrentCameraNavigationCameraTarget (newPositionFinal.toArray() as SVector3)
    );
  }

  // TODO rename to something like updateVisually? Probably not, it seems like ObjectManipulation
  // assumes that object implements this method with this exact name
  /**
   * Updates position of the camera target VISUAL(!) representation. It DOES NOT
   * update the actual camera target position!
   */
  updatePosition (newPosition?: Vector3 | SVector3)
  {
    if (!newPosition)
    {
      return;
    }

    if (newPosition instanceof Vector3)
    {
      this.position.copy (newPosition);
    }
    else
    {
      this.position.fromArray (newPosition);
    }

    // necessary to update also camera target glyph's position
    this.visualizationGlyph.updatePosition (this.position);
  }

  /**
   * Update method called each frame.
   */
  update(force = false)
  {
    // necessary so the cam sprite keeps the correct size
    this.visualizationGlyph.update(force);
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  raycast (raycaster: Raycaster, intersects: any[])
  {
    // Since it's possible to change camera target position by double-clicking
    // on a pointcloud, being able to change the target position by dragging
    // the camera target glyph is no longer needed. It was a bit problematic, since
    // often the user clicked to the place where the camera target was, hoping
    // to do something unrelated to the camera target, and camera target "ate"
    // that click, and nothing happened. Because we don't need to drag the target
    // anymore, we don't need to raycast it! It would be better to forbid "picking"
    // the target by something like `canReceiveEvents = false` or whatever, but
    // unfortunately that flag is used when changing camera target by activating
    // camera target location change from tool menu. So we just turn
    // the raycasting off, which is a little diry, but whatever.
    //
    //this.raycastGlyphs (raycaster, intersects);
  }
}

Object.assign (CameraTarget.prototype,
  EventsForMovableObject.prototype,
);

// TODO misc: use PointUnderMouse.ts mixin for detecting point under mouse, use in CameraNavigation (also try to generalize for touch device?)

////////////////////////////////////////////////////////////////////////////////

export {CameraTarget};
