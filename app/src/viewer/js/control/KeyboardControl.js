import {InputDevice} from "./InputDevice.js";
import {EventTypes} from "./EventTypes.js";
import {KeyEvent} from "./KeyEvent.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents keyboard. It contains no special functionality, just maintains
 * state of keys (pressed / not pressed) and methods for querying it.
 *
 * @extends {InputDevice}
 */
class KeyboardControl extends InputDevice
{
  constructor ({applicationWindow, picking, masterCamera, appControl, htmlElementForNativeEventsRegistration})
  {
    super (...arguments,
      new Map
      ([
          [EventTypes.onKeyDown, "keydown"],
          [EventTypes.onKeyUp, "keyup"],
        ],
      )
    );

    ///////////////////////////////////////////////////////////////////
    // KEYBOARD STATE
    ///////////////////////////////////////////////////////////////////

    /**
     * It's a dictionary where keys are ASCII keycodes and values hold state
     * of that keys (pressed = TRUE, not pressed = FALSE).
     *
     * Usually accessed like:
     * ._keyState[KeyEvent.DOM_VK_A], ._keyState[KeyEvent.DOM_VK_HOME] etc.
     *
     * @type {Object.<number,boolean>}
     * @private
     */
    this._keyState = [];

    // init all key states to false
    // (222 seems to be the highest ASCII keycode available on a keyboard)
    this._keyState.length = 222;
    this._keyState.fill (false);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Sets state of the given key.
   *
   * @param   {number}  keyCode   ASCII code of the key
   * @param   {boolean} state     TRUE if the key shall be marked as pressed, FALSE if it should be marked as not pressed
   * @private
   */
  _setKeyState (keyCode, state)
  {
    this._keyState[keyCode] = state;
  }

  /**
   * Marks the given key as pressed.
   *
   * @param   {number}  keyCode   ASCII code of the key
   */
  markKeyAsPressed (keyCode)
  {
    this._setKeyState (keyCode, true);
  }

  /**
   * Marks the given key as not pressed.
   *
   * @param   {number}  keyCode   ASCII code of the key
   */
  markKeyAsNotPressed (keyCode)
  {
    this._setKeyState (keyCode, false);
  }

  ////////////////////////////////////////////////////////////////////////////////
  // KEY STATE GETTERS
  ////////////////////////////////////////////////////////////////////////////////

  /**
   * General method for finding out whether a given key is pressed.
   *
   * @param   {number}  keyCode   ASCII code of the key
   * @returns {boolean}           TRUE if the key is pressed, FALSE if not
   */
  isKeyPressed (keyCode)
  {
    return this._keyState[keyCode];
  }

  /**
   * @returns {boolean}
   */
  isUpArrowPressed()
  {
    return this._keyState[KeyEvent.DOM_VK_UP];
  }

  /**
   * @returns {boolean}
   */
  isDownArrowPressed()
  {
    return this._keyState[KeyEvent.DOM_VK_DOWN];
  }

  /**
   * @returns {boolean}
   */
  isLeftArrowPressed()
  {
    return this._keyState[KeyEvent.DOM_VK_LEFT];
  }

  /**
   * @returns {boolean}
   */
  isRightArrowPressed()
  {
    return this._keyState[KeyEvent.DOM_VK_RIGHT];
  }

  /**
   * @returns {boolean}
   */
  isPageDownPressed()
  {
    return this._keyState[KeyEvent.DOM_VK_PAGE_DOWN];
  }

  /**
   * @returns {boolean}
   */
  isPageUpPressed()
  {
    return this._keyState[KeyEvent.DOM_VK_PAGE_UP];
  }

  /**
   * @returns {boolean}
   */
  isPressedW()
  {
    return this._keyState[KeyEvent.DOM_VK_W];
  }

  /**
   * @returns {boolean}
   */
  isPressedS()
  {
    return this._keyState[KeyEvent.DOM_VK_S];
  }

  /**
   * @returns {boolean}
   */
  isPressedA()
  {
    return this._keyState[KeyEvent.DOM_VK_A];
  }

  /**
   * @returns {boolean}
   */
  isPressedD()
  {
    return this._keyState[KeyEvent.DOM_VK_D];
  }

  /**
   * @returns {boolean}
   */
  isPressedQ()
  {
    return this._keyState[KeyEvent.DOM_VK_Q];
  }

  /**
   * @returns {boolean}
   */
  isPressedE()
  {
    return this._keyState[KeyEvent.DOM_VK_E];
  }

  /**
   * @returns {boolean}
   */
  isBackspacePressed()
  {
    return this._keyState[KeyEvent.DOM_VK_BACK_SPACE];
  }

  ////////////////////////////////////////////////////////////////////
  // KEYBOARD EVENTS
  ////////////////////////////////////////////////////////////////////

  /**
   * Method called when key on the physical or virtual keyboard is pressed down.
   * By virtual keyboard, we mean e.g. UI buttons with arrow images at which
   * can user click.
   *
   * Note that if the event comes from a physical keyboard, it's fired
   * repeatedly, e.g. each 300ms or so, when the key is being pressed.
   *
   * .onKeyDown ({keyCode: 27})
   *
   * @param   {!Event|Object}   event   either source event, or artificial object with .keyCode property that defines which key "was" (should be) pressed
   */
  [EventTypes.onKeyDown] (event)
  {
    ///////////////////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////////////////

    if (!event || (typeof event.keyCode === "undefined"))
    {
      console.error(`No event object passed to the on key down event, 
      or it didn't contain key code for pressed key. Event object: `, event);

      return;
    }

    ///////////////////////////////////////////////////////////
    // PREVENT DEFAULTS
    ///////////////////////////////////////////////////////////

    if (event.target !== document.body)
    {
      console.log("eating key event, not on body");
      return;
    }

    switch (event.keyCode)
    {
      case KeyEvent.DOM_VK_BACK_SPACE:
      {
        event.preventDefault ();
      }
        break;

      // note: it seems that .preventDefault() isn't working on ALT key
      // (at least on Firefox)
    }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onKeyDown, event];

    ////////////////////////////////////////////////////////////
    // PRESSED KEY HANDLING
    ////////////////////////////////////////////////////////////

    const keyCode = event.keyCode;

    // if the flag for the key which was just pressed down is false,
    // it means this is the first keyDown event with this key pressed
    if (!this.isKeyPressed(keyCode))
    {
      this[EventTypes.onKeyDownOnce] (event);
    }

    this.markKeyAsPressed (keyCode);

    // Note: in these event handlers, just query which keys are pressed
    // using keyboard.isKeyPressed()

    //////////////////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    //////////////////////////////////////////////////////////////////////

    if (!this._appControl.cameraLocked)
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    //////////////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF SELECTED OBJECT (= DRAGGED/LAST CLICKED)
    //////////////////////////////////////////////////////////////////////

    // (currently not implemented)
    this.fireEvent (this._appControl.selectedObject, ...eventCallParams);

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    this.fireEvent (
      this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
      ...eventCallParams
    );
  }

