import {MovableInputDevice} from "./MovableInputDevice";
import {EventfulEvents, EventTypes} from "./EventTypes";
import {InputDeviceEventsToNativeMap, InputDeviceOpts} from "./InputDevice";
import {EventInfo} from "./EventInfo";
import {ApplicationObject} from "../../../types/types";


////////////////////////////////////////////////////////////////////////////////

/**
 * Values correspond to the values in the article (see link below).
 *
 * @link https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent/button
 */
export enum MouseButtons
{
  MOUSE_LEFT = 0,
  MOUSE_MIDDLE = 1,
  MOUSE_RIGHT = 2,
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents the mouse. Contains cursor position, current button states
 * (which buttons are pressed), information related to events (which object
 * is currently under the mouse), etc.
 */
class MouseControl extends MovableInputDevice implements EventfulEvents
{
  ////////////////////////////////////////////////////////////
  // BUTTON STATES
  ////////////////////////////////////////////////////////////

  /**
   * Is the left mouse button pressed?
   */
  private _leftButtonDown  = false;

  /**
   * Is the right mouse button pressed?
   */
  private _rightButtonDown = false;

  /**
   * Is the middle mouse button pressed?
   */
  private _middleButtonDown = false;
  //
  // private _leftButtonFirstClickTime = null;
  //
  // private _leftButtonDoubleClickThreshold = 200;
  //
  // private _onMouseClickScheduledTimeout = null;

  ////////////////////////////////////////////////////////////
  // DRAG
  ////////////////////////////////////////////////////////////

  /**
   * Do we currently drag the mouse?
   */
  dragging = false;

  /**
   * Which object is being dragged by the mouse.
   */
  draggedObject: ApplicationObject;

  ////////////////////////////////////////////////////////////
  // HOVER
  ////////////////////////////////////////////////////////////

  ////////////////////////////
  // HOVER IN GENERAL
  ////////////////////////////

  /**
   * Object currently under the mouse.
   */
  hoverObject: ApplicationObject;

  /**
   * Object which was under the mouse in the last frame.
   */
  hoverObjectLast: ApplicationObject;

  ////////////////////////////
  // LEFT MOUSE BUTTON
  ////////////////////////////

  /**
   * Which object was under the mouse when its left button was lastly pressed
   * down. The left button is still pressed down.
   */
  hoverObjectAtMouseDown: ApplicationObject;

  /**
   * Which object was under the mouse when its left button was lastly pressed
   * down. The left button is no longer pressed. We use this to remember last
   * clicked element even after the event perishes.
   */
  hoverObjectAtMouseDownLast: ApplicationObject;

  ////////////////////////////
  // RIGHT MOUSE BUTTON
  ////////////////////////////

  /**
   * Which object was under the mouse when its right button was lastly pressed
   * down. The right button is still pressed down.
   */
  hoverObjectAtMouseRightDown: ApplicationObject;

  /**
   * Which object was under the mouse when its right button was lastly pressed
   * down. The right button is no longer pressed. We use this to remember last
   * clicked element even after the event perishes.
   */
  hoverObjectAtMouseRightDownLast: ApplicationObject;

  ////////////////////////////////////////////////////////////
  // WHEEL
  ////////////////////////////////////////////////////////////

  /**
   * Signalizing direction of the mouse wheel movement.
   *
   * > 0 ... wheel up
   * < 0 ... wheel down
   */
  wheelDeltaY = 0;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////
  
