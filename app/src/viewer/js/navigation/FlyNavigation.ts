import {Matrix4, Object3D, OrthographicCamera, Vector3} from "three";
import {
  OrbitNavigation
} from "./OrbitNavigation";
import {
  dragNavPanSpeedKeyboardSelector, flyNavPanSpeedKeyboardSelector,
  flyNavPanSpeedMouseSelector, flyNavRotationSpeedSelector
} from "../../../store/selectors";
import {EventInfo} from "../control/EventInfo";
import {
  CameraNavigationOpts,
  Directions,
  EventedNavigationActionTypes
} from "./CameraNavigation";

////////////////////////////////////////////////////////////////////////////////

// TODOs:
// TODO Virtual keyboard is not implemented yet

////////////////////////////////////////////////////////////////////////////////

/**
 * Fly navigation, also called first person, like in some 3D action
 * game (Quake, Doom, ...). OK on desktop where mouse and keyboard
 * are used. More problematic on mobiles - we have to use a Virtual (on-screen)
 * keys for arrows.
 *
 * On desktop, it can be fully controlled via mouse. I recommend pressing the middle
 * mouse button to move forward or left+right buttons to move backwards; while moving
 * in this way, it's also possible to rotate the view by dragging the mouse around.
 * 
 * **When these controls are used and the scene is rendered by the orthographic
 * camera, and later we switch to perspective camera, the view may not be preserved 
 * exactly, but approximately**. Most of the time it's okay, but could be a bit off
 * in cases when the center of the view is far from the camera target (note that 
 * target is not normally used in fly controls, but it is used in 
 * the approximation) and/or we have changed the speed of moving significantly.
 *
 * --- Desktop ---
 * (Action : Control)
 * Rotate (mouse look): drag with LMB, mouse move while depth panning (moving forward/backward)
 * Pan (horizontal, vertical AKA move left/right, up/down): drag with RMB
 * Pan (horizontal AKA move left/right): left and right keyboard arrow, A and D
 * Pan (depth AKA move forward/backward): up and down keyboard arrow, W and S
 * Pan (depth forward AKA move forward): press MMB
 * Pan (depth backward AKA move backward): press LMB+RMB at once
 * Pan (vertical AKA move up/down): PageUp and PageDown keys, Q and E
 *
 * Dolly: no dolly concept here, but we can go nearer, i.e. Pan depth
 * Change speed: scroll with MMB
 *
 * (Control : Action)
 * - Drag mouse LMB to change direction (mouse look).
 * - Drag mouse RMB to pan.
 * - Press mouse MMB to move forward. While doing it's, it's possible to
 *   move mouse to  change direction (i.e. it's NOT necessary to press LMB now to mouse look)
 * - Scroll mouse wheel to increase/decrease the speed of the move.
 * - Press left/right arrow keys to strafe,
 *   up/down arrow keys to move forward/backwards,
 *   PageUp/PageDown keys to move vertically up/down
 *
 * --- Mobile ---
 * (Action : Control)
 * Rotate (mouse look): touch and swipe (1 finger)
 * Pan (horizontal): left and right Virtual keyboard arrow
 * Pan (depth AKA move forward/backward): up and down Virtual keyboard arrow
 * Change speed: touch and swipe (2 fingers)
 */
class FlyNavigation extends OrbitNavigation
{
  readonly __name = "FlyNavigation";

  /////////////////////////////////////////////////////////
  // PANNING
  /////////////////////////////////////////////////////////

  /**
   * The amount by which the key pan speed is changed when the user scrolls
   * with the mouse wheel.
   */
  private readonly _keyboardPanChangeAmount = 0.1;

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

    this._storeWatcher.watchChange(
      {
        selector: flyNavPanSpeedMouseSelector,
        changeCallback: (value) =>
        {
          this.panSpeedMouse = value;
        },
        fireOnInit: true,
        propertyName: "flyNavPanSpeedMouse",
      });

    this._storeWatcher.watchChange(
      {
        selector: flyNavPanSpeedKeyboardSelector,
        changeCallback: (value) =>
        {
          this.panSpeedKeyboard = value;
        },
        fireOnInit: true,
        propertyName: "flyNavPanSpeedKeyboard",
      });

    this._storeWatcher.watchChange(
      {
        selector: flyNavRotationSpeedSelector,
        changeCallback: (value) =>
        {
          this.rotationSpeed = value;
        },
        fireOnInit: true,
        propertyName: "flyNavRotationSpeed",
      });