  /**
   * Method called when key on the physical or virtual keyboard is pressed down.
   * The reason why this event exists is that onKeyDown event fires each 300ms
   * or so, repeatedly, and in some cases, we cannot implement the behavior
   * we want using the onKeyDown and onKeyUp combination. The prime example of
   * this is forcing camera to orbit (camera forced to orbit when CTRL is
   * pressed, force orbit stops when CTRL is released).
   *
   * @param   {!Event|Object}   event   either source event, or artificial object with .keyCode property that defines which key "was" (should be) pressed
   */
  [EventTypes.onKeyDownOnce] (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.keyboard.active)
    // {
    //   return;
    // }

    ///////////////////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////////////////

    if (!event || (typeof event.keyCode === "undefined"))
    {
      console.error(`No event object passed to the on key down event, 
      or it didn't contain key code for pressed key. Event object: `, event);

      return;
    }

    ///////////////////////////////////////////////////////////
    // PRESSED KEY HANDLING
    ///////////////////////////////////////////////////////////

    const keyCode = event.keyCode;

    switch (keyCode)
    {
      // note: currently assuming that pressing CTRL will suppress events to
      // everything
      case KeyEvent.DOM_VK_CONTROL:
      {
        this._appControl.forceCameraControl();
      }
        break;
    }
  }

  /**
   * Method called when key on the physical or virtual keyboard is released.
   * Similar to .onKeyDown(), so see its description for further info.
   *
   * @param   {!Event|Object}   event   either source event, or artificial object with .keyCode property that defines which key "was" (should be) released
   */
  [EventTypes.onKeyUp] (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.keyboard.active)
    // {
    //   return;
    // }

    ///////////////////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////////////////

    if (!event || (typeof event.keyCode === "undefined"))
    {
      console.error(`No event object passed to the on key down event, 
      or it didn't contain key code for pressed key. Event object: `, event);

      return;
    }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onKeyUp, event];

    //////////////////////////////////////////////////////////////////////
    // GLOBAL KEY EVENT HANDLER
    //////////////////////////////////////////////////////////////////////

    const releasedKeyCode = event.keyCode;

    this.markKeyAsNotPressed (releasedKeyCode);

    // Note: in these event handlers, query releasedKeyCode,
    // NOT .isKeyPressed() since that won't tell you which key was just
    // released (pressed) now

    let allowKeyPropagation = true;

    switch (releasedKeyCode)
    {
      case KeyEvent.DOM_VK_CONTROL:
      {
        this._appControl.stopForcingCameraControl();

        allowKeyPropagation = false;
      }
        break;

      case KeyEvent.DOM_VK_ESCAPE:
      {
        // abort dragging on ESC
        if (this._appControl.mouse.dragging)
        {
          // TODO call through Control.fireEvent
          //this._appControl.mouse[EventTypes.onMouseDragAbort] ();

          this.fireEvent (this._appControl.mouse, EventTypes.onMouseDragAbort, event);

          allowKeyPropagation = false;
        }

        // TODO deprecate?
        // call peaceful exit handler
        //this._appControl[EventTypes.onExit] ();


      }
        break;
    }

    if (allowKeyPropagation)
    {
      //////////////////////////////////////////////////////////////////////
      // CALL CAMERA EVENT HANDLER
      //////////////////////////////////////////////////////////////////////

      if (this._appControl.canCameraReceiveEvents())
      {
        this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
      }

      // TODO not sure about this if
      if (!this._appControl.cameraForcedControl)
      {
        //////////////////////////////////////////////////////////////////////
        // CALLING EVENT HANDLER OF SELECTED OBJECT (= DRAGGED/LAST CLICKED)
        //////////////////////////////////////////////////////////////////////

        // (currently not implemented)
        this.fireEvent (this._appControl.selectedObject, ...eventCallParams);

        ////////////////////////////////////////////////////////
        // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
        ////////////////////////////////////////////////////////

        this.fireEvent (
          this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
          ...eventCallParams
        );
      }
    }
  }

  /////////////////////////////////////////////////////////////////
  // NON-EVENT "EVENTS"
  /////////////////////////////////////////////////////////////////

  /**
   * Checks key states and perform actions. Called in each iteration
   * of the application main loop.
   *
   * The body of this method will probably be empty, since if we need this
   * behavior, we implement it rather in the concrete classes/tools using
   * keyup/keydown, or querying key state in the .update() function of the
   * class/tool. Could be useful for [DEV], though.
   */
  keyboardContinuous ()
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // we must do safety check manually, since this method isn't actually an
    // event
    if (!this.canReceiveEvents)
    {
      return;
    }

    ///////////////////////////////////////////////////////////

    // example:

    // if (this.keyboard.isKeyPressed (KeyEvent.DOM_VK_G))
    // {
    //   // do something
    // }
  }
}

export {KeyboardControl};
