import {EventReceiver} from "./EventReceiver.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Defines which events does the input device handle. Used during initialization
 * of the input devices to register input device for given events, and to
 * add event listeners for native events.
 *
 * Keys are event type enums.
 * Value can be either string or null. If it's string, then it's a native name
 * of the event type (e.g. for our onMouseWheel event, native event name is
 * "wheel"). If it's a null, then event type doesn't have native equivalent
 * (or we don't want to register it for some reason).
 *
 * For further info, see docs at the end of the file.
 *
 * @typedef {Map.<EventTypes,?string>} InputDeviceEventsMap
 */

/**
 * @abstract
 * @mixes   {EventReceiver}
 */
class InputDevice
{
  /**
   *
   * @param {ApplicationWindow} applicationWindow
   * @param {Picking}           picking
   * @param {MasterCamera}      masterCamera
   * @param {Control}           appControl
   */
  constructor ({applicationWindow, picking, masterCamera, appControl, htmlElementForNativeEventsRegistration = document}, inputDeviceEventsMap)
  {
    ////////////////////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////////////////////

    // TODO make protected, with _
    /**
     * @type {ApplicationWindow}
     * @protected
     */
    this.applicationWindow = applicationWindow;

    /**
     * @type {Picking}
     * @protected
     */
    this._picking = picking;

    /**
     * @type {MasterCamera}
     * @protected
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Control}
     * @protected
     */
    this._appControl = appControl;

    ////////////////////////////////////////////////////////////
    // MIXINS
    ////////////////////////////////////////////////////////////

    EventReceiver.call (this, appControl,
      {
        // IMPORTANT!!! We don't add input devices to receivers lists, even
        // though they're event receivers. That's because unlike regular
        // object that are event receivers, input devices are special, since
        // they listen for the (native) events itself, i.e. they're the first
        // ones to know about the event. It would cause endless loop if we
        // would add input devices to receivers lists!
        addToReceiversList: false,
      });

    ////////////////////////////////////////////////////////////
    // EVENT REGISTRATION
    ////////////////////////////////////////////////////////////

    // TODO add inputDeviceEventsMap
    this._registerNativeEventListenersForInputDevice (inputDeviceEventsMap, htmlElementForNativeEventsRegistration);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  update()
  {
    // empty, for now
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENT LISTENERS REGISTRATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Registers native browser event listeners all event types that are relevant
   * for the input device.
   *
   * This is actually how we will intercept events from the user. For example,
   * by calling the method with eventType = EventTypes.onMouseDown, and
   * htmlElement = document, the method would produce something like this:
   *
   * document.addEventListener ("mousedown", event => ... we handle event);
   *
   * @param {InputDeviceEventsMap}  inputDeviceEventsMap  map of event handlers for the input device
   * @param {HTMLElement}           htmlElement           element which will have registered event listener
   * @protected
   */
  _registerNativeEventListenersForInputDevice (inputDeviceEventsMap, htmlElement)
  {
    /////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////

    if (!inputDeviceEventsMap)
    {
      throw new Error("No map given for event registration.");
    }

    if (!htmlElement)
    {
      throw new Error("No HTML element given for event registration.");
    }

    /////////////////////////////////////////////////////
    // REGISTRATION
    /////////////////////////////////////////////////////

    const eventHandlersMap = this._appControl.getEventHandlersToTheirOwningObjectsMap();

    for (let [eventType, nativeEventName] of inputDeviceEventsMap)
    {
      ///////////////////////////////
      // EVENT HANDLERS REGISTRATION
      ///////////////////////////////

      // safety check
      if (eventHandlersMap.has (eventType))
      {
        console.warn(`The event handlers map already has a record for the 
        given event type: `, eventType);
      }

      eventHandlersMap.set (eventType, this);

      ///////////////////////////////
      // NATIVE EVENT LISTENERS
      ///////////////////////////////

      // register only if specified in the map
      if (nativeEventName)
      {
        htmlElement.addEventListener (nativeEventName, event =>
        {
          this.fireEvent (this, eventType, event);
        });
      }
    }
  }

}

Object.assign (InputDevice.prototype,
  EventReceiver.prototype,
);

export {InputDevice};

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////
// InputDeviceEventsMap
////////////////////////////////////////////////////////////////////

/*
The InputDeviceEventsMap map has 2 purposes:

1) So we know which event types the input device handle. This is important,
because when we want to call an event handler of some event type using the
.callEventHandler(), we need to know on which object the "master" event handler
(i.e. the first event handler that is fired for the event) is stored;
whether it's stored on mouse input device object, touch object, keyboard
object, etc. or at no object at all (then we assume it's stored on the
main controller class). Otherwise, we wouldn't be able to execute event
handlers for event types, since we wouldn't know where they are.

2) So we can register native event handlers on the HTML document/elements
for the event types that have native browser event handlers.
This is actually how we receive input from the user.

There are a lot of event handlers that, even though present in our
application, do not have mapping to native events.
These are e.g. mouseOver, mouseOut, mouseDrag, mouseClick.
It's because native event handlers of these operate on DOM elements,
which isn't much useful for us since we render 3D stuff. How can
browser know, for example, that the mouse is over a glyph? It cannot.
We actually emulate those events and fire them from the
What we're doing is that we're using the "basis" mouse
events (mousedown, mouseup, mousemove, wheel) and inside them, we
analyze the situation ourselves and eventually fire emulated mouseOver,
mouseOut etc.
This principle applies also for all other types of
events (keyboard, touch, ...)

As for keyboard events, we only use keydown and keyup, and we emulate
keypress, even though native keypress is available. That's because
using the native keypress along keydown and keyup would not work very
well.
*/

////////////////////////////////////////////////////////////////////////////////



