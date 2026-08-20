import {
  Raycaster,
  Vector2,
  Vector3,
  Plane,
  Object3D,
  Quaternion, OrthographicCamera,
} from "three";
import {
  OrbitNavigation
} from "./OrbitNavigation";
import {
  dragNavDollySpeedSelector,
  dragNavPanSpeedKeyboardSelector, dragNavRotationSpeedSelector,
} from "../../../store/selectors";
import {EventInfo} from "../control/EventInfo";
import {MovableInputDevice} from "../control/MovableInputDevice";
import {
  CameraNavigationOpts,
  EventedNavigationActionTypes,
  NavigationActionTypes
} from "./CameraNavigation";

////////////////////////////////////////////////////////////////////////////////

// TODOs:
// TODO Touch control wasn't tested a lot, but the main action - dragging by 1 finger - should somehow work.
// TODO we now support pan in desktop, maybe we can support pan with 3 fingers?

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
 *
 * These controls are supported only for perspective camera, since
 * they don't work as one would expect in orthographic view (they kinda don't
 * make sense in that case).
 *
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
  readonly __name = "DragNavigation";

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
   */
  useLastTargetWhenNoDragPoint = false;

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
   */
  private _dragStart = new Vector2 ();

  /**
   * Mouse (or finger when on mobile) position on the screen when
   * the dragging has ended.
   *
   * Position is in standard document coordinate system (X increases to
   * the right, Y increases to the down), origin is in the top-left corner
   * of the element used for WebGL rendering.
   */
  private _dragEnd = new Vector2 ();

  /**
   * Used when finding plane with picked point (aka drag point, aka rotation
   * center, aka target). See ._findCameraPositionAfterDrag().
   */
  private _raycaster = new Raycaster();

  // TODO Better to retrieve it dynamically? What if camera has a different up vector (unlikely but can happen)?
  /**
   * Standard camera up vector.
   */
  private _cameraUpVector = new Vector3 (0, 1, 0);

  /**
   * Plane which contains the drag point, and whose normal vector is the
   * camera's up vector. Also called the "reference plane".
   *
   * Additional info ->
   *
   * Relation to the math equation for the plane in 3D:
   * ax + by + cz + d = 0
   *
   * (a,b,c) is a normal vector of the plane, in this case it's always the
   * ._cameraUpVector, i.e. (0,1,0)
   *
   * (x,y,z) are coordinates of the drag point
   *
   * d can be computed from the normal vector and drag point coordinates.
   */
  private _planeWithTargetPoint = new Plane();

  /////////////////////////////////////////////////////////
  // ROTATION
  /////////////////////////////////////////////////////////

  /**
   * Limit (interval) of how far it's possible to orbit vertically (up/down).
   * Range is [-PI, PI] (radians).
   *
   * It's very, very similar (we can say identical) to the polar angle and
   * to the ._polarAngleLimit in the OrbitNavigation, but the
   * difference is that elevation angle - which we measure in our rotation
   * algorithm - is measured from the reference plane (._planeWithTargetPoint).
   *
   * @link https://en.wikipedia.org/wiki/Spherical_coordinate_system
   */
  elevationAngleLimit =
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
   */
  private readonly _rotationSpeedBase = new Vector2 (0.3, 0.2);

  /**
   * Factor used to multiply the ._mouseDelta to obtain the amount of rotation
   * that will be performed.
   *
   * Computed as _rotationSpeedBase * linked rotation speed from settings.
   */
  private _rotationSpeed = this._rotationSpeedBase.clone();

  /**
   * The amount of mouse position change between the mouse events.
   * Used to determine to where we should rotate etc.
   */
  private readonly _mouseDelta = new Vector2 ();

  /////////////////////////////////////////////////////////
  // DOLLY
  /////////////////////////////////////////////////////////

  /**
   * Important: Dollying is implemented little differently in Drag Navigation.
   * It's necessary that this value is different from 1 (because .dollySpeed
   * is used for changing the current dolly definition by multiplicating it /in the
   * superclass method/, and having it set to 1 would leave it the same).
   * You should NEVER change this value. The actual dolly speed of
   * Drag Navigation is given by .dragDollyDistanceMultiplicator.
   */
  readonly dollySpeed = 0.99; // note: value > 1 would cause dollying in reverse direction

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
   * .dollySpeed variable, and is also linked to drag navigation dolly speed in
   * store.
   */
  dragDollyDistanceMultiplicator: number;

  /////////////////////////////////////////////////////////
  // TEMP VARIABLES
  /////////////////////////////////////////////////////////

  // Variables used for intermediate results. Mostly instances of
  // three.js' vector definition. We have them as class members to avoid their
  // repeated instantiation each frame.

  ///////////////////////////////
  // TEMP - DRAGGING
  ///////////////////////////////

  private _tmp_newCurrentCameraPosition = new Vector3();

  ///////////////////////////////
  // TEMP - ROTATION
  ///////////////////////////////

  /**
   * Vector from target (rotation center) to the camera.
   */
  private _tmp_targetToCam = new Vector3();

  /**
   * Vector from target (rotation center) to the camera, normalized.
   *
   * @type {Vector3}
   * @private
   */
  private _tmp_targetToCamNormalized = new Vector3();

  /**
   * Vector from target (rotation center) to the camera that lies in the
   * reference plane, normalized.
   *
   * It's the same as ._tmp_targetToCamNormalized, but with .y portion zeroed.
   */
  private _tmp_targetToCamInReferencePlaneNormalized = new Vector3();

  /**
   * AKA right (left) vector.
   */
  private _tmp_cameraSideVector = new Vector3();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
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
    super ({
      masterCamera,
      applicationWindow,
      appControl,
      store,
      uiInterfaceForViewer,
      cameraTarget,
      masterNavigation,
      picking,
    });

    /////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    /////////////////////////////////////////////////////////

    // Note: Mouse pan speed isn't used in drag navigation, because
    // the speed of the drag cannot be modified - it's just how it
    // is implemented: the position depends only on where we drag, i.e.
    // there's no concept of speed.

    this._storeWatcher.watchChange(
      {
        selector: dragNavPanSpeedKeyboardSelector,
        changeCallback: (value) =>
        {
          this.panSpeedKeyboard = value;
        },
        fireOnInit: true,
        propertyName: "dragNavPanSpeedKeyboard",
      });

    this._storeWatcher.watchChange(
      {
        selector: dragNavRotationSpeedSelector,
        changeCallback: (value) =>
        {
          // Important! The rotation is implemented a little differently
          // in drag navigation, so that's why we do this.

          const newRotationSpeed = value;

          this._rotationSpeed.copy (this._rotationSpeedBase).multiplyScalar (newRotationSpeed);
        },
        fireOnInit: true,
        propertyName: "dragNavRotationSpeed",
      });

    this._storeWatcher.watchChange(
      {
        selector: dragNavDollySpeedSelector,
        changeCallback: (value) =>
        {
          // Important! We actually want to link .dollySpeed from
          // definition NOT to .dollySpeed here in instance, but to
          // the .dragDollyDistanceMultiplicator variable
          this.dragDollyDistanceMultiplicator = value;
        },
        fireOnInit: true,
        propertyName: "dragNavDollySpeed",
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING, RESETING
  //////////////////////////////////////////////////////////////////////////////

  update (delta: number)
  {
    /////////////////////////////////////////////
    // KEYBOARD PANNING
    /////////////////////////////////////////////

    // use panning in Orbit style
    this._handlePanFromKeyboard (delta);

    this._masterCamera.getCameraThree().position.add (this._panOffset);

    /////////////////////////////////////////////
    // VIEW CHANGE
    /////////////////////////////////////////////

    switch (this._navigationActionType)
    {
      case NavigationActionTypes.DRAG_MOUSE:
      {
        this._drag (this._appControl.mouse);
      }
      break;

      case NavigationActionTypes.DRAG_TOUCH:
      {
        this._drag (this._appControl.touchControl);
      }
        break;

      case NavigationActionTypes.ROTATE_MOUSE:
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
   * @param   actionType      type of the performed action
   * @param   mouseOrTouchX   mouse (or finger) X position on the screen, was grabbed from the event object (i.e. event.clientX)
   * @param   mouseOrTouchY   mouse (or finger) Y position on the screen, was grabbed from the event object (i.e. event.clientY)
   */
  private _rotateOrDragWithMouseOrTouch (actionType: EventedNavigationActionTypes, mouseOrTouchX: number, mouseOrTouchY: number)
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
    // SETTINGS MANIPULATION STATES
    ////////////////////////////////////////////

    // Note that we only set states on _START_ action definition

    switch (actionType)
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

      case EventedNavigationActionTypes.DRAG_START_MOUSE:
      {
        this._navigationActionType = NavigationActionTypes.DRAG_MOUSE;
      }
        break;

      case EventedNavigationActionTypes.DRAG_START_TOUCH:
      {
        this._navigationActionType = NavigationActionTypes.DRAG_TOUCH;
      }
        break;
    }

    ////////////////////////////////////////////
    // PERFORMING THE ACTIONS
    ////////////////////////////////////////////

    switch (actionType)
    {
      case EventedNavigationActionTypes.DRAG_START_MOUSE:
      case EventedNavigationActionTypes.DRAG_START_TOUCH:
      // (note: no rotation with touch)
      case EventedNavigationActionTypes.ROTATION_START_MOUSE:
      {
        const renderDomElementBounds = this._getRendererElementBounds();

        this._dragStart.set (
          mouseOrTouchX - renderDomElementBounds.left,
          mouseOrTouchY - renderDomElementBounds.top
        );

        this._dragEnd.copy (this._dragStart);
      }
        break;

      case EventedNavigationActionTypes.DRAG_MOVE_MOUSE:
      case EventedNavigationActionTypes.DRAG_MOVE_TOUCH:
      // (note: no rotation with touch)
      case EventedNavigationActionTypes.ROTATION_MOVE_MOUSE:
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
   */
  private _drag (inputDevice: MovableInputDevice)
  {
    // Don't allow dragging if camera is orthographic. It just doesn't work
    // as one would expect.
    if (this._masterCamera.getCameraThree() instanceof OrthographicCamera)
    {
      console.warn("Dragging in drag navigation isn't supported for ortho camera.");
      return;
    }

    const curCameraPosition = this._findCameraPositionAfterDrag (inputDevice);

    if (curCameraPosition)
    {
      this._masterCamera.getCameraThree().position.copy (curCameraPosition);
    }
  }

  /**
   * This is actually the implementation of the main action of this
   * navigation type, i.e. dragging. We try to find a new position for the
   * camera depending on its distance to the plane with the target.
   *
   * @returns   new camera position, or NULL if the user has tried to drag to a point which is outside of the point cloud
   */
  private _findCameraPositionAfterDrag (inputDevice: MovableInputDevice): Vector3 | null
  {
    this._planeWithTargetPoint.setFromNormalAndCoplanarPoint
    (
      this._cameraUpVector,
      this._cameraTarget.getTargetReadonly()
    );

    // set ray origin to the camera position, and its direction such it
    // is directed towards the 3D point obtained by the unprojection
    // of the current mouse coordinates
    this._raycaster.setFromCamera (inputDevice.positionGlNdcCoord, this._masterCamera.getCameraThree());

    // note: this is the distance from the ray origin (i.e. camera position)
    // to the intersection point of ray and plane
    const distanceToPlane = this._raycaster.ray.distanceToPlane (this._planeWithTargetPoint);

    // the ray intersects the plane
    // (or in other words - drag point is visible from the camera ???)
    if (distanceToPlane > 0)
    {
      this._tmp_newCurrentCameraPosition.subVectors
      (
        this._cameraTarget.getTargetReadonly(),
        this._raycaster.ray.direction.clone().multiplyScalar(distanceToPlane)
      );

      // Note: When changing from Drag to Orbit navigation, the view will "jump".
      // That's because in Drag navigation, the target doesn't need to be
      // at the center of the screen and usually isn't; however,
      // in Orbit navigation, it is at the center, so when the view changes from
      // Drag to Orbit, the view is automatically changed so the target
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
   * @returns TRUE if a new target has been picked from the point cloud, FALSE if the if the drag target (point under the mouse) is outside of the point cloud
   */
  private _trySetNewDragTarget (inputDevice: MovableInputDevice)
  {
    const pickedPoint = this._picking.pickPointUnderCoordinates (inputDevice.getPointPickingCoordinates());

    if (pickedPoint)
    {
      this._cameraTarget.updateTargetPosition (pickedPoint.position);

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
   * @param   delta   time elapsed since the last call to the .update()
   */
  private _rotate (delta: number)
  {
    const camera = this._masterCamera.getCameraThree();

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
    rotationCenter.position.copy (this._cameraTarget.getTargetReadonly());

    // (the following line is pan in earth style)
    //rotationCenter.position.add (this._panOffset);

    // since camera is a child of rotationCenter, it's position now resolves to the camera position
    // in other words, the camera "copies" camera position and rotation

    // compute direction vector from the target drag point -> to the camera
    this._tmp_targetToCam.subVectors (camera.position, this._cameraTarget.getTargetReadonly());

    this._tmp_targetToCamNormalized.copy(this._tmp_targetToCam).normalize();

    // remember - the origin is in the rotation center (in the target drag point),
    // so in order to correctly place the camera, we have to assign it
    // this direction vector
    cameraForRotation.position.copy (this._tmp_targetToCam);
    // rotation can be just copied
    cameraForRotation.rotation.copy (camera.rotation);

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
    this._tmp_cameraSideVector.crossVectors (this._cameraUpVector, camera.getWorldDirection(new Vector3()));

    // and now finally, rotate by the amount around the side vector, which
    // will produce the desired rotation
    rotationCenter.rotateOnAxis (this._tmp_cameraSideVector, -verticalRotationAmount);

    // compute world coordinates
    rotationCenter.updateMatrixWorld(false);

    // camera corresponds to the new camera configuration (i.e. now after the
    // rotation has been performed), so copy its world position and rotation
    // into the camera to apply the rotation

    camera.position.copy(cameraForRotation.getWorldPosition(new Vector3()));
    camera.quaternion.copy(cameraForRotation.getWorldQuaternion(new Quaternion()));
  }

  ////////////////////////////////////////////////////////////
  // DOLLY IMPLEMENTATION
  ////////////////////////////////////////////////////////////

  /**
   * Performs dollying.
   */
  private _dolly()
  {
    const camera = this._masterCamera.getCameraThree();

    // only if dolly has changed
    if (this._curDollyScale !== 1)
    {
      const camToTargetDistance = this._cameraTarget.getTargetReadonly().distanceTo (camera.position);

      // camera -> target point
      const camToTargetDirection = new Vector3()
        .subVectors(this._cameraTarget.getTargetReadonly(), camera.position).normalize();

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

        camera.position.add (
          camToTargetDirection.multiplyScalar (
            this._curDollyScale * distanceModifier
          )
        );

        // TODO Not exactly right.
        if (camera instanceof OrthographicCamera)
        {
          camera.zoom *=  1 / Math.abs (this._curDollyScale);
          camera.zoom = Math.max( 0.01, Math.min( this.maxDollyDistanceOrtho, camera.zoom ) );
        }
      }

    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////////
  // DRAG EVENTS
  ////////////////////////////////////////////////////////////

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
      const wasNewTargetPicked = this._trySetNewDragTarget (this._appControl.mouse);

      if (wasNewTargetPicked || this.useLastTargetWhenNoDragPoint)
      {
        this._rotateOrDragWithMouseOrTouch (EventedNavigationActionTypes.DRAG_START_MOUSE,
          mouseEvent.clientX, mouseEvent.clientY);
      }
      // else we don't perform dragging if a new target hasn't been picked and
      // we're not allowed to use the old one
    }
    else if (this._appControl.mouse.isRightButtonDown())
    {
      this._rotateOrDragWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_START_MOUSE,
        mouseEvent.clientX, mouseEvent.clientY);
    }
    else if (this._appControl.mouse.isMiddleButtonDown())
    {
      this._dollyWithMouse (EventedNavigationActionTypes.DOLLY_START_MOUSE,
        mouseEvent.clientX, mouseEvent.clientY);
    }
  }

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
      case NavigationActionTypes.DRAG_MOUSE:
      {
        this._rotateOrDragWithMouseOrTouch (EventedNavigationActionTypes.DRAG_MOVE_MOUSE, mouseEvent.clientX, mouseEvent.clientY);
      }
      break;

      case NavigationActionTypes.ROTATE_MOUSE:
      {
        this._rotateOrDragWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_MOVE_MOUSE, mouseEvent.clientX, mouseEvent.clientY);
      }
        break;

      case NavigationActionTypes.DOLLY_MOUSE:
      {
        this._dollyWithMouse (EventedNavigationActionTypes.DOLLY_MOVE_MOUSE, mouseEvent.clientX, mouseEvent.clientY);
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
  }


  ////////////////////////////////////////////////////////////
  // TOUCH EVENTS
  ////////////////////////////////////////////////////////////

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
        const wasNewTargetPicked = this._trySetNewDragTarget (this._appControl.touchControl);

        if (wasNewTargetPicked || this.useLastTargetWhenNoDragPoint)
        {
          this._rotateOrDragWithMouseOrTouch (EventedNavigationActionTypes.DRAG_START_TOUCH,
            touchEvent.touches[0].pageX, touchEvent.touches[0].pageY);
        }
        // else we don't perform dragging if a new target hasn't been picked and
        // we're not allowed to use the old one
      }
        break;

      // 2 fingers are touching the screen
      case 2:
      {
        this._dollyWithTouch (EventedNavigationActionTypes.DOLLY_START_TOUCH,
          touchEvent.touches[0].pageX, touchEvent.touches[0].pageY,
          touchEvent.touches[1].pageX, touchEvent.touches[1].pageY,
        );

        // this._dollyWithMouse (EventedNavigationActionTypes.DOLLY_START_MOUSE,
        //   event.clientX, event.clientY);
      }
        break;

      // TODO add some functionality for 3 fingers?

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

    touchEvent.preventDefault ();
    touchEvent.stopPropagation ();

    switch (this._appControl.touchControl.fingers)
    {
      // 1 finger is touching the screen
      case 1:
      {
        this._rotateOrDragWithMouseOrTouch (EventedNavigationActionTypes.DRAG_MOVE_TOUCH,
          touchEvent.touches[0].pageX, touchEvent.touches[0].pageY);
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

      // TODO add some functionality for 3 fingers?

      // anything else (including e.g. 10 fingers touching the screen)
      // = we take it as no finger touching the screen
      default:
      {
        this._navigationActionType = NavigationActionTypes.NONE;
      }
        break;
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {DragNavigation};
