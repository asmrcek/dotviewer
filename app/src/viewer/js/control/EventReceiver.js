
////////////////////////////////////////////////////////////////////////////////

// It's highly recommended to read docs at the end of the file that tries to
// explain how event handling in the application is carried out.

/**
 * Mixin that allows object to receive and emit events.
 *
 * @param {Control} appControl                      reference to the control module
 * @param {boolean} [canReceiveEvents]              indicates whether the object can initially receive events (i.e. its event handlers can be fired)
 * @param {boolean} [alwaysTestForPickableEvents]   TRUE if an object should be always tested for pickable events (like mouseover etc.), even when it's not currently "active" (see docs for ._pickableEventReceiversAlwaysTested in the application); usually true only for graph nodes
 * @param {boolean} [addToReceiversList]            TRUE if the object should be added to list of event receivers; usually TRUE only for high-level objects like Graphs or BoxVolumes etc., see docs at the end of the file
 * @mixin
 */
function EventReceiver (appControl,
                        {
                          canReceiveEvents = true,
                          alwaysTestForPickableEvents = false,
                          addToReceiversList = false,
                        } = {})
{
  // init only if it's not already defined (the objects that mixes this mixin
  // often have this property)
  if (typeof this._appControl === "undefined")
  {
    this._appControl = appControl;
  }

  /**
   * Flags indicating whether the object that uses this mixin can receive and
   * emit events.
   *
   * @type {boolean}
   */
  this.canReceiveEvents = canReceiveEvents;

  if (addToReceiversList)
  {
    appControl.addToCurrentEventReceivers (this, alwaysTestForPickableEvents);
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

Object.assign (EventReceiver.prototype,
  {
    // Don't define getters and setters here, see GlyphManager.js for info

    ////////////////////////////////////////////////////////////////////////////
    // EVENT DELEGATION AND EMITTING
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Fires, i.e. delegates the event further "up". ALWAYS use this method to
     * call event handler, never call them directly.
     *
     * @see Control#callEventHandler
     */
    fireEvent (objectWithHandlerOrArray, eventHandler, event, eventCaller)
    {
      return this._appControl.callEventHandler (objectWithHandlerOrArray, eventHandler, event, eventCaller);
    },

    /**
     * Emits the given event and sets the event caller to the current object.
     *
     * @see   Control#emitEvent
     */
    emitEvent (eventType, event)
    {
      this._appControl.callMasterEventHandler (eventType, event, this);
    },

    /**
     * Removes the object from the list of receiving objects.
     * Called usually when we're "destroying" the object.
     *
     * @protected
     */
    _removeFromEventsReceivers()
    {
      this._appControl.removeFromEventReceivers (this);
    },
  }
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Retrieves the first object that called (fired, initiated) this event.
 * Note that input devices like mouse, keyboard etc., although technically
 * they ARE usually first objects that call an event, we don't consider
 * them as such. The first object is typically an application object, usually
 * with a physical representation - the prime example would be a glyph that
 * represents a graph node.
 *
 * @param   {AppEvent} event
 * @returns {Object}
 */
EventReceiver.getOriginalEventCaller = function getOriginalEventCaller (event)
{
  if (!event || !event.eventCallerChain || (event.eventCallerChain.length === 0))
  {
    return null;
  }

  return event.eventCallerChain[0];
};

/**
 * Retrieves the last object that called (fired, but it would be more precise to
 * say forwarded) this event. Like classic DOM Events, our events also kind-of
 * bubble-up.
 *
 * Motivation for usage:
 * Sometimes we aren't that much interested in the original event
 * caller, which is often some glyph - such info is not very useful (glyphs
 * can be used for variety of stuff, how do we know how to react at the event).
 * But because of the bubbling, the original caller forwards the event up and
 * ultimately, it reaches some object like graph node, and THAT'S useful -
 * if we know that the last event caller is graph node, it's a signal for us
 * that we shall manipulate with the node.
 *
 * @param   {AppEvent} event
 * @returns {Object}
 */
EventReceiver.getLastEventCaller = function getLastEventCaller (event)
{
  if (!event || !event.eventCallerChain || (event.eventCallerChain.length === 0))
  {
    return null;
  }

  return event.eventCallerChain[event.eventCallerChain.length-1];
};

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*

//////////////////////////////////////////////////////////////////////
// EXAMPLE USAGE - SIMPLE
//////////////////////////////////////////////////////////////////////

class Animal
{
  constructor ({appControl, animalName})
  {
    this.animalName = animalName;

    // mix in properties from the mixin
    EventReceiver.call (this, appControl);
  }
}

// apply the mixin (mix in its prototype methods)
Object.assign (Animal.prototype,
  EventReceiver.prototype
);

Now each Animal instance will contain .canReceiveEvents property, and prototype
of the Animal will contain emitEvent() method. It's that simple.

//////////////////////////////////////////////////////////////////////
// EXAMPLE USAGE - ADDITIONAL CONDITION
//////////////////////////////////////////////////////////////////////

The simple usage (previous example) works well for cases when we just flip
the .canReceiveEvents flag to either true or false, but what if we want to
check also some additional condition? For example, imagine that we want to
allow receiving of events only for animals that we care for:

class Animal
{
  constructor ({appControl, animalName})
  {
    this.animalName = animalName;

    EventReceiver.call (this, appControl);
  }

  doWeCareAboutTheAnimal()
  {
    if ((this.animalName === "wasp") || (this.animalName === "ant"))
    {
      return false;
    }

    return true;
  }

  get canReceiveEvents()
  {
    return (this.__canMaybeReceiveEvents && this.doWeCareAboutTheAnimal());
  }

  set canReceiveEvents (value)
  {
    this.__canMaybeReceiveEvents = value;
  }
}

Object.assign (Animal.prototype,
  EventReceiver.prototype
);

We added a getter where we perform the additional
condition check, and since we can no longer use .canReceiveEvents as a variable
because of the getter/setter, we used __canMaybeReceiveEvents variable for
storing value that would normally be saved to .canReceiveEvents; the name wasn't
chosen random, it signalizes that if set to true, we MAY receive events, but
it's not guaranteed - that's because there's that additional check whether we
care about the animal. So when we do:

animal.canReceiveEvents = true;

We're cannot be sure that it will can receive events (unlike the previous
example where the .canReceiveEvents is a simple property). However, if we do:

animal.canReceiveEvents = false;

Then we CAN be sure that the animal won't receive events.

This kind of usage happens e.g. in Glyph class, where we also additionally check
whether the glyph is visible.

//////////////////////////////////////////////////////////////////////
// HOW EVENTS ARE HANDLED IN THE APPLICATION
// ROLE OF .addToReceiversList
//////////////////////////////////////////////////////////////////////

 Objects in event receivers list receive events from input devices.
 The fact that an object can receive events (uses this mixin) doesn't mean
 that it should receive events from input devices! Typically, an object has
 some hierarchy, with multiple child objects, all of which can receive events.
 And typically, only the object is added to event receiver lists and receives
 events from input devices. When it does receive an event, it has its own
 logic to determine what to do with that event. Example - hierarchy of
 objects in graphs (distance measurement, angle measurement etc.):

 (it's simplified, we left out edges):

 Graph (uses EventReceiver mixin, is in receiver lists)
 |
 |
 Graph nodes (uses EventReceiver mixin)
  |
  |
  |_ Glyphs that visualize graph nodes (uses EventReceiver mixin)

 As you can see, graph nodes and their glyphs are event receivers, but they
 are NOT added into receiver lists! Only their (parent) Graph is.
 Let's suppose we have a graph called OurGraph in the scene, and another
 graph called OtherGraph in the scene, and we'll move a mouse over a node
 that is in the OurGraph. This is what happens:

 (mouse move event fired)
 |
 mouse input device class detects that event and handles it in
 its mouseMove event handler
    - objects in pickable event receivers list are raycasted
     |
     |
    SomeGraph and OurGraph calls its .raycast() method (this method usually raycasts all event receivers that have physical repreentation)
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

  Please be aware that in order to forward event up in the hierarchy, all
  objects in the hierarchy need to implement event handler for it. Especially
  the first object in the hierarchy that gets the event, i.e. Glyph. I spent
  too much time wondering why the fuck isn't the event forwarded, only to
  discover that Glyph.js doesn't contain event handler for that particular
  type of event, so upper objects in the hierarchy couldn't get it.

 ---

 Usually, we add Graphs, BoxVolumes etc. to event receivers lists.
 We don't add manipulation classes that handle manipulation with these; their
 event handlers are called in the same fashion as event handlers of sub-objects
 of "high-level" objects like Graphs.

 We also don't add input devices instances to event receivers lists, since that
 would fuck things up - there pick up native events.

 Also we don't add Navigation instances, because they are special
 as far as event handling goes: when we catch an event, then depending on the
 current navigation type, we decide to which navigation we'll forward the
 event to. Since inactive navigation types should have .canReceiveEvents
 to false (which would prevent them from reacting to an event if they aren't
 active), it would seem that we could add them to receivers list and everything
 would be okay, but that's not the case, because we must make sure that
 navigation events are fired exactly before/after the events of application
 objects (this logic is handled in event handlers of mouse/keyboard control).
 So we don't add them to event receivers list.
*/

////////////////////////////////////////////////////////////////////////////////

export {EventReceiver};
