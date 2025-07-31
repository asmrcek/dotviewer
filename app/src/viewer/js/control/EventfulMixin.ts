import {Constructor} from "../../../types/types";
import {Controller} from "./Controller";
import {EventfulObject, EventInfo, InputDeviceNativeEvent} from "./EventInfo";
import {EventTypes} from "./EventTypes";

////////////////////////////////////////////////////////////////////////////////

export type EventfulMixinOpts =
{
  canReceiveEvents?: boolean,
  alwaysTestForPickableEvents?: boolean,
  addToReceiversList?: boolean,
}

// TODO Maybe there's some better way to handle this, but I don't know.
/**
 * We need to also define interface of our EventfulMixin separately from the
 * EventfulMixin class - that's because some other mixins (like GlyphManagerMixin)
 * use stuff from EventfulMixin. So, we import the EventfulInterface in those
 * mixins and we mark them as that they implement the EventfulInterface in order
 * to have correct type checks. However, the implementation in them is empty!!!
 * All methods and properties are marked as abstract in them so they don't
 * override the actual implementation provided by EventfulMixin.
 */
export interface EventfulInterface
{
  canReceiveEvents: boolean;

  fireEvent (objectWithHandlerOrArray: EventfulObject | EventfulObject[] | null | undefined, eventHandler: EventTypes | Function, event: InputDeviceNativeEvent | EventInfo | null | undefined, eventCaller?: EventfulObject);
  _removeFromEventsReceivers();
}

////////////////////////////////////////////////////////////////////////////////

/**
 * IMPORTANT:
 *
 * If the class that mixes in this mixin wishes to e.g. define getter and setter
 * for .canReceiveEvents, it must define them before .initEventfulMixin() is
 * called in it, and using Object.defineProperty or Object.defineProperties(),
 * i.e. like this:
 *
 * class SomeClass extends EventfulMixin()
 * {
 *   constructor (...)
 *   {
 *     ...
 *
 *     Object.defineProperties (this,
 *     {
 *       canReceiveEvents:
 *       {
 *         get()
 *         {
 *           // custom logic
 *         },
 *
 *         set (value)
 *         {
 *           // custom logic
 *         },
 *       }
 *     });
 *
 *     this.initEventfulMixin (...);
 *
 *     ...
 *   }
 * }
 *
 * The mixing class CANNOT define it in its body, i.e. this WON'T work:
 *
 * class SomeClass extends EventfulMixin()
 * {
 *   constructor (...)
 *   {
 *     ...
 *   }
 *
 *   get canReceiveEvent()
 *   {
 *     // WON'T WORK
 *   }
 *
 *   set canReceiveEvent()
 *   {
 *     // WON'T WORK
 *   }
 * }
 *
 * The reason is that if some class extends SomeClass, then it won't inherit
 * the getter/setter for canReceiveEvent, but instead it will use the plain
 * old .canReceiveEvent field.
 */
