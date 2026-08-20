import {
  Math as _Math,
  OrthographicCamera,
  PerspectiveCamera,
  Quaternion,
  Spherical,
  Vector2,
  Vector3
} from "three";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {EventfulMixin} from "../control/EventfulMixin";
import {EventInfo} from "../control/EventInfo";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {MasterCamera} from "../view/MasterCamera";
import {Controller} from "../control/Controller";
import {Store} from "redux";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {ViewerCursorManager} from "../../../ui/js/other/ViewerCursorManager/ViewerCursorManager";
import {EventTypes} from "../control/EventTypes";
import {CameraTarget} from "../other/CameraTarget";
import {MasterNavigation} from "./MasterNavigation";
import {Picking} from "../picking/Picking";
import {DebugText} from "../other/DebugText";

////////////////////////////////////////////////////////////////////////////////

// TODOs:
// TODO Orthographic camere behavior needs a work. For example, we have to implement depth-panning differently (via zoom).

////////////////////////////////////////////////////////////////////////////////

// Note: Have decided to join enums from all navigation definition (Orbit, Fly, Drag)
// into a single enum to prevent possible nasty bugs resulting from the fact
// that we represent enums as numbers (there could be conflicts where enums
// from different navigations have same number value, and if both of these enums
// are being tested - typically in switch in some method in OrbitNavigation that
// is used also by other navigations - that could result in an incorrect
// behavior where cases would be skipped).

/**
 * Enum that represents type of view manipulation, i.e. action that can be
 * carried out by the navigation (e.g. rotation, dolly).
 */
export enum NavigationActionTypes
{
  NONE,

  ROTATE_MOUSE,
  PAN_MOUSE,
  DOLLY_MOUSE,
  DRAG_MOUSE,

  ROTATE_TOUCH,
  PAN_TOUCH,
  DOLLY_TOUCH,
  DRAG_TOUCH,
}

/**
 * Enum that represents possible direction in 3D space. For example,
 * HORIZONTAL represents -X and +X direction, likewise for others.
 */
export enum Directions
{
  HORIZONTAL,
  VERTICAL,
  DEPTH,
}

/**
 * Enum that represents possible dolly direction.
 */
export enum DollyDirections
{
  DOLLY_IN,
  DOLLY_OUT,
}

/**
 * Enum similar to NavigationActionType. However, while the NavigationActionType
 * describers only the type of the action, this enum also describes the stage
 * of that action (start etc.).
 */
export enum EventedNavigationActionTypes
{
  ///////////////////////////////////
  // ROTATION
  ///////////////////////////////////

  // used by: OrbitNavigation, FlyNavigation?, DragNavigation (only mouse version, touch rotation not supported now)

  ROTATION_START_MOUSE,
  ROTATION_MOVE_MOUSE,

  ROTATION_START_TOUCH,
  ROTATION_MOVE_TOUCH,

  ///////////////////////////////////
  // PANNING
  ///////////////////////////////////

  // used by: OrbitNavigation, FlyNavigation

  PAN_START_MOUSE,
  PAN_MOVE_MOUSE,

  PAN_START_TOUCH,
  PAN_MOVE_TOUCH,

  ///////////////////////////////////
  // DOLLYING
  ///////////////////////////////////

  // used by: OrbitNavigation, FlyNavigation?, DragNavigation

  DOLLY_START_MOUSE,
  DOLLY_MOVE_MOUSE,
  DOLLY_WHEEL_MOUSE,

  DOLLY_START_TOUCH,
  DOLLY_MOVE_TOUCH,

  ///////////////////////////////////
  // DRAG ACTION
  ///////////////////////////////////

  // used by: DragNavigation

  DRAG_START_MOUSE,
  DRAG_MOVE_MOUSE,

  DRAG_START_TOUCH,
  DRAG_MOVE_TOUCH,
}

