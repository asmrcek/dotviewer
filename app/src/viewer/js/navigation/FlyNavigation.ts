import {Matrix4, Object3D} from "three";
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

    // TODO maybe tmpCamera.updateMatrix () necessary if some other actions would follow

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
