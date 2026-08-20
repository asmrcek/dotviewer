import {DistanceMeasurementGraph} from "../../graph/DistanceMeasurementGraph";
import {AngleMeasurementGraph} from "../../graph/AngleMeasurementGraph";
import {BoxVolumePlain} from "../../volume/BoxVolumePlain";
import {Limitbox} from "../../volume/Limitbox";
import {GraphManipulation} from "../../graph/GraphManipulation";
import {ObjectManager} from "./ObjectManager";
import {Scene} from "three";
import {Controller} from "../../control/Controller";
import {MasterCamera} from "../../view/MasterCamera";
import {MasterRenderer} from "../../renderer/MasterRenderer";
import {Picking} from "../../picking/Picking";
import {UiInterfaceForViewer} from "../../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {ApplicationWindow} from "../../renderer/ApplicationWindow";
import {Store} from "redux";
import {CameraTarget} from "../CameraTarget";
import {PointMeasurementGraph} from "../../graph/PointMeasurementGraph";
import {AreaMeasurementGraph} from "../../graph/AreaMeasurementGraph";
import {BoxVolume} from "../../volume/BoxVolume";
import {MeasurementGraph} from "../../graph/MeasurementGraph";
import {LimitboxManager} from "./LimitboxManager";
import {
  DrawnOverScene,
  DrawnOverSceneLimitbox,
  MainScene
} from "../../../../types/types";
import {
  BoxVolumeOpts,
  BoxVolumePlainOpts,
  LimitboxOpts
} from "../../volume/types";
import {
  SerializedObjectsTypes} from "../../../../store/state/types/serializedObjectsTypes";
