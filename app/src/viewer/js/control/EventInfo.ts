import {EventTypes} from "./EventTypes";
import {EventfulInterface} from "./EventfulMixin";

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents object that can receive/fire events.
 */
export type EventfulObject = any;

export type InputDeviceNativeEvent = KeyboardEvent | MouseEvent | WheelEvent | TouchEvent;

////////////////////////////////////////////////////////////////////////////////

/**
 * Information about an event. Contains reference to the native event, as well
 * as custom data.
 */
class EventInfo
{
  /**
   * (Native) event from native event listener that triggered
   * the (application) event.
   */
  nativeEvent?: InputDeviceNativeEvent;

  /**
   * List of objects that received this event so far. For example, if a click
   * event is fired from mouse over a graph glyph, the event caller chain may
   * look like this: [mouse, glyph, graph]
   */
  eventCallerChain: EventfulObject[] = [];

  /**
   * Type of the (application) event. Usually it's one of the EventTypes, but
   * can be also a function (this is used e.g. in classes that deal with
   * construction of graphs)
   */
  eventHandler: EventTypes | Function;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 nativeEvent,
                 caller,
                 eventHandler
               }:
                 {
                   nativeEvent?: InputDeviceNativeEvent,
                   caller?: EventfulObject,
                   eventHandler: EventTypes | Function
                 }
  )
  {
    this.nativeEvent = nativeEvent;
    this.eventHandler = eventHandler;

    if (caller)
    {
      this.addToEventCallerChain (caller);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  addToEventCallerChain (caller: EventfulObject)
  {
    this.eventCallerChain.push (caller);
  }
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Retrieves the first object that called (fired, initiated) this event.
 * Note that input devices like mouse, keyboard etc., although technically
 * they ARE usually first objects that call an event, we don't consider
 * them as such and we make sure not to add them to the chain. The first object
 * is thus typically an application object, usually with a physical
 * representation - the prime example would be a glyph that
 * represents a graph node.
 */
function getOriginalEventCaller (event: EventInfo): EventfulObject
{
  if (!event || !event.eventCallerChain || (event.eventCallerChain.length === 0))
  {
    return null;
  }

  return event.eventCallerChain[0];
}

/**
 * Retrieves the last object that called (fired, but it would be more precise to
 * say forwarded/delegated) this event. Like classic DOM Events, our events
 * also kind-of bubble-up (although we do the bubbling manually
 * by calling .fireEvent() ).
 *
 * Motivation for usage:
 * Sometimes we aren't that much interested in the original event
 * caller, which is often some glyph - such info is not very useful (glyphs
 * can be used for variety of stuff, how do we know how to react at the event).
 * But because of the bubbling, the original caller forwards the event up and
 * ultimately, it reaches some object like graph node, and THAT'S useful -
 * if we know that the last event caller is graph node, it's a signal for us
 * that we shall manipulate with the node.
 */
function getLastEventCaller (event: EventInfo): EventfulObject
{
  if (!event || !event.eventCallerChain || (event.eventCallerChain.length === 0))
  {
    return null;
  }

  return event.eventCallerChain[event.eventCallerChain.length - 1];
}

////////////////////////////////////////////////////////////////////////////////

export {EventInfo, getOriginalEventCaller, getLastEventCaller};
