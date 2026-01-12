import {MovableInputDevice} from "./MovableInputDevice.js";
import {EventTypes} from "./EventTypes.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents the mouse. Contains cursor position, current button states
 * (which buttons are pressed), information related to events (which object
 * is currently under the mouse), etc.
 *
 * @extends {MovableInputDevice}
 */
class MouseControl extends MovableInputDevice
{
  // TODO doc
  /**
   * @param {ApplicationWindow} applicationWindow
   */
  constructor ({applicationWindow, picking, masterCamera, appControl, htmlElementForNativeEventsRegistration})
  {
    super (...arguments,
      new Map
      ([
          [EventTypes.onMouseWheel, "wheel"],
          [EventTypes.onMouseDown, "mousedown"],
          [EventTypes.onMouseUp, "mouseup"],
          [EventTypes.onMouseMove, "mousemove"],

          [EventTypes.onMouseOver, null],
          [EventTypes.onMouseOut, null],
          [EventTypes.onMouseDrag, null],
          [EventTypes.onMouseDragStart, null],
          [EventTypes.onMouseDragEnd, null],
          [EventTypes.onMouseDragAbort, null],
          [EventTypes.onMouseClick, null],
          [EventTypes.onMouseRightClick, null],
          [EventTypes.onMouseMiddleClick, null],
        ],
      ));

    ////////////////////////////////////////////////////////////
    // BUTTON STATES
    ////////////////////////////////////////////////////////////

    /**
     * Is the left mouse button pressed?
     *
     * @type {boolean}
     * @private
     */
    this._leftButtonDown  = false;

    /**
     * Is the right mouse button pressed?
     *
     * @type {boolean}
     * @private
     */
    this._rightButtonDown = false;

    /**
     * Is the middle mouse button pressed?
     *
     * @type {boolean}
     * @private
     */
    this._middleButtonDown = false;

    ////////////////////////////////////////////////////////////
    // DRAG
    ////////////////////////////////////////////////////////////

    /**
     * Do we currently drag the mouse?
     *
     * @type {boolean}
     */
    this.dragging = false;

    /**
     * Which object is being dragged by the mouse.
     *
     * @type {*}
     */
    this.draggedObject = null;

    ////////////////////////////////////////////////////////////
    // HOVER
    ////////////////////////////////////////////////////////////

    ////////////////////////////
    // HOVER IN GENERAL
    ////////////////////////////

    /**
     * Object currently under the mouse.
     * These are not points, but rather
     * application objects like measurements nodes, glyphs,
     * limitbox handles etc.
     *
     * @type {Object}
     */
    this.hoverObject = null;

    /**
     * Object which was under the mouse in the last frame.
     *
     * @type {Object}
     */
    this.hoverObjectLast = null;

    ////////////////////////////
    // LEFT MOUSE BUTTON
    ////////////////////////////

    /**
     * Which object was under the mouse when its left button was lastly pressed down.
     * The left button is still pressed down.
     *
     * @type {Object}
     */
    this.hoverObjectAtMouseDown = null;

    /**
     * Which object was under the mouse when its left button was lastly pressed down.
     * The left button is no longer pressed.
     * We use this to remember last clicked element even after the event perishes.
     *
     * @type {Object}
     */
    this.hoverObjectAtMouseDownLast = null;

    ////////////////////////////
    // RIGHT MOUSE BUTTON
    ////////////////////////////

    /**
     * Which object was under the mouse when its right button was lastly pressed down.
     * The right button is still pressed down.
     *
     * @type {Object}
     */
    this.hoverObjectAtMouseRightDown = null;

    /**
     * Which object was under the mouse when its right button was lastly pressed down.
     * The right button is no longer pressed.
     * We use this to remember last clicked element even after the event perishes.
     *
     * @type {Object}
     */
    this.hoverObjectAtMouseRightDownLast = null;

    ////////////////////////////////////////////////////////////
    // WHEEL
    ////////////////////////////////////////////////////////////

    /**
     * Signalizing direction of the mouse wheel movement.
     *
     * > 0 ... wheel up
     * < 0 ... wheel down
     *
     * @type {number}
     */
    this.wheelDeltaY = 0;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  doesHoverOverSomeObject()
  {
    return Boolean (this.hoverObject);
  }

  isLeftButtonDown()
  {
    return this._leftButtonDown;
  }

  isOnlyLeftButtonDown()
  {
    return this.isLeftButtonDown() && !this.isRightButtonDown() && !this.isMiddleButtonDown();
  }

  isRightButtonDown()
  {
    return this._rightButtonDown;
  }

  isMiddleButtonDown()
  {
    return this._middleButtonDown;
  }

  isLeftAndRightButtonDown()
  {
    return (this._leftButtonDown && this._rightButtonDown);
  }

  isAnyMouseButtonDown()
  {
    return (this._leftButtonDown || this._middleButtonDown || this._rightButtonDown);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  //
  //////////////////////////////////////////////////////////////////////////////

  findHoveredObject()
  {
    this.hoverObject = this._picking.pickApplicationObjectUnderCoordinates (
      this.getObjectPickingCoordinates(),
      this._appControl.getPickableEventReceivers(),
      this._masterCamera.getCameraThree(),
      this.getPointPickingCoordinates()
    );
  }

  rememberLastHoveredObject()
  {
    this.hoverObjectLast = this.hoverObject;
  }

  updateDraggedObject()
  {
    // dragged is the same object which is under the mouse right now,
    // but we have to save it, because it may not be true in the future
    this.draggedObject = this.hoverObject;
  }

  shouldFireOnMouseOver()
  {
    // fire only if the current hover object and the last one are
    // different (prevents multiple fires of mouseover)
    // also, fire only if we're not dragging the mouse - it looks weird
    // when the object receives mouseOver/mouseOut events although we
    // think of the mouse cursor as "glued" to the object... well, was
    // that a helpful explanation?
    // If not, just trust me: it is for the best.
    if ((this.hoverObject !== this.hoverObjectLast) && !this.dragging)
    {
      return true;

      // TODO skip to the end of whole branch, i.e. when onMouseOver is fired, then we won't fire onMouseMove?
    }

    return false;
  }

  shouldFireOnMouseOut()
  {
    // mouse was on a certain object in the last frame, but now it's
    // on a different object
    if (this.hoverObjectLast && (this.hoverObject !== this.hoverObjectLast) && !this.dragging)
    {
      return true;
    }

    return false;
  }

  shouldFireOnMouseClick()
  {
    // fired only when the mouse button is pressed down AND released with
    // the mouse being over the same element
    return (this.hoverObjectAtMouseDown === this.hoverObject);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  update()
  {
    // we need to reset the delta of wheel like this, since there's no event
    // like "onMouseWheelEnd"
    this.resetWheelDelta();

    super.update();
  }

  //////////////////////////////////////////////////////////////////////////////
  // MOUSE BUTTONS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * TODO
   *
   * @param event
   * @param flagAsPressed
   * @private
   */
  _setPressedMouseButtonState (event, flagAsPressed)
  {
    switch (event.which)
    {
      case MouseControl.MouseButtons.MOUSE_LEFT:
        this._leftButtonDown = Boolean (flagAsPressed);
        break;

      case MouseControl.MouseButtons.MOUSE_MIDDLE:
        this._middleButtonDown = Boolean (flagAsPressed);
        break;

      case MouseControl.MouseButtons.MOUSE_RIGHT:
        this._rightButtonDown = Boolean (flagAsPressed);
        break;
    }
  }

  /**
   * Resets state of the currently pressed mouse button to not-pressed
   * (i.e. assigns false).
   *
   * @param {Event} event   DOM event
   */
  resetPressedMouseButtonState (event)
  {
    this._setPressedMouseButtonState (event, false);
  }

  /**
   * Marks the currently pressed mouse button as pressed.
   *
   * @param {Event} event   DOM event
   */
  updatePressedMouseButtonState (event)
  {
    this._setPressedMouseButtonState (event, true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // WHEEL
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates mouse wheel info.
   *
   * @param {Event} event   HTML wheel event
   */
  updateWheelDelta (event)
  {
    // (clamp the number to [-1,1] range)
    this.wheelDeltaY = Math.max (-1, Math.min (1, event.deltaY));

    // (-1 = scrolling up, +1 = scrolling down)
  }

  /**
   * Sets wheel delta to 0.
   */
  resetWheelDelta()
  {
    this.wheelDeltaY = 0;
  }

  //////////////////////////////////////////////////////////////////////////////
  // GETTERS
  //////////////////////////////////////////////////////////////////////////////

  isWheelMoving()
  {
    return (this.wheelDeltaY !== 0);
  }

  /**
   * TRUE if the mouse wheel is currently moving up.
   *
   * @returns {boolean}
   */
  isWheelMovingUp()
  {
    return (this.wheelDeltaY < 0);
  }

  ////////////////////////////////////////////////////////////////////
  // MOUSE EVENTS
  ////////////////////////////////////////////////////////////////////

  onMouseWheel (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // TODO depr?
    event.preventDefault ();

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseWheel, event];

    ////////////////////////////////////////////////////////////
    // MOUSE UPDATE
    ////////////////////////////////////////////////////////////

    this.updateWheelDelta (event);

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    if (!this._appControl.cameraForcedControl)
    {
      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF HOVERED OBJECT
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (this.hoverObject, ...eventCallParams);

      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }
  }

  /**
   * Callback for when a mouse button is pressed down.
   *
   * @param   event
   */
  onMouseDown (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   console.log ("Mouse suspended.");
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseDown, event];

    ////////////////////////////////////////////////////////////
    // SETTING KEY STATES
    ////////////////////////////////////////////////////////////

    this.updatePressedMouseButtonState (event);

    switch (event.which)
    {
      case MouseControl.MouseButtons.MOUSE_LEFT:
      {
        if (!this._appControl.cameraForcedControl)
        {
          this.hoverObjectAtMouseDown = this.hoverObject;

          this._appControl.selectedObject = this.hoverObject;
        }
      }
        break;

      case MouseControl.MouseButtons.MOUSE_RIGHT:
      {
        if (!this._appControl.cameraForcedControl)
        {
          this.hoverObjectAtMouseRightDown = this.hoverObject;
        }
      }
        break;
    }

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    if (!this._appControl.cameraForcedControl)
    {
      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF HOVERED OBJECT
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (this.hoverObject, ...eventCallParams);

      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }
  }

  /**
   * Callback for when a mouse button is released.
   *
   * @param     {Event} event
   */
  onMouseUp (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   console.log ("Mouse suspended.");
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseUp, event];

    ////////////////////////////////////////////////////////////
    // UPDATING MOUSE
    ////////////////////////////////////////////////////////////

    this.resetPressedMouseButtonState (event);

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    if (!this._appControl.cameraForcedControl)
    {
      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF HOVERED OBJECT
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (this.hoverObject, ...eventCallParams);

      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }

    //////////////////////////////////////////////////////////////////////////
    // CALLING DRAG END / CLICK EVENT HANDLERS
    //////////////////////////////////////////////////////////////////////////

    switch (event.which)
    {
      case MouseControl.MouseButtons.MOUSE_LEFT:
      {
        this[EventTypes.onMouseClick] (event);

        // terminate dragging
        if (this.dragging)
        {
          this[EventTypes.onMouseDragEnd] (event);
        }

      }
        break;

      case MouseControl.MouseButtons.MOUSE_MIDDLE:
      {
        // terminate dragging
        if (this.dragging)
        {
          this[EventTypes.onMouseDragEnd] (event);
        }

        this[EventTypes.onMouseMiddleClick] (event);
      }
        break;

      case MouseControl.MouseButtons.MOUSE_RIGHT:
      {
        // prevents standard context-menu? - isnt it prevented right at the star of the Control.js?!
        //event.preventDefault ();

        this[EventTypes.onMouseRightClick] (event);

        // terminate dragging
        if (this.dragging)
        {
          this[EventTypes.onMouseDragEnd] (event);
        }
      }
        break;
    }
  }

  /**
   * Click event is fired only when the mouse button is pressed down AND
   * released with the cursor being over the same element.
   * For example, if we press mouse button down in the corner of the screen
   * where is nothing and release the button up when the cursor is over some
   * object, then the event will NOT be fired.
   *
   * @param   {Event} event
   */
  onMouseClick (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseClick, event];

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF HOVERED OBJECT
    ////////////////////////////////////////////////////////

    if (this.shouldFireOnMouseClick())
    {
      if (!this._appControl.cameraForcedControl)
      {
        this.fireEvent (this.hoverObject, ...eventCallParams);

        // TODO maybe we can implement .canBeSelectedViaClickOrTouch() at objects which would
        // make them selected after mouse clicking on them. Could be useful for
        // bunch of things.
        // (we would check if .canBeSelectedViaClickOrTouch() exists on the
        // object, and if it does and resolves to true, we would set the object
        // as the selected one)
      }

      this.hoverObjectAtMouseDown = null;
    }

    if (!this._appControl.cameraForcedControl)
    {
      ////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
      ////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }
  }

// TODO differentiate between dragging with left vs right button? (now you have to check which mouse button is currently pressed, i.e. mouse.rightButtonDown === true)

  onMouseRightClick (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseRightClick, event];

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ////////////////////////////////////////////////////////////

    let allowClickPropagation = true;

    if (!this._appControl.cameraForcedControl)
    {
      // we will always call dragAbort when right mouse button is pressed during dragging
      if (this.dragging)
      {
        allowClickPropagation = this.draggedObject && !this.draggedObject.onMouseDragAbort ();
        console.log ("Control.prototype.onMouseRightClick drag abort?");
      }
      else
      {
        ////////////////////////////////////////////////////////
        // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
        ////////////////////////////////////////////////////////

        // if any right click handler has been executed successfully,
        // disallow propagation - the right click is similar to ESC in this,
        // but we allow objects to handle it themselves (in contrast to ESC,
        // where onExit callback is called right away)
        allowClickPropagation = !this.fireEvent (
          this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
          ...eventCallParams
        );
      }
    }

    if (!allowClickPropagation)
    {
      return false;
    }

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    ////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF HOVERED OBJECT
    ////////////////////////////////////////////////

    if (this.hoverObjectAtMouseRightDown === this.hoverObject)
    {
      if (!this._appControl.cameraForcedControl)
      {
        this.fireEvent (this.hoverObject, ...eventCallParams);
      }

      this.hoverObjectAtMouseRightDown = null;
    }

    // already called at the start of the function
//  if (!this.cameraForcedControl)
//  {
//    ////////////////////////////////////////////////////////
//    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
//    ////////////////////////////////////////////////////////
//
//    this.fireEvent(this._nonpickableEventReceivers, EventTypes.onMouseRightClick, event);
//  }
  }

  onMouseMiddleClick (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   console.log ("Mouse suspended.");
    //   return;
    // }

    console.warn(`%c The event onMouseMiddleClick is not fully implemented. 
    It's implemented only for navigation.`, "color: red");

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseMiddleClick, event];

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ////////////////////////////////////////////////////////////

    this.findCurrentInputDeviceCoordinates (event);

    if (this._appControl.canCameraReceiveEvents())
    {
      ///////////////////////////////////////////////////////////
      // CALL CAMERA EVENT HANDLER
      ///////////////////////////////////////////////////////////

      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }
  }

