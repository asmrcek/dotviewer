import {
  orbitNavDollySpeedSelector,
  orbitNavPanSpeedKeyboardSelector,
  orbitNavPanSpeedMouseSelector,
  orbitNavRotationSpeedSelector
} from "../../../store/selectors";
import {EventInfo} from "../control/EventInfo";
import {
  CameraNavigation,
  CameraNavigationOpts,
  EventedNavigationActionTypes
} from "./CameraNavigation";
import {OrthographicCamera, Vector3} from "three";

////////////////////////////////////////////////////////////////////////////////
// PRIVATE UTIL VARIABLES
////////////////////////////////////////////////////////////////////////////////

const ZERO_VECTOR = new Vector3 (0, 0, 0);

////////////////////////////////////////////////////////////////////////////////

/**
 * Implementation of the so-called orbit camera controls.
 * The orbit camera performs orbiting (rotation), panning (moving position) and
 * dollying (zooming in/out).
 *
 * Touch support for mobiles implemented, but haven't been tested.
 *
 * Orbit navigation is the standard (most usual) navigation, works well on both
 * desktop and mobiles.
 *
 * --- Desktop ---
 * (Action : Control)
 * Rotate: drag with LMB
 * Pan (horizontal, vertical AKA move left/right, up/down): drag with RMB
 * Pan (horizontal, vertical AKA move left/right, up/down): left/right key arrow, up/down key arrow
 * Dolly: scroll/drag with MMB
 *
 * (Control : Action)
 * - Drag mouse with LMB pressed to rotate.
 * - Drag mouse with RMB pressed to pan.
 * - Scroll with mouse wheel or drag with MMB pressed to dolly in/out.
 * - Left, Right, Down, Up arrow keys to pan. Alternatively, W, S, A, D keys.
 *
 * --- Mobile ---
 * (Action : Control)
 * Rotate: touch and swipe (1 finger)
 * Pan (horizontal, vertical): touch and swipe (3 fingers)
 * Dolly: touch and swipe (2 fingers)
 */
class OrbitNavigation extends CameraNavigation
{
  readonly __name: string = "OrbitNavigation";

  /////////////////////////////////////////////////////////

  /**
   * Epsilon value for internal purposes.
   */
  private readonly _EPS = 0.000001;

  _dbg_orthoPositionZoomOne = new Vector3();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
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
    super({
      masterCamera,
      applicationWindow,
      appControl,
      store,
      uiInterfaceForViewer,
      cameraTarget,
      masterNavigation,
      picking,
    });

    //////////////////////////////////////////
    // SUBSCRIPTIONS
    //////////////////////////////////////////

    this._storeWatcher.watchChange (
      {
        selector      : orbitNavPanSpeedMouseSelector,
        changeCallback: (value) =>
        {
          this.panSpeedMouse = value;
        },
        fireOnInit    : true,
        propertyName  : "orbitNavPanSpeedMouse",
      });

    this._storeWatcher.watchChange (
      {
        selector      : orbitNavPanSpeedKeyboardSelector,
        changeCallback: (value) =>
        {
          this.panSpeedKeyboard = value;
        },
        fireOnInit    : true,
        propertyName  : "orbitNavPanSpeedKeyboard",
      });

    this._storeWatcher.watchChange (
      {
        selector      : orbitNavRotationSpeedSelector,
        changeCallback: (value) =>
        {
          this.rotationSpeed = value;
        },
        fireOnInit    : true,
        propertyName  : "orbitNavRotationSpeed",
      });