  constructor (inputDeviceOpts: InputDeviceOpts)
  {
    super (inputDeviceOpts,
      new Map
      ([
          [EventTypes.onMouseWheel, "wheel"],
          [EventTypes.onMouseDown, "mousedown"],
          [EventTypes.onMouseUp, "mouseup"],
          [EventTypes.onMouseMove, "mousemove"],

          // these are "artificial" events, we need to detect them and fire them
          // ourselves (yes, there are native event listeners e.g. for onMouseOver,
          // but they work only on HTML elements)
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
      ) as InputDeviceEventsToNativeMap);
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
  // DEVICE COORDINATES COMPUTATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves and computes various device (usually it's mouse) coordinates
   * (browser coordinates, WebGL coordinates, WebGL NDC coordinates).
   * Called on each mouse move event.
   *
   * @param event   browser event emitted by the mouse move
   */
  findCurrentInputDeviceCoordinates (event: EventInfo)
  {
    const mouseEvent = event.nativeEvent as any as MouseEvent;

    // save mouse position in browser coordinates
    this.positionBrowserCoord.set (mouseEvent.clientX, mouseEvent.clientY);

    this._computeWebGlInputDeviceCoordinates();
    this._computeWebGlNdcInputDeviceCoordinates();
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Finds which application object is under the mouse.
   */
  findHoveredObject()
  {
    this.hoverObject = this._picking.pickApplicationObjectUnderCoordinates (
      this.getObjectPickingCoordinates(),
      this._appControl.getPickableEventReceivers(),
      this.getPointPickingCoordinates()
    );
  }

  private _resetDraggedAndHoveredObject()
  {
    this.draggedObject = null;
    this.hoverObject = null;
    this.hoverObjectAtMouseDown = null;
    this.hoverObjectAtMouseDownLast = null;
    this.hoverObjectAtMouseRightDown = null;
    this.hoverObjectAtMouseRightDownLast = null;
    this.hoverObjectLast = null;
  }

  //////////////////////////////////////////////////////////////////////////////
  // ARTIFICIAL EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // We call events like onMouseOver, onMouseOut etc. "artificial" because
  // we don't have native HTML listeners for them - native onMouseOver supports
  // only HTML elements, it cannot ever possibly work on our application objects.
  // We have to detect those events ourselves. The following methods are used
  // for testing whether such events shall be fired.

  shouldFireOnMouseOver()
  {
    // fire only if the current hover object and the last one are
    // different (prevents multiple fires of onMouseOver)

    // also, fire only if we're not dragging the mouse - it looks weird
    // when the object receives mouseOver/mouseOut events although we
    // think of the mouse cursor as "glued" to the object... well, was
    // that a helpful explanation?
    // If not, just trust me: it's for the best.
    if ((this.hoverObject !== this.hoverObjectLast) && !this.dragging)
    {
      return true;
    }

    return false;
  }

  shouldFireOnMouseOut()
  {
    // mouse was on a certain object in the last frame, but now it's
    // on a different object - we can fire it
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
    // we need to reset the delta of wheel like this, since there's no native
    // event like "onMouseWheelEnd"
    this.resetWheelDelta();

    super.update();
  }

  //////////////////////////////////////////////////////////////////////////////
  // MOUSE BUTTONS
  //////////////////////////////////////////////////////////////////////////////

  private _setPressedMouseButtonState (mouseButton: MouseButtons, pressState: boolean)
  {
    switch (mouseButton)
    {
      case MouseButtons.MOUSE_LEFT:
        this._leftButtonDown = pressState;
        break;

      case MouseButtons.MOUSE_MIDDLE:
        this._middleButtonDown = pressState;
        break;

      case MouseButtons.MOUSE_RIGHT:
        this._rightButtonDown = pressState;
        break;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // WHEEL
  //////////////////////////////////////////////////////////////////////////////

  updateWheelDelta (event: EventInfo)
  {
    const wheelEvent = event.nativeEvent as any as MouseWheelEvent;

    // (clamp the number to [-1,1] range)
    this.wheelDeltaY = Math.max (-1, Math.min (1, wheelEvent.deltaY));

    // (-1 = scrolling up, +1 = scrolling down)
  }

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

  isWheelMovingUp()
  {
    return (this.wheelDeltaY < 0);
  }

  ////////////////////////////////////////////////////////////////////
  // MOUSE EVENTS
  ////////////////////////////////////////////////////////////////////

  onMouseWheel (event: EventInfo)
  {
    ////////////////////////////////////////////////////////////
    // MOUSE UPDATE
    ////////////////////////////////////////////////////////////

    this.updateWheelDelta (event);

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseWheel, event, this);
    }

    if (!this._appControl.cameraNavigationForcedControl)
    {
      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF HOVERED OBJECT
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (this.hoverObject, EventTypes.onMouseWheel, event, this);

      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseWheel, event, this
      );
    }
  }

  onMouseDown (event: EventInfo)
  {
    const mouseEvent = event.nativeEvent as any as MouseEvent;

    ////////////////////////////////////////////////////////////
    // SETTING KEY STATES
    ////////////////////////////////////////////////////////////

    this._setPressedMouseButtonState (mouseEvent.button, true);

    switch (mouseEvent.button)
    {
      case MouseButtons.MOUSE_LEFT:
      {
        if (!this._appControl.cameraNavigationForcedControl)
        {
          this.hoverObjectAtMouseDown = this.hoverObject;

          this._appControl.selectedObject = this.hoverObject;
        }
      }
        break;

      case MouseButtons.MOUSE_RIGHT:
      {
        if (!this._appControl.cameraNavigationForcedControl)
        {
          this.hoverObjectAtMouseRightDown = this.hoverObject;
        }
      }
        break;
    }

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDown, event, this);
    }

    if (!this._appControl.cameraNavigationForcedControl)
    {
      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF HOVERED OBJECT
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (this.hoverObject, EventTypes.onMouseDown, event, this);

      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseDown, event, this
      );
    }
  }

