import {EventfulEvents, EventTypes} from "./EventTypes";
import {MasterNavigation} from "../navigation/MasterNavigation";
import {MouseControl} from "./MouseControl";
import {KeyboardControl} from "./KeyboardControl";
import {TouchControl} from "./TouchControl";
import {EventfulMixin} from "./EventfulMixin";
import {Picking} from "../picking/Picking";
import {MasterCamera} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {PointCloud} from "../pointcloud/PointCloud";
import {Store} from "redux";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {EventfulObject, EventInfo, InputDeviceNativeEvent} from "./EventInfo";
import {MovableInputDevice} from "./MovableInputDevice";

////////////////////////////////////////////////////////////////////////////////

/**
 * Controller for the application. It's responsible for the entire event
 * handling and user input via mouse, keyboard and touches (mobiles/tablets).
 * All possible event handlers are registered here and when fired, they're
 * dispatched to application objects that support those events.
 *
 * @see [documentation] input_events.md
 */
class Controller extends EventfulMixin() implements EventfulEvents
{
  /**
   * Map that contains only objects that are able to receive events. If the
   * map is non-empty and an event occurs, only those objects can react to it.
   * This is useful e.g. for situation where we manipulate with a graph - we
   * don't want other application objects (like box handles, rotation transform
   * controls for box volumes, or even other graphs) to react to events.
   */
  private _onlyObjectsThatCanReceiveEvents = new Map<any,boolean>();

  ///////////////////////////////////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////////////////////////////////

  private _applicationWindow: ApplicationWindow;
  private _picking: Picking;
  private _masterCamera: MasterCamera;

  ///////////////////////////////////////////////////////////////////

  // TODO watch out for de-selection e.g. via ESC button!
  /**
   * Object which is being dragged or which was clicked last.
   * The object is obviously physical,
   * i.e. is from ._pickableEventReceivers.
   */
  selectedObject: any = null;

  ///////////////////////////////////////////////////////////////////
  // EVENT RECEIVER LISTS
  ///////////////////////////////////////////////////////////////////

  /**
   * List of all objects which are currently able to receive events from
   * input devices. Objects can then decide what to do with these events, i.e.
   * it's possible that event handlers of other objects will be called.
   *
   * Union of ._pickableEventReceivers, ._nonpickableEventReceivers and
   * ._pickableEventReceiversAlwaysTested.
   */
  private _allEventReceivers = [];

  /**
   * List of objects which have .raycast() method implemented and are thus
   * able to receive mouse events. These object exist physically and have
   * some visual representation on the screen, e.g. sphere, line, cube or
   * something like that. They can receive (all) mouse events (eventually
   * also touch events as well).
   *
   * This can contain a lot of objects, e.g. all graphs from the scene
   * and such.
   */
  private _pickableEventReceivers = [];

  /**
   * List of objects which do not have .raycast() method implemented.
   * These objects do not exist physically (they have no
   * visual representation on the screen), they are interfaces/classes
   * which implement event handlers.
   *
   * They cannot receive onMouseOver(), onMouseOut(). Their event handling is
   * sometimes a little different than for objects which exists physically,
   * so that is why we even have this list.
   *
   * Usually, this list will not contain much objects, it can very well
   * contain just that one object.
   */
  private _nonpickableEventReceivers = [];

  /**
   * Pickable event receivers that will always receive an event, even though
   * some other pickable object may already be "active" (i.e. other object is
   * being hovered, dragged, ...).
   *
   * If it weren't for this list, it wouldn't be possible for "non-active"
   * objects to react to mouse (touch) events. So, for example, if we would
   * want to implement feature for graphs that would allow to snap (connect)
   * a graph node to some already existing graph node, it wouldn't be possible.
   *
   * Example:
   * - suppose we have a graph (e.g. distance measurement) in the scene
   * - we start dragging a node from the graph; the node is pickable and will
   * be "active" object during the dragging
   * - we drag the node over some already existing graph node; but the
   * existing node cannot receive events, so we don't know that we can "snap"
   * to it
   * -> but if (all) graph nodes are in this list, then mouseover event
   * on that node would fire, and we know that we can snap to it.
   *
   * Subset of ._pickableEventReceivers.
   */
  private _pickableEventReceiversAlwaysTested = [];

  ///////////////////////////////////////////////////////////////////
  // CAMERA CONTROL STATE FLAGS
  ///////////////////////////////////////////////////////////////////