function EventfulMixin<TBase extends Constructor> (Base: TBase = Object as any)
{
  let _appControl: Controller;

  abstract class EventfulMixinBase extends Base
  {
    /**
     * Flag indicating whether the object that uses this mixin can receive and
     * emit events.
     */
    canReceiveEvents: boolean;

    isInEventReceiversLists: boolean = false;

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZER ---
////////////////////////////////////////////////////////////////////////////////

    protected initEventfulMixin (appControl: Controller,
                                 {
                                   canReceiveEvents = true,
                                   alwaysTestForPickableEvents = false,
                                   addToReceiversList = false,
                                 } : EventfulMixinOpts = {})
    {
      this.canReceiveEvents = canReceiveEvents;

      _appControl = appControl;

      if (addToReceiversList)
      {
        appControl.addToCurrentEventReceivers (this, alwaysTestForPickableEvents);
      }
    }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

    ////////////////////////////////////////////////////////////////////////////
    // EVENT DELEGATION
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Fires, i.e. delegates the event further "up". ALWAYS use this method to
     * call event handler, never call them directly.
     *
     * @see Controller#callEventHandler
     */
    fireEvent (objectWithHandlerOrArray: EventfulObject | EventfulObject[] | null | undefined, eventHandler: EventTypes | Function, event: InputDeviceNativeEvent | EventInfo | null | undefined, eventCaller?: EventfulObject)
    {
      return _appControl.callEventHandler (objectWithHandlerOrArray, eventHandler, event, eventCaller)
    }

    /**
     * Removes the object from the list of receiving objects.
     * Called usually when we're "destroying" the object.
     */
    protected _removeFromEventsReceivers()
    {
      _appControl.removeFromEventReceivers (this);
    }
  }

  return EventfulMixinBase;
}

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*
//////////////////////////////////////////////////////////////////////
// HOW EVENTS ARE HANDLED IN THE APPLICATION
// ROLE OF .addToReceiversList
//////////////////////////////////////////////////////////////////////

 Objects in event receivers list receive events from input devices.
 The fact that an object can receive events (uses this mixin) doesn't mean
 that it SHOULD receive events from input devices! Typically, an object has
 some hierarchy, with multiple child objects, all of which can receive events.
 And typically, only the object is added to event receiver lists and receives
 events from input devices. When it does receive an event, it has its own
 logic to determine what to do with that event. Example - hierarchy of
 objects in graphs (distance measurement, angle measurement etc.):

 (it's simplified, we left out edges):

 Graph (uses EventfulMixin, is in receiver lists)
 |
 |
 Graph nodes (uses EventfulMixin)
  |
  |
  |_ Glyphs that visualize graph nodes (uses EventfulMixin)

 As you can see, graph nodes and their glyphs are event receivers, but they
 are NOT added into receiver lists! Only their (parent) Graph is.
 Let's suppose we have a graph called OurGraph in the scene, and another
 graph called OtherGraph in the scene, and we'll move a mouse over a node
 that is in the OurGraph. This is what happens:

 (mouse move event fired)
 |
 mouse input device class detects that event and handles it in
 its onMouseMove() event handler
    - objects in pickable event receivers list are raycasted
     |
     |
    SomeGraph and OurGraph calls its .raycast() method (this method usually raycasts all event receivers that have physical representation)
       |
       |
       .raycast() method is called on each Graph node
       |
       |
       .raycast() method is called on each Glyph owned by the Graph node
       |
       |
       .raycast() method is called on (Three.js) THREE.Mesh that represent a Glyph
       |
       |
       Three.js performs the raycasting and tells us whether the Mesh is under the mouse or not

  => After .raycast() cascade of SomeGraph and OurGraph is finished, we have
  a list of THREE.Meshes that are under the mouse cursor.
  In our hypothetical case, a THREE.Mesh representing a Glyph that represents
  a Graph node from OurGraph.
  |
  |
  Glyph calls .onMouseMove() event
  |
  |
  Graph node receives .onMouseMove() event
  ... here we perform a custom logic, either the node performs some action
  like highlighting its Glyph in a different color, but it can also forward
  the event up to the OurGraph's .onMouseMove() event handler

  So to sum it up:
  - only the "high-logic" objects like Graphs (or BoxVolumes etc.) are added
    into the list event receivers and receive events from input devices
  - almost all objects that are part of "high-logic" object's hierarchy are
    event receivers, but are NOT added to the list of event receivers
  - when a "high-level" object receives an event from input device, it will
    perform raycasting and detects whether any THREE.Mesh that is used to
    visualize the object or any of its sub-objects is under the mouse
  - the (closest) THREE.Mesh that is under the mouse will fire event handler
    of the object that it visualizes
  - the events can be forwarded up in the hierarchy of the "high-level" object

  Be aware that in order to forward event up in the hierarchy, all
  objects in the hierarchy need to implement event handler for it. Especially
  the first object in the hierarchy that gets the event, i.e. Glyph. I spent
  too much time wondering why the fuck isn't the event forwarded, only to
  discover that Glyph.ts doesn't contain event handler for that particular
  type of event, so upper objects in the hierarchy couldn't get it.

 ---

 Usually, we add Graphs, BoxVolumes etc. to event receivers lists.
 We don't add manipulation classes that handle manipulation with these; their
 event handlers are called in the same fashion as event handlers of sub-objects
 of "high-level" objects like Graphs.

 We also don't add input devices instances to event receivers lists, since that
 would fuck things up - they pick up native events.

 Also we don't add instances of navigations (orbit, fly, drag), because they are special
 as far as event handling goes: when we catch an event, then depending on the
 current navigation type, we decide to which navigation we'll forward the
 event to. Since inactive navigation definition should have .canReceiveEvents
 to false (which would prevent them from reacting to an event if they aren't
 active), it would seem that we could add them to receivers list and everything
 would be okay, but that's not the case, because we must make sure that
 navigation events are fired exactly before/after the events of application
 objects (this logic is handled in event handlers of mouse/keyboard control).
 So we don't add them to event receivers list.
*/

////////////////////////////////////////////////////////////////////////////////

export {EventfulMixin};
