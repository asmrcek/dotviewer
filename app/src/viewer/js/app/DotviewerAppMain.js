import {
  Clock,
  Object3D,
  Scene,
} from "three";
import * as THREE from "three";
import {Control} from "../control/Control";
import {NetFileLoader} from "../net/NetFileLoader";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {ApplicationWindow} from "../renderer/ApplicationWindow"
import {Picking} from "../picking/Picking";
import {OctreeGeometryInfo} from "../pointcloud/OctreeGeometryInfo";
import {MasterCamera} from "../view/MasterCamera";
import {PointCloud} from "../pointcloud/PointCloud";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {Limitbox} from "../volume/Limitbox";
import {CameraTarget} from "../other/CameraTarget";
import {MiscUtils} from "../utils/MiscUtils";
import {PointAttributesDefinitions} from "../point/PointAttributesDefinitions";
import {BinaryNodeLoader} from "../loader/BinaryNodeLoader";
import {LasNodeLoader} from "../loader/LasNodeLoader";
import {LazNodeLoader} from "../loader/LazNodeLoader";
import {SpriteGlyph} from "../glyphs/SpriteGlyph";
import {PointCloudFileFormats} from "../point/PointCloudFileFormats";
import {ApplicationObjectsManager} from "../other/ApplicationObjectsManager";
import {SettingsStore} from "../store/SettingsStore";
import {SettingsStoreTemplate} from "../store/SettingsStoreTemplate";
import {PointCloudGeneralSettings} from "./PointCloudGeneralSettings";
import {ViewerInterfaceForUi} from "../../../ui/js/other/CommunicationInterfaces/ViewerInterfaceForUi";
import {displayErrorInSplashScreen, initUi} from "../../../ui/js/Ui";

////////////////////////////////////////////////////////////////////////////////

import {DomGlyph} from "../glyphs/DomGlyph";

// note: we can include dev and prod specific code by enclosing in if branches
// like if (process.env.NODE_ENV == 'development') or
// if (process.env.NODE_ENV == 'production'), the code in development if branch
// will be stripped for production build automatically

// fucks things up, probably circular dependency thing
// import * as GraphTests from "../graph/GraphTests";
// Object.assign (window, GraphTests);

// [DEV] so we can access the variables globally

Object.assign (window, {Limitbox: Limitbox});
Object.assign (window, {THREE: THREE});
Object.assign (window, {SpriteGlyph: SpriteGlyph});

import {GeometricUtils} from "../utils/GeometricUtils";
import {FatLineManager} from "../three_experimental/lines/FatLineManager";
import {RenderingUtils} from "../utils/RenderingUtils";
Object.assign (window, {GeometricUtils: GeometricUtils});
Object.assign (window, {RenderingUtils: RenderingUtils});

////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Flag signalizing if an exception has occurred in the application.
 *
 * @type {boolean}
 * @private
 */
var _dev_exceptionOccurred = false;

// TODO [DEV]
var settings, materialSettings, pointcloud, material, uniforms;

var DBG_devLockVisibleNodes = false;

