import {EventTypes} from "../control/EventTypes";

import {ObjectManipulation} from "./ObjectManipulation";

import {getLastEventCaller} from "../control/EventInfo";
import {EventInfo, getOriginalEventCaller} from "../control/EventInfo";
import {KeyConstants} from "../control/KeyConstants";

////////////////////////////////////////////////////////////////////////////////

/**
 * (Must be mixed into a class that implements EventReceiver interface).
 *
 * Also, the class that mixes this must implement .isObjectBeingManipulated()
 *
 * @mixin
 * @param {Controller}             appControl
 * @param {Picking}             picking
 * @param {ObjectManipulation}  objectManipulation   instance of object manipulation which "will be controlled" by this event class
 */
function EventsForMovableObject ({appControl, picking, objectManipulation})
{
  if (typeof this._picking === "undefined")
  {
    this._picking = picking;
  }

  if (typeof this._appControl === "undefined")
  {
    this._appControl = appControl;
  }

  /**
   * @type {ObjectManipulation}
   */
  this.objectManipulation = objectManipulation;
}

Object.assign (EventsForMovableObject.prototype,
  {
    ////////////////////////////////////////////////////////////////////////////
    // RAW EVENTS
    ////////////////////////////////////////////////////////////////////////////

    // (Each event to which we react should be some of EventTypes definition)

    onMouseMove (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      // It's absolutely necessary to check whether the object is currently
      // being manipulated with (since object always receive events) to prevent
      // calling events on unrelated object.

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.objectManipulation._manipulationType)
      {
        case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
        {
          this.fireEvent (this.objectManipulation,
            this.objectManipulation.onActiveObjectPositionChange, event, this);
        }
          break;
      }
    },

    onMouseClick (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      this.fireEvent (this.objectManipulation, this.objectManipulation.onActiveObjectPositionConfirm, event, this);
    },

    onMouseRightClick (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.objectManipulation._manipulationType)
      {
        case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
        {
          this.fireEvent (this.objectManipulation, this.objectManipulation.onAbortManipulation, event, this);
        }
          break;
      }
    },

    onKeyUp (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (event.nativeEvent.key)
      {
        case KeyConstants.Escape:
        {
          this.fireEvent (this.objectManipulation, this.objectManipulation.onAbortManipulation, event, this);
        }
          break;
      }
    },

    onMouseOver (event: EventInfo)
    {

    },

    onMouseOut (event: EventInfo)
    {

    },

    onMouseDragStart (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      // Unlike in a lot of other events, we don't check whether the object is
      // being manipulated with. That's because the manipulation is actually
      // initiated by this event, i.e. by performing drag on an object, we
      // start manipulation with it.

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      const lastEventCaller = getLastEventCaller(event);

      // Keep in mind that CameraTarget class directly owns the camera target
      // glyph, i.e. the event chain is: camera target glyph -> CameraTarget instance
      // (unlike in Graphs, where event chain is: glyph -> Node -> Graph)

      // check that the event comes from the camera target glyph
      if (lastEventCaller && (lastEventCaller.ownerObject === this))
      {
        // (we need to turn event receiving on the object manipulation)
        if (!this.objectManipulation.canReceiveEvents)
        {
          this.objectManipulation.canReceiveEvents = true;

          const originalCaller = getOriginalEventCaller(event);

          this.fireEvent (this.objectManipulation,
            this.objectManipulation.onManipulationStart.bind (this.objectManipulation,
              event,
              {
                activeObject: originalCaller.ownerObject,
                manipulationType: ObjectManipulation.ManipulationTypes.POSITION_CHANGE,
              })
            , event, this);
        }
      }
    },

    onMouseDrag (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.objectManipulation._manipulationType)
      {
        case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
        {
          this.fireEvent (this.objectManipulation,
            this.objectManipulation.onActiveObjectPositionChange, event, this);
        }
          break;
      }
    },

    onMouseDragEnd (event: EventInfo)
    {

      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.objectManipulation._manipulationType)
      {
        case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
        {
          this.fireEvent (this.objectManipulation,
            this.objectManipulation.onActiveObjectPositionConfirm, event, this);
        }
          break;
      }
    },

    onMouseDragAbort (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isObjectBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.objectManipulation._manipulationType)
      {
        case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
        {
          this.fireEvent (this.objectManipulation,
            this.objectManipulation.onAbortManipulation, event, this);
        }
          break;
      }
    },
  }
);

////////////////////////////////////////////////////////////////////////////////

export {EventsForMovableObject};