  onMouseOver (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ///////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ///////////////////////////////////////////////////////////

    this.fireEvent (this.hoverObject, EventTypes.onMouseOver, event);

    // note: it's sufficient just to call the event handler on the hovered
    // object, neither camera or non-pickable object can receive this event,
    // nor any other object/tool - it doesn't make sense for them to have it,
    // since mouse over is always "linked" to some object (to be more precise,
    // to some mesh or glyph), and because we can have only one hovered object,
    // then... we're just done. hard to explain
  }

  onMouseOut (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ///////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ///////////////////////////////////////////////////////////

    this.fireEvent (this.hoverObjectLast, EventTypes.onMouseOut, event);

    // note: same comment as in .onMouseOver() applies here as well, we don't
    // need to call any other event handler
  }

  /*
  - update mouse coordinates
  - find hovered object by raycasting from list of pickable objects
  - possibly call hover handlers (mouse over, mouse out)
   */

  /**
   * Callback for when mouse is being moved.
   *
   * @param   event
   */
  onMouseMove (event)
  {
    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseMove, event];

    ////////////////////////////////////////////////////////////
    // UPDATE MOUSE COORDINATES
    ////////////////////////////////////////////////////////////

    this.findCurrentInputDeviceCoordinates (event);

    ///////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    ///////////////////////////////////////////////////////////

