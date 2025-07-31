import {EventTypes} from "../control/EventTypes";
import {GraphManipulation} from "./GraphManipulation";
//import {MeasurementGraph, MeasurementNode} from "../graph/MeasurementGraph";
import {MeasurementNode} from "./MeasurementGraph";
import {getLastEventCaller} from "../control/EventInfo";
import {
  EventInfo,
  getOriginalEventCaller,
} from "../control/EventInfo";
import {KeyConstants} from "../control/KeyConstants";

////////////////////////////////////////////////////////////////////////////////

// TODO finish refactoring Preferences.js, OR if you feel like it:

// TODO Inspect GraphManipulation.ts - add comment, cleanup
// TODO then, finally, we can create similar mixin/interface for camera target (make it general)
// TODO continue refactoring measurement graph and similar classes

// Decision:
// --> Have separate classes for graph definition. If it's absolutely necessary, we can just grab all nodes (and edges) from e.g. AreaGraph and insert them into another graph type.
//     If we later decide to have universal graph, we CAN KEEP the classes and switch on .type, and call appropriate methods from graph subclasses' prototype
//     For example:
//    if (this._graphType === "area")
//    {
//      AreaGraph.prototype.update.call (this);
//    }
//    else
//    {
//      this.update();
//    }


/**
 * Class that react at events (typically user invoked, like mouse click, mouse
 * move) and execute appropriate methods on the graph manipulation object.
 *
 * In other words, here's a simpified example:
 *
 * This class reacts at onMouseMove event ->
 * -> invokes method on currently manipulated graph that
 *    changes position of the active node
 *
 * It also reacts at onMouseClick ->
 * -> invokes method on currently manipulated graph that
 *    adds a new graph node at the current mouse position
 *
 *
 * (Must be mixed into a class that implements EventReceiver interface).
 *
 * @mixin
 * @param {Controller}           appControl
 * @param {Picking}           picking
 * @param {GraphManipulation} graphManipulation   instance of graph manipulation which "will be controlled" by this event class
 */
function EventsForMeasurementGraph ({appControl, picking, graphManipulation})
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
   * @type {GraphManipulation}
   */
  this.graphManipulation = graphManipulation;
}

Object.assign (EventsForMeasurementGraph.prototype,
  {
    ////////////////////////////////////////////////////////////////////////////
    // RAW EVENTS
    ////////////////////////////////////////////////////////////////////////////

    // (Each event to which we react should be some of EventTypes definition)

    // [EventTypes.onCustomTest] (event)
    // {
    //   console.log("Graph reacting at onCustomTest. Event: ", event);
    // },

    onMouseMove (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      // It's absolutely necessary to check whether the graph is currently
      // being manipulated with (since graphs always receive events) to prevent
      // calling events on unrelated graph.

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // note: no need to have safety checks whether the graph can receive
      // events or not, because if it cannot, then this event won't be ever
      // fired (this applies to all other events as well)

      switch (this.graphManipulation._manipulationType)
      {
        case GraphManipulation.ManipulationTypes.INSERTION:
        {
          this.fireEvent (this.graphManipulation,
            this.graphManipulation.onActiveNodePositionChange, event, this);
        }
        break;
      }
    },

    onMouseClick (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      this.fireEvent (this.graphManipulation, this.graphManipulation.onActiveNodePositionConfirm, event, this);
    },

    onMouseRightClick (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.graphManipulation._manipulationType)
      {
        case GraphManipulation.ManipulationTypes.INSERTION:
        {
          this.fireEvent (this.graphManipulation, this.graphManipulation.onConfirmManipulation.bind (this.graphManipulation, event, {deleteActiveNode: true}), event, this);
        }
          break;

        case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
        {
          // won't be fired, fired on drag abort
          //this.fireEvent (this.graphManipulation, this.graphManipulation.onConfirmManipulation.bind (this.graphManipulation, false), event, this);
        }
          break;
      }
    },

    onKeyUp (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (event.nativeEvent.key)
      {
        case KeyConstants.Backspace:
          //case KeyEvent.DOM_VK_DELETE: // TODO for now, don't support DELETE
        {

          switch (this.graphManipulation._manipulationType)
          {
            case GraphManipulation.ManipulationTypes.INSERTION:
            {
              this.fireEvent (this.graphManipulation, this.graphManipulation.onActiveNodePositionReject, event, this);
            }
              break;

            case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
            {

            }
              break;
          }

        }
          break;

        case KeyConstants.Escape:
        {
          this.fireEvent (this.graphManipulation, this.graphManipulation.onAbortManipulation, event, this);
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
      console.log("graph onMouseDragStart");

      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      // Unlike in a lot of other events, we don't check whether the graph is
      // being manipulated with. That's because the manipulation is actually
      // initiated by this event, i.e. by performing drag on a graph node, we
      // start manipulation with it.

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      // the onMouseDragStart event can come from various objects, not just
      // from a graph node, so we have to verify that is really comes from
      // a graph node and not from e.g. some caption glyph that is also
      // part of the graph
      const lastEventCaller = getLastEventCaller(event);

      console.log("lastEventCaller: ", lastEventCaller);

      // as you can see, we don't check that the event comes from a graph node
      // that is a part of this graph; that's because it's not necessary, since
      // this event can come only from glyphs that are part of this graph
      if (lastEventCaller &&
        (lastEventCaller.constructor === MeasurementNode)
      )
      {
        console.log("lastEventCaller.constructor === MeasurementNode");

        // (we need to turn event receiving on the graph manipulation)
        if (!this.graphManipulation.canReceiveEvents)
        {
          // TODO what if some graph is active within manipulation?

          this.graphManipulation.canReceiveEvents = true;

          const originalCaller = getOriginalEventCaller(event);

          console.log("turned on graph manipulation, event:", event);

          this.fireEvent (
            this.graphManipulation,
            this.graphManipulation.onManipulationStart.bind (this.graphManipulation, event,
              {
                measurementGraph: originalCaller.ownerObject.parentGraph,
                activeNode: originalCaller.ownerObject,
                manipulationType: GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE,
              }),
            event,
            this);
        }
      }
    },

    // TODO maybe onMouseDrag isn't actually called and code in onMouseMove is performed?

    onMouseDrag (event: EventInfo)
    {
      console.log("graph on drag");

      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.graphManipulation._manipulationType)
      {
        case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
        {
          this.fireEvent (this.graphManipulation,
            this.graphManipulation.onActiveNodePositionChange, event, this);
        }
          break;
      }
    },

    onMouseDragEnd (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.graphManipulation._manipulationType)
      {
        case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
        {
          this.fireEvent (this.graphManipulation,
            this.graphManipulation.onActiveNodePositionConfirm, event, this);
        }
          break;
      }
    },

    onMouseDragAbort (event: EventInfo)
    {
      /////////////////////////////////////////////
      // SAFETY CHECKS
      /////////////////////////////////////////////

      if (!this.isGraphBeingManipulated())
      {
        return;
      }

      /////////////////////////////////////////////
      // EVENT CALL
      /////////////////////////////////////////////

      switch (this.graphManipulation._manipulationType)
      {
        case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
        {
          this.fireEvent (this.graphManipulation,
            this.graphManipulation.onAbortManipulation, event, this);
        }
          break;
      }
    },
  }
);

////////////////////////////////////////////////////////////////////////////////

export {EventsForMeasurementGraph};
