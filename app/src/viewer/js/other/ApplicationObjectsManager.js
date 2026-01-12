// TODO import point graph
import {DistanceMeasurementGraph} from "../graph/DistanceMeasurementGraph";
import {AngleMeasurementGraph} from "../graph/AngleMeasurementGraph";
import {AreaMeasurementGraph} from "../graph/AreaMeasurementGraph";
import {BoxVolumePlain} from "../volume/BoxVolumePlain";
import {Limitbox} from "../volume/Limitbox";
import {GraphManipulation} from "../graph/GraphManipulation";

////////////////////////////////////////////////////////////////////////////////

// TODO Can continue with measurement graph refactoring.
// TODO For testing whether graph still works, go to GraphTests.js
//    -> can call from console methods .testInsertionOfDistanceGraph() for insertion of new graph,
//       or testNewGraphDistance() for insertion of graph with a few nodes

/*

To create a new objects, use .create* member methods of ApplicationObjectsManager.

To temporarily delete (discard) or permanently delete (destroy) an object,
call that object's manager instance method discardInstance or destroyInstance
and pass object instance as argument. Yes, you need to have both object manager
instance and object instance at hand, but since creation/deletion shall happen
only within the realm of this class, it shouldn't be an issue. The classes
itselves (volume, graphs, ...) shouldn't know about object managers.
 */

/**
 * Class that holds instances of object managers and exposes methods for
 * creating new objects (graphs, volumes, ...).
 */
