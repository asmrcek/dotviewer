import {Vector3} from "three";
import {MeasurementGraph, MeasurementNode} from "./MeasurementGraph";
import {EventfulMixin} from "../control/EventfulMixin";
import {EventInfo} from "../control/EventInfo";
import {PointUnderInputDeviceCoordinates} from "../picking/PointUnderInputDeviceCoordinates";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class which implements manipulation with graphs, i.e. it can create new
 * graph, add/remove nodes to the active graph, etc. Usually used with
 * some events interface/mixin that maps input device events to the manipulation
 * methods in this class.
 *
 * Currently it's used only for measurement graphs, but it can operate on any
 * object that has same interface (i.e. getFirstNode(), addMeasurementNode(), ...).
 *
 * It's a singleton class (decided because we're always manipulating with
 * maximum one graph at a time), but you don't need to worry about that, just
 * instantiate like normally when you need it.
 */
class GraphManipulation extends EventfulMixin()
{
  protected _pointPicker: PointUnderInputDeviceCoordinates;

  /**
   * @param   {MasterCamera}          masterCamera
   * @param   {Picking}               picking
   * @param   {Controller}               appControl
   * @param   {SceneGraphNode}        scene
   * @param   {UiInterfaceForViewer}  uiInterfaceForViewer      reference to the interface through which we can access UI
   * @param   {ApplicationWindow}     applicationWindow
   * @param   {SettingsStore}         store
   * @returns {GraphManipulation}
   */
  constructor ({
                 masterCamera, picking, appControl, scene, uiInterfaceForViewer,
                 applicationWindow, store,
  })
  {
    super();

    //////////////////////////////////////////////////
    // SINGLETON BEHAVIOR
    //////////////////////////////////////////////////

    // If the singleton has been already instantiated, return the instance.
    // Otherwise proceed with the construtor.
    // This way, we can do "new GraphManipulation()" all the time and don't
    // even care that it's a singleton.

    if (GraphManipulation._instance)
    {
      return GraphManipulation._instance;
    }

    GraphManipulation._instance = this;


    // [DEV]
    window.GraphManipulation = GraphManipulation;

    //////////////////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Picking}
     * @private
     */
    this._picking = picking;

    /**
     * @type {Controller}
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {SceneGraphNode}
     * @private
     */
    this._scene = scene;

    /**
     * @type {UiInterfaceForViewer}
     * @private
     */
    this._uiInterfaceForViewer = uiInterfaceForViewer;

    /**
     * @type {ApplicationWindow}
     * @private
     */
    this._applicationWindow = applicationWindow;

    /**
     *
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    //////////////////////////////////////////////////
    // MANIPULATION STATE
    //////////////////////////////////////////////////

    /**
     * The graph that is currently being manipulated with.
     *
     * @type {MeasurementGraph}
     * @private
     */
    this._activeGraph = null;

    /**
     * The graph node that is currently being manipulated with.
     * Must be from ._activeGraph
     *
     * @type {MeasurementNode}
     * @private
     */
    this._activeNode = null;

    /**
     * The position of the active node when the manipulation starts. Useful
     * for when we abort the manipulation (then the node shall return to its
     * original location, which we have saved in here).
     *
     * @type {Vector3}
     * @private
     */
    this._activeNodeOriginalPosition = new Vector3();

    /**
     * The last position of the active node, i.e. the .onActiveNodePositionChange
     * was lastly called with this as a newPosition argument.
     *
     * @type {Vector3}
     * @private
     */
    this._lastActiveNodePosition = new Vector3();

    /**
     * Type of graph manipulation that is currently being performed.
     *
     * @type  {GraphManipulation.ManipulationTypes}
     * @private
     */
    this._manipulationType = GraphManipulation.ManipulationTypes.NONE;

    //////////////////////////////////////////////////
    // CREATING NEW NODES
    //////////////////////////////////////////////////

    /**
     * Basis for options object that can be passed into the constructor
     * of the MeasurementNode; it will be further decorated
     * by another properties when a new graph node is created.
     *
     * @type {Object}
     * @private
     */
    this._newNodeOptions =
      {
        picking: this._picking,
        appControl: this._appControl,
        masterCamera: this._masterCamera,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
        store: this._store,
      };

    //////////////////////////////////////////////////
    // MISC
    //////////////////////////////////////////////////

    // TODO shouldn't we create a separate class GraphManager, which would store these?
    // /**
    //  * List of all graphs ever created.
    //  *
    //  * @type {MeasurementGraph[]}
    //  * @private
    //  */
    // this._graphs = [];

    //////////////////////////////////////////////////
    // MIXINS
    //////////////////////////////////////////////////

    //EventReceiver.call (this, appControl);

    // EventReceiver.call (this, appControl,
    //   {
    //     // must be set to false, probably because of the check in
    //     // onMouseDrag event in EventsForMeasurementGraph.ts
    //     canReceiveEvents: false,
    //   }
    // );

    this.initEventfulMixin(appControl,
      {
        // must be set to false, probably because of the check in
        // onMouseDrag event in EventsForMeasurementGraph.ts
        canReceiveEvents: false,
      });

    //////////////////////////////////////////////////

    this._pointPicker = new PointUnderInputDeviceCoordinates(
      {
        appControl: appControl,
        picking: picking,
      });

    console.log('created graph manip');
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  get _manipulationType()
  {
    return this.__manipulationType;
  }

  set _manipulationType (value)
  {
    this.__manipulationType = value;

    if (value === GraphManipulation.ManipulationTypes.NONE)
    {
      this._appControl.unlockCameraNavigation();
    }
    // we don't want to fire camera events when we're manipulating with the
    // graph (the view is typically stationary... what sane person would
    // e.g. be orbiting and picking points at the SAME time?
    else
    {
      this._appControl.lockCameraNavigation();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  // TODO must be documented further. Note that we're currently not setting the inital position to picked point position.
  // Probably a good thing, since we may pick nothing.
  /**
   * Creates a new graph node.
   *
   * @returns {?MeasurementNode}
   * @private
   */
  _createNewNode ()
  {
    // TODO currently not used, but can be useful - don't delete!
    const pointUnderDeviceInfo = this._pointPicker.getPointUnderCurrentCoordinates();

    const mergedNodeOptions = Object.assign (
      {
        pointInformation:
          {
            // (important to clone!)
            // the initial position of the new node will be the position that
            // was last received by the on position change event
            position: this._lastActiveNodePosition.clone (),
          },
      },
      this._newNodeOptions);

    const node = new MeasurementNode (mergedNodeOptions);

    return node;
  }

  //////////////////////////////////////////////////////////////////////////////
  // CUSTOM EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // Note: All these event methods should have "event" argument as the first
  // one, even though it isn't used in that method. This allows us to call
  // these methods through our application controller, which always passes
  // event object as the first argument. If we don't do this, then our methods
  // that use arguments, when called through application controller (e.g.
  // onActiveNodePositionChange) would incorrectly receive event object as their
  // first argument, although their "real" first argument is and should be
  // something different.

  /**
   * This is how we start the manipulation with the given graph.
   *
   * @param {AppEvent}                            [event]             (currently not used)
   * @param {MeasurementGraph}                    measurementGraph    graph that will became active
   * @param {MeasurementNode}    [activeNode]        node that will became active; if omitted, then then we'll grab the last node from the given graph
   * @param {GraphManipulation.ManipulationTypes} manipulationType    type of manipulation which will be activated
   */
  onManipulationStart (event: EventInfo, {measurementGraph, activeNode, manipulationType})
  {
    // (starts the whole movable process)

    // TODO change overview doc
    // Overview:
    // - create a new graph
    // - create a new node, insert into the active graph
    // hide node

    /////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////

    activeNode = activeNode || measurementGraph.getLastNode();

    if (!activeNode)
    {
      throw new Error("Graph was given, but it has no nodes. Such graph shouldn't exist.");
    }

    if (measurementGraph !== activeNode.parentGraph)
    {
      throw new Error("Given active node doesn't belong in the graph.");
    }

    /////////////////////////////////////////////
    // INITIALIZING MANIPULATION
    /////////////////////////////////////////////

    this._activeGraph = measurementGraph;
    this._activeNode = activeNode;

    this._manipulationType = manipulationType;

    this.canReceiveEvents = true;

    /////////////////////////////////////////////

    switch (this._manipulationType)
    {
      case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      {
        this._activeNodeOriginalPosition.copy (this._activeNode.position);
      }
      break;
    }

    /////////////////////////////////////////////

    window.mainApp.value.appControl.setOnlyObjectsThatCanReceiveEvents(event ? [...event.eventCallerChain, measurementGraph, this] : [measurementGraph, this]);

    // emulate mouse move so the active node have updated position
    this.onActiveNodePositionChange();
  }

  /**
   * This is how we start the manipulation with a brand new graph. Typically,
   * this is used when we click on a button in the UI.
   *
   * @param {AppEvent}          [event]     (currently not used)
   * @param {MeasurementGraph}  graphType   concrete type of the graph to be created, e.g. distance graph, angle graph, area graph, ...
   */
  onManipulationStartWithEmptyGraph (event: EventInfo, graph)
  {


    const measurementGraph = this.onInitEmptyGraph (event, graph);

    // // TODO new event system
    // if (!event)
    // {
    //   event = {
    //     eventCallerChain: [measurementGraph]
    //   }
    // }

    this.onManipulationStart (event, {
      measurementGraph: measurementGraph,
      manipulationType: GraphManipulation.ManipulationTypes.INSERTION,
    });
  }

  /**
   * Creates a new graph and adds a first node to it. The graph is saved
   * to the list of all graphs as well.
   *
   * @param   {AppEvent}          [event]           (currently not used)
   * @param   {MeasurementGraph}  graphType         concrete type of the graph to be created, e.g. distance graph, angle graph, area graph, ...
   * @param   {boolean}           [hideFirstNode]   TRUE if the first node that will be automatically created should be hidden
   */
  onInitEmptyGraph (event: EventInfo, graph, hideFirstNode = true)
  {
    /////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////

    // if (!graphType)
    // {
    //   throw new Error("You need to pass type of graph that should be created.");
    // }

    /////////////////////////////////////////////
    // CREATING NEW GRAPH
    /////////////////////////////////////////////

    // // get options for the given graph type
    // const graphSpecificOptions = graphType.getNewGraphOptionsObject();
    //
    // // inject app references (it wouldn't be possible to instantiate a graph
    // // without them, since graph constructor needs those)
    // Object.assign (graphSpecificOptions,
    //   {
    //     masterCamera: this._masterCamera,
    //     picking: this._picking,
    //     appControl: this._appControl,
    //     scene: this._scene,
    //   });
    //
    // const graph = new graphType (graphSpecificOptions);

    // deprecated
    //this._graphs.push (graph);

    /////////////////////////////////////////////
    // CREATING THE FIRST NODE
    /////////////////////////////////////////////

    const firstNode = this._createNewNode();

    if (hideFirstNode)
    {
      firstNode.hide();
    }

    graph.addMeasurementNode (firstNode);

    /////////////////////////////////////////////

    return graph;
  }

  /**
   * Updates position of the active node with the new position.
   *
   * @param event         (currently not used)
   * @param newPosition   new position of the node; if omitted, then the node will receive position of the point from the point cloud that is currently under the mouse coordinates
   */
  onActiveNodePositionChange (event: EventInfo, newPosition?: Vector3)
  {
    // (moving with movable..)

    // pick point under mouse if no position was given
    if (!newPosition)
    {
      const pointUnderDeviceInfo = this._pointPicker.getPointUnderCurrentCoordinates();

      if (pointUnderDeviceInfo)
      {
        newPosition = pointUnderDeviceInfo.position;
      }
    }

    // do we have some point position available?
    if (newPosition)
    {
      this._lastActiveNodePosition = newPosition; // not here

      this._activeNode.updatePosition (newPosition);
    }
  }

  /**
   *
   * @param {AppEvent} [event]
   */
  onActiveNodePositionConfirm (event: EventInfo)
  {
    // (point picked, position chosen, ...)

    // 1st confirm call: show first node
    // create new node, make it active

    switch (this._manipulationType)
    {
      case GraphManipulation.ManipulationTypes.INSERTION:
      {
        // often the first node of a graph is hidden, so we'll show the
        // first node now that we have confirmed it and we're
        // adding another one
        if (this._activeGraph.getNodesCount() === 1)
        {
          this._activeGraph.getFirstNode().show();
        }

        const newNode = this._createNewNode();

        this._activeGraph.addMeasurementNode (newNode);

        this._activeNode = newNode;

        // some graph definition have a limit on number of nodes (e.g. angle graph),
        // so finish the graph if we have reach that limit
        if (!this._activeGraph.canInsertMoreNodes())
        {
          // remove active node from graph - the last node wasn't confirmed, so
          // it will be removed
          this.onActiveNodeDelete (event, false);

          this.onConfirmManipulation (event);
        }
      }
        break;

      case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      {
        this.onConfirmManipulation (event);
      }
      break;
    }
  }

  onActiveNodePositionReject (event: EventInfo)
  {
    switch (this._manipulationType)
    {
      case GraphManipulation.ManipulationTypes.INSERTION:
      {
        this.onActiveNodeDelete (event);
      }
        break;

      case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      {
        // restore the original position of the active node (before dragging)
        this.onActiveNodePositionChange (event, this._activeNodeOriginalPosition);
      }
        break;
    }
  }

  /**
   * Deletes the active node from the active graph.
   *
   * @param {AppEvent}  [event]                     (currently not used)
   * @param {boolean}   [continueWithManipulation]  if TRUE, then the node which is last after the active node removal becomes the active node and has position update; if FALSE, then nothing is done after the active node removal (usually called like this from .onConfirmManipulation())
   */
  onActiveNodeDelete (event: EventInfo, continueWithManipulation = true)
  {
    // remove active node from graph
    // make the last node active

    this._activeGraph.removeMeasurementNode (this._activeNode, this._ensureFirstAndLastNodeAreConnected);

    if (this._activeGraph.getNodesCount() <= 1)
    {
      // TODO node count === 1 is ok for point graph though, add that condition

      this.onDeleteActiveGraph (event);
    }
    else
    {
      if (continueWithManipulation)
      {
        this._activeNode = this._activeGraph.getLastNode();

        // we have to update position of the active node that just became active
        //this.onActiveNodePositionChange (event, this._lastActiveNodePosition);
        this.onActiveNodePositionChange (event);
      }
    }
  }

  onAbortManipulation (event: EventInfo)
  {
    switch (this._manipulationType)
    {
      case GraphManipulation.ManipulationTypes.INSERTION:
      {
        this.onDeleteActiveGraph (event);
      }
        break;

      case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      {
        this.onActiveNodePositionReject (event);
      }
        break;
    }

    this.onManipulationEnd();
  }

  /**
   *
   * @param {AppEvent}  [event]             (currently not used)
   * @param {boolean}   [deleteActiveNode]  TRUE if we shall delete the currently active node (which is usually the last one)
   */
  onConfirmManipulation (event: EventInfo, {deleteActiveNode = false} = {})
  {
    // (ends the whole movable process, normally)

    switch (this._manipulationType)
    {
      case GraphManipulation.ManipulationTypes.INSERTION:
      {
        if (deleteActiveNode)
        {
          console.log('onConfirmManipulation: deleta active node');

          this.onActiveNodeDelete (event, false);
        }
      }
        break;

      case GraphManipulation.ManipulationTypes.NODE_POSITION_CHANGE:
      {
        // nothing?
      }
        break;
    }

    this.onManipulationEnd();
  }

  /**
   *
   * @param {AppEvent}  [event]   (currently not used)
   */
  onDeleteActiveGraph (event: EventInfo)
  {
    // (ends the process, forcefully)

    // // kill the entire graph
    // const graphIndex = this._graphs.indexOf (this._activeGraph);
    //
    // if (graphIndex === -1)
    // {
    //   throw new Error("The graph wasn't found in the graph list - that's weird, it must be here.");
    // }
    //
    // // remove the graph from the graph list
    // this._graphs.splice (graphIndex, 1);
    //
    // // throw it away
    // this._activeGraph.destroy();

    this._activeGraph.destroy();

    this.onManipulationEnd (event);
  }

  /**
   *
   * @param {AppEvent}  [event]   (currently not used)
   */
  onManipulationEnd (event: EventInfo)
  {
    console.log("on manipulation END graph");

    // (terminates the measurement)
    this.canReceiveEvents = false;

    this._activeNode = null;
    this._activeGraph = null;

    this._manipulationType = GraphManipulation.ManipulationTypes.NONE;

    window.mainApp.value.appControl.clearOnlyObjectsThatCanReceiveEvents();
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Holds a reference to the instance of the singleton.
 *
 * @type    {?GraphManipulation}
 * @private
 */
GraphManipulation._instance = null;

/**
 * Enum for the definition of manipulation that is being performed by the class.
 *
 * @enum {number}
 */
GraphManipulation.ManipulationTypes =
  {
    NONE: 0,
    INSERTION: 1,
    NODE_POSITION_CHANGE: 2,
  };

////////////////////////////////////////////////////////////////////////////////

export {GraphManipulation};