  onMouseUp (event: EventInfo)
  {
    const mouseEvent = event.nativeEvent as any as MouseEvent;

    ////////////////////////////////////////////////////////////
    // UPDATING MOUSE
    ////////////////////////////////////////////////////////////

    this._setPressedMouseButtonState (mouseEvent.button, false);

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseUp, event, this);
    }

    if (!this._appControl.cameraNavigationForcedControl)
    {
      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF HOVERED OBJECT
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (this.hoverObject, EventTypes.onMouseUp, event, this);

      //////////////////////////////////////////////////////////////////////////
      // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
      //////////////////////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseUp, event, this
      );
    }

    //////////////////////////////////////////////////////////////////////////
    // CALLING DRAG END / CLICK EVENT HANDLERS
    //////////////////////////////////////////////////////////////////////////

    switch (mouseEvent.button)
    {
      case MouseButtons.MOUSE_LEFT:
      {
        this.fireEvent (this, EventTypes.onMouseClick, event, this);

        // terminate dragging
        if (this.dragging)
        {
          this.fireEvent (this, EventTypes.onMouseDragEnd, event, this);
        }
      }
        break;

      case MouseButtons.MOUSE_MIDDLE:
      {
        // terminate dragging
        if (this.dragging)
        {
          this.fireEvent (this, EventTypes.onMouseDragEnd, event, this);
        }

        this.fireEvent (this, EventTypes.onMouseMiddleClick, event, this);
      }
        break;

      case MouseButtons.MOUSE_RIGHT:
      {
        this.fireEvent (this, EventTypes.onMouseRightClick, event, this);

        // terminate dragging
        if (this.dragging)
        {
          this.fireEvent (this, EventTypes.onMouseDragEnd, event, this);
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
   */
  onMouseClick (event: EventInfo)
  {
    // const time = Date.now();
    //
    // // second click OR scheduled call from setTimeout
    // if (this._onMouseClickScheduledTimeout)
    // {
    //   clearTimeout (this._onMouseClickScheduledTimeout);
    //   this._onMouseClickScheduledTimeout = null;
    //
    //   // second click happened within time limit, fire double click
    //   if (time - this._leftButtonFirstClickTime < this._leftButtonDoubleClickThreshold)
    //   {
    //     this._leftButtonFirstClickTime = null;
    //
    //     this.fireEvent (this, EventTypes.onMouseDoubleClick, event, this);
    //
    //     return;
    //   }
    //   // second click didn't happen within time limit
    //   else
    //   {
    //     // do nothing
    //   }
    // }
    // // first click
    // else
    // {
    //   this._leftButtonFirstClickTime = time;
    //
    //   this._onMouseClickScheduledTimeout = setTimeout (() =>
    //   {
    //     this.fireEvent (this, EventTypes.onMouseClick, event, this);
    //   }, this._leftButtonDoubleClickThreshold);
    //
    //   return;
    // }
    //
    // console.log("CLICK");

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseClick, event, this);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF HOVERED OBJECT
    ////////////////////////////////////////////////////////

    if (this.shouldFireOnMouseClick())
    {
      if (!this._appControl.cameraNavigationForcedControl)
      {
        this.fireEvent (this.hoverObject, EventTypes.onMouseClick, event, this);

        // TODO maybe we can implement .canBeSelectedViaClickOrTouch() at objects which would
        // make them selected after mouse clicking on them. Could be useful for
        // bunch of things.
        // (we would check if .canBeSelectedViaClickOrTouch() exists on the
        // object, and if it does and resolves to true, we would set the object
        // as the selected one)
      }

      this.hoverObjectAtMouseDown = null;
    }

    if (!this._appControl.cameraNavigationForcedControl)
    {
      ////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
      ////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseClick, event, this
      );
    }
  }

  onMouseDoubleClick (event: EventInfo)
  {
    console.log("DBL CLICK");

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDoubleClick, event, this);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF HOVERED OBJECT
    ////////////////////////////////////////////////////////

    if (this.shouldFireOnMouseClick())
    {
      if (!this._appControl.cameraNavigationForcedControl)
      {
        this.fireEvent (this.hoverObject, EventTypes.onMouseDoubleClick, event, this);
      }

      this.hoverObjectAtMouseDown = null;
    }

    if (!this._appControl.cameraNavigationForcedControl)
    {
      ////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
      ////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseDoubleClick, event, this
      );
    }
  }

  onMouseRightClick (event: EventInfo)
  {
    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ////////////////////////////////////////////////////////////

    let allowClickPropagation = true;

    if (!this._appControl.cameraNavigationForcedControl)
    {
      // We assume that we always drag by LMB and when RMB is pressed, it's a
      // signal that dragging is aborted, thus we'll always call
      // onMouseDragAbort() when right mouse button is pressed during dragging.
      //
      // However, be aware that this isn't exactly appropriate: at rare
      // occasions, we drag not by LMB, but by RMB, for example when moving
      // box volumes (limitbox) by dragging their manipulation handles. In these
      // cases, RMB click doesn't mean that dragging should be aborted - it means
      // it has ended.
      //
      // The fix (a hack is probably more suitable word) for this rare occasions
      // is to create onMouseDragAbort() event handler on the dragged object
      // (in this case, ManipulationHandle.ts) and forward the event to the
      // onMouseDragEnd() event handler of the dragged object in it.

      if (this.dragging)
      {
        if (this.draggedObject)
        {
          allowClickPropagation = !this.fireEvent (this.draggedObject, EventTypes.onMouseDragAbort, event, this);
        }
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
          EventTypes.onMouseRightClick, event, this
        );
      }
    }

    if (!allowClickPropagation)
    {
      this.fireEvent (this, EventTypes.onMouseDragAbort, event, this);

      return false;
    }

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseRightClick, event, this);
    }

    ////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF HOVERED OBJECT
    ////////////////////////////////////////////////

    if (this.hoverObjectAtMouseRightDown === this.hoverObject)
    {
      if (!this._appControl.cameraNavigationForcedControl)
      {
        this.fireEvent (this.hoverObject, EventTypes.onMouseRightClick, event, this);
      }

      this.hoverObjectAtMouseRightDown = null;
    }
  }

  onMouseMiddleClick (event: EventInfo)
  {
    console.warn(`%c The event onMouseMiddleClick is not fully implemented. 
    It's implemented only for navigation.`, "color: red");

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ////////////////////////////////////////////////////////////

    this.findCurrentInputDeviceCoordinates (event);

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      ///////////////////////////////////////////////////////////
      // CALL CAMERA EVENT HANDLER
      ///////////////////////////////////////////////////////////

      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseMiddleClick, event, this);
    }
  }

  onMouseOver (event: EventInfo)
  {
    this.fireEvent (this.hoverObject, EventTypes.onMouseOver, event, this);

    // note: it's sufficient just to call the event handler on the hovered
    // object, neither camera or non-pickable object can receive this event,
    // nor any other object/tool - it doesn't make sense for them to have it,
    // since mouse over is always "linked" to some object (to be more precise,
    // to some mesh or glyph), and because we can have only one hovered object,
    // then... we're just done. hard to explain
  }

  onMouseOut (event: EventInfo)
  {
    ///////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER
    ///////////////////////////////////////////////////////////

    this.fireEvent (this.hoverObjectLast, EventTypes.onMouseOut, event, this);

    // note: same comment as in .onMouseOver() applies here as well, we don't
    // need to call any other event handler
  }

  onMouseMove (event: EventInfo)
  {
    ////////////////////////////////////////////////////////////
    // UPDATE MOUSE COORDINATES
    ////////////////////////////////////////////////////////////

    this.findCurrentInputDeviceCoordinates (event);

    ///////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    ///////////////////////////////////////////////////////////

    if (this._appControl.canCameraNavigationReceiveEvents())
    {
      // (this event is probably not defined, but for the sake of completeness
      // of the solution it is better to call it)
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseMove, event, this);
    }

    ///////////////////////////////////////////////////////////
    // EVENT HANDLING
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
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

        this.fireEvent (this, EventTypes.onMouseOut, event, this);
      }

      if (this.doesHoverOverSomeObject())
      {
        if (this.shouldFireOnMouseOver())
        {
          // fire on mouse over on the hovered object
          this.fireEvent (this, EventTypes.onMouseOver, event, this);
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
          this.fireEvent (this.hoverObject, EventTypes.onMouseMove, event, this.hoverObject);
        }
      }

      // (must be at the end!)
      // remember last hovered object
      this.hoverObjectLast = this.hoverObject;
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
        this.fireEvent (this, EventTypes.onMouseDragStart, event, this);
      }
      // the mouse is being dragged, continue dragging
      else
      {
        this.fireEvent (this, EventTypes.onMouseDrag, event, this);
      }
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseMove, event, this
      );
    }
  }

  //////////////////////////////////////////////////////////
  // DRAGGING
  //////////////////////////////////////////////////////////

  onMouseDrag (event: EventInfo)
  {
    ///////////////////////////////////////////////////////////
    // CALL CAMERA OR DRAGGED OBJECT EVENT HANDLERS
    ///////////////////////////////////////////////////////////

    if (this._appControl.cameraNavigationForcedControl)
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDrag, event, this);
    }
    // TRY to call event handler of dragged object only if we do not force
    // camera to orbit (if we do force it, we don't want event handler of
    // the dragged object to fire)
    else
    {
      // try to call onMouseDrag handler for dragged object
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      if (!this.fireEvent (this.draggedObject, EventTypes.onMouseDrag, event, this.draggedObject))
      {
        // event handler of dragged object was not fired at all, or it hasn't
        // ended successfully...

        // ... so we execute event handler of camera, if possible
        if (!this._appControl.cameraNavigationLocked)
        {
          // note: we should execute handler of camera because drag handler for
          // dragged object returned false, but if this doesn't work
          // (the camera), then reset event caller in event object
          this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDrag, event, this);
        }
      }

      ////////////////////////////////////////////////////////
      // CALLING EVENT HANDLER OF NON-PICKABLE AND ALWAYS
      // RECEIVING OBJECTS
      ////////////////////////////////////////////////////////

      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseDrag, event, this
      );
    }
  }

  onMouseDragStart (event: EventInfo)
  {
    ////////////////////////////////////////////////////////////
    // UPDATING MOUSE STATE
    ////////////////////////////////////////////////////////////

    this.dragging = true;

    if (!this._appControl.cameraNavigationForcedControl)
    {
      // dragged is the same object which is under the mouse right now,
      // but we have to save it, because it may not be true in the future
      this.draggedObject = this.hoverObject;
    }

    ///////////////////////////////////////////////////////////
    // CALL DRAGGED OBJECT EVENT HANDLER
    ///////////////////////////////////////////////////////////

    let draggedObjectEventFired;

    if (!this._appControl.cameraNavigationForcedControl)
    {
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      draggedObjectEventFired = this.fireEvent (this.draggedObject, EventTypes.onMouseDragStart, event, this.draggedObject);
    }

    ///////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    ///////////////////////////////////////////////////////////

    // execute even if we are dragging some object, because we may find out
    // in mouse move event that the onDrag event handler of the object won't
    // fire, so that means camera onDragStart should fire...
    if (!draggedObjectEventFired && this._appControl.canCameraNavigationReceiveEvents())
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDragStart, event, this);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseDragStart, event, this
      );
    }
  }

  onMouseDragEnd (event: EventInfo)
  {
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
      if (this._appControl.canCameraNavigationReceiveEvents())
      {
        this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDragEnd, event, this);
      }
    }

    ///////////////////////////////////////////////////////////
    // CALL DRAGGED OBJECT EVENT HANDLER
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
    {
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      this.fireEvent (this.draggedObject, EventTypes.onMouseDragEnd, event, this.draggedObject);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseDragEnd, event, this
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

    this.fireEvent (this.draggedObject, EventTypes.onMouseOut, event, this);

    this._resetDraggedAndHoveredObject();
  }

  onMouseDragAbort (event: EventInfo)
  {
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
      if (this._appControl.canCameraNavigationReceiveEvents())
      {
        this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onMouseDragAbort, event, this);
      }
    }

    ///////////////////////////////////////////////////////////
    // CALL DRAGGED OBJECT EVENT HANDLER
    ///////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
    {
      // IMPORTANT: It's vital that we pass dragged object as the event
      // caller when calling the event. (see comment in .onMouseDrag)
      this.fireEvent (this.draggedObject, EventTypes.onMouseDragAbort, event, this.draggedObject);
    }

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationForcedControl)
    {
      this.fireEvent (
        this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
        EventTypes.onMouseDragAbort, event, this
      );
    }

    ////////////////////////////////////////////////////////
    // ADDITIONALLY EXECUTING MOUSEOUT
    ////////////////////////////////////////////////////////

    // the reason why we do this: see comment in .onMouseDragEnd()
    this.fireEvent (this.draggedObject, EventTypes.onMouseOut, event, this);

    this._resetDraggedAndHoveredObject();
  }
}

////////////////////////////////////////////////////////////////////////////////

export {MouseControl};