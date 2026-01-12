import * as THREE from "three";
import {EventTypes} from "../control/EventTypes.js";
import {OrbitNavigation} from "./OrbitNavigation.js";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";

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
  constructor ({masterCamera, applicationWindow, appControl, target, store})
  {
    super ({masterCamera, applicationWindow, appControl, target, store});

    /////////////////////////////////////////////////////////
    // PANNING
    /////////////////////////////////////////////////////////

    /**
     * The amount by which the key pan speed is changed when the user scrolls
     * with the mouse wheel.
     *
     * @type {number}
     */
    this.keyboardPanChangeAmount = 0.1;

    /////////////////////////////////////////////////////////
    // LINKING FLY NAVIGATION SETTINGS
    /////////////////////////////////////////////////////////

    StoreObservation.subscribeProperties (this,
      {
        panSpeedMouse:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.flyNav.panSpeedMouse,
            observedView: ValueVariantTypes.NORMAL,
          },

        panSpeedKeyboard:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.flyNav.panSpeedKeyboard,
            observedView: ValueVariantTypes.NORMAL,
          },

        rotationSpeed:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.flyNav.rotationSpeed,
            observedView: ValueVariantTypes.NORMAL,
          },

        // Note: There's no dollying in fly navigation.
        // We pan forward instead of dolly.
      }
    );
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
    // MOVE FORWARD/BACKWARD
    /////////////////////////////////////////////////

    if (this._appControl.keyboard.isUpArrowPressed() || this._appControl.keyboard.isPressedW() || this._appControl.mouse.isMiddleButtonDown())
    {
      this.panInDirection (OrbitNavigation.Directions.DEPTH, -this.panSpeedKeyboard);
    }

    if (this._appControl.keyboard.isDownArrowPressed() || this._appControl.keyboard.isPressedS() || this._appControl.mouse.isLeftAndRightButtonDown())
    {
      this.panInDirection (OrbitNavigation.Directions.DEPTH, this.panSpeedKeyboard);
    }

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

    if (this._appControl.keyboard.isPageUpPressed() || this._appControl.keyboard.isPressedQ())
    {
      this.panInDirection (OrbitNavigation.Directions.VERTICAL, this.panSpeedKeyboard);
    }

    if (this._appControl.keyboard.isPageDownPressed() || this._appControl.keyboard.isPressedE())
    {
      this.panInDirection (OrbitNavigation.Directions.VERTICAL, -this.panSpeedKeyboard);
    }

  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING, RESETING
  //////////////////////////////////////////////////////////////////////////////

  /**
   *
   * @param delta
   */
  update (delta)
  {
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

    const tmpCamera = new THREE.Object3D ();

    tmpCamera.position.copy (this._camera.position);
    tmpCamera.rotation.copy (this._camera.rotation);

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

    const verticalRotationMatrix = new THREE.Matrix4 ().makeRotationY (this._sphericalDelta.theta);
    const cameraMatrixRotatedVertically = new THREE.Matrix4 ().multiplyMatrices (verticalRotationMatrix, tmpCamera.matrix);

    // apply the vertical rotation
    tmpCamera.setRotationFromMatrix (cameraMatrixRotatedVertically);

    // TODO maybe tmpCamera.updateMatrix () necessary if some other actions would follow

    /////////////////////////////////////////////
    // APPLYING THE CHANGES FROM TEMP TO CAMERA
    /////////////////////////////////////////////

    this._camera.position.copy (tmpCamera.position);
    this._camera.rotation.copy (tmpCamera.rotation);

    ////////////////////////////////////////////////////////////
    // RESET
    ////////////////////////////////////////////////////////////

    this._sphericalDelta.set (0, 0, 0);
    this._curDollyScale = 1;
    this._panOffset.set (0, 0, 0);

    ////////////////////////////////////////////////////////////
    // TARGET GLYPH POSITION UPDATE
    ////////////////////////////////////////////////////////////

    // note: currently we don't update target position, we leave it be
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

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

    if (this._appControl.mouse.isLeftButtonDown()        ||  // enable rotation when left mouse button is pressed (normal behavior)
        this._appControl.mouse.isMiddleButtonDown()      ||  // enable rotation while panning forward
        this._appControl.mouse.isLeftAndRightButtonDown()    // enable rotation while panning backwards
    )
    {
      this._rotateWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.ROTATION_START_MOUSE,
        event.clientX, event.clientY);
    }
    else if (this._appControl.mouse.isRightButtonDown())
    {
      this._panWithMouseOrTouch (OrbitNavigation.EventedNavigationActionTypes.PAN_START_MOUSE,
        event.clientX, event.clientY);
    }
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

    // increase pan speed when wheel is moving forward
    if (this._appControl.mouse.isWheelMovingUp ())
    {
      this._modifyKeyboardPanSpeed (this.keyboardPanChangeAmount);
    }
    // decrease speed if wheel is moving backwards
    else
    {
      this._modifyKeyboardPanSpeed (-this.keyboardPanChangeAmount);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

export {FlyNavigation};