  /**
   * Flag indicating that camera shouldn't receive any events (if TRUE).
   * The lock is used for example when performing a graph measurement.
   */
  cameraNavigationLocked = false;

  /**
   * TRUE when a certain key (currently CTRL) is pressed, otherwise FALSE.
   * If TRUE, then only camera navigation receives events and nothing else.
   */
  cameraNavigationForcedControl = false;

  ///////////////////////////////////////////////////////////////////
  // INIT CAMERA NAVIGATION TYPES
  ///////////////////////////////////////////////////////////////////

  /**
   * Manager class for (camera / view) navigation through the scene.
   *
   * Will be set via setter injection.
   */
  masterNavigation: MasterNavigation;

  ///////////////////////////////////////////////////////////////////
  // INPUT (CONTROL) DEVICES
  ///////////////////////////////////////////////////////////////////

  /**
   * Object representing the mouse.
   */
  mouse: MouseControl;

  /**
   * Object representing the keyboard.
   */
  keyboard: KeyboardControl;

  /**
   * Object representing control for mobile phones / tablets / similar devices.
   */
  touchControl: TouchControl;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      picking, masterCamera, rendererDomElement, applicationWindow, pointCloud,
      store, uiInterfaceForViewer,
    }:
      {
        picking: Picking,
        masterCamera: MasterCamera,
        rendererDomElement: HTMLCanvasElement,
        applicationWindow: ApplicationWindow,
        pointCloud: PointCloud,
        store: Store,
        uiInterfaceForViewer: UiInterfaceForViewer,
      })
  {
    super();

    ///////////////////////////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////////////////////////

    this._applicationWindow = applicationWindow;
    this._picking = picking;
    this._masterCamera = masterCamera;

    // [DEV]
    Controller._instance = this;

    ///////////////////////////////////////////////////////////////////
    // MISC
    ///////////////////////////////////////////////////////////////////

    this._forbidContextMenuOnRightMouseButtonClick();

    this._stopForcingCameraNavigationControlOnPageLeave();

    ///////////////////////////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////////////////////////

    this.initEventfulMixin (this);

    ///////////////////////////////////////////////////////////////////
    // INPUT (CONTROL) DEVICES
    ///////////////////////////////////////////////////////////////////

    const inputDeviceOptsMouseAndTouch =
      {
        applicationWindow: applicationWindow,
        picking: picking,
        masterCamera: masterCamera,
        appControl: this,
        htmlElementForNativeEventsRegistration: rendererDomElement,
      };

    const inputDeviceOptsKeyboard =
      {
        ...inputDeviceOptsMouseAndTouch,
        htmlElementForNativeEventsRegistration: document,
      };

    this.mouse = new MouseControl (inputDeviceOptsMouseAndTouch);
    this.touchControl = new TouchControl (inputDeviceOptsMouseAndTouch);
    this.keyboard = new KeyboardControl (inputDeviceOptsKeyboard);

    ///////////////////////////////////////////////////////////////////

    picking.setReferenceToController (this);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Returns the currently active movable input device. If the application runs
   * on desktop or similar, it's mouse. Otherwise, if it runs on mobile, tablet
   * etc., it's touch device.
   */
  getActiveMovableInputDevice(): MovableInputDevice
  {
    // FIXME currently hardcoded mouse
    return this.mouse;
  }

  /**
   * Setter injection. Should be invoked from constructor of MasterNavigation.
   */
  setMasterNavigation (masterNavigation: MasterNavigation)
  {
    this.masterNavigation = masterNavigation;
  }

  getPickableEventReceivers()
  {
    return this._pickableEventReceivers;
  }

  getNonPickableAndAlwaysTestedPickableReceivers()
  {
    return [...this._nonpickableEventReceivers, ...this._pickableEventReceiversAlwaysTested];
  }

  checkIfOnlySomeObjectsCanReceiveEvents()
  {
    return (this._onlyObjectsThatCanReceiveEvents.size > 0);
  }

  isObjectWithinOnlyObjectsThatCanReceiveEvents (object: any)
  {
    return (this._onlyObjectsThatCanReceiveEvents.has (object));
  }

  /**
   * @returns TRUE if the given eventHandler corresponds to some native event (e.g. onMouseMove() corresponds to native event, but onMouseOver() does not!)
   */
  isEventHandlerOfNativeEvent (eventHandler: EventTypes | Function)
  {
    if (!eventHandler || (typeof eventHandler === "function"))
    {
      return false;
    }

    const isHandlerOfNativeEvent = [this.mouse, this.keyboard, this.touchControl].some (inputDevice =>
    {
      return (inputDevice.inputDeviceEventsToNativeMap.has (eventHandler) &&
        Boolean (inputDevice.inputDeviceEventsToNativeMap.get(eventHandler)));
    });

    return isHandlerOfNativeEvent;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // SET/UNSET ONLY OBJECTS THAT CAN RECEIVE EVENTS
  //////////////////////////////////////////////////////////////////////////////

  setOnlyObjectsThatCanReceiveEvents (objects: EventfulObject[])
  {
    objects.forEach (obj => this._onlyObjectsThatCanReceiveEvents.set (obj, true));
  }

  clearOnlyObjectsThatCanReceiveEvents ()
  {
    this._onlyObjectsThatCanReceiveEvents.clear();
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENT RECEIVERS MANAGEMENT
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Adds one or several objects to the event receivers list.
   *
   * @param eventReceiversAddition          list of receivers (or even single object) which shall be added
   * @param [alwaysTestForPickableEvents]   see ._pickableEventReceiversAlwaysTested for info
   */
  addToCurrentEventReceivers (eventReceiversAddition: EventfulObject | EventfulObject[], alwaysTestForPickableEvents: boolean = false)
  {
    if (!Array.isArray(eventReceiversAddition))
    {
      eventReceiversAddition = [eventReceiversAddition];
    }

    // throw out objects that are already in the receiver lists,
    // (we don't want to have duplicates)
    const onlyNewEventReceivers = eventReceiversAddition.filter (receiver => !receiver.isInEventReceiversLists);

    onlyNewEventReceivers.forEach (newReceiver => newReceiver.isInEventReceiversLists = true);

    // update original underlying array with ALL receivers mingled together,
    // although that is probably not necessary, since we do not work with
    // this array... but now do it for the sake of correctness
    this._allEventReceivers.push (...onlyNewEventReceivers);

    if (alwaysTestForPickableEvents)
    {
      this._pickableEventReceiversAlwaysTested.push (...onlyNewEventReceivers);
    }

    this._divideIntoPickableAndNonpickableEventReceivers (onlyNewEventReceivers);
  }

  /**
   * When assigning new possible event receivers, we have to find out which
   * of them are able to receive mouse events and which not. The method divides
   * passed receivers into pickable and non-pickable ones.
   * Works with nested arrays.
   *
   * @param    receivers   an array of event receivers, can contain nested arrays
   */
  private _divideIntoPickableAndNonpickableEventReceivers (receivers: EventfulObject[])
  {
    for (let receiver of receivers)
    {
      // element is an array, go recursive into it
      if (Array.isArray (receiver))
      {
        this._divideIntoPickableAndNonpickableEventReceivers (receiver);
      }
      // regular object
      else
      {
        // pickable objects implement .raycast method
        if (receiver.raycast)
        {
          receiver.isPickableEventReceiver = true;

          this._pickableEventReceivers.push (receiver);
        }
        else
        {
          receiver.isPickableEventReceiver = false;

          this._nonpickableEventReceivers.push (receiver);
        }
      }
    }
  }

  /**
   * Removes an object from all event receiver lists. The object will be no
   * longer able to receive any events from input device (unless it's added to
   * receiver lists again, of course).
   *
   * @param eventReceiverToRemove   object that will be removed from all event receiver lists
   */
  removeFromEventReceivers (eventReceiverToRemove: EventfulObject)
  {
    ///////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////

    if (!eventReceiverToRemove)
    {
      return;
    }

    ///////////////////////////////////
    // REMOVING THE RECEIVER
    ///////////////////////////////////

    eventReceiverToRemove.isInEventReceiversLists = false;

    // we need to remove the receiver from all receiver lists
    const receiverLists = [
      this._allEventReceivers,

      this._pickableEventReceivers,
      this._nonpickableEventReceivers,

      this._pickableEventReceiversAlwaysTested,
    ];

    receiverLists.forEach (receiverList =>
    {
      const posInList = receiverList.indexOf (eventReceiverToRemove);

      if (posInList !== -1)
      {
        receiverList.splice (posInList, 1);
      }
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Normally, when we click RMB at a web page, a context menu appears.
   * This makes sure that it won't appear.
   */
  private _forbidContextMenuOnRightMouseButtonClick()
  {
    window.addEventListener ("contextmenu", function (event)
    {
      event.preventDefault();
    });
  }

  /**
   * If the user switches to a new tab by using `CTRL + T`, then normally
   * our app picks the CTRL keydown and starts forcing the camera control. However,
   * it will never pick up CTRL keyup, since at the time CTRL is released,
   * the user is in a new tab. When they later return to the app, the camera is
   * still being forced, which is weird. This prevents this behavior by making
   * sure we stop the forcing if the user leaves the page.
   *
   * Note: We actually naively listen to `visibilitychange` event and stop forcing
   * whenever it happens. This means we also stop when the page becomes visible.
   * But that doesn't matter.
   *
   * Note 2: Unfortunately, when we `CTRL + T` to a new tab during measurement
   * when we were forcing camera control, and then return to the app, then
   * pressing again CTRL will not trigger forcing. Second press of CTRL will
   * trigger forcing. Dunno why.
   */
  private _stopForcingCameraNavigationControlOnPageLeave()
  {
    document.addEventListener("visibilitychange", (ev) =>
    {
      console.log("Stopped forcing camera navigation control just to be sure.");

      this.stopForcingCameraNavigationControl();
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // CAMERA NAVIGATION LOCKING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Checks if we can force the application to control the camera (navigation)
   * instead of e.g. manipulation with a graph.
   *
   * @returns TRUE if it's allowed to force control the camera
   */
  private _canForceCameraNavigationControl()
  {
    // allow only if we're not currently dragging with some hovered object
    // (this e.g. prevents forcing camera control while dragging graph nodes,
    // i.e. when changing their positions)

    if (this.mouse.dragging && this.mouse.doesHoverOverSomeObject())
    {
      return false;
    }

    return true;
  }

  /**
   * Tries to start forced camera control.
   */
  forceCameraNavigationControl()
  {
    if (this._canForceCameraNavigationControl())
    {
      // this is an exception where we don't need to call an event handler
      // through .fireEvent()
      this.onCameraNavigationForceStart (null);
    }
  }

  /**
   * Stops forced camera control.
   */
  stopForcingCameraNavigationControl()
  {
    // this is an exception where we don't need to call an event handler
    // through .fireEvent()
    this.onCameraNavigationForceEnd (null);
  }

  /**
   * Locks the camera (navigation). This means that the navigation will be
   * temporarily disabled, i.e. events that normally trigger navigation events
   * won't be forwarded to the navigation (happens e.g. when manipulating
   * with a graph).
   */
  lockCameraNavigation()
  {
    this.cameraNavigationLocked = true;
  }

  /**
   * Unlocks the camera (navigation). The navigation will again react normally
   * at events.
   */
  unlockCameraNavigation()
  {
    this.cameraNavigationLocked = false;
  }

  /**
   * Checks if camera (navigation) can actually change the view, i.e. if the
   * events that trigger navigation operations can be forwarded to the
   * navigation class.
   */
  canCameraNavigationReceiveEvents()
  {
    return (!this.cameraNavigationLocked || this.cameraNavigationForcedControl);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates camera controls with elapsed delta time since the last frame.
   *
   * @param   delta    time in ms
   */
  update (delta: number)
  {
    this.masterNavigation.updateCurrentNavigation (delta);

    this.mouse.update();
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENT HANDLERS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////////////////////////////////
  // CUSTOM EVENTS
  ////////////////////////////////////////////////////////////////////

  /**
   * Fired once when user forces camera to orbit (currently by pressing down
   * the CTRL key).
   */
  onCameraNavigationForceStart (event: EventInfo)
  {
    this.cameraNavigationForcedControl = true;

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    this.fireEvent (this.masterNavigation.curNavigation, EventTypes.onCameraNavigationForceStart, event);

    // this is the most important:

    //////////////////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
    //////////////////////////////////////////////////////////////////////////

    // TODO call event handler also for pickable?
    this.fireEvent (
      this.getNonPickableAndAlwaysTestedPickableReceivers(),
      EventTypes.onCameraNavigationForceStart, event
    );
  }

  /**
   * Fired once when user stops forcing the camera to orbit (currently by
   * releasing the CTRL key).
   */
  onCameraNavigationForceEnd (event: EventInfo)
  {
    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    this.fireEvent (this.masterNavigation.curNavigation, EventTypes.onCameraNavigationForceEnd, event);

    // this is the most important:

    //////////////////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
    //////////////////////////////////////////////////////////////////////////

    // TODO call event handler also for pickable?
    this.fireEvent (
      this.getNonPickableAndAlwaysTestedPickableReceivers(),
      EventTypes.onCameraNavigationForceEnd, event
    );

    // important to set as the very last thing, because otherwise, .callEventHandler()
    // may refuse to fire onCameraNavigationForceEnd() /fired at the beginning of this method/
    // because it calls inside .canCameraNavigationReceiveEvents() and that
    // would be false
    this.cameraNavigationForcedControl = false;
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENT HANDLER CALLING METHODS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Fires event handler on the given object/s.
   *
   * This method must be used to call event handlers of application objects
   * instead of calling them directly, because it checks for null/undefined
   * objects, whether the object can currently receive events and such, plus we
   * can pass along a reference to the object that initiated the event.
   *
   * @param   objectWithHandlerOrArray    object/s which owns the event handler
   * @param   eventHandler                enum for the event handler, or reference to the event handler function itself (doesn't need to be bounded)
   * @param   nativeEventOrEventInfo      either native browser event or application event info
   * @param   eventCaller                 object which called this method
   * @returns TRUE if at least one eventHandler was executed (and didn't returned false)
   */
  callEventHandler (objectWithHandlerOrArray: EventfulObject | EventfulObject[] | null | undefined, eventHandler: EventTypes | Function, nativeEventOrEventInfo: InputDeviceNativeEvent | EventInfo | null | undefined, eventCaller: EventfulObject = {})
  {
    /////////////////////////////////////
    // SAFETY CHECKS AND INIT
    /////////////////////////////////////

    if (!objectWithHandlerOrArray || !eventHandler)
    {
      return false;
    }

    const receivedArray = Array.isArray (objectWithHandlerOrArray);
    const eventHandlerPassedAsFunction = (typeof eventHandler === "function");

    let objectsWithHandler: any[];

    if (receivedArray)
    {
      // empty array
      if (objectWithHandlerOrArray.length === 0)
      {
        return false;
      }

      // if we should call event for multiple objects and we receiver a reference
      // to some function, it's probably a mistake
      if (eventHandlerPassedAsFunction)
      {
        console.warn (`Receiver event handler as a function reference, but the 
    method is called for multiple objects. This is probably a mistake and 
    you should pass event enum instead.`);
      }

      objectsWithHandler = objectWithHandlerOrArray;
    }
    else
    {
      // if single item, convert to array
      objectsWithHandler = [objectWithHandlerOrArray];
    }

    if (!eventHandlerPassedAsFunction)
    {
      // throw out objects that doesn't have specified event handler
      objectsWithHandler = objectsWithHandler.filter (curObjectWithHandler => curObjectWithHandler[eventHandler as EventTypes]);
    }

    // throw out objects that doesn't support receiving events
    objectsWithHandler = objectsWithHandler.filter (curObjectWithHandler =>
    {
      if (typeof curObjectWithHandler.canReceiveEvents !== "undefined")
      {
        return true;
      }
      else
      {
        console.error (`Object doesn't support event receiving (it doesn't
    implement EventReceiver interface). Object: `, curObjectWithHandler);

        return false;
      }
    });


    /////////////////////////////////////
    // EVENT OBJECT UPDATE
    /////////////////////////////////////

    let eventInfo: EventInfo;
    let mayAddToEventCallerList = true;

    if (eventCaller.isInputDevice)
    {
      mayAddToEventCallerList = false;

      // it's guaranteed that we got EventInfo as an argument if the caller
      // is an instance of input device
      const _eventInfo = nativeEventOrEventInfo as EventInfo;

      if (this.isEventHandlerOfNativeEvent (_eventInfo.eventHandler))
      {
        eventInfo = _eventInfo;
      }
      // caller is input device and event handler handles an event which isn't
      // native (e.g. case of onMouseDrag) - in that case, we need to create
      // a new EventInfo so we won't incorrectly use EventInfo that comes
      // from event handlers that handles native event (in case of onMouseDrag,
      // it would be likely onMouseMove)
      else
      {
        eventInfo = new EventInfo({
          nativeEvent: _eventInfo.nativeEvent,
          eventHandler: eventHandler,
        });
      }
    }
    // caller isn't input device
    else
    {
      if (nativeEventOrEventInfo instanceof EventInfo)
      {
        // we got EventInfo as an argument, all well
        eventInfo = nativeEventOrEventInfo as EventInfo;
      }
      // the method is called from some instance of InputDevice (see ._registerNativeEventListenersForInputDevice()),
      // i.e. the event was just captured
      else
      {
        mayAddToEventCallerList = false;

        // we got native event as an argument
        const nativeEvent = nativeEventOrEventInfo;

        eventInfo = new EventInfo({
          nativeEvent: nativeEvent,
          eventHandler: eventHandler,
        });
      }
    }

    // try adding current event caller to the caller chain list
    if (mayAddToEventCallerList)
    {
      eventInfo.addToEventCallerChain (eventCaller);
    }

    /////////////////////////////////////
    // TRY CALLING EVENT HANDLER
    /////////////////////////////////////

    // execute specified event handler for each object
    const handlersCalledResult = objectsWithHandler.reduce ((handlersCalledResult, curObjectWithHandler) =>
    {
      let curHandlerResult = false;

      if (curObjectWithHandler.canReceiveEvents)
      {
        ////////////////////////////
        // VERIFY WE CAN CALL EVENT
        ////////////////////////////

        // We have to verify that we're actually permitted to fire the event
        // handler.

        let canCallEvent;

        // it's input device, or navigation and we can move with camera -> ok, we can call it
        if ( curObjectWithHandler.isInputDevice || (curObjectWithHandler.isNavigation && this.canCameraNavigationReceiveEvents()) )
        {
          canCallEvent = true;
        }
        // regular object
        else
        {
          // only some objects can receive events, check if our
          // object is within them
          if (this.checkIfOnlySomeObjectsCanReceiveEvents())
          {
            canCallEvent = this.isObjectWithinOnlyObjectsThatCanReceiveEvents (curObjectWithHandler);
          }
          // ok, all objects can receive events
          else
          {
            canCallEvent = true;
          }
        }

        ////////////////////////////
        // CALL EVENT
        ////////////////////////////

        if (canCallEvent)
        {
          if (typeof eventHandler === "function")
          {
            // don't forget to bind the object to the event handler method we're
            // calling
            curHandlerResult = eventHandler.call (curObjectWithHandler, eventInfo);
          }
          else
          {
            curHandlerResult = curObjectWithHandler[eventHandler] (eventInfo);
          }
        }

        if (curObjectWithHandler.isNavigation && !canCallEvent)
        {
          console.log("Cannot call event :(, object: ", curObjectWithHandler);
        }


        ////////////////////////////

        // if we get anything other than false, it is considered true
        // (i.e. null, undefined and true are true to us)
        curHandlerResult = (curHandlerResult !== false);
      }
      // else: object isn't meant to be active, so no interaction for it

      // we use OR, since we're interested if at least one handler has been
      // executed
      return handlersCalledResult || curHandlerResult;
    }, false);

    return handlersCalledResult;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  private static _instance: Controller = null;
}

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

// --- EVENT HANDLERS ---
// Each new used event handler must be defined in EventTypes,
// see the code for usage.

// Non-pickable objects receive all events except onMouseOver() and onMouseOut(),
// since they cannot be picked, which means we cannot possibly detect that mouse
// is over them.

// Camera navigation controls object receive all events,
// except onMouseOver() and onMouseOut().

// Pickable object are source for raycasting, i.e. determining which object
// is hovered (under the mouse).
// Current hovered object receives all events.

// In each event handler, it goes typically like this:
// execute event handler for camera navigation control
// execute event handler for hovered object
// execute event handler for ALL non-pickable objects
// execute event handler for all objects that should always receive events

// --- CAMERA FORCE CONTROL ---
// If user holds CTRL, then only camera navigation receive events
// regardless of what mode the application currently is. Useful e.g. when we
// need to shift view during graph insertion.
// For this to work, we must make sure that no event execute handlers of
// objects if this.cameraNavigationForcedControl is true

// --- KEY DOWN EVENTS ---
// Watch out in your event handlers. The key down event is
// fired r-e-p-e-a-t-e-d-l-y, e.g. each 300ms.
// If you want to process the key down event just once for one key stroke,
// use onKeyDownOnce event.
// This is typically not needed, you can usually use onKeyUp. However, one
// special case comes to mind: when we press CTRL, we force camera to orbit.
// When we release the CTRL, we stop forcing camera to orbit. This behavior
// wouldn't be possible without onKeyDownOnce;


// --- EVENT RETURN VALUES ---
// Note that events can return values. This is useful for returning false from
// event, e.g. when we are mouse picking over
// point cloud, but no point was picked. Then it may be useful for us to
// signalize that nothing really happened, so we
// return false from that event handler. We can work with this information
// later (this is used e.g. when we decide whether we shall orbit with
// camera or not in onDrag)

////////////////////////////////////////////////////////////////////////////////

export {Controller};
