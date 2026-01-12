import {EventTypes} from "../control/EventTypes.js";
import {GraphManipulation} from "./GraphManipulation.js";
import {KeyEvent} from "../control/KeyEvent.js";
import {EventReceiver} from "../control/EventReceiver.js";
//import {MeasurementGraph, MeasurementNode} from "../graph/MeasurementGraph.js";
import {MeasurementNode} from "../graph/MeasurementGraph.js";

////////////////////////////////////////////////////////////////////////////////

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
 * @param {Control}           appControl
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

    // (Each event to which we react should be some of EventTypes types)

    // [EventTypes.onCustomTest] (event)
    // {
    //   console.log("Graph reacting at onCustomTest. Event: ", event);
    // },

    [EventTypes.onMouseMove] (event)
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

    [EventTypes.onMouseClick] (event)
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

    [EventTypes.onMouseRightClick] (event)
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

    [EventTypes.onKeyUp] (event)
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

      switch (event.keyCode)
      {
        case KeyEvent.DOM_VK_BACK_SPACE:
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

        case KeyEvent.DOM_VK_ESCAPE:
        {
          this.fireEvent (this.graphManipulation, this.graphManipulation.onAbortManipulation, event, this);
        }
          break;
      }

    },

    [EventTypes.onMouseOver] (event)
    {

    },

    [EventTypes.onMouseOut] (event)
    {

    },

    [EventTypes.onMouseDragStart] (event)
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
      const lastEventCaller = EventReceiver.getLastEventCaller(event);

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

          const originalCaller = EventReceiver.getOriginalEventCaller(event);

          console.log("turned on graph manipulation");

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

    [EventTypes.onMouseDrag] (event)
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

    [EventTypes.onMouseDragEnd] (event)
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

    [EventTypes.onMouseDragAbort] (event)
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