class ApplicationObjectsManager
{
  /**
   *
   * @param {SceneGraphNode}        scenePointCloud
   * @param {SceneGraphNode}        sceneDrawnOver
   * @param {Control}               appControl
   * @param {MasterCamera}          masterCamera
   * @param {MasterRenderer}        masterRenderer
   * @param {Picking}               picking
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer
   * @param {ApplicationWindow}     applicationWindow
   * @param {SettingsStore}         store
   */
  constructor ({
                 scenePointCloud, sceneDrawnOver,
                 appControl, masterCamera, masterRenderer, picking,
                 uiInterfaceForViewer, applicationWindow, store,
  })
  {
    ///////////////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////////////

    /**
     * @type {SceneGraphNode}
     * @private
     */
    this._scenePointCloud = scenePointCloud;

    /**
     * @type {SceneGraphNode}
     * @private
     */
    this._sceneDrawnOver = sceneDrawnOver;

    /**
     * @type {Control}
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {MasterRenderer}
     * @private
     */
    this._masterRenderer = masterRenderer;

    /**
     * @type {Picking}
     * @private
     */
    this._picking = picking;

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
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    ///////////////////////////////////////////////////////
    // OBJECT MANAGERS
    ///////////////////////////////////////////////////////

    ///////////////////////////////////////
    // VOLUME MANAGERS
    ///////////////////////////////////////

    /**
     * @type {ObjectManager}
     */
    this.boxVolumePlainManager = new ObjectManager();

    /**
     * @type {ObjectManager}
     */
    this.limitboxManager = new ObjectManager();

    ///////////////////////////////////////
    // GRAPH MANAGERS
    ///////////////////////////////////////

    /**
     * @type {ObjectManager}
     */
    this.pointGraphManager = new ObjectManager();

    /**
     * @type {ObjectManager}
     */
    this.distanceGraphManager = new ObjectManager();

    /**
     * @type {ObjectManager}
     */
    this.angleGraphManager = new ObjectManager();

    /**
     * @type {ObjectManager}
     */
    this.areaGraphManager = new ObjectManager();

    ///////////////////////////////////////////////////////

    masterCamera.setReferenceToApplicationObjectsManager (this);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves list of all box volumes (limitboxes, plain box volumes etc.).
   *
   * @returns {BoxVolume[]}
   */
  getAllBoxVolumes()
  {
    return [
      ...this.limitboxManager.getInstances(),
      ...this.boxVolumePlainManager.getInstances(),
    ];
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // MANIPULATION START WITH EMPTY GRAPHS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates an instance of graph manipulation class which can manipulate with
   * graphs. Note that it's a singleton, it won't be initialized anew every
   * time we call this method.
   *
   * @returns {GraphManipulation}
   * @private
   */
  _createManipulationForGraph = () =>
  {
    const graphManipulation = new GraphManipulation(
      {
        masterCamera: this._masterCamera,
        picking: this._picking,
        appControl: this._appControl,

        // TODO maybe create and pass scene node which will contain all graphs?
        scene: this._sceneDrawnOver,
        store: this._store,

        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
      });

    return graphManipulation;
  };

  /**
   * Launches graph manipulation with given graph (which should be empty).
   *
   * @param {MeasurementGraph} graph
   */
  startManipulationWithEmptyGraph (graph)
  {
    const manipulation = this._createManipulationForGraph();

    manipulation.onManipulationStartWithEmptyGraph (null, graph);
  }

  //////////////////////////////////////////////////////////////////////////////
  // DELETION OF GRAPHS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Destroys all instances of graphs and volume measurements.
   */
  destroyAllInstances()
  {
    const managers =
      [
        this.pointGraphManager,
        this.distanceGraphManager,
        this.angleGraphManager,
        this.areaGraphManager,
        this.boxVolumePlainManager,
      ];

    managers.forEach (manager =>
    {
      manager.getInstances().forEach (instance => manager.destroyInstance (instance));
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // OBJECT CREATION FACTORY METHODS
  //////////////////////////////////////////////////////////////////////////////

  /////////////////////////////////////////////////////
  // VOLUMES
  /////////////////////////////////////////////////////

  /**
   * Creates a new instance of (plain) box volume for measuring... well,
   * volumes of a box!
   *
   * @param   {Object}         [options] (additional) options into object constructor
   * @returns {BoxVolumePlain}
   */
  createBoxVolumePlain (options = {})
  {
    const boxPlain = new BoxVolumePlain (
      {
        scene: this._sceneDrawnOver,
        //scene: this._scenePointCloud,

        appControl: this._appControl,
        masterCamera: this._masterCamera,
        masterRenderer: this._masterRenderer,
        picking: this._picking,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
        objectManager: this.boxVolumePlainManager,
        store: this._store,

        // watch out, if the object contains e.g. .scene or .appControl
        // properties, they will overwrite those above
        ...options,
      });

    this.boxVolumePlainManager.addInstance (boxPlain);

    return boxPlain;
  }

  /**
   * Creates a new limitbox instance.
   *
   * @param   {Object}         [options] (additional) options into object constructor
   * @returns {Limitbox}
   */
  createLimitbox (options = {})
  {
    const limitbox = new Limitbox (
      {
        // limitbox should be in the same scene with pointcloud!
        //scene: this._scenePointCloud,
        scene: this._sceneDrawnOver,

        appControl: this._appControl,
        masterCamera: this._masterCamera,
        masterRenderer: this._masterRenderer,
        picking: this._picking,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
        objectManager: this.limitboxManager,
        store: this._store,

        ...options,
      });

    this.limitboxManager.addInstance (limitbox);

    return limitbox;
  }

  /////////////////////////////////////////////////////
  // GRAPHS
  /////////////////////////////////////////////////////

  createPointGraph()
  {
    // TODO
  }

  /**
   * Creates a new instance of graph that measures distances.
   *
   * @param   {Object}                    [options] (additional) options into object constructor
   * @returns {DistanceMeasurementGraph}
   */
  createDistanceGraph (options = {})
  {
    const distanceGraph = new DistanceMeasurementGraph (
      {
        appControl: this._appControl,
        picking: this._picking,
        masterCamera: this._masterCamera,
        scene: this._sceneDrawnOver,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
        store: this._store,
        objectManager: this.distanceGraphManager,

        displayNodeCaptions: false,
        ensureFirstAndLastNodeAreConnected: false,

        ...options,
      });

    this.distanceGraphManager.addInstance (distanceGraph);

    return distanceGraph;
  }

  createAngleGraph(options = {})
  {
    // TODO

    const angleGraph = new AngleMeasurementGraph (
      {
        appControl: this._appControl,
        picking: this._picking,
        masterCamera: this._masterCamera,
        scene: this._sceneDrawnOver,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
        store: this._store,
        objectManager: this.distanceGraphManager,

        displayNodeCaptions: false,
        ensureFirstAndLastNodeAreConnected: false,

        ...options,
      });

    this.angleGraphManager.addInstance (angleGraph);

    return angleGraph;
  }

  createAreaGraph()
  {
    // TODO
  }

  //////////////////////////////////////////////////////////////////////////////
  // OBJECT UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Calls .update() method for all objects managed by managers stored in this
   * class.
   *
   * Called each frame in the main loop of the application.
   */
  updateAllObjects()
  {
    const allManagers =
      [
        this.boxVolumePlainManager,
        this.limitboxManager,
        this.pointGraphManager,
        this.distanceGraphManager,
        this.angleGraphManager,
        this.areaGraphManager,
        // TODO others
      ].filter (manager => Boolean(manager) === true); // throw out nulls etc.

    allManagers.forEach (manager => manager.updateAllInstances());
  }
}

////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////

/**
 * Class that holds list of object instances, of typically some "high-level"
 * application object like graph. The objects are supposed to be
 * of one type, e.g. distance graphs, angle graphs, box volumes etc.
 *
 * Allows for e.g. easy updating of all created instances, serialization, ...
 */
class ObjectManager
{
  constructor ()
  {
    /**
     * List of instances.
     *
     * @type {Object[]}
     * @private
     */
    this._instances = [];
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves list of instances.
   *
   * @returns {Object[]}
   */
  getInstances()
  {
    return this._instances;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ADDITION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Adds an instance (or array of instances) to the list.
   *
   * @param {Object|Object[]} instances
   */
  addInstance (instances)
  {
    //////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////

    if (!instances)
    {
      throw new Error("Cannot add instance/s to a list - no instances passed.");
    }

    if (!Array.isArray(instances))
    {
      instances = [instances];
    }

    //////////////////////////////////
    // ADDITION
    //////////////////////////////////

    instances.forEach (instance =>
    {
      if (this._instances.indexOf(instance) !== -1)
      {
        console.warn(`The object is already in instances list. Object: `, instance);

        return;
      }

      this._instances.push (instance);
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // DELETION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Discards the instance. Discard operation is a delete operation that can
   * be undone (see .undoDiscardInstance() ).
   *
   * In practice, object that implement this method usually hide all associated
   * glyphs and stop receive events.
   *
   * @param {Object} instance
   */
  discardInstance (instance)
  {
    if (!instance.performDiscard)
    {
      throw new Error("The object doesn't have .discard method.");
    }

    instance.performDiscard();
  }

  /**
   * Undoes previous discarding of the instance.
   *
   * In practice, object that implement this method usually show all associated
   * glyphs and start to receive events again.
   *
   * @param {Object} instance
   */
  undoDiscardInstance (instance)
  {
    if (!instance.performUndoDiscard)
    {
      throw new Error("The object doesn't have .undoDiscard method.");
    }

    instance.performUndoDiscard();
  }

  /**
   * Deletes the instance. The destroy operation is in principle irreversible,
   * i.e. the object instance can no longer be ever retrieved.
   *
   * @param {Object} instance
   */
  destroyInstance (instance)
  {
    if (!instance.performDestroy)
    {
      throw new Error("The object doesn't have .destroy method.");
    }

    instance.performDestroy();

    this._removeInstance (instance);
  }

  /**
   * Removes an instance (or array of instances) from the list.
   *
   * @param {Object} instance
   * @protected
   */
  _removeInstance (instance)
  {
    //////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////

    if (!instance)
    {
      throw new Error("Cannot remove instance from a list - no instance passed.");
    }

    //////////////////////////////////
    // REMOVAL
    //////////////////////////////////

    const instancePos = this._instances.indexOf(instance);

    if (instancePos === -1)
    {
      console.warn(`Cannot remove the object - it isn't in instances list. Object: `, instance);

      return;
    }

    this._instances.splice (instancePos, 1);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Calls .update() method of all instance from the list.
   */
  updateAllInstances()
  {
    this._instances.forEach (instance => instance.update());
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ApplicationObjectsManager, ObjectManager};
