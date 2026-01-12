import * as THREE from "three";
import {EventTypes} from "../control/EventTypes.js";
import {EventReceiver} from "../control/EventReceiver.js";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";

////////////////////////////////////////////////////////////////////////////////

// TODOs:
// TODO Maybe we should call event.preventDefault() and such in event handlers?
// TODO Orthographic camere behavior needs a work. For example, we have to implement depth-panning differently (via zoom).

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
 *
 * @mixes {EventReceiver}
 */
class OrbitNavigation
{
  /**
   * @param {MasterCamera}      masterCamera      instance of master camera
   * @param {ApplicationWindow} applicationWindow instance of the application window
   * @param {Control}           appControl        instance of application control instance
   * @param {Vector3}           target            reference (!!!) to the camera target
   * @param {SettingsStore}     store
   */
  constructor ({masterCamera, applicationWindow, appControl, target, store})
  {
    /////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////

    /**
     * @type {Control}
     * @constant
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {MasterCamera}
     * @constant
     * @private
     */
    this._masterCamera = masterCamera;

    // TODO we should get this dynamically
    /**
     * @type {Camera}
     * @constant
     * @private
     */
    this._camera = masterCamera.getCameraThree();

    /**
     * @type {ApplicationWindow}
     * @constant
     * @private
     */
    this._applicationWindow = applicationWindow;

    /////////////////////////////////////////////////////////
    // SUBSCRIBED SETTINGS
    /////////////////////////////////////////////////////////

    // We use this value to signalize that a variable subscribes.
    // We don't actually need to define such variable in the constructor, it
    // will be created during subscription process, but we do that so it's
    // apparent which variables are used.
    const IS_SUBSCRIBED_SETTING = null;

    /////////////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////////////

    EventReceiver.call (this, appControl);

    /////////////////////////////////////////////////////////
    // CAMERA TARGET
    /////////////////////////////////////////////////////////

    /**
     * Location of the focus, i.e. where the control orbits around and where
     * it pans and dollies with respect to.
     * 
     * @type {Vector3}
     */
    this.target = target;

    /**
     * The last location of the target.
     *
     * @type {Vector3}
     */
    this.targetLast = target.clone();

    /**
     * Vector from camera target -> to the camera position.
     *
     * @type {Vector3}
     */
    this._offset = new THREE.Vector3();

    /////////////////////////////////////////////////////////
    // ROTATION
    /////////////////////////////////////////////////////////

    /**
     * Flag indicating whether rotation is allowed.
     *
     * @type {boolean}
     */
    this.enableRotation = true;

    /**
     * Speed of rotation.
     *
     * @type {number}
     */
    this.rotationSpeed = IS_SUBSCRIBED_SETTING; // 1.0

    /**
     * Flag indicating whether automatic rotation is turned on.
     * If turned on, .update() must be called in the animation loop (i.e. each
     * frame) of the application.
     *
     * @type {boolean}
     */
    this.autoRotation = false;

    /**
     * How fast the camera rotates when auto rotation is turned on.
     *
     * @type {number}
     */
    this.autoRotationSpeed = 2.0; // 30 seconds per round when fps is 60

    /**
     * Limit (interval) of how far it's possible to orbit vertically (up/down).
     * Range is [0, PI] (radians).
     *
     * @type {{min: number, max: number}}
     */
    this.polarAngleLimit =
      {
        min: 0,
        max: Math.PI,
      };

    /**
     * Limit of how far it's possible to orbit horizontally (left/right).
     * Range is either sub-interval of [-PI, PI] (radians),
     * or endpoints are set as -Infinity and Infinity.
     *
     * @type {{min: number, max: number}}
     */
    this.azimuthAngleLimit =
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
     *
     * @type {Vector2}
     * @private
     */
    this._rotationStart = new THREE.Vector2();

    /**
     * Mouse (or finger when on mobile) position on the screen when
     * the rotation has ended.
     *
     * Position is in standard document coordinate system.
     *
     * @type {Vector2}
     * @private
     */
    this._rotationEnd = new THREE.Vector2();

    /**
     * Change in rotation, the vector from ._rotationStart to ._rotationEnd.
     *
     * Computed as: _rotationDelta = _rotationEnd - _rotationStart
     *
     * @type {Vector2}
     */
    this._rotationDelta = new THREE.Vector2();

    /////////////////////////////////////////////////////////
    // DAMPING (INERTIA)
    /////////////////////////////////////////////////////////

    /**
     * Flag indicating whether damping (physics inertia) is enabled.
     * If set to TRUE, the .update() function must be called in the animation
     * loop of the application (since when damping is on, the inertia causes
     * the camera to move even after the user finishes
     * "controlling" the camera).
     *
     * @type {boolean}
     */
    this.enableDamping = true;

    /**
     * How much the camera will be affected by the inertia.
     *
     * 0.1 = affected very much
     *
     * 0.5 = ok
     *
     * 0.9 = almost not affected
     *
     * @type {number}
     */
    this.dampingFactor = 0.5;

    /////////////////////////////////////////////////////////
    // DOLLY
    /////////////////////////////////////////////////////////

    /**
     * Flag indicating whether dollying (zoom) is allowed.
     *
     * @type {boolean}
     */
    this.enableDolly = true;

    /**
     * Speed of dollying.
     *
     * @type {number}
     */
    this.dollySpeed = IS_SUBSCRIBED_SETTING; // 0.95

    /**
     * How near it's possible to dolly in. Number between [0, infinity].
     *
     * @type {number}
     */
    this.minDollyDistance = 0;

    /**
     * How far it's possible to dolly out. Number between [0, infinity].
     *
     * @type {number}
     */
    this.maxDollyDistance = Infinity;

    /**
     * How near it's possible to dolly in. Number between [0, infinity].
     * This setting is applied when the camera is an orthographic one.
     *
     * @type {number}
     */
    this.minDollyDistanceOrtho = 0;

    /**
     * How far it's possible to dolly out. Number between [0, infinity].
     * This setting is applied when the camera is an orthographic one.
     *
     * @type {number}
     */
    this.maxDollyDistanceOrtho = Infinity;

    ///////////////////////////////
    // DOLLY - IMPLEMENTATION
    ///////////////////////////////

    /**
     * The same principle as with ._rotationStart, but for dollying.
     *
     * @type {Vector2}
     * @private
     */
    this._dollyStart = new THREE.Vector2();

    /**
     * The same principle as with ._rotationEnd, but for dollying.
     *
     * @type {Vector2}
     * @private
     */
    this._dollyEnd   = new THREE.Vector2();

    /**
     * The same principle as with ._rotationDelta, but for dollying.
     *
     * @type {Vector2}
     * @private
     */
    this._dollyDelta = new THREE.Vector2();

    /**
     *
     * @type {Vector2}
     * @private
     */
    this.__tmpDollyTouchPositionDelta = new THREE.Vector2();

    /**
     * Flag indicating whether a dolly (in or out, doesn't matter) has been
     * performed "recently" (i.e. in the timeframe which is handled by the
     * "current" call to the .update() ) on the orthographic(!) camera.
     *
     * @type {boolean}
     * @private
     */
    this._dollyOrthoChanged = false;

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
     *
     * @type {number}
     * @private
     */
    this._curDollyScale = 1;

    /////////////////////////////////////////////////////////
    // PAN
    /////////////////////////////////////////////////////////

    /**
     * Flag indicating whether pan (moving the camera position) is allowed.
     *
     * @type {boolean}
     */
    this.enablePan = true;

    /**
     * How much fast is camera moved when panning using mouse (or touch).
     * Unlike .panSpeedKeyboard, it doesn't represent any meaning itself, it's
     * used as a multiplication constant.
     *
     * @type {number}
     */
    this.panSpeedMouse = IS_SUBSCRIBED_SETTING; // 1.0

    /**
     * How much is camera panned when some key that controls panning is
     * pressed. It represents pixels moved per one key press.
     *
     * @type {number}
     */
    this.panSpeedKeyboard = IS_SUBSCRIBED_SETTING; // 2.6

    /**
     * Minimum and maximum allowed values for the .panSpeedKeyboard
     *
     * @type {{min: number, max: Number}}
     */
    this.panSpeedKeyboardLimit =
      {
        min: 0.01,
        max: Number.MAX_VALUE,
      };
    // note: we assume that the initial value of the .panSpeedKeyboard is in
    // the valid range limit and don't verify it

    /**
     * Flag indicating whether the camera controls are allowed to be controlled
     * with the keyboard.
     *
     * @type {boolean}
     */
    this.enableKeyboardControl = true;

    ///////////////////////////////
    // PAN - IMPLEMENTATION
    ///////////////////////////////

    /**
     * The same principle as with ._rotationStart, but for panning.
     *
     * @type {Vector2}
     * @private
     */
    this._panStart = new THREE.Vector2();

    /**
     * The same principle as with ._rotationEnd, but for panning.
     *
     * @type {Vector2}
     * @private
     */
    this._panEnd = new THREE.Vector2();

    /**
     * The same principle as with ._rotationDelta, but for panning.
     *
     * @type {Vector2}
     * @private
     */
    this._panDelta = new THREE.Vector2();

    /**
     * The offset by which camera target will be moved in the current .update()
     * function call. Each pan operation adds to this offset, and the offset is
     * reseted after the .update() finishes.
     *
     * @type {Vector3}
     * @private
     */
    this._panOffset = new THREE.Vector3();

    /**
     * Temporary variable used internally by panning function.
     * We use it so we don't create a new Vector3 each time it's called.
     *
     * @type {Vector3}
     * @private
     */
    this.__tmpPan = new THREE.Vector3();

    /////////////////////////////////////////////////////////
    // CAMERA REPRESENTATION AND UPDATING
    /////////////////////////////////////////////////////////

    /**
     * Current position in spherical coordinates.
     *
     * @type {Spherical}
     * @private
     */
    this._spherical = new THREE.Spherical();

    /**
     * Change of current position in spherical coordinates.
     * @type {Spherical}
     * @private
     */
    this._sphericalDelta = new THREE.Spherical();

    /**
     * Quaternion representing the camera rotation.
     *
     * Sets it up so the camera.up is the orbit axis.
     *
     * @type {Quaternion}
     * @constant
     * @private
     */
    this._quaternion = new THREE.Quaternion().setFromUnitVectors (
      this._camera.up, new THREE.Vector3(0, 1, 0)
    );

    /**
     * Inverse of the camera rotation quaternion.
     *
     * @type {Quaternion}
     * @constant
     * @private
     */
    this._quaternionInv = this._quaternion.clone().inverse();

    /**
     * Quaternion from the last (previous) call of .update()
     *
     * @type {Quaternion}
     * @private
     */
    this._quaternionLast = new THREE.Quaternion();

    /**
     * Three.js camera position from the last (previous) call of .update()
     *
     * @type {Vector3}
     * @private
     */
    this._cameraPositionLast = new THREE.Vector3();

    //////////////////////////////////////////
    // MISC
    //////////////////////////////////////////

    /**
     * Which type of manipulation with the orbit camera (rotating, panning, etc.)
     * is currently being carried out.
     *
     * @type {NavigationActionType}
     * @private
     */
    this._navigationActionType = OrbitNavigation.NavigationActionTypes.NONE;

    //////////////////////////////////////////
    // LINKING ORBIT NAVIGATION SETTINGS
    //////////////////////////////////////////

    // This guard is necessary, because subclasses for Fly and Drag navigation
    // call this constructor as well, since it's their super.
    if (this.constructor === OrbitNavigation)
    {
      StoreObservation.subscribeProperties (this,
        {
          panSpeedMouse:
            {
              observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.panSpeedMouse,
              observedView: ValueVariantTypes.NORMAL,
            },

          panSpeedKeyboard:
            {
              observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.panSpeedKeyboard,
              observedView: ValueVariantTypes.NORMAL,
            },

          rotationSpeed:
            {
              observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.rotationSpeed,
              observedView: ValueVariantTypes.NORMAL,
            },

          dollySpeed:
            {
              observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.dollySpeed,
              observedView: ValueVariantTypes.NORMAL,
            },
        }
      );
    }

    //////////////////////////////////////////

    // Note: We don't need to register event handlers, our application will
    // forward events to the class automatically from its main Control class.
    // However, if we would want to re-use this class separately
    // (i.e. in some other project), this would be a good place
    // to register them.
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /////////////////////////////////////
  // SUBSCRIBED SETTINGS
  /////////////////////////////////////

  // We need to correctly wire subscribed variables to the subscriber object.
  // This must be done again in each child class as well, since e.g. fly
  // navigation child class will need to
  // wire panSpeedKeyboard to fly_panSpeedKeyboard

  // get panSpeedKeyboard()
  // {
  //   // TODO access through property, now "orbit_panSpeedKeyboard" is hardcoded and when we change orbit serialization key, it will be fucked up
  //   return this._subscribedSettings.orbit_panSpeedKeyboard;
  // }
  //
  // set panSpeedKeyboard (val)
  // {
  //   // nothing, we only subscribe
  // }

  /////////////////////////////////////
  // ANGLES
  /////////////////////////////////////

  /**
   * Returns angle delta (in radians) used to rotate the view in the current
   * (next) call to .update() when the automatic rotation option is turned on.
   *
   * @returns {number}
   * @private
   */
  _getAngleForAutomaticRotation ()
  {
    return (2 * Math.PI / 60 / 60 * this.autoRotationSpeed);
  }

  /**
   * Returns the current value of the polar angle (in radians).
   *
   * @returns {number}
   * @private
   */
  _getPolarAngle ()
  {
    return this._spherical.phi;
  }

  /**
   * Returns the current value of the azimuth angle (in radians).
   *
   * @returns {number}
   * @private
   */
  _getAzimuthalAngle ()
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
   *
   * @returns {number}
   * @private
   */
  _getRendererElementDiagonalSize()
  {
    return this._applicationWindow.displayWindowSizeDiagonal;
  }

  /**
   * Returns width of the window (in px) that displays WebGL content.
   *
   * Corresponds to the:
   * rendererDomElement.clientWidth
   *
   * @returns {number}
   * @private
   */
  _getRendererElementWidth()
  {
    return this._applicationWindow.displayWindowSize.width;
  }

  /**
   * Returns width of the window (in px) that displays WebGL content.
   *
   * Corresponds to the:
   * rendererDomElement.clientHeight
   *
   * @returns {number}
   * @private
   */
  _getRendererElementHeight()
  {
    return this._applicationWindow.displayWindowSize.height;
  }

  /**
   * Returns left, top, bottom, right bounds (in px) of the window
   * that displays WebGL content.
   *
   * Similar to the:
   * rendererDomElement.getBoundingClientRect()
   *
   * (our object has only .left, .top, .right, .bottom fields included)
   *
   * @returns {{left: number, right: number, top: number, bottom: number}}
   * @private
   */
  _getRendererElementBounds()
  {
    return this._applicationWindow.displayWindowBounds;
  }

  /////////////////////////////////////
  // NAVIGATION
  /////////////////////////////////////

  /**
   *
   * @returns {boolean}   TRUE if the input device is being "dragged" forward (up in case of mouse, apart in case of touch) while dollying
   * @private
   */
  _isInputDeviceDraggedForwardWhileDollying()
  {
    return (this._dollyDelta.y < 0);
  }

  /**
   *
   * @returns {boolean}   TRUE if the input device is being "dragged" backwards (down in case of mouse, close together in case of touch) while dollying
   * @private
   */
  _isInputDeviceDraggedBackwardWhileDollying()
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
   * @param {number} delta  time elapsed since the last invocation of .update()
   */
  update (delta)
  {
    /////////////////////////////////////////////
    // KEYBOARD PANNING, AUTO ROTATION
    /////////////////////////////////////////////

    this._handlePanFromKeyboard (delta);

    this._handleAutomaticRotation();

    /////////////////////////////////////////////
    // SPHERICAL COORDINATES INIT
    /////////////////////////////////////////////

    // init target -> camera position vector
    this._offset.copy (this._camera.position).sub (this.target);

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
    this._spherical.theta = Math.max (this.azimuthAngleLimit.min, Math.min (this.azimuthAngleLimit.max, this._spherical.theta));

    this._spherical.phi += this._sphericalDelta.phi;
    // restrict phi to be between desired limits
    this._spherical.phi = Math.max (this.polarAngleLimit.min, Math.min (this.polarAngleLimit.max, this._spherical.phi));

    this._spherical.makeSafe ();

    this._spherical.radius *= this._curDollyScale;
    // restrict radius to be between desired limits
    this._spherical.radius = Math.max (this.minDollyDistance, Math.min (this.maxDollyDistance, this._spherical.radius));

    /////////////////////////////////////////////
    // APPLYING CURRENT CAMERA CONTROLS STATE
    /////////////////////////////////////////////

    // move target to the panned location
    // TODO extract zero vector to some constant
    if (!this._panOffset.equals(new THREE.Vector3(0,0,0)))
    {
      this.target.add (this._panOffset);
    }

    this._offset.setFromSpherical (this._spherical);

    // rotate offset back to "camera-up-vector-is-up" space
    this._offset.applyQuaternion (this._quaternionInv);

    this._camera.position.copy (this.target).add (this._offset);

    this._camera.lookAt (this.target);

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
      this._cameraPositionLast.distanceToSquared (this._camera.position) > OrbitNavigation._EPS ||
      8 * ( 1 - this._quaternionLast.dot (this._camera.quaternion) ) > OrbitNavigation._EPS)
    {
      // camera view has changed (been updated)

      this._cameraPositionLast.copy (this._camera.position);
      this._quaternionLast.copy (this._camera.quaternion);

      this._dollyOrthoChanged = false;
    }
    // else: camera view hasn't been changed

    /////////////////////////////////////////////
    // RESET
    /////////////////////////////////////////////

    this._sphericalDelta.set (0, 0, 0);

    this._curDollyScale = 1;
    this._panOffset.set (0, 0, 0);

    /////////////////////////////////////////////
    // TARGET GLYPH POSITION UPDATE
    /////////////////////////////////////////////

    this._updateTargetGlyph();
  }

