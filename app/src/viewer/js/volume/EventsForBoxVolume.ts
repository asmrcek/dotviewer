import {EventTypes} from "../control/EventTypes";
import {BoxVolumeManipulation} from "./BoxVolumeManipulation";


import {ManipulationHandle} from "./ManipulationHandle";
import {getLastEventCaller} from "../control/EventInfo";
import {EventInfo, getOriginalEventCaller} from "../control/EventInfo";

////////////////////////////////////////////////////////////////////////////////

/**
 * Implements events for box volume class.
 * Toned-down copy of EventsForMeasurementGraph.ts
 *
 * (Must be mixed into a class that implements EventReceiver interface).
 *
 * @mixin
 * @param {Controller}               appControl
 * @param {Picking}               picking
 * @param {BoxVolumeManipulation} boxVolumeManipulation   instance of box volume manipulation which "will be controlled" by this event class
 */
function EventsForBoxVolume ({appControl, picking, boxVolumeManipulation})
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
   * @type {BoxVolumeManipulation}
   */
  this.boxVolumeManipulation = boxVolumeManipulation;
}

EventsForBoxVolume.prototype =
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

      // It's absolutely necessary to check whether the graph is currently
      // being manipulated with (since graphs always receive events) to prevent
      // calling events on unrelated graph.

      if (!this.isVolumeBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // note: no need to have safety checks whether the graph can receive
      // events or not, because if it cannot, then this event won't be ever
      // fired (this applies to all other events as well)

      // TODO dont yet
      // switch (this.graphManipulation._manipulationType)
      // {
      //   case GraphManipulation.ManipulationTypes.INSERTION:
      //   {
      //     this.fireEvent (this.graphManipulation,
      //       this.graphManipulation.onActiveNodePositionChange, event, this);
      //   }
      //   break;
      // }
    },

    onMouseDown (event: EventInfo)
    {
      const lastEventCaller = getLastEventCaller(event);

      if (lastEventCaller && (lastEventCaller.constructor === ManipulationHandle))
      {
        console.log("event box volume mouse down ");

        if (!this.isVolumeBeingManipulated())
        {
          const originalCaller = getOriginalEventCaller (event);

          const activeHandle = originalCaller.ownerObject;

          this.fireEvent (this.boxVolumeManipulation,
            this.boxVolumeManipulation.onBoxManipulationStartMaybe.bind (this.boxVolumeManipulation, event,
              {
                boxVolume: this,
                activeHandle: activeHandle,
              }),
            event,
            this,
          );
        }
      }
    },

    onMouseUp (event: EventInfo)
    {
      const lastEventCaller = getLastEventCaller(event);

      if (lastEventCaller && (lastEventCaller.constructor === ManipulationHandle))
      {
        console.log("event box volume mouse up ");

        //if (this.isVolumeBeingManipulated())
        {
          this.fireEvent (this.boxVolumeManipulation,
            this.boxVolumeManipulation.onBoxManipulationEndMaybe.bind (this.boxVolumeManipulation, event,
              {
                boxVolume: this,
              }),
            event,
            this,
          );
        }
      }
    },

    onMouseClick (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isVolumeBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // TODO dont yet
      //this.fireEvent (this.graphManipulation, this.graphManipulation.onActiveNodePositionConfirm, event, this);
    },

    onMouseRightClick (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isVolumeBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // TODO dont delegate yet
      // switch (this.graphManipulation._manipulationType)
      // {
      //   case GraphManipulation.ManipulationTypes.INSERTION:
      //   {
      //     this.fireEvent (this.graphManipulation, this.graphManipulation.onConfirmManipulation.bind (this.graphManipulation, event, {deleteActiveNode: true}), event, this);
      //   }
      //     break;
      //
      //   case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      //   {
      //     // won't be fired, fired on drag abort
      //     //this.fireEvent (this.graphManipulation, this.graphManipulation.onConfirmManipulation.bind (this.graphManipulation, false), event, this);
      //   }
      //     break;
      // }
    },

    onKeyUp (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isVolumeBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // TODO dont delegate yet
      // switch (event.keyCode)
      // {
      //   case KeyEvent.DOM_VK_BACK_SPACE:
      //     //case KeyEvent.DOM_VK_DELETE: // TODO for now, don't support DELETE
      //   {
      //
      //     switch (this.graphManipulation._manipulationType)
      //     {
      //       case GraphManipulation.ManipulationTypes.INSERTION:
      //       {
      //         this.fireEvent (this.graphManipulation, this.graphManipulation.onActiveNodePositionReject, event, this);
      //       }
      //         break;
      //
      //       case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      //       {
      //
      //       }
      //         break;
      //     }
      //
      //   }
      //     break;
      //
      //   case KeyEvent.DOM_VK_ESCAPE:
      //   {
      //     this.fireEvent (this.graphManipulation, this.graphManipulation.onAbortManipulation, event, this);
      //   }
      //     break;
      // }

    },

    onMouseOver (event: EventInfo)
    {
      // const lastEventCaller = EventReceiver.getLastEventCaller(event);
      // if (lastEventCaller && (lastEventCaller.constructor === ManipulationHandle))
      // {
      //   const originalCaller = EventReceiver.getOriginalEventCaller (event);
      //
      //   const activeHandle = originalCaller.ownerObject;
      //
      //   const handleGlyph = activeHandle.visualizationGlyph;
      //
      //   this.fireEvent (handleGlyph,
      //     this.boxVolumeManipulation.onBoxManipulationStart.bind (this.boxVolumeManipulation, event,
      //       {
      //         boxVolume: this,
      //         activeHandle: activeHandle,
      //       }),
      //     event,
      //     this,
      //   );
      // }
    },

    onMouseOut (event: EventInfo)
    {

    },

    onMouseDragStart (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      // Unlike in a lot of other events, we don't check whether the volume is
      // being manipulated with. That's because the manipulation is actually
      // initiated by this event, i.e. by performing drag on a volume node, we
      // start manipulation with it.

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // the onMouseDragStart event can come from various objects, not just
      // from a volume node, so we have to verify that is really comes from
      // a volume node and not from e.g. some caption glyph that is also
      // part of the volume
      const lastEventCaller = getLastEventCaller(event);

      // as you can see, we don't check that the event comes from a handle
      // that is a part of this box; that's because it's not necessary, since
      // this event can come only from glyphs that are part of this box
      if (lastEventCaller && (lastEventCaller.constructor === ManipulationHandle))
      {
        const originalCaller = getOriginalEventCaller (event);

        const activeHandle = originalCaller.ownerObject;

        this.fireEvent (this.boxVolumeManipulation,
          this.boxVolumeManipulation.onBoxManipulationStart.bind (this.boxVolumeManipulation, event,
            {
              boxVolume: this,
              activeHandle: activeHandle,
            }),
          event,
          this,
        );
      }
    },

    onMouseDrag (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isVolumeBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // const originalCaller = EventReceiver.getOriginalEventCaller(event);
      // const activeHandle = originalCaller.ownerObject;

      this.fireEvent (this.boxVolumeManipulation,
        this.boxVolumeManipulation.onBoxManipulation.bind (this.boxVolumeManipulation, event,
          {

          }),
        event,
        this,
      );
    },

    onMouseDragEnd (event: EventInfo)
    {
      console.log("\n %c volume onMouseDragEnd", "color: yellow");

      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isVolumeBeingManipulated())
      {
        console.log("!this.isVolumeBeingManipulated(), return");
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // const originalCaller = EventReceiver.getOriginalEventCaller(event);
      // const activeHandle = originalCaller.ownerObject;

      console.log("fire onBoxManipulationEnd ev");

      this.fireEvent (this.boxVolumeManipulation,
        this.boxVolumeManipulation.onBoxManipulationEnd.bind (this.boxVolumeManipulation, event,
          {

          }),
        event,
        this,
      );
    },
  };

////////////////////////////////////////////////////////////////////////////////

export {EventsForBoxVolume};