    // TODO the problem is that since camera control is called first, it "steals" the event ownership from the hovered object

    if (this._appControl.canCameraReceiveEvents())
    {
      // (this event is probably not defined, but for the sake of completeness
      // of the solution it is better to call it)
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    ///////////////////////////////////////////////////////////
    // EVENT HANDLING
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      ///////////////////////////////////////////////////////////
      // FIND OUT HOVERED OBJECT
      ///////////////////////////////////////////////////////////

      this.findHoveredObject();

      ///////////////////////////////////////////////////////////
      // CALL HOVER OBJECT EVENT HANDLER
      ///////////////////////////////////////////////////////////

      if (this.shouldFireOnMouseOut())
      {
        // fire on mouse out on the object that is no longer hovered
        // (it was hovered in the last frame, but now it's not anymore)
        this[EventTypes.onMouseOut] (event);
      }

      if (this.doesHoverOverSomeObject())
      {
        if (this.shouldFireOnMouseOver())
        {
          // fire on mouse over on the hovered object
          this[EventTypes.onMouseOver] (event);
        }

        // fire mouse move event on the hovered object
        if (!this.dragging)
        {
          // IMPORTANT: It's vital that we pass hovered object as the event
          // caller when calling the event. This makes sure that the event
          // receives list of objects to which it can propagate, i.e. list
          // of objects whose event handlers can we call. We do this because
          // usually, when some object is being dragged, only "associated"
          // objects should react to drag event (like, when a limitbox handler
          // is being dragged, only limitbox should react to the event);
          // since there are objects that always receive events - like graphs -
          // we have to do this, otherwise e.g. graphs would receive drag events
          // coming from limitbox handler nodes, which we don't want
          this.fireEvent (this.hoverObject, ...eventCallParams, this.hoverObject);
        }
      }

      // (must be at the end!)
      this.rememberLastHoveredObject();
    }