  /**
   * Target glyph position update.
   *
   * @private
   */
  _updateTargetGlyph()
  {
    const targetPositionChanged = !this.target.equals (this.targetLast);

    // TODO this will must be altered after camera target refactor
    // do not update position of camera target marker if camera target mode is
    // activated, otherwise our camera target marker position would get
    // mistakenly overwritten with old position of target
    //if (appMain.currentMode !== DotviewerAppMain.ApplicationModes.CAMERA_TARGET)
    {
      // don't update if the target hasn't changed from the last frame
      if (targetPositionChanged)
      {
        //appMain.modes[DotviewerAppMain.ApplicationModes.CAMERA_TARGET]._setPosition (this.target, false);

        // (TODO debug solution until we refactor camera target)
        //DotviewerAppMain._instance.cameraTarget._setPosition (this.target, false);
      }
    }

    if (targetPositionChanged)
    {
      this.targetLast.copy (this.target);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // VIEW NAVIGATION (ROTATING, PANNING, DOLLYING)
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////
  // ROTATION (ORBITING)
  ////////////////////////////////////////////////////////

  /**
   * Rotates the view by the given angle amount.
   *
   * @param {NavigationDirection} rotationDirectionType   type of the rotation direction (horizontal, vertical, ...)
   * @param {number}              angle                   angle delta (in radians), the view will be rotated by this angle
   */
  rotate (rotationDirectionType, angle = this._getAngleForAutomaticRotation ())
  {
    switch (rotationDirectionType)
    {
      case OrbitNavigation.Directions.HORIZONTAL:
      {
        this._sphericalDelta.theta -= angle;
      }
      break;

      case OrbitNavigation.Directions.VERTICAL:
      {
        this._sphericalDelta.phi -= angle;
      }
        break;
    }
  }

  /**
   * Performs rotation (orbiting), supports both mouse and touch device input.
   *
   * @param   {EventedNavigationActionType}   rotationType    type of the performed rotation
   * @param   {number}                        mouseOrTouchX   mouse or touch X position on the screen (grabbed from the event object, e.g. event.clientX for mouse)
   * @param   {number}                        mouseOrTouchY   mouse or touch Y position on the screen (grabbed from the event object, e.g. event.clientY for mouse)
   * @private
   */
  _rotateWithMouseOrTouch (rotationType, mouseOrTouchX, mouseOrTouchY)
  {
    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    // allow rotation even if it's disabled when we're forcing camera to orbit
    if (!this.enableRotation && !this._appControl.cameraForcedControl)
    {
      return;
    }

    ////////////////////////////////////////////
    // SETTING NAVIGATION TYPE
    ////////////////////////////////////////////

    switch (rotationType)
    {
      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_MOUSE:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.ROTATE_MOUSE;
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_TOUCH:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.ROTATE_TOUCH;
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_TOUCH:
      {
        // don't know if this is necessary
        if (this._navigationActionType !== OrbitNavigation.NavigationActionTypes.ROTATE_TOUCH)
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
      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_MOUSE:
      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_TOUCH:
      {
        this._rotationStart.set (mouseOrTouchX, mouseOrTouchY);
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_MOUSE:
      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_TOUCH:
      {
        this._rotationEnd.set (mouseOrTouchX, mouseOrTouchY);
        this._rotationDelta.subVectors (this._rotationEnd, this._rotationStart);

        // rotating across whole screen goes 360 degrees around
        this.rotate (OrbitNavigation.Directions.HORIZONTAL,
          2 * Math.PI * this._rotationDelta.x / this._getRendererElementWidth() * this.rotationSpeed
        );

        // rotating up and down along whole screen attempts to go 360, but limited to 180
        this.rotate (OrbitNavigation.Directions.VERTICAL,
          2 * Math.PI * this._rotationDelta.y / this._getRendererElementHeight() * this.rotationSpeed
        );

        this._rotationStart.copy (this._rotationEnd);
      }
        break;

      default:
      {
        throw new Error("Unknown rotation type.")
      }
        break;
    }
  }

  /**
   * Performs one iteration of the automatic rotation.
   *
   * @private
   */
  _handleAutomaticRotation()
  {
    if (this.autoRotation && (this._navigationActionType === OrbitNavigation.NavigationActionTypes.NONE))
    {
      this.rotate (OrbitNavigation.Directions.HORIZONTAL, this._getAngleForAutomaticRotation ());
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
   * @param {NavigationDirection} panDirectionType    type of the pan direction (horizontal, vertical, ...)
   * @param {number}              distance            distance in world space to move by
   */
  panInDirection (panDirectionType, distance)
  {
    let matrixColumnToRetrieve;

    switch (panDirectionType)
    {
      case OrbitNavigation.Directions.HORIZONTAL:
      {
        matrixColumnToRetrieve = 0;

        // dunno why, the coordinate space is probably somehow flipped
        distance *= -1;
      }
      break;

      case OrbitNavigation.Directions.VERTICAL:
      {
        matrixColumnToRetrieve = 1;
      }
        break;

      case OrbitNavigation.Directions.DEPTH:
      {
        matrixColumnToRetrieve = 2;
      }
        break;

      default:
      {
        throw new Error("Unknown direction type. Cannot pan.");
      }
      break;
    }

    // TODO depth pan doesn't "work" for orthographic camera, probably because
    // of the very nature of ortho camera. We should probably use zoom instead for "panning in depth".

    // get the correct column (X, Y or Z) of object matrix
    this.__tmpPan.setFromMatrixColumn (this._camera.matrix, matrixColumnToRetrieve);
    this.__tmpPan.multiplyScalar (distance);

    // add pan operation contribution to the current pan offset
    this._panOffset.add (this.__tmpPan);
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
   * @param {number} deltaPixelsX   horizontal pan amount, in pixels (i.e. pixel/screen space amount, not world space amount)
   * @param {number} deltaPixelsY   horizontal pan amount, in pixels (i.e. pixel/screen space amount, not world space amount)
   */
  panHorizontallyAndVertically (deltaPixelsX, deltaPixelsY)
  {
    if (this._camera.isPerspectiveCamera)
    {
      const offset = this._camera.position.clone ().sub (this.target);

      // half of the fov is center to top of screen
      const targetDistance = offset.length() * Math.tan (THREE.Math.degToRad(this._camera.fov / 2) );

      // note: we actually don't use screenWidth, since perspective camera
      // is fixed to screen height

      // handle horizontal pan
      this.panInDirection (
        OrbitNavigation.Directions.HORIZONTAL,
        2 * deltaPixelsX * targetDistance / this._getRendererElementHeight()
      );

      // handle vertical pan
      this.panInDirection (
        OrbitNavigation.Directions.VERTICAL,
        2 * deltaPixelsY * targetDistance / this._getRendererElementHeight()
      );
    }
    else if (this._camera.isOrthographicCamera)
    {
      this.panInDirection (
        OrbitNavigation.Directions.HORIZONTAL,
        deltaPixelsX * (this._camera.right - this._camera.left) / this._getRendererElementWidth()
      );

      this.panInDirection (
        OrbitNavigation.Directions.VERTICAL,
        deltaPixelsY * (this._camera.top - this._camera.bottom) / this._getRendererElementHeight()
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
   *
   * @param   {number} delta
   * @private
   */
  _handlePanFromKeyboard (delta)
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

    // note: tt's important that there is no switch (or if-else)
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
      this.panInDirection (OrbitNavigation.Directions.HORIZONTAL, this.panSpeedKeyboard);
    }

    if (this._appControl.keyboard.isRightArrowPressed() || this._appControl.keyboard.isPressedD())
    {
      this.panInDirection (OrbitNavigation.Directions.HORIZONTAL, -this.panSpeedKeyboard);
    }

    /////////////////////////////////////////////////
    // MOVE UP/DOWN
    /////////////////////////////////////////////////

    if (this._appControl.keyboard.isUpArrowPressed() || this._appControl.keyboard.isPressedW())
    {
      this.panInDirection (OrbitNavigation.Directions.VERTICAL, this.panSpeedKeyboard);

      // note: alternatively we can instead do
      //       this.pan (0, this.panSpeedKeyboard);
      // ... but that method is more suitable for mouse panning
    }

    if (this._appControl.keyboard.isDownArrowPressed() || this._appControl.keyboard.isPressedS())
    {
      this.panInDirection (OrbitNavigation.Directions.VERTICAL, -this.panSpeedKeyboard);
    }
  }

  /**
   * Performs panning, supports both mouse and touch device input.
   *
   * @param   {EventedNavigationActionType}   panType         type of the performed pan
   * @param   {number}                        mouseOrTouchX   mouse or touch X position on the screen (grabbed from the event object, e.g. event.clientX for mouse)
   * @param   {number}                        mouseOrTouchY   mouse or touch Y position on the screen (grabbed from the event object, e.g. event.clientY for mouse)
   * @private
   */
  _panWithMouseOrTouch (panType, mouseOrTouchX, mouseOrTouchY)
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
      case OrbitNavigation.EventedNavigationActionTypes.PAN_START_MOUSE:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.PAN_MOUSE;
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.PAN_START_TOUCH:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.PAN_TOUCH;
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.PAN_MOVE_TOUCH:
      {
        // not sure if this is necessary
        if (this._navigationActionType !== OrbitNavigation.NavigationActionTypes.PAN_TOUCH)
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
      case OrbitNavigation.EventedNavigationActionTypes.PAN_START_MOUSE:
      case OrbitNavigation.EventedNavigationActionTypes.PAN_START_TOUCH:
      {
        this._panStart.set (mouseOrTouchX, mouseOrTouchY);
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.PAN_MOVE_MOUSE:
      case OrbitNavigation.EventedNavigationActionTypes.PAN_MOVE_TOUCH:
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
        break;
    }
  }

  /**
   * Changes speed of the keyboard panning.
   *
   * @param   {number} amount   amount by which the pan speed of keyboard shall be changed
   * @private
   */
  _modifyKeyboardPanSpeed (amount)
  {
    this.panSpeedKeyboard += amount;

    // enforce limits for minimum and maximum values
    this.panSpeedKeyboard = Math.max (this.panSpeedKeyboardLimit.min, this.panSpeedKeyboard);
    this.panSpeedKeyboard = Math.min (this.panSpeedKeyboard, this.panSpeedKeyboardLimit.max);
  }

  ////////////////////////////////////////////////////////
  // DOLLY
  ////////////////////////////////////////////////////////

  /**
   * Modifies current dolly scale so that it causes camera to dolly (zoom) in
   * our out.
   *
   * @param {NavigationDollyDirection}  dollyType     type of dolly, either in our out
   * @param {number}                    dollyScale    amount of dolly change, in THIS method it's the SAME for both dolly in/out
   */
  dolly (dollyType, dollyScale = this.dollySpeed)
  {
    /////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////

    console.log("DOLLYING");

    if (!this._camera.isOrthographicCamera && !this._camera.isPerspectiveCamera)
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
      case OrbitNavigation.DollyDirections.DOLLY_IN:
      {
        this._changeScaleDollyIn (dollyScale);
      }
        break;

      case OrbitNavigation.DollyDirections.DOLLY_OUT:
      {
        this._changeScaleDollyOut (dollyScale);
      }
        break;

      default:
      {
        throw new Error("Unknown dolly type.");
      }
        break;
    }

    ////////////////////////////////////////////
    // ORTHOGRAPHIC CAMERA SPECIAL CASE
    ////////////////////////////////////////////

    if (this._camera.isOrthographicCamera)
    {
      this._camera.zoom = Math.max( this.minDollyDistanceOrtho, Math.min( this.maxDollyDistanceOrtho, this._camera.zoom ) );

      // projection matrix of orthographic camera depends on the zoom, so we
      // have to update it now
      this._camera.updateProjectionMatrix();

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
   * @param   {number}  amount    how much we will dolly in the next .update(), generally a number around 1 (e.g. 0.95 for dolly in; its reciprocal for dolly out, e.g. 1/0.95 = 1.052)
   * @private
   */
  _changeScaleDolly (amount)
  {
    if (this._camera.isPerspectiveCamera)
    {
      this._curDollyScale *= amount;
    }
    else if (this._camera.isOrthographicCamera)
    {
      // TODO dunno why, but otherwise it doesn't work
      this._camera.zoom *= 1/amount;
    }
    else
    {
      throw new Error("Unknown camera type");
    }
  }

  /**
   * Zooms in.
   *
   * @param   {number}  amount    number < 1, typically around 0.95
   * @private
   */
  _changeScaleDollyIn (amount)
  {
    this._changeScaleDolly (amount);
  }

  /**
   * Zooms out.
   *
   * @param   {number}  amount    number < 1, typically around 0.95
   * @private
   */
  _changeScaleDollyOut (amount)
  {
    // flip the amount to its reciprocal to get the amount that will produce
    // dollying out
    this._changeScaleDollyIn (1 / amount);
  }


  /**
   * Performs dollying with a mouse.
   *
   * @param   {EventedNavigationActionType}   dollyType   type of the performed dolly
   * @param   {number}                        mouseX      mouse X position on the screen (grabbed from the event object, e.g. event.clientX)
   * @param   {number}                        mouseY      mouse Y position on the screen (grabbed from the event object, e.g. event.clientY)
   * @private
   */
  _dollyWithMouse (dollyType, mouseX, mouseY)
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

    if (dollyType === OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_MOUSE)
    {
      this._navigationActionType = OrbitNavigation.NavigationActionTypes.DOLLY_MOUSE;
    }

    ////////////////////////////////////////////
    // PERFORMING DOLLYING
    ////////////////////////////////////////////

    switch (dollyType)
    {
      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_MOUSE:
      {
        this._dollyStart.set (mouseX, mouseY);
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_MOVE_MOUSE:
      {
        this._dollyEnd.set (mouseX, mouseY);
        this._dollyDelta.subVectors (this._dollyEnd, this._dollyStart);

        if (this._isInputDeviceDraggedBackwardWhileDollying())
        {
          this.dolly (OrbitNavigation.DollyDirections.DOLLY_OUT);
        }
        else
        {
          this.dolly (OrbitNavigation.DollyDirections.DOLLY_IN);
        }

        this._dollyStart.copy (this._dollyEnd);
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_WHEEL_MOUSE:
      {
        if (this._appControl.mouse.isWheelMovingUp ())
        {
          this.dolly (OrbitNavigation.DollyDirections.DOLLY_IN);
        }
        else
        {
          this.dolly (OrbitNavigation.DollyDirections.DOLLY_OUT);
        }
      }
        break;

      default:
      {
        throw new Error("Unknown dolly type.");
      }
        break;
    }
  }



  /**
   * Performs dollying with fingers, i.e. with touch control (on mobiles).
   * Dolly in corresponds to the classical move (that we use on our smartphones)
   * of sliding fingers apart (like when we want to zoom in the photo),
   * dolly out correspodns to the classical move of sliding fingers together.
   *
   * @param   {EventedNavigationActionType}   dollyType     type of the performed dolly
   * @param   {number}                        firstTouchX   X position of the first finger on the screen (grabbed from the event object, e.g. event.touches[0].pageX)
   * @param   {number}                        firstTouchY   Y position of the first finger on the screen
   * @param   {number}                        secondTouchX  X position of the second finger on the screen
   * @param   {number}                        secondTouchY  Y position of the second finger on the screen
   * @private
   */
  _dollyWithTouch (dollyType, firstTouchX, firstTouchY, secondTouchX, secondTouchY)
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
      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_TOUCH:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.DOLLY_TOUCH;
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_MOVE_TOUCH:
      {
        // not sure if this is necessary
        if (this._navigationActionType !== OrbitNavigation.NavigationActionTypes.DOLLY_TOUCH)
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
      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_TOUCH:
      {
        this._dollyStart.set (0, distance);
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.DOLLY_MOVE_TOUCH:
      {
        this._dollyEnd.set (0, distance);
        this._dollyDelta.subVectors (this._dollyEnd, this._dollyStart);

        const deltaForTouch = this._dollyDelta.y / this._getRendererElementDiagonalSize();

        if (this._isInputDeviceDraggedBackwardWhileDollying())
        {
          this.dolly (OrbitNavigation.DollyDirections.DOLLY_OUT, 1 - deltaForTouch);
        }
        else
        {
          this.dolly (OrbitNavigation.DollyDirections.DOLLY_IN, 1 + deltaForTouch);
        }

        this._dollyStart.copy (this._dollyEnd);
      }
        break;

      default:
      {
        throw new Error("Unknown dolly type.");
      }
        break;
    }
  }

  /**
   * Computes the "size" of the dolly (zoom) touch gesture. The size corresponds
   * to the length of the line segment whose first endpoint is at the first
   * finger touch and second endpoints at the second finger touch.
   *
   * @param   {number}  firstTouchX   X position of the first finger on the screen (grabbed from the event object, e.g. event.touches[0].pageX)
   * @param   {number}  firstTouchY   Y position of the first finger on the screen
   * @param   {number}  secondTouchX  X position of the second finger on the screen
   * @param   {number}  secondTouchY  Y position of the second finger on the screen
   * @returns {number}                length of the line segment with endpoints at the finger touches
   * @private
   */
  _computeDollyTouchLength (firstTouchX, firstTouchY, secondTouchX, secondTouchY)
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

  [EventTypes.onCameraForceStart] ()
  {
    // TODO maybe we can set different cursor to indicate that it's possible to use camera controls now
    // TODO (implement also in other camera navigations)

    // TODO add this.cameraControlEnabled check?

    //this._appControl.cameraForcedControl = true;
  }

  [EventTypes.onCameraForceEnd] ()
  {
    // TODO maybe we can set different cursor to indicate that it's possible to use camera controls now?
    // TODO (reset the cursor back to default here)

    // TODO add this.cameraControlEnabled check?
  }

  ////////////////////////////////////////////////////////
  // WHEEL EVENTS
  ////////////////////////////////////////////////////////

  [EventTypes.onMouseWheel] (event)
  {
    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    event.preventDefault ();

    this._dollyWithMouse (OrbitNavigation.EventedNavigationActionTypes.DOLLY_WHEEL_MOUSE,
      event.clientX, event.clientY);
  }

  ////////////////////////////////////////////////////////
  // DRAG EVENTS
  ////////////////////////////////////////////////////////

  [EventTypes.onMouseDragStart] (event)
  {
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
       this._rotateWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_MOUSE,
         event.clientX, event.clientY);
    }
    else if (this._appControl.mouse.isRightButtonDown())
    {
       this._panWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.PAN_START_MOUSE,
         event.clientX, event.clientY);
    }
    else if (this._appControl.mouse.isMiddleButtonDown())
    {
       this._dollyWithMouse (OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_MOUSE,
         event.clientX, event.clientY);
    }
  }

  [EventTypes.onMouseDrag] (event)
  {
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
      case OrbitNavigation.NavigationActionTypes.ROTATE_MOUSE:
      {
        this._rotateWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_MOUSE,
          event.clientX, event.clientY);
      }
        break;

      case OrbitNavigation.NavigationActionTypes.PAN_MOUSE:
      {
        this._panWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.PAN_MOVE_MOUSE,
          event.clientX, event.clientY);
      }
        break;

      case OrbitNavigation.NavigationActionTypes.DOLLY_MOUSE:
      {
        this._dollyWithMouse (OrbitNavigation.EventedNavigationActionTypes.DOLLY_MOVE_MOUSE,
          event.clientX, event.clientY);
      }
        break;
    }

    // note: don't update glyph for camera target (or anything other) here
    // (must be done in update function, or else it will flicker)
  }

  onMouseDragEnd (event)
  {
    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    this._navigationActionType = OrbitNavigation.NavigationActionTypes.NONE;

    // this is extremely important!!!
    // the problem is, after drag end event is fired, update function will be called at some point (which is OK),
    // and it will fuck up target position (which is NOT ok) by a little, causing the target to stutter a little
    // the cause for this is discrepancy between update function (which is called each frame) and between event callbacks, which are called only when events occur
    this._panOffset.set (0, 0, 0);
  }

  ////////////////////////////////////////////////////////
  // TOUCH EVENTS
  ////////////////////////////////////////////////////////

  [EventTypes.onTouchStart] (event)
  {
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
        this._rotateWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_TOUCH, event.touches[0].pageX, event.touches[0].pageY);
      }
        break;

      // 2 fingers are touching the screen
      case 2:
      {
        this._dollyWithTouch (OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_TOUCH,
          event.touches[0].pageX, event.touches[0].pageY,
          event.touches[1].pageX, event.touches[1].pageY,
        );
      }
        break;

      // 3 fingers are touching the screen
      case 3:
      {
        this._panWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.PAN_START_TOUCH,
          event.touches[0].pageX, event.touches[0].pageY);
      }
        break;

      // anything else (including e.g. 10 fingers touching the screen)
      // = we take it as no finger touching the screen
      default:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.NONE;
      }
        break;
    }
  }

  [EventTypes.onTouchMove] (event)
  {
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
        this._rotateWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_TOUCH, event.touches[0].pageX, event.touches[0].pageY);
      }
        break;

      // 2 fingers are touching the screen
      case 2:
      {
        this._dollyWithTouch (OrbitNavigation.EventedNavigationActionTypes.DOLLY_MOVE_TOUCH,
          event.touches[0].pageX, event.touches[0].pageY,
          event.touches[1].pageX, event.touches[1].pageY,
        );
      }
        break;

      // 3 fingers are touching the screen
      case 3:
      {
        this._panWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.PAN_MOVE_TOUCH,
          event.touches[0].pageX, event.touches[0].pageY);
      }
        break;

      // anything else (including e.g. 10 fingers touching the screen)
      // = we take it as no finger touching the screen
      default:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.NONE;
      }
        break;
    }
  }

  [EventTypes.onTouchEnd] (event)
  {
    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////

    this._navigationActionType = OrbitNavigation.NavigationActionTypes.NONE;
  }

}