    this._storeWatcher.watchChange (
      {
        selector      : orbitNavDollySpeedSelector,
        changeCallback: (value) =>
        {
          this.dollySpeed = value;
        },
        fireOnInit    : true,
        propertyName  : "orbitNavDollySpeed",
      });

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
   */
  update (delta: number)
  {
    const camera = this._masterCamera.getCameraThree();

    /////////////////////////////////////////////
    // KEYBOARD PANNING, AUTO ROTATION
    /////////////////////////////////////////////

    this._handlePanFromKeyboard (delta);

    this._handleAutomaticRotation();

    /////////////////////////////////////////////
    // SPHERICAL COORDINATES INIT
    /////////////////////////////////////////////

    // init target -> camera position vector
    this._offset.copy (camera.position).sub (this._cameraTarget.getTargetReadonly());

    // rotate offset to "y-axis-is-up" space
    this._offset.applyQuaternion (this._quaternion);

    // angle from z-axis around y-axis
    // (offset.x will be radius, .y will be phi, .z will be theta)
    this._spherical.setFromVector3 (this._offset);

    /////////////////////////////////////////////
    // SIMULATE DAMPING
    /////////////////////////////////////////////

    if (this.enableDamping)
    {
      this._sphericalDelta.theta *= ( 1 - this.dampingFactor );
      this._sphericalDelta.phi *= ( 1 - this.dampingFactor );
    }

    /////////////////////////////////////////////
    // UPDATING SPHERICAL COORDINATES
    /////////////////////////////////////////////

    this._spherical.theta += this._sphericalDelta.theta;
    // restrict theta to be between desired limits
    this._spherical.theta = Math.max (this._azimuthAngleLimit.min, Math.min (this._azimuthAngleLimit.max, this._spherical.theta));

    this._spherical.phi += this._sphericalDelta.phi;
    // restrict phi to be between desired limits
    this._spherical.phi = Math.max (this._polarAngleLimit.min, Math.min (this._polarAngleLimit.max, this._spherical.phi));

    this._spherical.makeSafe ();

    this._spherical.radius *= this._curDollyScale;
    // restrict radius to be between desired limits
    this._spherical.radius = Math.max (this.minDollyDistance, Math.min (this.maxDollyDistance, this._spherical.radius));

    /////////////////////////////////////////////
    // APPLYING CURRENT CAMERA CONTROLS STATE
    /////////////////////////////////////////////

    // move target to the panned location
    if (!this._panOffset.equals (ZERO_VECTOR))
    {
      const newTarget = this._cameraTarget.getTargetReadonly().clone();
      newTarget.add (this._panOffset);

      // note: by calling this method, .getTargetReadonly() will get updated
      // as well, i.e. it will return newTarget on next invocation
      this._cameraTarget.updateTargetPosition (newTarget);
    }

    this._offset.setFromSpherical (this._spherical);

    // rotate offset back to "camera-up-vector-is-up" space
    this._offset.applyQuaternion (this._quaternionInv);

    camera.position.copy (this._cameraTarget.getTargetReadonly()).add (this._offset);

    if (camera instanceof OrthographicCamera)
    {
      if (camera.zoom === 1)
      {
        this._dbg_orthoPositionZoomOne.copy (camera.position);
      }

      const targetToCam = new Vector3().copy (camera.position).sub (this._cameraTarget.getTargetReadonly());

      let diff = 1 - this._curDollyScale;

      // if (diff < 0)
      // {
      //   diff = -diff;
      // }

      const shift = targetToCam.clone().multiplyScalar(-diff);

      // [CAM_PROBLEM]
      // uncommented: ortho -> persp OK, persp -> ortho bad
      camera.position.sub (shift);
    }

    camera.lookAt (this._cameraTarget.getTargetReadonly());

    // TODO I don't know whether the if branch below is useful for something.
    // Maybe for orthographic camera update? There used to be return true
    // inside at the end, and return false right below the if branch. Probably
    // indicating whether camera view has changed. But do we need that?
    // Probably not, but don't delete, at least for now.

    // Update condition is:
    // min(camera displacement, camera rotation in radians)^2 > EPS
    // using small-angle approximation cos(x/2) = 1 - x^2 / 8
    // (... remember, we can represent cosinus with dot product)
    if (this._dollyOrthoChanged ||
      this._cameraPositionLast.distanceToSquared (camera.position) > this._EPS ||
      8 * ( 1 - this._quaternionLast.dot (camera.quaternion) ) > this._EPS)
    {
      // camera view has changed (been updated)

      this._cameraPositionLast.copy (camera.position);
      this._quaternionLast.copy (camera.quaternion);

      this._dollyOrthoChanged = false;
    }
    // else: camera view hasn't been changed

    /////////////////////////////////////////////
    // RESET
    /////////////////////////////////////////////

    this._sphericalDelta.set (0, 0, 0);

    this._curDollyScale = 1;
    this._panOffset.set (0, 0, 0);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////
  // DRAG EVENTS
  ////////////////////////////////////////////////////////

  onMouseDragStart (event: EventInfo)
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

    // Note:
    // if we want to do something with LEFT + RIGHT buttons pressed at the
    // same time, we can add if .isLeftAndRightButtonDown() condition
    // here at the top

    if (this._appControl.mouse.isLeftButtonDown())
    {
       this._rotateWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_START_MOUSE,
         mouseEvent.clientX, mouseEvent.clientY);
    }
    else if (this._appControl.mouse.isRightButtonDown())
    {
       this._panWithMouseOrTouch (EventedNavigationActionTypes.PAN_START_MOUSE,
         mouseEvent.clientX, mouseEvent.clientY);
    }
    else if (this._appControl.mouse.isMiddleButtonDown())
    {
       this._dollyWithMouse (EventedNavigationActionTypes.DOLLY_START_MOUSE,
         mouseEvent.clientX, mouseEvent.clientY);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {OrbitNavigation};