    ///////////////////////////////////////////////////////////
    // CALLING DRAG EVENT HANDLERS
    ///////////////////////////////////////////////////////////

    // at least some of the three mouse buttons must be pressed for drag
    // events to be fired
    // (note: we currently don't have individual callback for
    // onMouseDragRightButton, onMouseDragMiddleButton;
    // this is handled in the drag handlers by checking which mouse button
    // is being pressed)
    if (this.isAnyMouseButtonDown())
    {
      // the mouse is not being dragged, so start dragging
      if (!this.dragging)
      {
        this[EventTypes.onMouseDragStart] (event);
      }
      // the mouse is being dragged, continue dragging
      else
      {
        this[EventTypes.onMouseDrag] (event);
      }
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }
  }

  //////////////////////////////////////////////////////////
  // DRAGGING
  //////////////////////////////////////////////////////////

  onMouseDrag (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    //
    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseDrag, event];

    ///////////////////////////////////////////////////////////
    // CALL CAMERA OR DRAGGED OBJECT EVENT HANDLERS
    ///////////////////////////////////////////////////////////

    if (this._appControl.cameraForcedControl)
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }
    // TRY to call event handler of dragged object only if we do not force
    // camera to orbit (if we do force it, we don't want event handler of
    // the dragged object to fire)
    else
    {
      // try to call onMouseDrag handler for dragged object
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      if (!this.fireEvent (this.draggedObject, ...eventCallParams, this.draggedObject))
      {
        // event handler of dragged object was not fired at all, or it hasn't
        // ended successfully...

        // ... so we execute event handler of camera, if possible
        if (!this._appControl.cameraLocked)
        {
          // note: we should execute handler of camera because drag handler for
          // dragged object returned false, but if this doesn't work
          // (the camera), then reset event caller in event object
          this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
        }
      }

      ////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF NON-PICKABLE AND ALWAYS
      // RECEIVING OBJECTS
      ////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }
  }

  onMouseDragStart (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseDragStart, event];

    ////////////////////////////////////////////////////////////
    // UPDATING MOUSE STATE
    ////////////////////////////////////////////////////////////

    this.dragging = true;

    if (!this._appControl.cameraForcedControl)
    {
      this.updateDraggedObject();
    }

    // (seems like its better to have it after dragged object event handler)

    // ///////////////////////////////////////////////////////////
    // // CALL CAMERA EVENT HANDLER
    // ///////////////////////////////////////////////////////////
    //
    // // execute even if we are dragging some object, because we may find out
    // // in mouse move event that the onDrag event handler of the object won't
    // // fire, so that means camera onDragStart should fire...
    // if (this._appControl.canCameraReceiveEvents())
    // {
    //   this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    // }

    ///////////////////////////////////////////////////////////
    // CALL DRAGGED OBJECT EVENT HANDLER
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      this.fireEvent (this.draggedObject, ...eventCallParams, this.draggedObject);
    }

    ///////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    ///////////////////////////////////////////////////////////

    // execute even if we are dragging some object, because we may find out
    // in mouse move event that the onDrag event handler of the object won't
    // fire, so that means camera onDragStart should fire...
    if (this._appControl.canCameraReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }
  }

  onMouseDragEnd (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseDragEnd, event];

    ////////////////////////////////////////////////////////////
    // UPDATING MOUSE STATE
    ////////////////////////////////////////////////////////////

    this.dragging = false;

    ///////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    ///////////////////////////////////////////////////////////

    // only if we haven't been dragging some object
    if (!this.draggedObject)
    {
      if (this._appControl.canCameraReceiveEvents())
      {
        this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
      }
    }

    ///////////////////////////////////////////////////////////
    // CALL DRAGGED OBJECT EVENT HANDLER
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      this.fireEvent (this.draggedObject, ...eventCallParams, this.draggedObject);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }

    ////////////////////////////////////////////////////////
    // ADDITIONALLY EXECUTING MOUSEOUT
    ////////////////////////////////////////////////////////

    // This is somewhat problematic situation. It's not very logical that we
    // fire mouseOut when dragging stops, however, we have quite a good reason
    // for it - if we don't do that, then for example, graph nodes will remain
    // highlighted when dragging stops, which doesn't look good. If this
    // "fix" makes problems in the future, remove this additional mouseOut
    // execution and handle highlighting/unhighlighting somehow separately.

    this.fireEvent (this.draggedObject, EventTypes.onMouseOut, event);

    // reset dragged object
    this.draggedObject = null;
  }

  onMouseDragAbort (event)
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // if (!this.mouse.active)
    // {
    //   return;
    // }

    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onMouseDragAbort, event];

    ////////////////////////////////////////////////////////////
    // UPDATING MOUSE STATE
    ////////////////////////////////////////////////////////////

    this.dragging = false;

    ///////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    ///////////////////////////////////////////////////////////

    // only if we haven't been dragging some object
    if (!this.draggedObject)
    {
      if (this._appControl.canCameraReceiveEvents())
      {
        this.fireEvent (this._appControl.masterNavigation.curNavigation, ...eventCallParams);
      }
    }

    ///////////////////////////////////////////////////////////
    // CALL DRAGGED OBJECT EVENT HANDLER
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      this.fireEvent (this.draggedObject, ...eventCallParams, this.draggedObject);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        ...eventCallParams
      );
    }

    ////////////////////////////////////////////////////////
    // ADDITIONALLY EXECUTING MOUSEOUT
    ////////////////////////////////////////////////////////

    // the reason why we do this: see comment in .onMouseDragEnd()
    this.fireEvent (this.draggedObject, EventTypes.onMouseOut, event);
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Values correspond to the values in the article (see link below).
 *
 * @link https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent.which
 *
 * @readonly
 * @enum {number}
 */
MouseControl.MouseButtons =
  {
    MOUSE_NONE:   0,

    MOUSE_LEFT:   1,
    MOUSE_MIDDLE: 2,
    MOUSE_RIGHT:  3,
  };

export {MouseControl};