Object.assign (OrbitNavigation.prototype,
  EventReceiver.prototype
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Epsilon value for internal purposes.
 *
 * @type {number}
 * @private
 */
OrbitNavigation._EPS = 0.000001;

// Note: Have decided to join enums from all navigation types (Orbit, Fly, Drag)
// into a single enum to prevent possible nasty bugs resulting from the fact
// that we represent enums as numbers (there could be conflicts where enums
// from different navigations have same number value, and if both of these enums
// are being tested - typically in switch in some method in OrbitNavigation that
// is used also by other navigations - that could result in an incorrect
// behavior where cases would be skipped).

/**
 * Enum that represents type of view manipulation, i.e. action that can be
 * carried out by the navigation (e.g. rotation, dolly).
 *
 * @typedef {number}  NavigationActionType
 */

/**
 * @enum {NavigationActionType}
 */
OrbitNavigation.NavigationActionTypes =
{
  NONE:   0,

  ROTATE_MOUSE: 1,
  PAN_MOUSE:    2,
  DOLLY_MOUSE:  3,
  DRAG_MOUSE:   4,

  ROTATE_TOUCH: 5,
  PAN_TOUCH:    6,
  DOLLY_TOUCH:  7,
  DRAG_TOUCH:   8,
};

/**
 * Enum that represents possible direction in 3D space. For example,
 * HORIZONTAL represents -X and +X direction, likewise for others.
 *
 * @typedef {number}  NavigationDirection
 */

/**
 * @enum {NavigationDirection}
 */
OrbitNavigation.Directions =
  {
    HORIZONTAL: 0,
    VERTICAL: 1,
    DEPTH: 2,
  };

/**
 * Enum that represents possible dolly direction.
 *
 * @typedef {number} NavigationDollyDirection
 */

/**
 * @enum {NavigationDollyDirection}
 */
OrbitNavigation.DollyDirections =
  {
    DOLLY_IN: 0,
    DOLLY_OUT: 1,
  };

/**
 * Enum similar to NavigationActionType. However, while the NavigationActionType
 * describers only the type of the action, this enum also describes the stage
 * of that action (start etc.).
 *
 * @typedef {number} EventedNavigationActionType
 */

/**
 * @enum {EventedNavigationActionType}
 */
OrbitNavigation.EventedNavigationActionTypes =
  {
    ///////////////////////////////////
    // ROTATION
    ///////////////////////////////////

    // used by: OrbitNavigation, FlyNavigation?, DragNavigation (only mouse version, touch rotation not supported now)

    ROTATION_START_MOUSE: 0,
    ROTATION_MOVE_MOUSE: 1,

    ROTATION_START_TOUCH: 2,
    ROTATION_MOVE_TOUCH: 3,

    ///////////////////////////////////
    // PANNING
    ///////////////////////////////////

    // used by: OrbitNavigation, FlyNavigation

    PAN_START_MOUSE: 4,
    PAN_MOVE_MOUSE: 5,

    PAN_START_TOUCH: 6,
    PAN_MOVE_TOUCH: 7,

    ///////////////////////////////////
    // DOLLYING
    ///////////////////////////////////

    // used by: OrbitNavigation, FlyNavigation?, DragNavigation

    DOLLY_START_MOUSE: 8,
    DOLLY_MOVE_MOUSE: 9,
    DOLLY_WHEEL_MOUSE: 10,

    DOLLY_START_TOUCH: 11,
    DOLLY_MOVE_TOUCH: 12,

    ///////////////////////////////////
    // DRAG ACTION
    ///////////////////////////////////

    // used by: DragNavigation

    DRAG_START_MOUSE: 13,
    DRAG_MOVE_MOUSE: 14,

    DRAG_START_TOUCH: 15,
    DRAG_MOVE_TOUCH: 16,
  };

export {OrbitNavigation};