import {
  Raycaster,
  Vector2,
  Vector3,
  Plane,
  Object3D,
  Quaternion,
} from "three";
import {EventTypes} from "../control/EventTypes.js";
import {OrbitNavigation} from "./OrbitNavigation.js";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";

////////////////////////////////////////////////////////////////////////////////

// TODOs:
// 1) TODO Touch control wasn't tested a lot, but the main action - dragging by 1 finger - should somehow work.
// 2) TODO Instead of using inputDevice as arguments into methods and then getting picking coordinates through it, we should compute the picking coordinates "manually" and don't pass the inputDevice, but the coordinates
// 3) TODO we now support pan in desktop, maybe we can support pan with 3 fingers?

////////////////////////////////////////////////////////////////////////////////

/**
 * Navigation which performs Google Earth-like control where we can click on
 * the point and "drag" the view towards it. It also support rotation and
 * dollying. Unlike orbit navigation, the target needs no to be at the center
 * of the screen.
 *
 * Dragging type of navigation popularized in Google Earth. A minor issue is that
 * we have only 3 mouse buttons and 4 actions, so unfortunately, panning isn't
 * possible. On mobiles, the situation is worse - we used 1 finger for the
 * main action - earth drag. But 1 finger is normally used for rotation, using
 * more fingers is awkward. Thus rotation isn't supported. We have decided not
 * to support pan in the mobile version for now.

 * --- Desktop ---
 * (Action : Control)
 * Earth drag: drag with LMB
 * Rotate: drag with RMB
 * Pan: on keyboard, same as in Orbit Navigation
 * -> Pan (horizontal, vertical AKA move left/right, up/down): left/right key arrow, up/down key arrow
 * Dolly: scroll/drag with MMB, acts on the last point from Earth drag / Rotate
 *
 * (Control: Action)
 * - Click on point from point cloud and drag with mouse LMB to perform the "earth drag".
 * - Drag with mouse RMB to rotate.
 * - Scroll with mouse wheel or drag with MMB pressed to dolly in/out.
 * - Left, Right, Down, Up arrow keys to pan. Alternatively, W, S, A, D keys.
 *
 * --- Mobile ---
 * (Action : Control)
 * Earth drag: touch and swipe (1 finger)
 * Rotate: [not supported]
 * Pan: [not supported]
 * Dolly: touch and move (2 fingers), acts on the last point from Earth drag
 */