    // Note: There's no dollying in fly navigation.
    // We pan forward instead of dolly.
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Performs panning by keyboard keys, if allowed. In the special case of the
   * fly navigation, the method also actually check for the mouse button presses
   * as well, despite its name. We could separate the mouse button presses
   * into the event handlers (onMouseClick, onMouserMiddleClick, ...) and it
   * would work just the same, but it's neater this way.
   */
  _handlePanFromKeyboard (delta: number)
  {
    /////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////

    if (!this.canReceiveEvents || !this.enableKeyboardControl || !this.enablePan)
    {
      return;
    }

    /////////////////////////////////////////////////
    // MOVE FORWARD/BACKWARD
    /////////////////////////////////////////////////

    if (this._appControl.keyboard.isUpArrowPressed() || this._appControl.keyboard.isPressedW() || this._appControl.mouse.isMiddleButtonDown())
    {
      this.panInDirection (Directions.DEPTH, -this.panSpeedKeyboard);
    }

    if (this._appControl.keyboard.isDownArrowPressed() || this._appControl.keyboard.isPressedS() || this._appControl.mouse.isLeftAndRightButtonDown())
    {
      this.panInDirection (Directions.DEPTH, this.panSpeedKeyboard);
    }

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

    if (this._appControl.keyboard.isPageUpPressed() || this._appControl.keyboard.isPressedQ())
    {
      this.panInDirection (Directions.VERTICAL, this.panSpeedKeyboard);
    }

    if (this._appControl.keyboard.isPageDownPressed() || this._appControl.keyboard.isPressedE())
    {
      this.panInDirection (Directions.VERTICAL, -this.panSpeedKeyboard);
    }

  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING, RESETING
  //////////////////////////////////////////////////////////////////////////////

  update (delta: number)
  {
    const camera = this._masterCamera.getCameraThree();

    ////////////////////////////////////////////////////////////
    // KEYBOARD PANNING
    ////////////////////////////////////////////////////////////

    this._handlePanFromKeyboard (delta);

    ////////////////////////////////////////////////////////////
    // COMPUTING VIEW CHANGE
    ////////////////////////////////////////////////////////////

    /////////////////////////////////////////////
    // TEMPORARY CAMERA INIT
    /////////////////////////////////////////////

    const tmpCamera = new Object3D ();

    tmpCamera.position.copy (camera.position);
    tmpCamera.rotation.copy (camera.rotation);

    /////////////////////////////////////////////
    // PAN
    /////////////////////////////////////////////

    // apply pan
    tmpCamera.position.add (this._panOffset);

    /////////////////////////////////////////////
    // HORIZONTAL ROTATION
    /////////////////////////////////////////////

    // horizontal rotation is super-easy
    // (well, it actually rotates the view vertically :)
    tmpCamera.rotation.x += this._sphericalDelta.phi;

    tmpCamera.updateMatrix ();

    //////////////////////////////////////
    // VERTICAL ROTATION
    //////////////////////////////////////

    const verticalRotationMatrix = new Matrix4 ().makeRotationY (this._sphericalDelta.theta);
    const cameraMatrixRotatedVertically = new Matrix4 ().multiplyMatrices (verticalRotationMatrix, tmpCamera.matrix);

    // apply the vertical rotation
    tmpCamera.setRotationFromMatrix (cameraMatrixRotatedVertically);

    // TODO maybe `tmpCamera.updateMatrix()` necessary if some other actions 
    //  involving matrices would follow

    ////////////////////////////////////////////////
    // ENCODING ZOOM INTO POSITION OF ORTHO CAMERA
    ////////////////////////////////////////////////

    if ((camera instanceof OrthographicCamera) && (this._curDollyScale !== 1))
    {
      this.encodeZoomIntoPositionOfTmpCamera(tmpCamera);
    }

    /////////////////////////////////////////////
    // APPLYING THE CHANGES FROM TEMP TO CAMERA
    /////////////////////////////////////////////

    camera.position.copy (tmpCamera.position);
    camera.rotation.copy (tmpCamera.rotation);

    ////////////////////////////////////////////////////////////
    // RESET
    ////////////////////////////////////////////////////////////

    this._sphericalDelta.set (0, 0, 0);
    this._curDollyScale = 1;
    this._panOffset.set (0, 0, 0);
  }

  /**
   * When using ortho camera, we need to "encode" zoom into the camera's
   * position so that when we later switch to perspective camera again,
   * the same view onto the scene is preserved.
   * 
   * **Should be called only when the current camera is orthographic.**
   * 
   * Long version:
   * 
   * In Orbit controls (which is, by the way, superclass of these controls),
   * encoding of zoom happens kinda automatically for both camera types
   * because controls computation use `_curDollyScale`, which represents
   * the zoom in the conceptual sense - ortho camera has also `zoom` property
   * which is affected by the `_curDollyScale` (actually by delta changes,
   * but that doesn't matter), however note that we're not talking about
   * that `zoom` now.
   *
   * In Fly controls (this controls), for perspective camera, zoom is encoded
   * into position change (pan offset) and that's enough - to perform zoom in
   * perspective, we can just move the camera closer/further (while taking into
   * the account the camera's rotation, of course).
   *
   * However, in orthographic projection, moving camera closes/further
   * does not produce zoom effect (that's just how it works). So in Fly controls,
   * when we pan in depth (aka zooming; i.e. by pressing the forward arrow on
   * a keyboard) while using orthographic camera, we don't pan, but instead
   * dolly (see `CameraNavigation.panInDirection`, which handles
   * the panning in depth - which actually in practice happens only in
   * FlyNavigation). This produces the desired zoom effect in orthographic camera,
   * so everything looks as it should.
   *
   * Unfortunately, since we don't pan for zoom, but instead perform a dolly,
   * this means that we don't have a zoom info encoded into a position. But
   * we need it there so that when we later switch to perspective camera,
   * the same view onto the scene is preserved.
   *
   * The code in this method attempts to encode zoom into the position.
   *
   * Unfortunately, `_curDollyScale` is unitless and we need something to
   * "use it against" to produce usable world unit length. In OrbitNavigation,
   * we can use the camera target (its distance to the camera), but that
   * concept is not directly transferable to FlyNavigation, since the camera
   * is not focused on a specific 3D point (like camera target in OrbitNavigation),
   * but just looks in whatever direction/orientation it wants.
   *
   * The solution is approximate. We still use the camera target's distance to
   * the camera - or more precisely, it's "depth" (along the camera's forward
   * vector). Like we mentioned, `_curDollyScale` is unitless and we need
   * something to "use it against" to produce usable world unit length.
   *
   * So, in our solution, we perform a manual dolly (note that we don't call
   * any of our available methods dealing with dolly - we must not do that,
   * because this dolly must affect only position, we're doing that only so that
   * camera position is affected). The dolly is performed simply by taking
   * the camera's position and adding the camera's forward vector scaled
   * by an approximate factor. The factor involves the `_curDollyScale`
   * multiplied by the "depth" which produces usable world unit length.
   * This effectively moves the camera a bit closer/further along its forward
   * vector.
   * 
   * @param tmpCamera `Object3D` initialized from the camera rendering the scene; used as a "temporary" camera used for computations (note that it should already have pan, horizontal rotation and vertical rotation applied); modified by the method in-place
   * @private
   */
  private encodeZoomIntoPositionOfTmpCamera(tmpCamera: Object3D)
  {
    // We have to negate because `getWorldDirection` on temporary camera (which
    // is actually NOT a camera, but Object3D) gives us direction
    // along +Z, but forward camera direction is -Z.
    // An alternative would be something like
    // `new Vector3(0, 0, -1).applyEuler(tmpCamera.rotation).normalize()`,
    // but this is clearer.
    const forward = tmpCamera.getWorldDirection(new Vector3()).negate();

    const target = this._cameraTarget.getTargetReadonly();

    // Dot product here performs a scalar projection. If the camera is looking
    // directly at the camera target (like it does in e.g. OrbitNavigation),
    // the result is equal to the camera target's distance to the camera.
    //
    // But FlyNavigation generally don't look directly at the camera target.
    // We want the information "how far in front of the camera the target is",
    // not "how far away the target is", because the zoom "equivalence" we're
    // trying to achieve is about depth along view direction.
    let depth = forward.dot(target.clone().sub(tmpCamera.position));

    // for degenerate/weird cases, just use the regular distance from target
    // to camera
    if (depth <= this._EPS)
    {
      const cameraToTargetDist = tmpCamera.position.distanceTo(target);

      depth = cameraToTargetDist;
    }

    depth = Math.max(this._EPS, depth);

    // We need to "flip" the `this._curDollyScale` since value e.g. like `0.95`
    // should produce small change.
    // To convert (the flipped) dolly scale into usable real world length, we
    // multiply by the `depth`.
    const approximateScaleFactor = depth * (1 - this._curDollyScale);

    // move the camera a bit along its forward vector - this is our desired
    // manual dolly
    tmpCamera.position.addScaledVector(forward, approximateScaleFactor);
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

    if (this._appControl.mouse.isLeftButtonDown()        ||  // enable rotation when left mouse button is pressed (normal behavior)
        this._appControl.mouse.isMiddleButtonDown()      ||  // enable rotation while panning forward
        this._appControl.mouse.isLeftAndRightButtonDown()    // enable rotation while panning backwards
    )
    {
      this._rotateWithMouseOrTouch (EventedNavigationActionTypes.ROTATION_START_MOUSE,
        mouseEvent.clientX, mouseEvent.clientY);
    }
    else if (this._appControl.mouse.isRightButtonDown())
    {
      this._panWithMouseOrTouch (EventedNavigationActionTypes.PAN_START_MOUSE,
        mouseEvent.clientX, mouseEvent.clientY);
    }
  }

  ////////////////////////////////////////////////////////
  // WHEEL EVENTS
  ////////////////////////////////////////////////////////

  onMouseWheel (event: EventInfo)
  {
    ///////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////

    if (!this.canReceiveEvents)
    {
      return;
    }

    // increase pan speed when wheel is moving forward
    if (this._appControl.mouse.isWheelMovingUp ())
    {
      this._modifyKeyboardPanSpeed (this._keyboardPanChangeAmount);
    }
    // decrease speed if wheel is moving backwards
    else
    {
      this._modifyKeyboardPanSpeed (-this._keyboardPanChangeAmount);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {FlyNavigation};