function _dev_registerDevGlobals()
{
  materialSettings = window.store.getObservableStore().materialSettings;

  pointcloud = DotviewerAppMain._instance.pointCloud;
  material = pointcloud.material;
  uniforms = material.uniforms;

  window.material = material;

  window.app = DotviewerAppMain._instance;

  // filter_intensity_interpolateVisualizationToFilterRange

  // FILTERING REFACTOR
  //settings.getObservables().filteringSettings.color_weight = 1.0;

  //settings.filteringSettings.intensity_weight = 0.6;
  //settings.filteringSettings.classification_weight = 0.9;
  //settings.filteringSettings.returnNumber_weight = 0.9;

  //materialSettings.pointColorType = "COMPOSITE";
  //materialSettings.pointColorType = "COMPOSITE";
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains entry point for the application - initializes it and ensures that
 * it runs each frame (main loop).
 */
class DotviewerAppMain
{
  /**
   *
   * @param {CloudInfo}             pointCloudInfo
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer
   * @param {SettingsStore}         settingsStore
   */
  constructor ({pointCloudInfo, uiInterfaceForViewer, settingsStore})
  {
    try
    {

      this.pointCloudInfo = pointCloudInfo;

      /////////////////////////////////////////////////////////////////
      // GENERAL
      /////////////////////////////////////////////////////////////////

      // [DEV]
      DotviewerAppMain._instance = this;

      /**
       * For measuring time between frames. Not used very much.
       *
       * @type {Clock}
       */
      this.clock = new Clock ();

      /**
       * We cannot just pass _mainLoop() function to the requestAnimationFrame(),
       * it needs a bounded function (with 'this' bound to DotviewerAppMain).
       *
       * @type {function(this:DotviewerAppMain)}
       */
      this.mainLoopBound = this._mainLoop.bind (this);

      /////////////////////////////////////////////////////////////////
      // INTERFACE FOR COMMUNICATION WITH UI
      /////////////////////////////////////////////////////////////////

      this.uiInterfaceForViewer = uiInterfaceForViewer;

      /////////////////////////////////////////////////////////////////
      // INITIALIZATION
      /////////////////////////////////////////////////////////////////

      // The order in which we create (instances of) classes is important,
      // since a lot of classes need an instance of other class to work.
      // Tried to do it in such an order that when some class is created, it's
      // ready to work, however, some classes depend on each other, i.e. they
      // form a cyclic dependency. Even though a lot of these dependencies were
      // refactored out, it was decided that it would be better if some of them
      // stay. In these cases, when a class is created (e.g. case of the
      // class ApplicationWindow), it's not yet ready to work (not all of its
      // tasks could be performed without an error), we need to wait for the
      // other class to be created (in the case of ApplicationWindow, we need to
      // wait for MasterRenderer to be created), and then inject the instance of
      // other class to that class via setter (inject MasterRenderer instance to
      // the ApplicationWindow).

      ////////////////////////////////////////////
      // SCENES INIT
      ////////////////////////////////////////////

      /**
       * Scene with non-point cloud objects, i.e. graph edges, text labels,
       * glyphs etc.
       *
       * @type {Scene}
       */
      this.sceneDrawnOver = new Scene ();

      /**
       * Scene which contains points.
       *
       * @type {Scene}
       */
      this.scenePointCloud = new Scene ();

      this.scenePointCloud.userData.isPointCloudScene = true;

      /////////////////////
      // REFERENCE FRAME
      /////////////////////

      const referenceFrame = new Object3D ();

      // [DEV]
      referenceFrame.name = "reference frame";

      this.scenePointCloud.add (referenceFrame);

      ////////////////////////////////////////////
      // APPLICATION WINDOW DIMENSIONS
      ////////////////////////////////////////////

      // watch out, need to be initialized later!
      /**
       * @type {ApplicationWindow}
       */
      this.applicationWindow = new ApplicationWindow (
        {
          store: settingsStore,
        }
      );

      ////////////////////////////////////////////
      // PICKING MODULE
      ////////////////////////////////////////////

      /**
       * @type {Picking}
       */
      this.picking = new Picking
      ({
        applicationWindow: this.applicationWindow,
        referenceFrame: referenceFrame,
        pointCloudInfo: pointCloudInfo,
      });

      ////////////////////////////////////////////
      // NODE LOADER
      ////////////////////////////////////////////

      /**
       * Loader which will be used for loading this point cloud's node data.
       * Depends on the point cloud format.
       *
       * @type {BinaryNodeLoader|LasNodeLoader|LazNodeLoader}
       */
      let nodeLoader = null;

      // TODO don't deprecate the version stuff, incorporate it into our converter
      switch (this.pointCloudInfo.cloudInfo.pointAttributes)
      {
        // if .pointAttributes contains string "LAS", then it's a LAS format
        case PointCloudFileFormats.LAS._enumName:
        {
          nodeLoader = new LasNodeLoader
          ({
            version: this.pointCloudInfo.cloudInfo.version,
            picking: this.picking,
          });
        }
          break;

        // (similarly for LAZ)
        case PointCloudFileFormats.LAZ._enumName:
        {
          nodeLoader = new LazNodeLoader
          ({
            version: this.pointCloudInfo.cloudInfo.version,
            picking: this.picking,
          });
        }
          break;

        // ...but if .pointAttributes are anything other,
        // typically an array of strings (names of attributes),
        // then it's a binary file format
        default:
        {
          nodeLoader = new BinaryNodeLoader
          ({
            version: this.pointCloudInfo.cloudInfo.version,
            scale: this.pointCloudInfo.cloudInfo.scale,
            picking: this.picking,
          });
        }
          break;
      }

      ////////////////////////////////////////////
      // POINT CLOUD LOAD
      ////////////////////////////////////////////

      // ok, can be anywhere
      const octreeGeometryInfo = new OctreeGeometryInfo
      ({
        pointCloudAttributesInfo: this.pointCloudInfo.pointCloudAttributesInfo,

        spacing: this.pointCloudInfo.cloudInfo.spacing,
        hierarchyStepSize: this.pointCloudInfo.cloudInfo.hierarchyStepSize,

        boundingBox: this.pointCloudInfo.boundingBox,
        tightBoundingBox: this.pointCloudInfo.tightBoundingBox,

        offset: this.pointCloudInfo.offset,
        nodeLoader: nodeLoader,

        pointCloudInfo: pointCloudInfo,
      });

      octreeGeometryInfo.loadRoot (function afterRootLoadCallback (rootGeometryNode)
      {
        // TODO turned off for dev
        // DotviewerAppMain.production
        this.uiInterfaceForViewer.getUiInstance ().hideSplashScreenAndShowApplication ();

        console.warn ("Fade off turned off for development.");

        if (PointAttributesDefinitions.INTENSITY.isPresent)
        {
          // Immediately after the root node is loaded, we need to find out
          // range of values for intensity.
          // It's defined as uint16 for LAS/LAZ, but it seems that sometimes it's
          // just uint8. Moreover, when the point cloud is in BIN, then we don't
          // have info about it at all. So we have to find out in all cases.
          //this.pointCloudInfo.pointCloudSceneSettings.updateIntensityRangeInFilteringSettings (this.pointCloud);
          settingsStore.updateIntensityRangeInFilteringSettings (this.pointCloud);

          // TODO We shall modify converter program so it writes min and max appearing values
          // TODO for each attribute (well, for almost each - we don't need this e.g. for color)
          // TODO Then we wouldn't need to dynamically try to find out like we do now.
          // TODO We will can just read the info from cloud info file and init
          // TODO the filtering settings "correctly" right from the start.
        }
      }.bind (this));

      ////////////////////////////////////////////
      // MASTER CAMERA
      ////////////////////////////////////////////

      // (must be after canvas init)
      this.masterCamera = new MasterCamera
      ({
        scenePointCloud: this.scenePointCloud,
        picking: this.picking,
        referenceFrame: referenceFrame,
        store: settingsStore,
      });

      ////////////////////////////////////////////
      // POINT CLOUD OCTREE
      ////////////////////////////////////////////

      // must be after OctreeGeometryInfo
      this.pointCloud = new PointCloud
      ({
        picking: this.picking,
        octreeGeometryInfo: octreeGeometryInfo,
        masterCamera: this.masterCamera,
        referenceFrame: referenceFrame,
        applicationWindow: this.applicationWindow,
        store: settingsStore,
        pointCloudInfo: pointCloudInfo,
      });

      // TODO post-init of store here?

      ////////////////////////////////////////////
      // MASTER RENDERER
      ////////////////////////////////////////////

      this.masterRenderer = new MasterRenderer
      ({
        pointCloud: this.pointCloud,
        mainPointCloudMaterial: this.pointCloud.material,
        mainPointCloudDummyMaterial: this.pointCloud.materialDummyColor,
        depthMaterial: this.pointCloud.depthMaterial,
        masterCamera: this.masterCamera,
        scenePointCloud: this.scenePointCloud,
        sceneDrawnOver: this.sceneDrawnOver,
        store: settingsStore,
        parentElementForRenderingArea: uiInterfaceForViewer.getRootHtmlElement (),
      });

      this.applicationWindow.initApplicationWindow (this.masterRenderer);

      ////////////////////////////////////////////
      // MISC RENDERING
      ////////////////////////////////////////////

      // necessary for drawing fat lines (lines wider than 1px)
      FatLineManager.init ({
        applicationWindow: this.applicationWindow,
      });

      ////////////////////////////////////////////
      // CONTROLLER
      ////////////////////////////////////////////

      this.appControl = new Control ({
        scenePointCloud: this.scenePointCloud,
        picking: this.picking,
        masterCamera: this.masterCamera,
        rendererDomElement: this.masterRenderer.getRendererDomElement (),
        applicationWindow: this.applicationWindow,
        pointCloud: this.pointCloud,
        store: settingsStore,
        uiInterfaceForViewer: this.uiInterfaceForViewer,
      });

      ////////////////////////////////////////////
      // CAMERA TARGET
      ////////////////////////////////////////////

      this.cameraTarget = new CameraTarget (
        {
          appControl: this.appControl,
          picking: this.picking,
          masterCamera: this.masterCamera,
          masterNavigation: this.appControl.masterNavigation,
          store: settingsStore,
          scene: this.sceneDrawnOver,
          uiInterfaceForViewer: this.uiInterfaceForViewer,
          applicationWindow: this.applicationWindow,
        });

      /////////////////////////////////////////////////////////////////
      // PREPARING THE STARTING VIEW
      /////////////////////////////////////////////////////////////////

      ////////////////////////////////////////////
      // GENERAL
      ////////////////////////////////////////////

      // currently, it's necessary to flip Y/Z, because the converter program
      // saves height into Z... or maybe this doesn't do that on purpose and it's
      // just because the files have usually height at Z?
      // Anyways, OpenGL/WebGL has height in Y (or at least, that's the
      // convention and we use it), so we need to flip it.
      // Otherwise, our point cloud would "stand on its side".
      // UPDATE: We no longer flip manually. Whether a point cloud is flipped or
      // not is being read from scene settings JSON.

      ////////////////////////////////////////////
      // APPLY OPTIONS FROM SCENE SETTINGS
      ////////////////////////////////////////////

      // TODO if no camera position/target specified, we fit node to screen
      this.appControl.masterNavigation.fitNodeToScreen
      ({
        node: this.pointCloud,
      });

      /////////////////////////////////////////////////////////////////
      // ASSEMBLING APPLICATION OBJECTS MANAGER
      /////////////////////////////////////////////////////////////////

      this.applicationObjectsManager = new ApplicationObjectsManager (
        {
          scenePointCloud: this.scenePointCloud,
          sceneDrawnOver: this.sceneDrawnOver,
          appControl: this.appControl,
          masterCamera: this.masterCamera,
          masterRenderer: this.masterRenderer,
          picking: this.picking,
          uiInterfaceForViewer: this.uiInterfaceForViewer,
          applicationWindow: this.applicationWindow,
          store: settingsStore,
        }
      );

      ////////////////////////////////////////////
      // LIMITBOX
      ////////////////////////////////////////////

      // We shall create limitbox after we set the initial view onto
      // the point cloud, since it initializes its default size depending
      // on the current view.

      this.limitbox = this.applicationObjectsManager.createLimitbox ();

      ////////////////////////////////////////////
      // [DEV]
      ////////////////////////////////////////////

      // DomGlyph._dbg_init({
      //   masterCamera: this.masterCamera,
      //   masterRenderer: this.masterRenderer,
      //   applicationWindow: this.applicationWindow,
      // });

      /////////////////////////////////////////////////////////////////
      // EXECUTING THE MAIN LOOP
      /////////////////////////////////////////////////////////////////

      console.warn ("Remember to uncomment try-catch on mainLoopBound() for production!");

      // [DEV]
      _dev_registerDevGlobals ();
    }
    catch (err)
    {
      console.trace();
      console.error(err);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // MAIN LOOP
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Executes the main loop for the first time.
   */
  startMainLoop()
  {
    this.mainLoopBound();
  }

  /**
   * Main loop of the application. Performed every frame. Does updates,
   * computations etc. and renders the point cloud and application objects like
   * graphs etc.
   */
  _mainLoop()
  {
    // [DEV] do not execute another loop if some exception has occurred
    if (!_dev_exceptionOccurred)
    {
      // schedule execution of the main loop for the next frame
      requestAnimationFrame (this.mainLoopBound);
    }

    // TODO uncomment this in production - maybe delete right away?
    try
    {
      //////////////////////////////////////////////////////////////////////
      // MAIN LOOP
      //////////////////////////////////////////////////////////////////////

      //////////////////////////////
      // UPDATE CONTROLS
      //////////////////////////////

      // (note: why we pass delta? Because each camera controls have their
      // own update() function which utilizes delta time passed since the
      // last invocation, i.e. since the last frame)
      this.appControl.update (this.clock.getDelta());

      this.appControl.keyboard.keyboardContinuous();

      //////////////////////////////
      // UPDATE CAMERA
      //////////////////////////////

      // (must be after control.update() )
      this.masterCamera.update();

      //////////////////////////////
      // UPDATE PICKING MAP
      //////////////////////////////

      this.picking.update (this.masterRenderer, this.appControl);

      //////////////////////////////
      // UPDATE POINT CLOUD
      //////////////////////////////

      this.pointCloud.update (this.masterCamera, this.masterRenderer);

      //////////////////////////////////////////////////////
      // UPLOADING LIMITBOXES TO POINTCLOUD ENGINE
      //////////////////////////////////////////////////////

      const clipBoxes = Limitbox.getActiveLimitboxes();
      this.pointCloud.material.updateClipBoxes (clipBoxes);
      this.pointCloud.materialDummyColor.updateClipBoxes (clipBoxes);

      //////////////////////////////////////////////////////////////////////
      // UPDATE APPLICATION OBJECTS
      //////////////////////////////////////////////////////////////////////

      this.update();

      //////////////////////////////////////////////////////////////////////
      // RENDER
      //////////////////////////////////////////////////////////////////////

      this.masterRenderer.render();

      //////////////////////////////
      // UPDATE NODE LOAD PROGRESS
      //////////////////////////////

      // [DEV]
      //DevUtils.displayProgressInfoForNodeLoading (this.pointCloud.nodesLoadProgress);

      this.uiInterfaceForViewer.getUiInstance().updateProgressLoaderNodes (this.pointCloud.nodesLoadProgress);

      //////////////////////////////////////////////////////////////////////
      // UPDATE INFO
      //////////////////////////////////////////////////////////////////////

      this.masterCamera.currentFrame++;

      //////////////////////////////////////////////////////////////////////
    }
    catch (err)
    {
      _dev_exceptionOccurred = true;

      console.error (err);
      console.error (err.stack);
      debugger;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // TODO rename this method to something like .updateObjects()
  /**
   * Calls .update() methods for objects. These methods generally must be called
   * each frame, because they e.g. compute distance to the camera and such.
   */
  update()
  {
    // Note:
    // Watch for correct implementation of object update methods; we usually
    // update objects only if they can currently receive events. However, it
    // can happen that we should update an object even if it cannot currently
    // receive events.

    this.applicationObjectsManager.updateAllObjects();

    this.cameraTarget.update();

    this.appControl.masterNavigation.update();

    // [DEV]
    //DomGlyph._dbg_update();
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  static production = false;

  /**
   * Entry point to the application (think of it as main() ).
   */
  static runApplication ()
  {
    ///////////////////////////////////////
    // DETECT ENVIRONMENT
    ///////////////////////////////////////
    
    // [DEV], set to true when working on UI and you don't need viewer app to load
    const uiOnly = !true;

    // [DEV], set to true when testing on very old devices
    // (i.e. phones with Chrome < 43), these devices don't support proxies,
    // CSS transitions, etc. The app won't run on these (generally the app
    // will run on Chrome 43+, which means e.g. Android 4.1+), but I don't
    // have phone with Chrome 43+ available at the moment, only with Chrome 42,
    // so I have to do stuff like this so I can at least test how the UI
    // would roughly look on mobile.
    const _dev_oldDevicesTesting = false;
    if (_dev_oldDevicesTesting)
    {
      // necessary so we can turn off some non-supported functionality, e.g.
      // in StoreObservation.js
      window._dev_oldDevicesTesting = _dev_oldDevicesTesting;
    }

    const isProduction = (typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "production");

    DotviewerAppMain.production = isProduction;

    // TODO just testing
    if (isProduction)
    {
      console.log("PRODUCTION.");

      // TODO uncomment? Otherwise three.js will be able to write to console
      //MiscUtils.suppressWindowConsole();
    }
    else
    {
      console.log("DEVELOPMENT.");
    }

    ///////////////////////////////////////
    // INIT APP
    ///////////////////////////////////////

    // We wait until all scripts, CSS and stuff is loaded
    window.addEventListener ("load", async function startLoadingResources ()
      {
        ///////////////////////////////////////////////////////////////////
        // SAFETY CHECKS FOR DEVELOPMENT VERSION
        ///////////////////////////////////////////////////////////////////

        // TODO Don't delete this yet.
        // if (window.location.protocol.includes (String.fromCharCode(102, 105, 108, 101))) // window.location.protocol.includes ("file")
        // {
        //
        // }

        ///////////////////////////////////////////////////////////////////
        // LOADING OF RESOURCES
        ///////////////////////////////////////////////////////////////////

        ///////////////////////////////////
        // CHECK FOR DEV-LAUNCHER
        ///////////////////////////////////

        // TODO watch out for production! This is for dev.
        const pointCloudPathDev = MiscUtils._dev_getSingleVariableFromWindowLocation ("pointcloud");

        // if point cloud was specified in the URL, we need to update
        // in the settings object
        if (pointCloudPathDev)
        {
          // we access the Dotviewer.Settings.PointCloud.pointCloudPath through the entire
          PointCloudGeneralSettings.pointCloudPath = pointCloudPathDev;
        }

        ///////////////////////////////////

        const pointCloudPath = PointCloudGeneralSettings.pointCloudPath;

        ///////////////////////////////////
        // SCENE SETTINGS JSON FETCH
        ///////////////////////////////////

        let serializedSettings;

        // TODO watch out - if we use local storage to store this, 
        //      we have to add some if to handle the logic
        const settingsFilePath = `${pointCloudPath}${PointCloudGeneralSettings.SCENE_SETTINGS_FILENAME}`;
        try
        {
          serializedSettings = await NetFileLoader.fetchAsyncJson (settingsFilePath);
        }
        catch (err)
        {
          // Failed to load settings json (which is, in other word, serialized
          // version of SettingsStore), but it's not a big deal - we'll use
          // the default value of the settings store.

          // Keep in mind that if you will do continuous synchronization of
          // settings (i.e. you will send it to server each 10s or on change
          // or something like that), the default settings will be sent to
          // the server as the new settings.
          console.warn (`Cannot retrieve settings file for the point cloud at '${settingsFilePath}'.
          The default settings will be used.`);
        }

        ///////////////////////////////////
        // INFO FILE JSON FETCH
        ///////////////////////////////////

        const pointCloudInfoFilePath = `${pointCloudPath}${PointCloudGeneralSettings.POINTCLOUD_INFORMATION_FILENAME}`;

        let pointCloudInfoFile;
        try
        {
          pointCloudInfoFile = await NetFileLoader.fetchAsyncJson (pointCloudInfoFilePath);

          // (when testing on very old browsers, like Chrome < 43, rather use this)
          //pointCloudInfoFile = await NetFileLoader.downloadFile(pointCloudInfoFilePath, "json");
        }
        catch (err)
        {
          console.error (`Cannot retrieve point cloud info file at '${pointCloudInfoFilePath}'.
          Unfortunately, it's not possible to continue further without it. 
          Please check that it exists.`);

          if (!uiOnly)
          {
            // since this is a fatal error and we cannot continue, let the user
            // know that something gone wrong so he won't sit there and wait
            // like an idiot
            displayErrorInSplashScreen ();

            throw new Error (err);
          }
        }

        ///////////////////////////////////////////////////////////////////
        // INITIALIZING MAIN STORE FOR THE APPLICATION
        ///////////////////////////////////////////////////////////////////

        let settingsStore;

        // normal
        if (!_dev_oldDevicesTesting)
        {
          settingsStore = new SettingsStore({
            storeDefinitionTemplate: new SettingsStoreTemplate(),
            serializedStore: serializedSettings,
          });
        }
        // [DEV] very old devices
        else
        {
          // we need to create a custom "fake" store because old devices
          // doesn't support Proxy which we use in store implementation
          settingsStore =
            {
              initDefaultFilteringSettings: () => {},

              // populate with some sensible data
              // (to get sensible data in stringified form, launch the
              // application in modern browser, serialize the store using
              // store.serialize() to get a JSON, then call JSON.stringify()
              // on that and insert the obtained string here)
              getObservableStore: () =>
              {
                return JSON.parse('{"generalSettings":{"glyphScaleMode":"adapt","displayHelpInstructions":true},"measurementsSettings":{"measurementsSystem":"metric","measurementsDecimalPlaces":2,"measurementsAngleUnits":"degree_decimal","measurementsNodeSymbolType":"cross_sprite","measurementsDisplayMode":"always_on_top","measurementsDistanceUnits":"m","measurementsAreaUnits":"m","measurementsAreaShowStructure":true,"measurementsAreaColor":[1,0,0,1],"measurementsVolumeUnits":"m","measurementsVolumeShowStructure":true,"measurementsVolumeColor":[1,0,0,1]},"cameraSettings":{"cameraType":"perspective","cameraFovPerspective":75,"cameraZoomOrtho":1,"cameraPosition":[2,2,2],"cameraRotation":[0,0,0],"cameraTarget":[0,0,0],"cameraWarnAboutTargetNear":true,"cameraNear":0.1,"cameraFar":1000000,"isFlipYZ":true},"limitboxSettings":{"limitboxActive":true,"limitboxVisible":true,"limitboxPosition":[0,0,0],"limitboxWidth":20,"limitboxHeight":10,"limitboxDepth":5},"navigationSettings":{"navigationType":"orbit","orbitNav":{"panSpeedMouse":1,"panSpeedKeyboard":2.61,"rotationSpeed":1,"dollySpeed":0.95},"flyNav":{"panSpeedMouse":1,"panSpeedKeyboard":2.61,"rotationSpeed":1},"dragNav":{"panSpeedKeyboard":2.61,"rotationSpeed":1,"dollySpeed":0.1}},"displaySettings":{"displayQuality":"custom","displayResolutionCoeff":[1,1],"displayBackgroundColor":[0,0,0,1],"displayMaxVisiblePoints":2000000,"displayMinNodePixelSize":100},"devSettings":{"devShowOctree":false,"devShowStats":false,"devCoordinatesFormat":"real_coords","devLockVisibleNodes":false},"materialSettings":{"pointShape":"paraboloid_point_shape","pointSizeType":"adaptive_point_size","useLogarithmicDepthBuffer":false,"minSize":2,"maxSize":50,"pointSize":1,"opacity":1,"pointColorType":"color_type_rgb","clipMode":"clip_outside","useEDL":false,"edlStrength":1,"edlRadius":3,"edlNeighborCount":4},"filteringSettings":{"colorFiltering":{},"depthFiltering":{},"depthClassicFiltering":{},"heightFiltering":{},"rgbHeightFiltering":{},"intensityFiltering":{},"intensityGradientFiltering":{},"treeDepthFiltering":{},"classificationFiltering":{},"returnNumberFiltering":{},"sourceFiltering":{}}}');
              }
            };
        }

        ///////////////////////////////////////////////////////////////////
        // INITIALIZING POINT CLOUD INFO OBJECT
        ///////////////////////////////////////////////////////////////////

        const pointCloudInfo = new PointCloudInfo (pointCloudInfoFile, settingsStore);

        ///////////////////////////////////////////////////////////////////
        // INTERLINK VIEWER APPLICATION WITH USER INTERFACE
        ///////////////////////////////////////////////////////////////////

        const viewerInterfaceForUi = new ViewerInterfaceForUi (
          {
            settingsStore: settingsStore,
            pointCloudInfo: pointCloudInfo,
            isProduction: isProduction,
          }
        );

        // initialize the UI and pass along the interface which the UI
        // can use to access the viewer (at this point, it has only access to
        // settings though; the instance of viewer class doesn't exist yet)
        const uiInterfaceForViewer = initUi (viewerInterfaceForUi);

        let viewerInstance;

        if (!uiOnly)
        {
          try
          {
            viewerInstance = new DotviewerAppMain ({
              pointCloudInfo,
              uiInterfaceForViewer,
              settingsStore,
            });
          }
          catch (err)
          {
            displayErrorInSplashScreen();

            console.error("Cannot initialize viewer application - something gone wrong.");

            throw new Error (err);
          }
        }
        else
        {
          viewerInstance = {
            dummy: "dummy",
            setUiInterfaceForViewer: () =>
            {
            },
          };
        }

        viewerInterfaceForUi.setViewerInstance(viewerInstance);

        // TODO remove from here! We do this in after-root-node-load callback!
        // fade-out effect (only for production, it's incredibly obnoxious
        // to watch that during development)
        //if (isProduction)
        {
          //uiInterfaceForViewer.getUiInstance().hideSplashScreenAndShowApplication();
        }

        if (uiOnly)
        {
          uiInterfaceForViewer.getUiInstance().hideSplashScreenAndShowApplication();
        }

        //////////////////////////////////////////////////////
        // START THE APPLICATION
        //////////////////////////////////////////////////////

        if (!uiOnly)
        {
          viewerInstance.startMainLoop();
        }
        else
        {
          console.warn("Viewer application not executed - flag for UI only development is set.");
        }
      }
    );
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 *
 * @type {DotviewerAppMain}
 * @private
 */
DotviewerAppMain._instance = null;

DotviewerAppMain.test = () => console.log("teeest");

// *****************************************************************************

////////////////////////////////////////////////////////////////////////////////
// RUNNING THE APPLICATION
////////////////////////////////////////////////////////////////////////////////

// Entry point of the application.
// We can execute it right away, since the function doesn't do anything until
// all stuff is loaded and ready.
DotviewerAppMain.runApplication();

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////
// [DEV] FIREFOX IMPORT LIMIT
////////////////////////////////

// It seems that 25 imports are max which Firefox can natively handle, which is
// unpleasant during development if we don't want to compile application.

// How to overcome this:
// 1) Limit number of import statements to 25.
// 2) When more is needed, try to group classes/object to common file, e.g.
// ../utils/ShaderUtils.js and ../utils/WorkerUtils.js into Utils.js:

// UTILS.js:
// import ShaderUtils from "./ShaderUtils.js";
// import WorkerUtils from "./WorkerUtils.js";
// export {ShaderUtils, WorkerUtils};

// And then use like this:
// import * as UTILS from "../utils/Utils.js";
// const {ShaderUtils, WorkerUtils} = UTILS;

// Now we can use ShaderUtils and WorkerUtils like if we did import them one by
// one, and we saved 1 import.
// Of course, the utils file (or any other) can group more than 2 imports.

// 3) option is to compile the application to ES5, which we actually do now.

////////////////////////////////
// HIERARCHY OF SCENE
////////////////////////////////

/*

The scene is structured as follows:

scenePointCloud
    |
    |
referenceFrame
    |
    |
pointcloud

 */

////////////////////////////////////////////////////////////////////////////////

export {DotviewerAppMain};