export type CameraNavigationOpts =
  {
    masterCamera: MasterCamera,
    applicationWindow: ApplicationWindow,
    appControl: Controller,
    store: Store,
    uiInterfaceForViewer: UiInterfaceForViewer,
    cameraTarget: CameraTarget,
    masterNavigation: MasterNavigation,
    picking: Picking,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Base class for all camera navigation definition.
 *
 * Note:
 * Historically, the base class was OrbitNavigation, but since the application
 * has moved to TypeScript, we have extracted the common stuff into this
 * abstract base so it's cleaner.
 */
abstract class CameraNavigation extends EventfulMixin()
{
  /**
   * [DEV] Name of the class. Purely for development reasons. Similar filed is
   * also in a lot of other classes.
   */
  readonly __name: string;

  /**
   * Flag indicating that the class is an instance of camera navigation.
   * When we use instanceof/constructor checks whether an object is of particular
   * class, it fucks the application up (probably due to circular dependencies
   * in imports? dunno), so this is a workaround. Similar flags are also in
   * other classes.
   */
  isNavigation = true;

  /////////////////////////////////////////////////////////
  // APP REFERENCES
  /////////////////////////////////////////////////////////

  protected readonly _store: Store;
  protected readonly _storeWatcher: StoreWatcher;
  protected readonly _appControl: Controller;
  protected readonly _masterCamera: MasterCamera;
  protected readonly _applicationWindow: ApplicationWindow;
  protected readonly _uiInterfaceForViewer: UiInterfaceForViewer;
  protected readonly _cameraTarget: CameraTarget;
  protected readonly _masterNavigation: MasterNavigation;
  protected readonly _picking: Picking;

  /////////////////////////////////////////////////////////
  // CAMERA TARGET
  /////////////////////////////////////////////////////////

  /**
   * Vector from camera target -> to the camera position.
   */
  protected _offset = new Vector3();

  /////////////////////////////////////////////////////////
  // ROTATION
  /////////////////////////////////////////////////////////

  /**
   * Flag indicating whether rotation is allowed.
   */
  enableRotation = true;

  /**
   * Speed of rotation.
   */
  rotationSpeed = 1.0; // subscribes to store, so the value will likely be different

  /**
   * Flag indicating whether automatic rotation is turned on.
   * If turned on, .update() must be called in the animation loop (i.e. each
   * frame) of the application.
   */
  autoRotation = false;

  /**
   * How fast the camera rotates when auto rotation is turned on.
   */
  autoRotationSpeed = 2.0; // 30 seconds per round when fps is 60

  /**
   * Limit (interval) of how far it's possible to orbit vertically (up/down).
   * Range is [0, PI] (radians).
   */
  protected _polarAngleLimit =
    {
      min: 0,
      max: Math.PI,
    };

  /**
   * Limit of how far it's possible to orbit horizontally (left/right).
   * Range is either sub-interval of [-PI, PI] (radians),
   * or endpoints are set as -Infinity and Infinity.
   */
  protected _azimuthAngleLimit =
    {
      min: -Infinity,
      max: Infinity,
    };

  ///////////////////////////////
  // ROTATION - IMPLEMENTATION
  ///////////////////////////////

  /**
   * Mouse (or finger when on mobile) position on the screen when
   * the rotation has started.
   *
   * Position is in standard document coordinate system.
   *
   * Watch out, the source of value may be a little confusing:
   * At the start (mouse click event), it will receive mouse (finger)
   * position, but during rotation (mouse move event), it will be "copying"
   * values from ._rotationEnd.
   *
   * That's because we perform computations regarding rotation and change
   * camera due to those after (during) EACH mouse move event (when moving
   * mouse, new mouse move events are being created each 20ms or
   * something like that). So it makes sense that at the end of the mouse move
   * event, after the rotation caused by the current event is applied,
   * the rotation start will receive rotation end position.
   */
  protected _rotationStart = new Vector2();

  /**
   * Mouse (or finger when on mobile) position on the screen when
   * the rotation has ended.
   *
   * Position is in standard document coordinate system.
   */
  protected _rotationEnd = new Vector2();

  /**
   * Change in rotation, the vector from ._rotationStart to ._rotationEnd.
   *
   * Computed as: _rotationDelta = _rotationEnd - _rotationStart
   */
  protected _rotationDelta = new Vector2();

  /////////////////////////////////////////////////////////
  // DAMPING (INERTIA)
  /////////////////////////////////////////////////////////

  /**
   * Flag indicating whether damping (physics inertia) is enabled.
   * If set to TRUE, the .update() function must be called in the animation
   * loop of the application (since when damping is on, the inertia causes
   * the camera to move even after the user finishes
   * "controlling" the camera).
   */
  enableDamping = true;

  /**
   * How much the camera will be affected by the inertia.
   *
   * 0.1 = affected very much
   *
   * 0.5 = ok
   *
   * 0.9 = almost not affected
   */
  dampingFactor = 0.5;

  /////////////////////////////////////////////////////////
  // DOLLY
  /////////////////////////////////////////////////////////

  /**
   * Flag indicating whether dollying (zoom) is allowed.
   */
  enableDolly = true;

  /**
   * Speed of dollying.
   */
  dollySpeed = 0.95; // subscribes to store, so the value will likely be different

  /**
   * How near it's possible to dolly in. Number between [0, infinity].
   */
  minDollyDistance = 0;

  /**
   * How far it's possible to dolly out. Number between [0, infinity].
   */
  maxDollyDistance = Infinity;

  /**
   * How near it's possible to dolly in. Number between [0, infinity].
   * This setting is applied when the camera is an orthographic one.
   */
  minDollyDistanceOrtho = 0;

  /**
   * How far it's possible to dolly out. Number between [0, infinity].
   * This setting is applied when the camera is an orthographic one.
   */
  maxDollyDistanceOrtho = Infinity;

  ///////////////////////////////
  // DOLLY - IMPLEMENTATION
  ///////////////////////////////

  /**
   * The same principle as with ._rotationStart, but for dollying.
   */
  protected _dollyStart = new Vector2();

  /**
   * The same principle as with ._rotationEnd, but for dollying.
   */
  protected _dollyEnd   = new Vector2();

  /**
   * The same principle as with ._rotationDelta, but for dollying.
   */
  protected _dollyDelta = new Vector2();

  protected __tmpDollyTouchPositionDelta = new Vector2();

  /**
   * Flag indicating whether a dolly (in or out, doesn't matter) has been
   * performed "recently" (i.e. in the timeframe which is handled by the
   * "current" call to the .update() ) on the orthographic(!) camera.
   */
  protected _dollyOrthoChanged = false;

  /**
   * Remember that the orbit navigation is based on the imaginary sphere
   * whose center is at the camera target, and the camera lies right on the
   * sphere surface, i.e. the radius of the sphere is a distance from
   * the camera position to the target position.
   *
   * The value of ._curDollyScale tells us how we should alter this distance
   * (radius) in the next .update() call. In particular, we will multiply
   * the radius by the value, so value < 1 will make the radius
   * smaller (which means the camera will become nearer the target, i.e.
   * we say it dollies in / zooms in), and value > 1 will make the radius
   * larger (camera further from the target, we say it dollies out).
   * It probably goes without saying, but the value of 1 doesn't change
   * the radius, thus no dolly would be performed.
   *
   * Reseted to 1 after each .update() call.
   */
  protected _curDollyScale = 1;

  /////////////////////////////////////////////////////////
  // PAN
  /////////////////////////////////////////////////////////

  /**
   * Flag indicating whether pan (moving the camera position) is allowed.
   */
  enablePan = true;

  /**
   * How much fast is camera moved when panning using mouse (or touch).
   * Unlike .panSpeedKeyboard, it doesn't represent any meaning itself, it's
   * used as a multiplication constant.
   */
  panSpeedMouse = 1.0; // subscribes to store, so the value will likely be different

  /**
   * How much is camera panned when some key that controls panning is
   * pressed. It represents pixels moved per one key press.
   */
  panSpeedKeyboard = 2.6; // subscribes to store, so the value will likely be different

  /**
   * Minimum and maximum allowed values for the .panSpeedKeyboard
   */
  protected _panSpeedKeyboardLimit =
    {
      min: 0.01,
      max: Number.MAX_VALUE,
    };
  // note: we assume that the initial value of the .panSpeedKeyboard is in
  // the valid range limit and don't verify it

  /**
   * Flag indicating whether the camera controls are allowed to be controlled
   * with the keyboard.
   */
  enableKeyboardControl = true;

  ///////////////////////////////
  // PAN - IMPLEMENTATION
  ///////////////////////////////

  /**
   * The same principle as with ._rotationStart, but for panning.
   */
  protected _panStart = new Vector2();

  /**
   * The same principle as with ._rotationEnd, but for panning.
   */
  protected _panEnd = new Vector2();

  /**
   * The same principle as with ._rotationDelta, but for panning.
   */
  protected _panDelta = new Vector2();

  /**
   * The offset by which camera target will be moved in the current .update()
   * function call. Each pan operation adds to this offset, and the offset is
   * reseted after the .update() finishes.
   */
  protected _panOffset = new Vector3();

  /**
   * Temporary variable used internally by panning function.
   * We use it so we don't create a new Vector3 each time it's called.
   */
  protected __tmpPan = new Vector3();

  /////////////////////////////////////////////////////////
  // CAMERA REPRESENTATION AND UPDATING
  /////////////////////////////////////////////////////////

  /**
   * Current position in spherical coordinates.
   */
  protected _spherical = new Spherical();

  /**
   * Change of current position in spherical coordinates.
   */
  protected _sphericalDelta = new Spherical();

  /**
   * Quaternion representing the camera rotation.
   *
   * Sets it up so the camera.up is the orbit axis.
   */
  protected _quaternion = new Quaternion();

  /**
   * Inverse of the camera rotation quaternion.
   */
  protected _quaternionInv = new Quaternion();

  /**
   * Quaternion from the last (previous) call of .update()
   */
  protected _quaternionLast = new Quaternion();

  /**
   * Three.js camera position from the last (previous) call of .update()
   */
  protected _cameraPositionLast = new Vector3();

  //////////////////////////////////////////
  // MISC
  //////////////////////////////////////////

  /**
   * Which type of manipulation with the orbit camera (rotating, panning, etc.)
   * is currently being carried out.
   */
  protected _navigationActionType: NavigationActionTypes = NavigationActionTypes.NONE;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor (
    {
      masterCamera,
      applicationWindow,
      appControl,
      store,
      uiInterfaceForViewer,
      cameraTarget,
      masterNavigation,
      picking,
    }: CameraNavigationOpts)
  {
    super();

    /////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////

    this._store = store;
    this._storeWatcher = new StoreWatcher (store);
    this._appControl = appControl;
    this._masterCamera = masterCamera;
    this._applicationWindow = applicationWindow;
    this._uiInterfaceForViewer = uiInterfaceForViewer;
    this._cameraTarget = cameraTarget;
    this._masterNavigation = masterNavigation;
    this._picking = picking;

    /////////////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////////////

    this.initEventfulMixin (appControl);

    /////////////////////////////////////////////////////////
    // CAMERA REPRESENTATION AND UPDATING
    /////////////////////////////////////////////////////////

    this._quaternion.setFromUnitVectors (
      this._masterCamera.getCameraThree().up, new Vector3(0, 1, 0)
    );

    this._quaternionInv.copy (this._quaternion).inverse();

    //////////////////////////////////////////

    // Note: We don't need to register event handlers, our application will
    // forward events to the class automatically from its main Controller class.
    // However, if we would want to re-use this class separately
    // (i.e. in some other project), this would be a good place
    // to register them.
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /////////////////////////////////////
  // ANGLES
  /////////////////////////////////////

  /**
   * Returns angle delta (in radians) used to rotate the view in the current
   * (next) call to .update() when the automatic rotation option is turned on.
   */
  protected _getAngleForAutomaticRotation ()
  {
    return (2 * Math.PI / 60 / 60 * this.autoRotationSpeed);
  }

  /**
   * Returns the current value of the polar angle (in radians).
   */
  protected _getPolarAngle ()
  {
    return this._spherical.phi;
  }

  /**
   * Returns the current value of the azimuth angle (in radians).
   */
  protected _getAzimuthalAngle ()
  {
    return this._spherical.theta;
  }

  /////////////////////////////////////
  // RENDERER WINDOW
  /////////////////////////////////////

  /**
   * Returns size of the diagonal of the window (in px) that
   * displays WebGL content.
   *
   * Corresponds to the:
   * sqrt (rendererDomElement.clientWidth ^ 2 + rendererDomElement.clientHeight ^ 2)
   */
  protected _getRendererElementDiagonalSize(): number
  {
    return this._applicationWindow.getDisplayWindowSizeDiagonal();
  }

  /**
   * Returns width of the window (in px) that displays WebGL content.
   *
   * Corresponds to the:
   * rendererDomElement.clientWidth
   */
  protected _getRendererElementWidth(): number
  {
    return this._applicationWindow.displayWindowWidth;
  }

  /**
   * Returns width of the window (in px) that displays WebGL content.
   *
   * Corresponds to the:
   * rendererDomElement.clientHeight
   */
  protected _getRendererElementHeight(): number
  {
    return this._applicationWindow.displayWindowHeight;
  }

  /**
   * Returns left, top, bottom, right bounds (in px) of the window
   * that displays WebGL content.
   *
   * Similar to the:
   * rendererDomElement.getBoundingClientRect()
   *
   * (our object has only .left, .top, .right, .bottom fields included)
   */
  protected _getRendererElementBounds()
  {
    return this._applicationWindow.getDisplayWindowBounds();
  }

  /////////////////////////////////////
  // NAVIGATION
  /////////////////////////////////////

  /**
   * @returns TRUE if the input device is being "dragged" forward (up in case of mouse, apart in case of touch) while dollying
   */
  protected _isInputDeviceDraggedForwardWhileDollying()
  {
    return (this._dollyDelta.y < 0);
  }

  /**
   * @returns TRUE if the input device is being "dragged" backwards (down in case of mouse, close together in case of touch) while dollying
   */
  protected _isInputDeviceDraggedBackwardWhileDollying()
  {
    return !(this._isInputDeviceDraggedForwardWhileDollying());
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING, RESETING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * The most important function of the camera controls. Updates the camera
   * view so it corresponds to the performed actions (i.e. "applies" performed
   * pannings, rotation etc.).
   *
   * @param   delta  time elapsed since the last invocation of .update()
   */
  abstract update (delta: number);

  //////////////////////////////////////////////////////////////////////////////
  // VIEW NAVIGATION (ROTATING, PANNING, DOLLYING)
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////
  // ROTATION (ORBITING)
  ////////////////////////////////////////////////////////

  /**
   * Rotates the view by the given angle amount.
   *
   * @param rotationDirectionType   type of the rotation direction (horizontal, vertical, ...)
   * @param angle                   angle delta (in radians), the view will be rotated by this angle
   */
  rotate (rotationDirectionType: Directions, angle = this._getAngleForAutomaticRotation ())
  {
    switch (rotationDirectionType)
    {
      case Directions.HORIZONTAL:
      {
        this._sphericalDelta.theta -= angle;
      }
        break;

      case Directions.VERTICAL:
      {
        this._sphericalDelta.phi -= angle;
      }
        break;
    }
  }

  /**
   * Performs rotation (orbiting), supports both mouse and touch device input.
   *
   * @param   rotationType    type of the performed rotation
   * @param   mouseOrTouchX   mouse or touch X position on the screen (grabbed from the event object, e.g. event.clientX for mouse)
   * @param   mouseOrTouchY   mouse or touch Y position on the screen (grabbed from the event object, e.g. event.clientY for mouse)
   */
  protected _rotateWithMouseOrTouch (rotationType: EventedNavigationActionTypes, mouseOrTouchX: number, mouseOrTouchY: number)
  {
    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    // allow rotation even if it's disabled when we're forcing camera to orbit
    if (!this.enableRotation && !this._appControl.cameraNavigationForcedControl)
    {
      return;
    }

    ////////////////////////////////////////////
    // SETTING NAVIGATION TYPE
    ////////////////////////////////////////////

    switch (rotationType)
    {
      case EventedNavigationActionTypes.ROTATION_START_MOUSE:
      {
        this._navigationActionType = NavigationActionTypes.ROTATE_MOUSE;
      }
        break;

      case EventedNavigationActionTypes.ROTATION_START_TOUCH:
      {
        this._navigationActionType = NavigationActionTypes.ROTATE_TOUCH;
      }
        break;

      case EventedNavigationActionTypes.ROTATION_MOVE_TOUCH:
      {
        // don't know if this is necessary
        if (this._navigationActionType !== NavigationActionTypes.ROTATE_TOUCH)
        {
          return;
        }
      }
        break;
    }

    ////////////////////////////////////////////
    // PERFORMING ROTATIONS
    ////////////////////////////////////////////

    switch (rotationType)
    {
      case EventedNavigationActionTypes.ROTATION_START_MOUSE:
      case EventedNavigationActionTypes.ROTATION_START_TOUCH:
      {
        this._rotationStart.set (mouseOrTouchX, mouseOrTouchY);
      }
        break;

      case EventedNavigationActionTypes.ROTATION_MOVE_MOUSE:
      case EventedNavigationActionTypes.ROTATION_MOVE_TOUCH:
      {
        this._rotationEnd.set (mouseOrTouchX, mouseOrTouchY);
        this._rotationDelta.subVectors (this._rotationEnd, this._rotationStart);

        // rotating across whole screen goes 360 degrees around
        this.rotate (Directions.HORIZONTAL,
          2 * Math.PI * this._rotationDelta.x / this._getRendererElementWidth() * this.rotationSpeed
        );

        // rotating up and down along whole screen attempts to go 360, but limited to 180
        this.rotate (Directions.VERTICAL,
          2 * Math.PI * this._rotationDelta.y / this._getRendererElementHeight() * this.rotationSpeed
        );

        this._rotationStart.copy (this._rotationEnd);
      }
        break;

      default:
      {
        throw new Error("Unknown rotation type.")
      }
    }
  }

  /**
   * Performs one iteration of the automatic rotation.
   */
  protected _handleAutomaticRotation()
  {
    if (this.autoRotation && (this._navigationActionType === NavigationActionTypes.NONE))
    {
      this.rotate (Directions.HORIZONTAL, this._getAngleForAutomaticRotation ());
    }
  }

  ////////////////////////////////////////////////////////
  // PAN
  ////////////////////////////////////////////////////////

  /**
   * Pans in either horizontal (left/right), vertical (up/down) or
   * depth (forward/backward) direction by the given distance.
   *
   * Panning in depth direction is actually like dollying. It's not used much,
   * only in FlyNavigation.
   *
   * @param panDirectionType    type of the pan direction (horizontal, vertical, ...)
   * @param distance            distance in world space to move by
   */
  panInDirection (panDirectionType: Directions, distance: number)
  {
    let matrixColumnToRetrieve;

    switch (panDirectionType)
    {
      case Directions.HORIZONTAL:
      {
        matrixColumnToRetrieve = 0;

        // dunno why, the coordinate space is probably somehow flipped
        distance *= -1;
      }
        break;

      case Directions.VERTICAL:
      {
        matrixColumnToRetrieve = 1;
      }
        break;

      case Directions.DEPTH:
      {
        matrixColumnToRetrieve = 2;
      }
        break;

      default:
      {
        throw new Error("Unknown direction type. Cannot pan.");
      }
    }

    // When the camera is orthographic and we're panning in depth, we must perform
    // dollying instead of panning. Panning would only change camera position
    // to be nearer/further, which has "no" zoom effect in ortho, apart from the
    // fact that soon the image will be fucked up because we either get past
    // the point cloud (i.e. near plane will be past the point cloud), or
    // the point cloud will be past far plane).
    //
    // Note that panning in depth effectively happens only in `FlyNavigation`
    // when moving forward/backwards (i.e. pressing Up arrow on a keyboard).
    // Unfortunately, not doing panning (i.e. not setting `_panOffset`) have
    // consequences related to keeping the same view onto the model when
    // switching from ortho camera to perspective camera. See `update` method
    // of `FlyNavigation` where we try to address the issue.
    if (
      (panDirectionType === Directions.DEPTH) &&
      (this._masterCamera.getCameraThree() instanceof OrthographicCamera)
    )
    {
      // Attempt to somehow recalculate values of distance that we obtain to
      // dolly scale. Not great, but works somehow..
      let dollyScale = 1;
      let dist = Math.abs (distance);

      if (dist >= 0 && dist <= 0.05)
      {
        dollyScale = 0.9999; // very slow
      }
      else if (dist <= 0.15)
      {
        dollyScale = 0.999; // still slow
      }
      else if (dist <= 1.0)
      {
        dollyScale = 0.97 - (dist / 1.0) * 0.1; // faster
      }
      else
      {
        dollyScale = 0.85;
      }

      const dollyDirection = distance > 0
        ? DollyDirections.DOLLY_OUT
        : DollyDirections.DOLLY_IN;

      this.dolly (dollyDirection, dollyScale);
    }
    else
    {
      // get the correct column (X, Y or Z) of object matrix
      this.__tmpPan.setFromMatrixColumn (
        this._masterCamera.getCameraThree().matrix, matrixColumnToRetrieve
      );

      this.__tmpPan.multiplyScalar (distance);

      // add pan operation contribution to the current pan offset
      this._panOffset.add (this.__tmpPan);
    }
  }

  /**
   * Pans in horizontal and then in vertical directions by the given amounts.
   * The amount are given in pixel space (unlike in .panInDirection(), where
   * the amount to pan by is given in world space).
   *
   * This method is used for panning with mouse or touch input, that's why
   * we give amounts in pixels. It CAN be of course used for panning with
   * keyboard, but in that case it's better to directly call .panInDirection()
   *
   * @param deltaPixelsX   horizontal pan amount, in pixels (i.e. pixel/screen space amount, not world space amount)
   * @param deltaPixelsY   horizontal pan amount, in pixels (i.e. pixel/screen space amount, not world space amount)
   */
  panHorizontallyAndVertically (deltaPixelsX: number, deltaPixelsY: number)
  {
    const camera = this._masterCamera.getCameraThree();

    if ((camera as PerspectiveCamera).isPerspectiveCamera)
    {
      const offset = camera.position.clone ().sub (this._cameraTarget.getTargetReadonly());

      // half of the fov is center to top of screen
      const targetDistance = offset.length() * Math.tan (_Math.degToRad((camera as PerspectiveCamera).fov / 2) );

      // note: we actually don't use screenWidth, since perspective camera
      // is fixed to screen height

      // handle horizontal pan
      this.panInDirection (
        Directions.HORIZONTAL,
        2 * deltaPixelsX * targetDistance / this._getRendererElementHeight()
      );

      // handle vertical pan
      this.panInDirection (
        Directions.VERTICAL,
        2 * deltaPixelsY * targetDistance / this._getRendererElementHeight()
      );
    }
    else if ((camera as OrthographicCamera).isOrthographicCamera)
    {
      this.panInDirection (
        Directions.HORIZONTAL,
        deltaPixelsX * ((camera as OrthographicCamera).right - (camera as OrthographicCamera).left) / this._getRendererElementWidth()
      );

      this.panInDirection (
        Directions.VERTICAL,
        deltaPixelsY * ((camera as OrthographicCamera).top - (camera as OrthographicCamera).bottom) / this._getRendererElementHeight()
      );
    }
    else
    {
      // camera neither orthographic or perspective
      console.warn ("Orbit Camera encountered an unknown camera type - pan disabled.");
    }
  }

  /**
   * Performs panning by keyboard keys, if allowed.
   */
  protected _handlePanFromKeyboard (delta: number)
  {
    /////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////

    if (!this.canReceiveEvents || !this.enableKeyboardControl || !this.enablePan)
    {
      return;
    }

    /////////////////////////////////////////////////
    // SOME IMPORTANT NOTES
    /////////////////////////////////////////////////

    // If you're wondering why we handle panning by keyboard in a method that
    // is called in each .update(), and not in event listeners, the reason
    // is simple - it's a standard way how to do keyboard input,
    // frankly I have forgotten why it's so, but as far as I can remember, it
    // has to do something with the fact that when multiple keys are being
    // pressed at once and we handle their actions through event
    // listeners (onKeyPress and friends), it's fucked up and doesn't work as
    // expected.

    // note: it's important that there is no switch (or if-else)
    // and that we query all keys of interest whether they are pressed;
    // this way, we can press e.g. Up arrow and Left arrow simultaneously

    // note 2: the delta is actually not used anymore, I think the moving is
    // smoother without it. If necessary to use again, just multiply the
    // this.panSpeedKeyboard with the delta.

    /////////////////////////////////////////////////
    // MOVE LEFT/RIGHT
    /////////////////////////////////////////////////

    if (this._appControl.keyboard.isLeftArrowPressed() || this._appControl.keyboard.isPressedA())
    {
      this.panInDirection (Directions.HORIZONTAL, this.panSpeedKeyboard);
    }

    if (this._appControl.keyboard.isRightArrowPressed() || this._appControl.keyboard.isPressedD())
    {
      this.panInDirection (Directions.HORIZONTAL, -this.panSpeedKeyboard);
    }

    /////////////////////////////////////////////////
    // MOVE UP/DOWN
    /////////////////////////////////////////////////

    if (this._appControl.keyboard.isUpArrowPressed() || this._appControl.keyboard.isPressedW())
    {
      this.panInDirection (Directions.VERTICAL, this.panSpeedKeyboard);

      // note: alternatively we can instead do
      //       this.pan (0, this.panSpeedKeyboard);
      // ... but that method is more suitable for mouse panning
    }

    if (this._appControl.keyboard.isDownArrowPressed() || this._appControl.keyboard.isPressedS())
    {
      this.panInDirection (Directions.VERTICAL, -this.panSpeedKeyboard);
    }
  }

  /**
   * Performs panning, supports both mouse and touch device input.
   *
   * @param   panType         type of the performed pan
   * @param   mouseOrTouchX   mouse or touch X position on the screen (grabbed from the event object, e.g. event.clientX for mouse)
   * @param   mouseOrTouchY   mouse or touch Y position on the screen (grabbed from the event object, e.g. event.clientY for mouse)
   */
  protected _panWithMouseOrTouch (panType: EventedNavigationActionTypes, mouseOrTouchX: number, mouseOrTouchY: number)
  {
    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    if (!this.enablePan)
    {
      return;
    }

    ////////////////////////////////////////////
    // SETTING NAVIGATION TYPE
    ////////////////////////////////////////////

    switch (panType)
    {
      case EventedNavigationActionTypes.PAN_START_MOUSE:
      {
        this._navigationActionType = NavigationActionTypes.PAN_MOUSE;
      }
        break;

      case EventedNavigationActionTypes.PAN_START_TOUCH:
      {
        this._navigationActionType = NavigationActionTypes.PAN_TOUCH;
      }
        break;

      case EventedNavigationActionTypes.PAN_MOVE_TOUCH:
      {
        // not sure if this is necessary
        if (this._navigationActionType !== NavigationActionTypes.PAN_TOUCH)
        {
          return;
        }
      }
        break;
    }

    ////////////////////////////////////////////
    // PERFORMING PANNING
    ////////////////////////////////////////////

    switch (panType)
    {
      case EventedNavigationActionTypes.PAN_START_MOUSE:
      case EventedNavigationActionTypes.PAN_START_TOUCH:
      {
        this._panStart.set (mouseOrTouchX, mouseOrTouchY);
      }
        break;

      case EventedNavigationActionTypes.PAN_MOVE_MOUSE:
      case EventedNavigationActionTypes.PAN_MOVE_TOUCH:
      {
        this._panEnd.set (mouseOrTouchX, mouseOrTouchY);
        this._panDelta.subVectors (this._panEnd, this._panStart);

        this.panHorizontallyAndVertically (this._panDelta.x * this.panSpeedMouse, this._panDelta.y * this.panSpeedMouse);

        this._panStart.copy (this._panEnd);
      }
        break;

      default:
      {
        throw new Error("Unknown pan type.");
      }
    }
  }

  /**
   * Changes speed of the keyboard panning.
   *
   * @param   amount by which the pan speed of keyboard shall be changed
   */
  protected _modifyKeyboardPanSpeed (amount: number)
  {
    this.panSpeedKeyboard += amount;

    // enforce limits for minimum and maximum values
    this.panSpeedKeyboard = Math.max (this._panSpeedKeyboardLimit.min, this.panSpeedKeyboard);
    this.panSpeedKeyboard = Math.min (this.panSpeedKeyboard, this._panSpeedKeyboardLimit.max);
  }

  ////////////////////////////////////////////////////////
  // DOLLY
  ////////////////////////////////////////////////////////

  /**
   * Modifies current dolly scale so that it causes camera to dolly (zoom) in
   * our out.
   *
   * @param dollyType     type of dolly, either in our out
   * @param dollyScale    amount of dolly change, in THIS method it's the SAME for both dolly in/out
   */
  dolly (dollyType: DollyDirections, dollyScale = this.dollySpeed)
  {
    const camera = this._masterCamera.getCameraThree();

    /////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////

    if (!(camera as OrthographicCamera).isOrthographicCamera && !(camera as PerspectiveCamera).isPerspectiveCamera)
    {
      console.warn("Unknown camera type - dolly not available.");

      this.enableDolly = false;

      return;
    }

    ////////////////////////////////////////////
    // PERFORMING DOLLYING
    ////////////////////////////////////////////

    switch (dollyType)
    {
      case DollyDirections.DOLLY_IN:
      {
        this._changeScaleDollyIn (dollyScale);
      }
        break;

      case DollyDirections.DOLLY_OUT:
      {
        this._changeScaleDollyOut (dollyScale);
      }
        break;

      default:
      {
        throw new Error("Unknown dolly type.");
      }
    }

    ////////////////////////////////////////////
    // ORTHOGRAPHIC CAMERA SPECIAL CASE
    ////////////////////////////////////////////

    if (camera instanceof OrthographicCamera)
    {
      camera.zoom = Math.max( this.minDollyDistanceOrtho, Math.min( this.maxDollyDistanceOrtho, camera.zoom ) );

      // TODO del
      // (camera as OrthographicCameraEnhanced).setOrthoZoom (
      //   Math.max( this.minDollyDistanceOrtho, Math.min( this.maxDollyDistanceOrtho, (camera as OrthographicCameraEnhanced).getOrthoZoom() ))
      // );

      // projection matrix of orthographic camera depends on the zoom, so we
      // have to update it now
      camera.updateProjectionMatrix();

      this._dollyOrthoChanged = true;
    }
  }

  /**
   * Modifies the current dolly scale factor by the specified amount.
   *
   * amount in [0,1)  : dolly in (zoom in)
   * amount is 1      : nothing happens
   * amount in (1,inf): dolly out (zoom out)
   *
   * The typical amount for dolly in is 0.95, and 1.052 (= 1/0.95) for dolly out.
   *
   * See ._curDollyScale for more info.
   *
   * @param   amount    how much we will dolly in the next .update(), generally a number around 1 (e.g. 0.95 for dolly in; its reciprocal for dolly out, e.g. 1/0.95 = 1.052)
   */
  protected _changeScaleDolly (amount: number)
  {
    const camera = this._masterCamera.getCameraThree();

    // TODO document this
    // (affects only persp)
    // important to change always regardless of active cam type, we need camera
    // to always change position based on scale, not just in perspective where it
    // create the zoom effect, but also in ortho (where it does NOT create zoom effect,
    // but a lot of other stuff depends on correct distance to cam, e.g. limitbox handle sizing)
    this._curDollyScale *= amount;

    if (camera instanceof OrthographicCamera)
    {
      camera.zoom *= 1 / amount;
    }
  }

  /**
   * Zooms in.
   *
   * @param   amount    number < 1, typically around 0.95
   */
  protected _changeScaleDollyIn (amount: number)
  {
    this._changeScaleDolly (amount);
  }

  /**
   * Zooms out.
   *
   * @param   amount    number < 1, typically around 0.95
   */
  protected _changeScaleDollyOut (amount: number)
  {
    // flip the amount to its reciprocal to get the amount that will produce
    // dollying out
    this._changeScaleDollyIn (1 / amount);
  }

  /**
   * Performs dollying with a mouse.
   *
   * @param   dollyType   type of the performed dolly
   * @param   mouseX      mouse X position on the screen (grabbed from the event object, e.g. event.clientX)
   * @param   mouseY      mouse Y position on the screen (grabbed from the event object, e.g. event.clientY)
   */
  protected _dollyWithMouse (dollyType: EventedNavigationActionTypes, mouseX: number, mouseY: number)
  {
    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    if (!this.enableDolly)
    {
      return;
    }

    ////////////////////////////////////////////
    // SETTING NAVIGATION TYPE
    ////////////////////////////////////////////

    if (dollyType === EventedNavigationActionTypes.DOLLY_START_MOUSE)
    {
      this._navigationActionType = NavigationActionTypes.DOLLY_MOUSE;
    }

    ////////////////////////////////////////////
    // PERFORMING DOLLYING
    ////////////////////////////////////////////

    switch (dollyType)
    {
      case EventedNavigationActionTypes.DOLLY_START_MOUSE:
      {
        this._dollyStart.set (mouseX, mouseY);
      }
        break;

      case EventedNavigationActionTypes.DOLLY_MOVE_MOUSE:
      {
        this._dollyEnd.set (mouseX, mouseY);
        this._dollyDelta.subVectors (this._dollyEnd, this._dollyStart);

        if (this._isInputDeviceDraggedBackwardWhileDollying())
        {
          this.dolly (DollyDirections.DOLLY_OUT);
        }
        else
        {
          this.dolly (DollyDirections.DOLLY_IN);
        }

        this._dollyStart.copy (this._dollyEnd);
      }
        break;

      case EventedNavigationActionTypes.DOLLY_WHEEL_MOUSE:
      {
        if (this._appControl.mouse.isWheelMovingUp ())
        {
          this.dolly (DollyDirections.DOLLY_IN);
        }
        else
        {
          this.dolly (DollyDirections.DOLLY_OUT);
        }
      }
        break;

      default:
      {
        throw new Error("Unknown dolly type.");
      }
    }
  }

  /**
   * Performs dollying with fingers, i.e. with touch control (on mobiles).
   * Dolly in corresponds to the classical move (that we use on our smartphones)
   * of sliding fingers apart (like when we want to zoom in the photo),
   * dolly out corresponds to the classical move of sliding fingers together.
   *
   * @param   dollyType     type of the performed dolly
   * @param   firstTouchX   X position of the first finger on the screen (grabbed from the event object, e.g. event.touches[0].pageX)
   * @param   firstTouchY   Y position of the first finger on the screen
   * @param   secondTouchX  X position of the second finger on the screen
   * @param   secondTouchY  Y position of the second finger on the screen
   */
  protected _dollyWithTouch (dollyType: EventedNavigationActionTypes, firstTouchX: number, firstTouchY: number, secondTouchX: number, secondTouchY: number)
  {
    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    if (!this.enableDolly)
    {
      return;
    }

    ////////////////////////////////////////////
    // SETTING NAVIGATION TYPE
    ////////////////////////////////////////////

    switch (dollyType)
    {
      case EventedNavigationActionTypes.DOLLY_START_TOUCH:
      {
        this._navigationActionType = NavigationActionTypes.DOLLY_TOUCH;
      }
        break;

      case EventedNavigationActionTypes.DOLLY_MOVE_TOUCH:
      {
        // not sure if this is necessary
        if (this._navigationActionType !== NavigationActionTypes.DOLLY_TOUCH)
        {
          return;
        }
      }
        break;
    }

    ////////////////////////////////////////////
    // PERFORMING DOLLYING
    ////////////////////////////////////////////

    const distance = this._computeDollyTouchLength (
      firstTouchX, firstTouchY,
      secondTouchX, secondTouchY
    );

    switch (dollyType)
    {
      case EventedNavigationActionTypes.DOLLY_START_TOUCH:
      {
        this._dollyStart.set (0, distance);
      }
        break;

      case EventedNavigationActionTypes.DOLLY_MOVE_TOUCH:
      {
        this._dollyEnd.set (0, distance);
        this._dollyDelta.subVectors (this._dollyEnd, this._dollyStart);

        const deltaForTouch = this._dollyDelta.y / this._getRendererElementDiagonalSize();

        if (this._isInputDeviceDraggedBackwardWhileDollying())
        {
          this.dolly (DollyDirections.DOLLY_OUT, 1 - deltaForTouch);
        }
        else
        {
          this.dolly (DollyDirections.DOLLY_IN, 1 + deltaForTouch);
        }

        this._dollyStart.copy (this._dollyEnd);
      }
        break;

      default:
      {
        throw new Error("Unknown dolly type.");
      }
    }
  }

  /**
   * Computes the "size" of the dolly (zoom) touch gesture. The size corresponds
   * to the length of the line segment whose first endpoint is at the first
   * finger touch and second endpoints at the second finger touch.
   *
   * @param   firstTouchX   X position of the first finger on the screen (grabbed from the event object, e.g. event.touches[0].pageX)
   * @param   firstTouchY   Y position of the first finger on the screen
   * @param   secondTouchX  X position of the second finger on the screen
   * @param   secondTouchY  Y position of the second finger on the screen
   * @returns length of the line segment with endpoints at the finger touches
   */
  protected _computeDollyTouchLength (firstTouchX: number, firstTouchY: number, secondTouchX: number, secondTouchY: number): number
  {
    this.__tmpDollyTouchPositionDelta.set (
      firstTouchX - secondTouchX,
      firstTouchY - secondTouchY
    );

    return this.__tmpDollyTouchPositionDelta.length();
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////
  // CAMERA FORCE EVENTS
  ////////////////////////////////////////////////////////

  onCameraNavigationForceStart ()
  {
    // indicate that camera can be moved by changing the cursor
    this._uiInterfaceForViewer.getCursorManager().setCursor(this, ViewerCursorManager.CursorTypes.CAMERA_NAVIGATION_FORCE, false);
  }

  onCameraNavigationForceEnd ()
  {
    this._uiInterfaceForViewer.getCursorManager().setCursor(this);
  }

  ////////////////////////////////////////////////////////
  // WHEEL EVENTS
  ////////////////////////////////////////////////////////

  onMouseWheel (event: EventInfo)
  {
    const mouseEvent = event.nativeEvent as any as MouseEvent;

    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    this._dollyWithMouse (EventedNavigationActionTypes.DOLLY_WHEEL_MOUSE,
      mouseEvent.clientX, mouseEvent.clientY);
  }

  ////////////////////////////////////////////////////////
  // DRAG EVENTS
  ////////////////////////////////////////////////////////

  abstract onMouseDragStart (event: EventInfo);

  onMouseDrag (event: EventInfo)
  {
    const mouseEvent = event.nativeEvent as any as MouseEvent;

    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    switch (this._navigationActionType)
    {
      case NavigationActionTypes.ROTATE_MOUSE:
      {
        this._rotateWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_MOVE_MOUSE,
          mouseEvent.clientX, mouseEvent.clientY);
      }
        break;

      case NavigationActionTypes.PAN_MOUSE:
      {
        this._panWithMouseOrTouch (EventedNavigationActionTypes.PAN_MOVE_MOUSE,
          mouseEvent.clientX, mouseEvent.clientY);
      }
        break;

      case NavigationActionTypes.DOLLY_MOUSE:
      {
        this._dollyWithMouse (EventedNavigationActionTypes.DOLLY_MOVE_MOUSE,
          mouseEvent.clientX, mouseEvent.clientY);
      }
        break;
    }
  }

  onMouseDragEnd (event: EventInfo)
  {
    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    this._navigationActionType = NavigationActionTypes.NONE;

    // this is extremely important!!!
    // the problem is, after drag end event is fired, update function will be called at some point (which is OK),
    // and it will fuck up target position (which is NOT ok) by a little, causing the target to stutter a little
    // the cause for this is discrepancy between update function (which is called each frame) and between event callbacks, which are called only when events occur
    this._panOffset.set (0, 0, 0);
  }

  ////////////////////////////////////////////////////////
  // TOUCH EVENTS
  ////////////////////////////////////////////////////////

  onTouchStart (event: EventInfo)
  {
    const touchEvent = event.nativeEvent as any as TouchEvent;

    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    switch (this._appControl.touchControl.fingers)
    {
      // 1 finger is touching the screen
      case 1:
      {
        this._rotateWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_START_TOUCH, touchEvent.touches[0].pageX, touchEvent.touches[0].pageY);
      }
        break;

      // 2 fingers are touching the screen
      case 2:
      {
        this._dollyWithTouch (EventedNavigationActionTypes.DOLLY_START_TOUCH,
          touchEvent.touches[0].pageX, touchEvent.touches[0].pageY,
          touchEvent.touches[1].pageX, touchEvent.touches[1].pageY,
        );
      }
        break;

      // 3 fingers are touching the screen
      case 3:
      {
        this._panWithMouseOrTouch (EventedNavigationActionTypes.PAN_START_TOUCH,
          touchEvent.touches[0].pageX, touchEvent.touches[0].pageY);
      }
        break;

      // anything else (including e.g. 10 fingers touching the screen)
      // = we take it as no finger touching the screen
      default:
      {
        this._navigationActionType = NavigationActionTypes.NONE;
      }
        break;
    }
  }

  onTouchMove (event: EventInfo)
  {
    const touchEvent = event.nativeEvent as any as TouchEvent;

    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    //event.preventDefault ();
    //event.stopPropagation ();

    switch (this._appControl.touchControl.fingers)
    {
      // 1 finger is touching the screen
      case 1:
      {
        this._rotateWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_MOVE_TOUCH, touchEvent.touches[0].pageX, touchEvent.touches[0].pageY);
      }
        break;

      // 2 fingers are touching the screen
      case 2:
      {
        this._dollyWithTouch (EventedNavigationActionTypes.DOLLY_MOVE_TOUCH,
          touchEvent.touches[0].pageX, touchEvent.touches[0].pageY,
          touchEvent.touches[1].pageX, touchEvent.touches[1].pageY,
        );
      }
        break;

      // 3 fingers are touching the screen
      case 3:
      {
        this._panWithMouseOrTouch (EventedNavigationActionTypes.PAN_MOVE_TOUCH,
          touchEvent.touches[0].pageX, touchEvent.touches[0].pageY);
      }
        break;

      // anything else (including e.g. 10 fingers touching the screen)
      // = we take it as no finger touching the screen
      default:
      {
        this._navigationActionType = NavigationActionTypes.NONE;
      }
        break;
    }
  }

  onTouchEnd (event: EventInfo)
  {
    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    this._navigationActionType = NavigationActionTypes.NONE;
  }

  ////////////////////////////////////////////////////////
  // DOUBLE MOUSE CLICK CUSTOM EVENT
  ////////////////////////////////////////////////////////

  // TODO support also touch double tap?

  /**
   * Time when the mouse was clicked for the first time. Used for detecting
   * mouse double click event.
   */
  private _leftButtonFirstClickTime: number = null;

  /**
   * If the second click of the mouse happens after less than this value,
   * we'll fire mouse double click event.
   */
  private _leftButtonDoubleClickThreshold = 200;

  /**
   * Timer responsible for scheduling/detecting whether a double click event
   * should be fired.
   */
  private _onMouseClickScheduledTimeout: number = null;

  /**
   * Note: It's not actually an event, so it also doesn't receive EventInfo
   * object.
   */
  private _onMouseDoubleClick()
  {
    this._trySetCameraTargetToPointUnderMouse();
  }

  /**
   * We want to be able to change camera target position when the user double
   * clicks on some point in the point cloud. To do that, we need to listen
   * for onMouseClick() and (with our custom logic) detect whether the
   * click is normal onMouseClick() or actually a double click.
   */
  onMouseClick (event: EventInfo)
  {
    const time = Date.now();

    // second click OR scheduled call from setTimeout
    if (this._onMouseClickScheduledTimeout)
    {
      // in any case, cancel scheduled onMouseClick(), since we'll either
      // fire double click event or we're already in the scheduled onMouseClick()
      clearTimeout (this._onMouseClickScheduledTimeout);
      this._onMouseClickScheduledTimeout = null;

      // second click happened within time limit threshold, fire double click
      if (time - this._leftButtonFirstClickTime < this._leftButtonDoubleClickThreshold)
      {
        this._leftButtonFirstClickTime = null;

        // (we don't use .fireEvent() since we don't have double click event
        // defined in our app, we use it only here)
        this._onMouseDoubleClick();

        // (don't continue in onMouseClick(), because it's not onMouseClick,
        // but double click)
        return;
      }
      // else second click didn't happen within time limit, do nothing
    }
    // first click
    else
    {
      // remember click time and schedule onMouseClick() to be called after
      // threshold limit
      this._leftButtonFirstClickTime = time;

      this._onMouseClickScheduledTimeout = window.setTimeout (() =>
      {
        this.fireEvent (this, EventTypes.onMouseClick, event, this);
      }, this._leftButtonDoubleClickThreshold);

      // don't continue in onMouseClick(), we need to wait now - we don't know
      // if double click will occur or not
      return;
    }

    // (there's nothing here, but if it were, it would be executed in case
    // when double click DOES NOT happen, in scheduled onMouseClick() )
  }

  protected _trySetCameraTargetToPointUnderMouse()
  {
    const pickedPoint = this._picking.pickPointUnderCoordinates (this._appControl.mouse.getPointPickingCoordinates());

    if (pickedPoint)
    {
      this._cameraTarget.updateTargetPosition (pickedPoint.position);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CameraNavigation};