class DragNavigation extends OrbitNavigation
{
  constructor (
    {
      masterCamera, applicationWindow, appControl, target, picking, store,
    })
  {
    super ({masterCamera, applicationWindow, appControl, target, store});

    /////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////

    /**
     * @type {Picking}
     * @private
     * @constant
     */
    this._picking = picking;

    /////////////////////////////////////////////////////////
    // DRAGGING
    /////////////////////////////////////////////////////////

    /**
     * When the user starts dragging, we perform picking on the point cloud
     * to find out drag point (i.e. target). However, it can happen that the
     * user starts dragging when mouse is not over the point cloud, which
     * results in no point picked.
     *
     * If the flag is set to TRUE, the last target (i.e. last drag point) is
     * used for the dragging that will follow. The disadvantage is that the
     * view will "jerk" a little, the advantage is that the user is able to
     * navigate at all times.
     *
     * If the flag is set to FALSE, no dragging will be performed, i.e. the
     * view won't change. The advantage is that the view won't jerk,
     * the disadvantage is that if the point cloud is very far away, user would
     * have to click RIGHT onto the point cloud to actually be able to navigate
     * again. That could be hard on mobiles.
     *
     * Anyway, I don't think it's very important, since the navigation is used
     * mainly in big point clouds, and as such, the point cloud will likely be
     * visible from a big part at all times.
     *
     * @type {boolean}
     */
    this.useLastTargetWhenNoDragPoint = false;

    ///////////////////////////////
    // DRAGGING - IMPLEMENTATION
    ///////////////////////////////

    /**
     * Mouse (or finger when on mobile) position on the screen when
     * the dragging has started.
     *
     * Position is in standard document coordinate system (X increases to
     * the right, Y increases to the down), origin is in the top-left corner
     * of the element used for WebGL rendering.
     *
     * @type {Vector2}
     * @private
     */
    this._dragStart = new Vector2 ();

    /**
     * Mouse (or finger when on mobile) position on the screen when
     * the dragging has ended.
     *
     * Position is in standard document coordinate system (X increases to
     * the right, Y increases to the down), origin is in the top-left corner
     * of the element used for WebGL rendering.
     *
     * @type {Vector2}
     * @private
     */
    this._dragEnd = new Vector2 ();

    /**
     * Used when finding plane with picked point (aka drag point, aka rotation
     * center, aka target). See ._findCameraPositionAfterDrag().
     *
     * @type {Raycaster}
     * @private
     */
    this._raycaster = new Raycaster();

    /**
     * Standard camera up vector. Used for constructing
     *
     * @type {Vector3}
     * @private
     */
    this._cameraUpVector = new Vector3 (0, 1, 0);

    /**
     * Plane which contains the drag point, and whose normal vector is the
     * camera's up vector. Also called the "reference plane".
     *
     * (additional info at the end of the file)
     *
     * @type {Plane}
     * @private
     */
    this._planeWithTargetPoint = new Plane();

    /////////////////////////////////////////////////////////
    // ROTATION
    /////////////////////////////////////////////////////////

    /**
     * Limit (interval) of how far it's possible to orbit vertically (up/down).
     * Range is [-PI, PI] (radians).
     *
     * It's very, very similar (we can say identical) to the polar angle and
     * to the .polarAngleLimit in the OrbitNavigation, but the
     * difference is that elevation angle - which we measure in our rotation
     * algorithm - is measured from the reference plane (._planeWithTargetPoint).
     *
     * @link https://en.wikipedia.org/wiki/Spherical_coordinate_system
     *
     * @type {{min: number, max: number}}
     */
    this.elevationAngleLimit =
      {
        min: -Math.PI / 2, // -90°
        max:  Math.PI / 2, // 90°
      };

    ///////////////////////////////
    // ROTATION - IMPLEMENTATION
    ///////////////////////////////

    // The rotation is implemented a little differently than in other
    // navigations, we don't use .rotationSpeed in the same way like in them.
    // Rotation speed for drag navigation is actually a vector. However, we
    // link the .rotationSpeed from settings to rotation speed here in drag
    // navigation so all is consistent.

    /**
     * Base value of the ._rotationSpeed.
     *
     * @type {Vector2}
     * @private
     */
    const _rotationSpeedBase = new Vector2 (0.3, 0.2);

    /**
     * Factor used to multiply the ._mouseDelta to obtain the amount of rotation
     * that will be performed.
     *
     * Computed as _rotationSpeedBase * linked rotation speed from settings.
     *
     * @type {Vector2}
     * @private
     * @constant
     */
    this._rotationSpeed = _rotationSpeedBase.clone();

    /**
     * The amount of mouse position change between the mouse events.
     * Used to determine to where we should rotate etc.
     *
     * @type {Vector2}
     * @private
     */
    this._mouseDelta = new Vector2 ();

    /////////////////////////////////////////////////////////
    // DOLLY
    /////////////////////////////////////////////////////////

    /**
     * We adjust dolly amount so it depends linearly on the distance between
     * the camera and the drag point (camera closer = smaller /slower/ scaling,
     * camera further = larger /faster/ scaling).
     *
     * Such linear relationship must be be fine-tuned, we usually can't just
     * use the distance right away. This number modifies (multiplicates)
     * the distance before it's used to adjust the dolly amount.
     *
     * This property actually acts as a dolly speed, instead of the standard
     * .dollySpeed variable, and is also linked to .drag_dollySpeed in
     * settings object.
     *
     * @type {number}
     */
    this.dragDollyDistanceMultiplicator = null;

    const dragDollyDistanceMultiplicatorPropName = "dragDollyDistanceMultiplicator";

    /////////////////////////////////////////////////////////
    // TEMP VARIABLES
    /////////////////////////////////////////////////////////

    // Variables used for intermediate results. Mostly instances of
    // three.js' vector types. We have them as class members to avoid their
    // repeated instantiation each frame.

    ///////////////////////////////
    // TEMP - DRAGGING
    ///////////////////////////////

    /**
     * @type {Vector3}
     * @private
     */
    this._tmp_newCurrentCameraPosition = new Vector3();

    ///////////////////////////////
    // TEMP - ROTATION
    ///////////////////////////////

    /**
     * Vector from target (rotation center) to the camera.
     *
     * @type {Vector3}
     * @private
     */
    this._tmp_targetToCam = new Vector3();

    /**
     * Vector from target (rotation center) to the camera, normalized.
     *
     * @type {Vector3}
     * @private
     */
    this._tmp_targetToCamNormalized = new Vector3();

    /**
     * Vector from target (rotation center) to the camera that lies in the
     * reference plane, normalized.
     *
     * It's the same as ._tmp_targetToCamNormalized, but with .y portion zeroed.
     *
     * @type {Vector3}
     * @private
     */
    this._tmp_targetToCamInReferencePlaneNormalized = new Vector3();

    /**
     * AKA right (left) vector.
     *
     * @type {Vector3}
     * @private
     */
    this._tmp_cameraSideVector = new Vector3();

    /////////////////////////////////////////////////////////
    // LINKING DRAG NAVIGATION SETTINGS
    /////////////////////////////////////////////////////////

    StoreObservation.subscribeProperties (this,
      {
        // Note: Mouse pan speed isn't used in drag navigation, because
        // the speed of the drag cannot be modified - it's just how it
        // is implemented: the position depends only on where we drag, i.e.
        // there's no concept of speed.

        panSpeedKeyboard:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.dragNav.panSpeedKeyboard,
            observedView: ValueVariantTypes.NORMAL,
          },

        rotationSpeed:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.dragNav.rotationSpeed,
            observedView: ValueVariantTypes.NORMAL,

            // Important! The rotation is implemented a little differently
            // in drag navigation, so that's why we do this.
            changeCallback: function dragNavigationRotationSpeedChangeCallback (value, values)
            {
              const newRotationSpeed = value;

              this._rotationSpeed.copy (_rotationSpeedBase).multiplyScalar (newRotationSpeed);
            },
          },

        // Important! We actually want to link .dollySpeed from
        // settings NOT to .dollySpeed here in instance, but to
        // the .dragDollyDistanceMultiplicator variable
        dragDollyDistanceMultiplicator:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.dragNav.dollySpeed,
            observedView: ValueVariantTypes.NORMAL,
          },
      }
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  get dollySpeed()
  {
    // Mustn't be 1 because of the dollying implementation reasons, must be
    // smaller than 1 so we drag in correct direction. Dolly speed in drag
    // navigation is determined by .dragDollyDistanceMultiplicator
    return 0.99;
  }

  set dollySpeed (val)
  {
    console.error(`Cannot set .dollySpeed on drag navigation instance, because it must remain constant.
    Speed of dollying in drag navigation is given by .dragDollyDistanceMultiplicator.`);

    return false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING, RESETING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @param {number} delta
   */
  update (delta)
  {
    /////////////////////////////////////////////
    // KEYBOARD PANNING
    /////////////////////////////////////////////

    // use panning in Orbit style
    this._handlePanFromKeyboard (delta);

    this._camera.position.add (this._panOffset);

    /////////////////////////////////////////////
    // VIEW CHANGE
    /////////////////////////////////////////////

    switch (this._navigationActionType)
    {
      case OrbitNavigation.NavigationActionTypes.DRAG_MOUSE:
      {
        this._drag (this._appControl.mouse);
      }
      break;

      case OrbitNavigation.NavigationActionTypes.DRAG_TOUCH:
      {
        this._drag (this._appControl.touchControl);
      }
        break;

      case OrbitNavigation.NavigationActionTypes.ROTATE_MOUSE:
      {
        this._rotate (delta);
      }
        break;

      // note: no need to add case for dollying, we can detect that dolly
      // happened by inspecting the ._curDollyScale
    }

    // try to perform dollying
    this._dolly();

    /////////////////////////////////////////////
    // TARGET GLYPH POSITION UPDATE
    /////////////////////////////////////////////

    this._updateTargetGlyph();

    /////////////////////////////////////////////
    // RESET
    /////////////////////////////////////////////

    this._curDollyScale = 1;
    this._panOffset.set (0, 0, 0);
    this._mouseDelta.set(0, 0);
  }

  //////////////////////////////////////////////////////////////////////////////
  // VIEW NAVIGATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Performs drag or rotation action.
   *
   * @param   {EventedNavigationActionType} actionType      type of the performed action
   * @param   {number}                      mouseOrTouchX   mouse (or finger) X position on the screen, was grabbed from the event object (i.e. event.clientX)
   * @param   {number}                      mouseOrTouchY   mouse (or finger) Y position on the screen, wasgrabbed from the event object (i.e. event.clientY)
   * @private
   */
  _rotateOrDragWithMouseOrTouch (actionType, mouseOrTouchX, mouseOrTouchY)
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
    // SETTINGS MANIPULATION STATES
    ////////////////////////////////////////////

    // Note that we only set states on _START_ action types

    switch (actionType)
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

      case OrbitNavigation.EventedNavigationActionTypes.DRAG_START_MOUSE:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.DRAG_MOUSE;
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.DRAG_START_TOUCH:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.DRAG_TOUCH;
      }
        break;
    }

    ////////////////////////////////////////////
    // PERFORMING THE ACTIONS
    ////////////////////////////////////////////

    switch (actionType)
    {
      case OrbitNavigation.EventedNavigationActionTypes.DRAG_START_MOUSE:
      case OrbitNavigation.EventedNavigationActionTypes.DRAG_START_TOUCH:
      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_MOUSE:
        // (note: no rotation with touch)
      {
        const renderDomElementBounds = this._getRendererElementBounds();

        this._dragStart.set (
          mouseOrTouchX - renderDomElementBounds.left,
          mouseOrTouchY - renderDomElementBounds.top
        );

        this._dragEnd.copy (this._dragStart);
      }
        break;

      case OrbitNavigation.EventedNavigationActionTypes.DRAG_MOVE_MOUSE:
      case OrbitNavigation.EventedNavigationActionTypes.DRAG_MOVE_TOUCH:
      case OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_MOUSE:
        // (note: no rotation with touch)
      {
        const renderDomElementBounds = this._getRendererElementBounds();

        // note: it's important the we update mouse delta BEFORE updating
        // ._dragEnd !!!
        this._mouseDelta.set (
          mouseOrTouchX - renderDomElementBounds.left - this._dragEnd.x,
          mouseOrTouchY - renderDomElementBounds.top - this._dragEnd.y
        );

        this._dragEnd.set (
          mouseOrTouchX - renderDomElementBounds.left,
          mouseOrTouchY - renderDomElementBounds.top
        );

        // otherwise the Y rotation is flipped
        this._mouseDelta.y *= -1;
      }
        break;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // IMPLEMENTATION OF NAVIGATION ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////////
  // DRAGGING IMPLEMENTATION
  ////////////////////////////////////////////////////////////

  /**
   * Performs the main action of this navigation type - dragging.
   *
   * @param   {MovableInputDevice} inputDevice
   * @private
   */
  _drag (inputDevice)
  {
    const curCameraPosition = this._findCameraPositionAfterDrag (inputDevice);

    if (curCameraPosition)
    {
      this._camera.position.copy (curCameraPosition);
    }
  }

  /**
   * This is actually the implementation of the main action of this
   * navigation type, i.e. dragging. We try to find a new position for the
   * camera depending on its distance to the plane with the target.
   *
   * @param   {MovableInputDevice} inputDevice
   * @returns {?Vector3}
   * @private
   */
  _findCameraPositionAfterDrag (inputDevice)
  {
    this._planeWithTargetPoint.setFromNormalAndCoplanarPoint
    (
      this._cameraUpVector,
      this.target
    );

    // set ray origin to the camera position, and its direction such it
    // is directed towards the 3D point obtained by the unprojection
    // of the current mouse coordinates
    this._raycaster.setFromCamera (inputDevice.positionGlNdcCoord, this._camera);

    // note: this is the distance from the ray origin (i.e. camera position)
    // to the intersection point of ray and plane
    const distanceToPlane = this._raycaster.ray.distanceToPlane (this._planeWithTargetPoint);

    // the ray intersects the plane
    // (or in other words - drag point is visible from the camera ???)
    if (distanceToPlane > 0)
    {
      this._tmp_newCurrentCameraPosition.subVectors
      (
        this.target,
        this._raycaster.ray.direction.clone().multiplyScalar(distanceToPlane)
      );

      // update camera target glyph position
      this._updateTargetGlyph();

      // Note: When changing from Earth to Orbit view, the view will "jump".
      // That's because in Earth control, the target doesn't need to be
      // at the center of the screen and usually isn't; however,
      // in Orbit view, it is at the center, so when the view changes from
      // Earth to Orbit, the view is automatically changed so the target
      // is at the center of the screen.

      return this._tmp_newCurrentCameraPosition;
    }
    else
    {
      // since it's a ray (and not a line), there may be no intersection
      // point of the ray and the plane

      return null;
    }

  }

  /**
   * Tries to set a new target by picking the point under the
   * current mouse/touch coordinates.
   *
   * @param   {MovableInputDevice} inputDevice    mouse or touch controller class
   * @returns {boolean}                           TRUE if a new target has been picked from the point cloud
   * @private
   */
  _trySetNewDragTarget (inputDevice)
  {
    // TODO the current mouse/touch coordinate should be passed in and picking coordinate should be computed from them...
    const pickedPoint = this._picking.pickPointUnderCoordinates (inputDevice.getPointPickingCoordinates());

    if (pickedPoint)
    {
      this.target.copy (pickedPoint.position);

      return true;
    }
    else
    {
      // no point picked (mouse/finger is outside of the point cloud)
      return false;
    }
  }

  ////////////////////////////////////////////////////////////
  // ROTATION IMPLEMENTATION
  ////////////////////////////////////////////////////////////

  /**
   * Performs rotation.
   *
   * @param   {number}  delta   time elapsed since the last call to the .update()
   * @private
   */
  _rotate (delta)
  {
    //////////////////////////////////////////////////////
    // HELPER COORDINATE SYSTEM SETUP
    //////////////////////////////////////////////////////

    // Principle:
    // We'll create a helper coordinate system (scene graph) that will make
    // the rotation easier to perform. The principle is similar to the rotation
    // performed in the Orbit Navigation.
    // We establish a connection between the rotation center (drag point,
    // aka target) and the camera. We will actually not rotate the camera, but
    // we will rotate the rotation center! When the rotation is finished, we
    // compute the new location of the camera from the new (rotated) location
    // of the rotation center and from the connection (i.e. direction vector
    // from rotation center to camera) between them.

    // The vectors and stuff may be hard to visualize, so look at the
    // docs/drag_navigation_rotation_visualization.svg for the image
    // Also read https://en.wikipedia.org/wiki/Spherical_coordinate_system
    // where terms like elevation angle, reference plane etc. are explained

    const rotationCenter = new Object3D ();
    const cameraForRotation = new Object3D ();

    // we want to have both rotation center and camera in
    // the same coordinate system
    rotationCenter.add(cameraForRotation);

    // move coordinate system origin to the location of the rotation center,
    // which is the target (drag point) coordinates
    rotationCenter.position.copy (this.target);

    // (the following line is pan in earth style)
    //rotationCenter.position.add (this._panOffset);

    // since camera is a child of rotationCenter, it's position now resolves to the camera position
    // in other words, the camera "copies" camera position and rotation

    // compute direction vector from the target drag point -> to the camera
    this._tmp_targetToCam.subVectors (this._camera.position, this.target);

    this._tmp_targetToCamNormalized.copy(this._tmp_targetToCam).normalize();

    // remember - the origin is in the rotation center (in the target drag point),
    // so in order to correctly place the camera, we have to assign it
    // this direction vector
    cameraForRotation.position.copy (this._tmp_targetToCam);
    // rotation can be just copied
    cameraForRotation.rotation.copy (this._camera.rotation);

    //////////////////////////////////////////////////////
    // ROTATION COMPUTATION
    //////////////////////////////////////////////////////

    //////////////////////////////////////
    // ROTATION AMOUNT
    //////////////////////////////////////

    const diff = this._mouseDelta.clone().multiplyScalar (delta);
    diff.multiply (this._rotationSpeed);

    //////////////////////////////////////
    // HORIZONTAL ROTATION
    //////////////////////////////////////

    // horizontal rotation is super easy, just rotate the rotation center
    rotationCenter.rotation.y += -diff.x;

    //////////////////////////////////////
    // VERTICAL ROTATION
    //////////////////////////////////////

    // reference plane is the XZ plane, which is why we are zeroing the .y
    // (refer to the SVG image mentioned at the start)

    this._tmp_targetToCamInReferencePlaneNormalized.set
    (
      this._tmp_targetToCam.x,
      0,
      this._tmp_targetToCam.z
    );
    this._tmp_targetToCamInReferencePlaneNormalized.normalize();

    const elevationAngleCos = this._tmp_targetToCamInReferencePlaneNormalized.dot(this._tmp_targetToCamNormalized);

    let elevationAngle = Math.acos (elevationAngleCos);

    // if the camera is below the reference plane,
    // then the angle is actually negative
    if (cameraForRotation.position.y < 0)
    {
      elevationAngle = -elevationAngle;
    }

    let verticalRotationAmount = 0;
    if (diff.y > 0)
    {
      // rotate downwards and apply minAngle limit
      verticalRotationAmount = diff.y - Math.max (0, this.elevationAngleLimit.min - (elevationAngle - diff.y));
    }
    else
    {
      // rotate upwards and apply maxAngle limit
      verticalRotationAmount = diff.y + Math.max (0, (elevationAngle - diff.y) - this.elevationAngleLimit.max);
    }

    //////////////////////////////////////////////////////
    // APPLYING THE ROTATION
    //////////////////////////////////////////////////////

    // compute side vector (also called right vector, or left vector) from
    // the up vector and camera direction
    this._tmp_cameraSideVector.crossVectors (this._cameraUpVector, this._camera.getWorldDirection(new Vector3()));

    // and now finally, rotate by the amount around the side vector, which
    // will produce the desired rotation
    rotationCenter.rotateOnAxis (this._tmp_cameraSideVector, -verticalRotationAmount);

    // compute world coordinates
    rotationCenter.updateMatrixWorld();

    // camera corresponds to the new camera configuration (i.e. now after the
    // rotation has been performed), so copy its world position and rotation
    // into the camera to apply the rotation

    this._camera.position.copy(cameraForRotation.getWorldPosition(new Vector3()));
    this._camera.quaternion.copy(cameraForRotation.getWorldQuaternion(new Quaternion()));
  }

  ////////////////////////////////////////////////////////////
  // DOLLY IMPLEMENTATION
  ////////////////////////////////////////////////////////////

  /**
   * Performs dollying.
   *
   * @private
   */
  _dolly()
  {
    // only if dolly has changed
    if (this._curDollyScale !== 1)
    {
      const camToTargetDistance = this.target.distanceTo (this._camera.position);

      // camera -> target point
      const camToTargetDirection = new Vector3()
        .subVectors(this.target, this._camera.position).normalize();

      // the principle:
      // we'll move the camera either closer or further to the
      // target (drag point) along the camToTargetDirection vector
      // by the _curDollyScale amount (note: the amount is fine-tuned)

      // when dolly scale is > 1, it means we should dolly out, so we make
      // the value negative (see a while below why)
      if (this._curDollyScale >= 1)
      {
        this._curDollyScale *= -1;
      }

      // we forbid dolly if we're dollying in and at the same time,
      // if the amount by which the dolly should advance would exceed distance
      // to the target drag point (since at all times, we want to have the
      // drag point in front of the camera)
      const cannotDolly = (this._curDollyScale >= 0) && (this._curDollyScale >= camToTargetDistance);

      if (!cannotDolly)
      {
        const distanceModifier = camToTargetDistance * this.dragDollyDistanceMultiplicator;

        this._camera.position.add (
          camToTargetDirection.multiplyScalar (
            this._curDollyScale * distanceModifier
          )
        );
      }

    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////////
  // DRAG EVENTS
  ////////////////////////////////////////////////////////////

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
      const wasNewTargetPicked = this._trySetNewDragTarget (this._appControl.mouse);

      if (wasNewTargetPicked || this.useLastTargetWhenNoDragPoint)
      {
        this._rotateOrDragWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.DRAG_START_MOUSE,
          event.clientX, event.clientY);
      }
      // else we don't perform dragging if a new target hasn't been picked and
      // we're not allowed to use the old one
    }
    else if (this._appControl.mouse.isRightButtonDown())
    {
      this._rotateOrDragWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_MOUSE,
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

    event.preventDefault ();

    switch (this._navigationActionType)
    {
      case OrbitNavigation.NavigationActionTypes.DRAG_MOUSE:
      {
        this._rotateOrDragWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.DRAG_MOVE_MOUSE, event.clientX, event.clientY);
      }
      break;

      case OrbitNavigation.NavigationActionTypes.ROTATE_MOUSE:
      {
        this._rotateOrDragWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_MOVE_MOUSE, event.clientX, event.clientY);
      }
        break;

      case OrbitNavigation.NavigationActionTypes.DOLLY_MOUSE:
      {
        this._dollyWithMouse (OrbitNavigation.EventedNavigationActionTypes.DOLLY_MOVE_MOUSE, event.clientX, event.clientY);
      }
        break;
    }
  }

  [EventTypes.onMouseDragEnd] (event)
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


  ////////////////////////////////////////////////////////////
  // TOUCH EVENTS
  ////////////////////////////////////////////////////////////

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
        const wasNewTargetPicked = this._trySetNewDragTarget (this._appControl.touchControl);

        if (wasNewTargetPicked || this.useLastTargetWhenNoDragPoint)
        {
          this._rotateOrDragWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.DRAG_START_TOUCH,
            event.touches[0].pageX, event.touches[0].pageY);
        }
        // else we don't perform dragging if a new target hasn't been picked and
        // we're not allowed to use the old one
      }
        break;

      // 2 fingers are touching the screen
      case 2:
      {
        this._dollyWithTouch (OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_TOUCH,
          event.touches[0].pageX, event.touches[0].pageY,
          event.touches[1].pageX, event.touches[1].pageY,
        );

        // this._dollyWithMouse (OrbitNavigation.EventedNavigationActionTypes.DOLLY_START_MOUSE,
        //   event.clientX, event.clientY);
      }
        break;

      // TODO add some functionality for 3 fingers?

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

    event.preventDefault ();
    event.stopPropagation ();

    switch (this._appControl.touchControl.fingers)
    {
      // 1 finger is touching the screen
      case 1:
      {
        this._rotateOrDragWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.DRAG_MOVE_TOUCH,
          event.touches[0].pageX, event.touches[0].pageY);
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

      // TODO add some functionality for 3 fingers?

      // anything else (including e.g. 10 fingers touching the screen)
      // = we take it as no finger touching the screen
      default:
      {
        this._navigationActionType = OrbitNavigation.NavigationActionTypes.NONE;
      }
        break;
    }
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// NOTES
////////////////////////////////////////////////////////////////////////////////

/////////////////////////////
// ._planeWithTargetPoint
/////////////////////////////

/*
Relation to the math equation for the plane in 3D:
ax + by + cz + d = 0

(a,b,c) is a normal vector of the plane, in this case it's always the
._cameraUpVector, i.e. (0,1,0)

(x,y,z) are coordinates of the drag point

d can be computed from the normal vector and drag point coordinates.
*/

export {DragNavigation};