import {
  boxVolumesPlainSelector,
  limitboxSetPoseAutomaticallySelector
} from "../../../../store/selectors/volumes/boxVolumesSelectors";
import {
  SBoxVolumePlain, SLimitbox,
  USE_DEFAULT_LIMITBOX
} from "../../../../store/state/types/volumes/boxVolumeTypes";
import {limitboxSelector} from "../../../../store/selectors/volumes/boxVolumesSelectors";
import {generateObjectUuid} from "../../utils/MathUtils";
import {sortNumbersIncreasingly} from "../../utils/ArrayUtils";
import {assignAutomaticObjectName} from "./objectsManagementUtils";
import {addBoxVolumePlain} from "../../../../store/actions";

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
  ///////////////////////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////////////////////

  private readonly _scenePointCloud: MainScene;
  private readonly _sceneDrawnOver: DrawnOverScene;
  private readonly _sceneDrawnOverLimitbox: DrawnOverSceneLimitbox;
  private readonly _appControl: Controller;
  private readonly _masterCamera: MasterCamera;
  private readonly _masterRenderer: MasterRenderer;
  private readonly _picking: Picking;
  private readonly _uiInterfaceForViewer: UiInterfaceForViewer;
  private readonly _applicationWindow: ApplicationWindow;
  private readonly _store: Store;
  private readonly _cameraTarget: CameraTarget;

  ///////////////////////////////////////////////////////
  // OBJECT MANAGERS
  ///////////////////////////////////////////////////////

  ///////////////////////////////////////
  // VOLUME MANAGERS
  ///////////////////////////////////////

  boxVolumePlainManager = new ObjectManager<BoxVolumePlain>();
  //limitboxManager = new ObjectManager<Limitbox>();
  limitboxManager = new LimitboxManager();

  ///////////////////////////////////////
  // GRAPH MANAGERS
  ///////////////////////////////////////

  pointGraphManager = new ObjectManager<PointMeasurementGraph>();
  distanceGraphManager = new ObjectManager<DistanceMeasurementGraph>();
  angleGraphManager = new ObjectManager<AngleMeasurementGraph>();
  areaGraphManager = new ObjectManager<AreaMeasurementGraph>();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      scenePointCloud,
      sceneDrawnOver,
      sceneDrawnOverLimitbox,
      appControl,
      masterCamera,
      masterRenderer,
      picking,
      uiInterfaceForViewer,
      applicationWindow,
      store,
      cameraTarget,
  }: {
      scenePointCloud: ApplicationObjectsManager["_scenePointCloud"],
      sceneDrawnOver: ApplicationObjectsManager["_sceneDrawnOver"],
      sceneDrawnOverLimitbox: ApplicationObjectsManager["_sceneDrawnOverLimitbox"],
      appControl: ApplicationObjectsManager["_appControl"],
      masterCamera: ApplicationObjectsManager["_masterCamera"],
      masterRenderer: ApplicationObjectsManager["_masterRenderer"],
      picking: ApplicationObjectsManager["_picking"],
      uiInterfaceForViewer: ApplicationObjectsManager["_uiInterfaceForViewer"],
      applicationWindow: ApplicationObjectsManager["_applicationWindow"],
      store: ApplicationObjectsManager["_store"],
      cameraTarget: ApplicationObjectsManager["_cameraTarget"],
    })
  {
    ///////////////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////////////

    this._scenePointCloud = scenePointCloud;
    this._sceneDrawnOver = sceneDrawnOver;
    this._sceneDrawnOverLimitbox = sceneDrawnOverLimitbox;
    this._appControl = appControl;
    this._masterCamera = masterCamera;
    this._masterRenderer = masterRenderer;
    this._picking = picking;
    this._uiInterfaceForViewer = uiInterfaceForViewer;
    this._applicationWindow = applicationWindow;
    this._store = store;
    this._cameraTarget = cameraTarget;

    ///////////////////////////////////////////////////////

    masterCamera.setReferenceToApplicationObjectsManager (this);

    masterRenderer.setReferenceToLimitboxManager (this.limitboxManager);

    ///////////////////////////////////////////////////////

    this._initObjectsFromStore();
  }

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZATION ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // INIT FROM STORE
  //////////////////////////////////////////////////////////////////////////////

  private _initObjectsFromStore ()
  {
    const limitbox = this.createLimitbox (undefined, limitboxSelector (this._store.getState()));
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves list of all box volumes (limitboxes, plain box volumes etc.).
   */
  getAllBoxVolumes(): BoxVolume[]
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
   */
  private _createManipulationForGraph = () =>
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
   */
  startManipulationWithEmptyGraph (graph: MeasurementGraph)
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
  // BOX VOLUMES
  /////////////////////////////////////////////////////

  /**
   * Creates a new instance of (plain) box volume for measuring... well,
   * volumes of a box!
   *
   * @param   [additionalOptions] (additional) options into object constructor
   */
  createBoxVolumePlain (additionalOptions: Partial<BoxVolumeOpts> = {}, serializedObject?: SBoxVolumePlain)
  {
    // we're creating a new box volume from the application, so first, we need
    // to create a new record for it in the store
    if (!serializedObject)
    {
      serializedObject =
        {
          uuid: generateObjectUuid(),
          type: SerializedObjectsTypes.VOLUME_MEASUREMENT,
          name: assignAutomaticObjectName (boxVolumesPlainSelector (this._store.getState()), "Box Volume"),
          description: "",

          visible: true,
        };

      this._store.dispatch (addBoxVolumePlain (serializedObject.uuid, serializedObject));
    }
    // else: we're initializing box volume from store, we were already given
    // record for it

    const boxVolumeOpts: Partial<BoxVolumePlainOpts> =
      {
        scene: this._sceneDrawnOver,
        sceneMain: this._scenePointCloud,
        appControl: this._appControl,
        masterCamera: this._masterCamera,
        masterRenderer: this._masterRenderer,
        picking: this._picking,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow: this._applicationWindow,
        objectManager: this.boxVolumePlainManager,
        store: this._store,
        cameraTarget: this._cameraTarget,

        serializedObjectForInitialization:
          {
            ...serializedObject,

            // A little trick: we modify the passed serialized object so that
            // it contains .boxVolumeSetPoseAutomatically set to true, which
            // will make object constructor generate automatic pose for the volume.
            // We haven't included .boxVolumeSetPoseAutomatically property in
            // the serializedObject dispatched to store because then we would
            // need to delete (set to false) the .boxVolumeSetPoseAutomatically
            // after the automatic pose is resolved. This is easier.
            boxVolumeSetPoseAutomatically: true,
          },
      };

    const boxPlain = new BoxVolumePlain (
      {
        ...boxVolumeOpts,

        // watch out, if the object contains e.g. .scene or .appControl
        // properties, they will overwrite those above
        ...additionalOptions,
      } as BoxVolumePlainOpts);

    this.boxVolumePlainManager.addInstance (boxPlain);

    return boxPlain;
  }

  /**
   * Creates a new limitbox instance.
   *
   * @param  additionalOptions (additional) options into object constructor
   */
  createLimitbox (additionalOptions: Partial<BoxVolumeOpts> = {}, serializedObject?: SLimitbox)
  {
    console.log ("serializedObject lbox:", serializedObject);

    // if null/undefined, we're creating new box volume from application
    if (!serializedObject)
    {
      // TODO create new record in store

      // FIXME just dummy init so the app wont get fucked up
      serializedObject =
        {
          name                         : "dummy limitbox",
          type                         : SerializedObjectsTypes.LIMITBOX,
          uuid                         : generateObjectUuid (),
          boxVolumeSetPoseAutomatically: true,
          visible                      : true,
          active                       : true,
        };
    }
    // else: we're initializing limitbox from store

    const limitboxOpts: Partial<LimitboxOpts> =
      {
        scene               : this._sceneDrawnOverLimitbox,
        sceneMain           : this._scenePointCloud,
        appControl          : this._appControl,
        masterCamera        : this._masterCamera,
        masterRenderer      : this._masterRenderer,
        picking             : this._picking,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        applicationWindow   : this._applicationWindow,
        objectManager       : this.limitboxManager,
        store               : this._store,
        cameraTarget        : this._cameraTarget,

        serializedObjectForInitialization:
          {
            ...serializedObject,
          },
      };

    const limitbox = new Limitbox (
      {
        ...limitboxOpts,
        ...additionalOptions,
      } as LimitboxOpts);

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
   * @param   [options] (additional) options into object constructor
   */
  createDistanceGraph (options = {})
  {
    // FIXME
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

  createAngleGraph (options = {})
  {
    // FIXME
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
  updateAllObjects(force = false)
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

    allManagers.forEach (manager => manager.updateAllInstances(force));
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ApplicationObjectsManager};
