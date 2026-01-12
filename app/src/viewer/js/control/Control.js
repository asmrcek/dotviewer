import {EventTypes} from "./EventTypes.js";
import {EventReceiver} from "./EventReceiver.js";
import {MasterNavigation} from "../navigation/MasterNavigation.js";
import {MouseControl} from "./MouseControl.js";
import {KeyboardControl} from "./KeyboardControl.js";
import {TouchControl} from "./TouchControl.js";

////////////////////////////////////////////////////////////////////////////////

// TODO cleanup
// TODO Maybe rename to AppController?

/**
 * Object representing event info.
 * It can be native Event object which can have some properties added by us.
 * Or it can be just a small, almost-empty object with a few properties added
 * by us.
 *
 * @typedef   {Object}  AppEvent
 * @property  {*[]}     eventCallerChain    list of objects which received and passed on the event; always starts with the original (first) object that initiated the event (or, to be more precise, the first object that we mark as)
 */

/**
 * Controller for the application. It's responsible for the entire event
 * handling and user input via mouse, keyboard and touches (mobiles/tablets).
 * All possible event handlers are registered here and when fired, they're
 * dispatched to application objects that support those events.
 */
class Control
{
  /**
   * @param {Picking}               picking               reference to picking module
   * @param {MasterCamera}          masterCamera          reference to master camera
   * @param {HTMLCanvasElement}     rendererDomElement    reference to HTML canvas element where WebGL is rendered
   * @param {ApplicationWindow}     applicationWindow     reference to application window module
   * @param {PointCloud}            pointCloud            reference to the pointcloud octree instance
   * @param {SettingsStore}         store
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer
   */
  constructor (
    {
      picking, masterCamera, rendererDomElement, applicationWindow, pointCloud,
      store, uiInterfaceForViewer,
    })
  {
    // TODO doc
    this._eventHandlersToOwningObjectsMap = new Map();

    ///////////////////////////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////////////////////////

    /**
     * @type {ApplicationWindow}
     */
    this.applicationWindow = applicationWindow;

    /**
     * @type {Picking}
     */
    this.picking = picking;

    /**
     * @type {MasterCamera}
     */
    this.masterCamera = masterCamera;

    // [DEV]
    Control._instance = this;

    ///////////////////////////////////////////////////////////////////
    // MISC
    ///////////////////////////////////////////////////////////////////

    // TODO watch out for de-selection e.g. via ESC button!
    /**
     * Object which is being dragged or which was clicked last.
     * The object is obviously physical,
     * i.e. is from ._pickableEventReceivers.
     *
     * @type {?Object}
     */
    this.selectedObject = null;

    this._forbidContextMenuOnRightMouseButtonClick();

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
     *
     * @type {*[]}
     */
    this._allEventReceivers = [];

    /**
     * List of objects which have .raycast() method implemented and are thus
     * able to receive mouse events. These object exist physically and have
     * some visual representation on the screen, e.g. sphere, line, cube or
     * something like that. They can receive (all) mouse events (eventually
     * also touch events as well).
     *
     * This can contain a lot of objects, e.g. all graphs from the scene
     * and such.
     *
     * @type {*[]}
     * @private
     */
    this._pickableEventReceivers = [];

    /**
     * List of objects which do not have .raycast() method implemented.
     * These objects do not exist physically (they have no
     * visual representation on the screen), they are interfaces/classes
     * which implement event handlers.
     *
     * They cannot receive onMouseOver, onMouseOut. Their event handling is
     * sometimes a little different than for objects which exists physically,
     * so that is why we even have this list.
     *
     * Usually, this list will not contain much objects, it can very well
     * contain just that one object.
     *
     * @type {*[]}
     * @private
     */
    this._nonpickableEventReceivers = [];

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
     *
     * @type {*[]}
     * @private
     */
    this._pickableEventReceiversAlwaysTested = [];

    ///////////////////////////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////////////////////////

    EventReceiver.call (this, this);

    ///////////////////////////////////////////////////////////////////
    // CAMERA CONTROL STATE FLAGS
    ///////////////////////////////////////////////////////////////////

    // (necessary to init after we mix EventReceivers and init receiver lists)

    /**
     * Flag indicating that camera shouldn't receive any events (if TRUE).
     * The lock is used for example when performing a graph measurement.
     *
     * @type {boolean}
     */
    this.cameraLocked = false;

    /**
     * TRUE when a certain key (currently CTRL) is pressed, otherwise FALSE.
     * If TRUE, then only camera navigation receives events and nothing else.
     *
     * @type {boolean}
     */
    this.cameraForcedControl = false;

    ///////////////////////////////////////////////////////////////////
    // INIT CAMERA NAVIGATION TYPES
    ///////////////////////////////////////////////////////////////////

    /**
     * Manager class for navigation through the scene.
     *
     * @type {MasterNavigation}
     */
    this.masterNavigation = new MasterNavigation (
      {
        masterCamera: this.masterCamera,
        applicationWindow: applicationWindow,
        appControl: this,
        picking: this.picking,
        pointCloud: pointCloud,
        store: store,
        uiInterfaceForViewer: uiInterfaceForViewer,
      }
    );

    ///////////////////////////////////////////////////////////////////
    // INPUT (CONTROL) DEVICES
    ///////////////////////////////////////////////////////////////////

    /**
     * Object representing the mouse.
     *
     * @type {MouseControl}
     */
    this.mouse = new MouseControl (
      {
        applicationWindow: this.applicationWindow,
        picking: picking,
        masterCamera: masterCamera,
        appControl: this,
        htmlElementForNativeEventsRegistration: rendererDomElement,
      }
    );

    /**
     * Object representing the keyboard.
     *
     * @type {KeyboardControl}
     */
    this.keyboard = new KeyboardControl (
      {
        applicationWindow: this.applicationWindow,
        picking: picking,
        masterCamera: masterCamera,
        appControl: this,
        htmlElementForNativeEventsRegistration: document,
      }
    );

    /**
     * Object representing control for mobile phones / tablets / similar devices.
     *
     * @type {TouchControl}
     */
    this.touchControl = new TouchControl (
      {
        applicationWindow: this.applicationWindow,
        picking: picking,
        masterCamera: masterCamera,
        appControl: this,
        htmlElementForNativeEventsRegistration: rendererDomElement,
      }
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /***
   * @returns {Map}
   */
  getEventHandlersToTheirOwningObjectsMap()
  {
    return this._eventHandlersToOwningObjectsMap;
  }

  /**
   * @returns {*[]}
   */
  getPickableEventReceivers()
  {
    return this._pickableEventReceivers;
  }

  // TODO wouldn't it be better to make a 1D array right here? I think we account for the nested array in .callEventHandler or something and it's a little cumbersome there
  /**
   * @returns {[*[], *[]]}
   */
  getNonPickableAndAlwaysTestedPickableReceivers()
  {
    return [this._nonpickableEventReceivers, this._pickableEventReceiversAlwaysTested];
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENT RECEIVERS MANAGEMENT
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Adds one or several objects to the event receivers list.
   *
   * @param {*|*[]}     eventReceiversAddition          list of receivers (or even single object) which shall be added
   * @param {boolean}   [alwaysTestForPickableEvents]   see ._pickableEventReceiversAlwaysTested for info
   */
  addToCurrentEventReceivers (eventReceiversAddition, alwaysTestForPickableEvents)
  {
    if (eventReceiversAddition.constructor !== Array)
    {
      // our implementation works with arrays, so if we have been
      // given a single object, we have to make an array from it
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
   * @param     {*[]}    receivers   an array of event receivers, can contain nested arrays
   * @private
   */
  _divideIntoPickableAndNonpickableEventReceivers (receivers)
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
   * @param {Object}  eventReceiverToRemove   object that will be removed from all event receiver lists
   */
  removeFromEventReceivers (eventReceiverToRemove)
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
   *
   * @private
   */
  _forbidContextMenuOnRightMouseButtonClick()
  {
    window.addEventListener ("contextmenu", function (event)
    {
      event.preventDefault();
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // CAMERA LOCKING
  //////////////////////////////////////////////////////////////////////////////

  // TODO rename to forceNavigationControl?
  /**
   * Checks if we can force the application to control the camera (navigation)
   * instead of e.g. manipulation with a graph.
   *
   * @returns {boolean}   TRUE if it's allowed to force control the camera
   * @private
   */
  _canForceCameraControl()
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
  forceCameraControl()
  {
    if (this._canForceCameraControl())
    {
      this[EventTypes.onCameraForceStart]();
    }
  }

  /**
   * Stops forced camera control.
   */
  stopForcingCameraControl()
  {
    this[EventTypes.onCameraForceEnd]();
  }

  /**
   * Locks the camera (navigation). This means that the navigation will be
   * temporarily disabled, i.e. events that normally trigger navigation events
   * won't be forwarded to the nevigation (happens e.g. when manipulating
   * with a graph).
   */
  lockCamera()
  {
    this.cameraLocked = true;
  }

  /**
   * Unlocks the camera (navigation). The navigation will again react normally
   * at events.
   */
  unlockCamera()
  {
    this.cameraLocked = false;
  }

  /**
   * Checks if camera (navigation) can actually change the view, i.e. if the
   * events that trigger navigation operations can be forwarded to the
   * navigation class.
   *
   * @returns {boolean}
   */
  canCameraReceiveEvents()
  {
    return (!this.cameraLocked || this.cameraForcedControl);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates camera controls with elapsed delta time since the last frame.
   *
   * @param {number} delta    time elapsed since the last frame
   */
  update (delta)
  {
    this.masterNavigation.curNavigation.update (delta);

    this.mouse.update();
    // // we need to reset the delta of wheel like this, since there's no event
    // // like "onMouseWheelEnd"
    // this.mouse.resetWheelDelta();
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
  [EventTypes.onCameraForceStart] (event)
  {
    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onCameraForceStart, event];

    ////////////////////////////////////////////////////////////

    this.cameraForcedControl = true;

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    this.fireEvent (this.masterNavigation.curNavigation, ...eventCallParams);

    // this is the most important:
    //////////////////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
    //////////////////////////////////////////////////////////////////////////

    // TODO call event handler also for pickable?
    this.fireEvent (
      this.getNonPickableAndAlwaysTestedPickableReceivers(),
      ...eventCallParams
    );
  }

  /**
   * Fired once when user stops forcing the camera to orbit (currently by
   * releasing the CTRL key).
   */
  [EventTypes.onCameraForceEnd] (event)
  {
    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = [EventTypes.onCameraForceEnd, event];

    ////////////////////////////////////////////////////////////

    this.cameraForcedControl = false;

    ////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF CAMERA CONTROLS
    ////////////////////////////////////////////////////////////

    this.fireEvent (this.masterNavigation.curNavigation, ...eventCallParams);

    // this is the most important:
    //////////////////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLERS OF ALL NON-PICKABLE OBJECTS
    //////////////////////////////////////////////////////////////////////////

    // TODO call event handler also for pickable?
    this.fireEvent (
      this.getNonPickableAndAlwaysTestedPickableReceivers(),
      ...eventCallParams
    );
  }

  // emit event like this:
  test()
  {
    this._appControl.onCustomTest (
      {
        eventCaller: this,
      });
    this.fireEvent (Control._instance, "onCustomTest",
      {
        myNameIs: "Slim Shady",
      }, this);

    Control._instance.emitEvent ("onCustomTest",
      {
        myNameIs: "Slim Shady",
      }, this);
  }

  onCustomTest (event)
  {
    ////////////////////////////////////////////////////////////
    // EVENT HANDLER CALL PARAMS DEFINITION
    ////////////////////////////////////////////////////////////

    const eventCallParams = ["onCustomTest", event];

    this.fireEvent (
      this._allEventReceivers,
      ...eventCallParams
    );
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENT HANDLER CALLING METHODS
  //////////////////////////////////////////////////////////////////////////////

  // Note: Methods from EventReceiver delegate their calls to these.
  // Since this class also uses EventReceiver mixin, the methods in mixin and
  // here cannot have same names. For consistency, we use methods from
  // EventReceiver even in this class, although we could use .callEventHandler()
  // and .callMasterEventHandler()

  /**
   * Fires event handler on the given object or list of objects.
   * Use if you know/have object which owns the event handler.
   *
   * The method supports passing either single object, array of object,
   * or nested array of objects. Examples:
   *
   * (the ... denotes remaining arguments not included for clarity)
   *
   * .callEventHandler (singleObject, ...)
   * .callEventHandler ([object1, object2], ...)
   * .callEventHandler ([ [object1, object2], [object3, object4] ], ...)
   * .callEventHandler ([ [object1, object2], singleObject ], ...)
   *
   * Most of the time, you should use this method to call event handlers of
   * application objects instead of calling them directly, because the method
   * checks for null/undefined objects, whether the object can currently receive
   * events and such, plus we can pass along a reference to the object that
   * initiated the event.
   *
   * Calls the underlying ._callEventHandler method for the actual
   * event execution.
   *
   * @param   {?Object|Object[]|Object[][]} objectWithHandlerOrArray    object which owns the event handler function or an array of such objects
   * @param   {EventTypes|Function}         eventHandler                enum for the event handler, or reference to the event handler function itself (can be unbounded)
   * @param   {AppEvent}                    [event]
   * @param   {Object}                      [eventCaller]               object which called this method
   * @returns {boolean}                                                 TRUE if at least one eventHandler was executed and returned true
   */
  callEventHandler (objectWithHandlerOrArray, eventHandler, event = {}, eventCaller)
  {
    /////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////

    // the object which shall own the handler does not exist,
    // or the passed event handler doesn't exist
    if (!objectWithHandlerOrArray || !eventHandler)
    {
      return false;
    }

    const receivedArray = Array.isArray (objectWithHandlerOrArray);

    // if we should call event for multiple objects and we receiver a reference
    // to some function, it's probably a mistake
    if (receivedArray && (eventHandler.constructor === Function))
    {
      console.warn (`Receiver event handler as a function reference, but the 
    method is called for multiple objects. This is probably a mistake and 
    you should pass event enum instead.`);
    }

    /////////////////////////////////////
    // EVENT OBJECT UPDATE
    /////////////////////////////////////

    // if caller chain list hasn't been initialized, init it
    if (!event.eventCallerChain)
    {
      event.eventCallerChain = [];
    }

    // add current event caller to the caller chain list
    if (eventCaller)
    {
      event.eventCallerChain.push (eventCaller);
    }

    // event caller passed, but it's not written in the event object yet, write it
    // if (!event.eventCaller && eventCaller)
    // {
    //   event.eventCaller = eventCaller;
    // }

    /////////////////////////////////////
    // CALLING EVENT HANDLER
    /////////////////////////////////////

    // if single item, convert to array
    if (!receivedArray)
    {
      objectWithHandlerOrArray = [objectWithHandlerOrArray];
    }

    let handlersCalledResult = false;
    for (let curObjectWithHandlerOrArray of objectWithHandlerOrArray)
    {
      let objectsWithHandlers;

      // array element is another array? pull elements out from it.
      // this happens when we call the method like:
      // .callEventHandler ([[object1, object2], object3])
      if (Array.isArray (curObjectWithHandlerOrArray))
      {
        objectsWithHandlers = [...curObjectWithHandlerOrArray];
      }
      // single item (i.e. object3 from example above)? make an array from it
      else
      {
        objectsWithHandlers = [curObjectWithHandlerOrArray];
      }

      // execute specified event handler for each object
      for (let curObjectWithHandler of objectsWithHandlers)
      {
        const curHandlerResult = this._callEventHandler (curObjectWithHandler, eventHandler, event);

        // we use OR, since when process an array, we are interested if at
        // least one handler has been executed or none at all
        handlersCalledResult = handlersCalledResult || curHandlerResult;
      }
    }

    return handlersCalledResult;
  }

  /**
   * Calls an event handler if the handler exists. Object with the handler is
   * guaranteed to exist.
   *
   * Should never be called directly, only from .callEventHandler() !
   *
   * @param   {!Object}               objectWithHandler   object which owns the event handler function
   * @param   {EventTypes|Function}   eventHandler        enum for the event handler, or reference to the event handler function itself (can be unbounded)
   * @param   {AppEvent}              event
   * @returns {boolean}                                   TRUE if the event handler was executed and returned true, otherwise FALSE
   * @private
   */
  _callEventHandler (objectWithHandler, eventHandler, event)
  {
    /////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////

    const eventHandlerPassedAsFunction = (eventHandler.constructor === Function);

    // if the event handler is a Function, it surely exists; otherwise look into
    // the object if it contains the event handler
    const handlerExists = eventHandlerPassedAsFunction ? true : objectWithHandler[eventHandler];

    // verify that object supports receiving events
    if (typeof objectWithHandler.canReceiveEvents === "undefined")
    {
      console.error (`Object doesn't support event receiving (it doesn't
    implement EventReceiver interface). Object: `, objectWithHandler);

      return false;
    }

    /////////////////////////////////////
    // EVENT HANDLER CALLING
    /////////////////////////////////////

    // we know for sure that object which owns the event handler exists,
    // now we check if the handler exists
    if (handlerExists)
    {
      // if the .canReceiveEvents is false, then we won't
      // fire the handler (it means that the object is not meant to be active,
      // thus also no interaction for it)
      if (!objectWithHandler.canReceiveEvents)
      {
        return false;
      }
      // fire otherwise
      else
      {
        let handlerResult;
        if (eventHandlerPassedAsFunction)
        {
          // don't forget to bind the object to the event handler method we're
          // calling
          handlerResult = eventHandler.call (objectWithHandler, event);
        }
        else
        {
          handlerResult = objectWithHandler[eventHandler] (event);
        }

        // if we get anything other than false, it is considered true
        // (i.e. null, undefined and true are true to us)
        return (handlerResult !== false);
      }
    }
    else
    {
      //console.log(`object doesn't have event handler:`, objectWithHandler, eventHandler);
      return false;
    }
  }

  /**
   * Fires the event using its master event handler (there, it's likely that
   * all application objects will receive the event, but it's not necessary;
   * the mater event handler decides what to do).
   *
   * Used when you don't know/have specific object for which you want to fire
   * the event (i.e. generally when you want ALL object react to this event,
   * if they can... but again, it depends on the master event handler to which
   * objects it will relay the event to).
   *
   * @param   {EventTypes}  eventHandlerType  enum for the event handler
   * @param   {AppEvent}    [event]
   * @param   {Object}      [eventCaller]     object which called this method
   * @returns {boolean}
   */
  callMasterEventHandler (eventHandlerType, event, eventCaller)
  {
    //////////////////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////////////////

    if (eventHandlerType.constructor === Function)
    {
      console.error(`It's not possible to emit events where event
      handler is a reference to a function. You cannot know which objects will 
      respond to the emitted event. Thus it doesn't make sense to 
      pass a specific function as an event handler. You shall pass an event
      type enum instead.`);

      throw new Error("Cannot emit event when event handler is passed as a function reference.");
    }

    //////////////////////////////////////////////
    // EVENT EMITTING
    //////////////////////////////////////////////

    // we need to find out where the "master" event handler for the event
    // is stored, and execute it
    // (if the event handler isn't stored in a map, then it doesn't belong to
    // any input device, and is likely stored on this control class; it's also
    // probably some kind of custom event)
    const objectWithHandler = this._eventHandlersToOwningObjectsMap.get (eventHandlerType) || this;

    return this.callEventHandler (objectWithHandler, eventHandlerType, event, eventCaller);
  }
}

Object.assign (Control.prototype,
  EventReceiver.prototype
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 * @type {Control}
 * @private
 */
Control._instance = null;

////////////////////////////////////////////////////////////////////////////////
// EXPORTS
////////////////////////////////////////////////////////////////////////////////

export {Control};

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

// --- EVENT HANDLERS ---
// Each new used event handler must be defined in EventTypes,
// see the code for usage.

// Non-pickable objects receive all events except mouse over / mouse out, that's
// how it works. It is up to us not to define retarded event handlers in them.

// Camera controls object receive all events, except mouse over / mouse out.

// Pickable object are source for raycasting, i.e. determining which object
// is hovered (under the mouse).
// Current hovered object receives all events.

// In each event handler, it goes typically like this:
// execute event handler for camera control
// execute event handler for hovered object
// execute event handler for ALL non-pickable objects
// execute event handler for all objects that should always receive events

// --- CAMERA FORCE CONTROL ---
// If user holds CTRL, then only camera receive events
// regardless of what mode the application currently is. Useful e.g. when we
// need to shift view during graph insertion.
// For this to work, we must make sure that no event execute handlers of
// objects if this.cameraForcedControl is true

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
// pointcloud, but no point was picked. Then it may be useful for us to
// signalize that nothing really happened, so we
// return false from that event handler. We can work with this information
// later (this is used e.g. when we decide whether we shall orbit with
// camera or not in onDrag)