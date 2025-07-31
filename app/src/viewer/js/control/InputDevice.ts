import {EventfulMixin} from "./EventfulMixin";
import {EventTypes} from "./EventTypes";
import {MasterCamera} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {Controller} from "./Controller";
import {Picking} from "../picking/Picking";

////////////////////////////////////////////////////////////////////////////////

/**
 * Defines mapping between all events of an input device and native browser
 * events. Used during initialization of the input devices to register input
 * device for given events, and to add event listeners for native events.
 *
 * Keys are event type enums.
 * Value can be either string or null. If it's string, then it's a native name
 * of the event type (e.g. for our onMouseWheel event, native event name is
 * "wheel"). If it's a null, then event type doesn't have native equivalent
 * (or we don't want to register it for some reason).
 *
 * For further info, see docs.
 *
 * @see [documentation] input_events.md
 */
export type InputDeviceEventsToNativeMap = Map<EventTypes,string | null>;

export type InputDeviceOpts =
  {
    applicationWindow: ApplicationWindow,
    picking: Picking,
    masterCamera: MasterCamera,
    appControl: Controller,
    htmlElementForNativeEventsRegistration: HTMLElement | Document,
  };

////////////////////////////////////////////////////////////////////////////////

abstract class InputDevice extends EventfulMixin()
{
  protected _applicationWindow: ApplicationWindow;
  protected _picking: Picking;
  protected _masterCamera: MasterCamera;
  protected _appControl: Controller;

  isInputDevice = true;

  inputDeviceEventsToNativeMap: InputDeviceEventsToNativeMap;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor (
    {
      applicationWindow,
      picking,
      masterCamera,
      appControl,
      htmlElementForNativeEventsRegistration = document
    }: InputDeviceOpts,
    inputDeviceEventsMap: InputDeviceEventsToNativeMap)
  {
    super();

    ////////////////////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////////////////////

    this._applicationWindow = applicationWindow;
    this._picking = picking;
    this._masterCamera = masterCamera;
    this._appControl = appControl;

    this.isInputDevice = true;

    this.inputDeviceEventsToNativeMap = inputDeviceEventsMap;

    ////////////////////////////////////////////////////////////
    // MIXINS
    ////////////////////////////////////////////////////////////

    this.initEventfulMixin (appControl,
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
   * Registers native browser event listeners all event definition that are relevant
   * for the input device.
   *
   * This is actually how we will intercept events from the user. For example,
   * by calling the method with eventType = EventTypes.onMouseDown, and
   * htmlElement = document, the method would produce something like this:
   *
   * document.addEventListener ("mousedown", event => ... we handle event);
   *
   * @param inputDeviceEventsToNativeMap  contains native listeners that will be registered on htmlElement
   * @param htmlElement                   element on which we will register native event listeners from .inputDeviceEventsToNativeMap
   */
  protected _registerNativeEventListenersForInputDevice (inputDeviceEventsToNativeMap: InputDeviceEventsToNativeMap, htmlElement: HTMLElement | Document)
  {
    /////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////

    if (!inputDeviceEventsToNativeMap)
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

    // for safety checking so we won't register single event multiple times
    const eventHandlersMap = new Map<EventTypes, InputDevice>();

    for (let [eventType, nativeEventName] of inputDeviceEventsToNativeMap)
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

      // register only if the native event name is specified (if it's empty,
      // the event doesn't have native equivalent!)
      if (nativeEventName)
      {
        htmlElement.addEventListener (nativeEventName, event =>
        {
          this.fireEvent (this, eventType, event, htmlElement);
        });
      }
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {InputDevice};
