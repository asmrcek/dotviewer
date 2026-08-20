import {Clock, Object3D, Scene} from "three";
import {Controller} from "../control/Controller";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {ApplicationWindow} from "../renderer/ApplicationWindow"
import {Picking} from "../picking/Picking";
import {OctreeInfo} from "../pointcloud/OctreeInfo";
import {MasterCamera} from "../view/MasterCamera";
import {PointCloud} from "../pointcloud/PointCloud";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {Limitbox} from "../volume/Limitbox";
import {CameraTarget} from "../other/CameraTarget";
import {INTENSITY, INTENSITY_LASZ} from "../point/PointAttributesDefinitions";
import {SpriteGlyph} from "../glyphs/SpriteGlyph";
import {ApplicationObjectsManager} from "../other/objects_management/ApplicationObjectsManager";
import {FatLineManager} from "../three_experimental/lines/FatLineManager";
import {referencesRegistry} from "../../../init/init";
import {MasterNavigation} from "../navigation/MasterNavigation";
import {Store} from "redux";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {createNodeLoaderForPointCloud} from "../node_loading/utils/loaderUtils";
import {StateManager} from "../../../store/StateManager";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {addSupportForSelectiveObjectRendering} from "../renderer/SelectiveObjectRendering";
import {
  DrawnOverScene,
  DrawnOverSceneLimitbox,
  MainScene
} from "../../../types/types";
import {
  currentCameraNavigationCameraSetPoseAutomaticallySelector,
  currentCameraNavigationSelector
} from "../../../store/selectors/cameraSelectors";
import {DomGlyph} from "../glyphs/DomGlyph";
import {CadInfo} from "../../../../../tools/dotconverter/src/converter/cad/cad_model/CadInfo";
import {CadRendering} from "../cad/rendering/CadRendering";
import {ModelInfo} from "../../../init/ModelInfo";

////////////////////////////////////////////////////////////////////////////////

import {
  ShaderChunk
} from "three";
//import {patchMeshLambertMaterialFragmentShaderOutgoingLightEquation} from "../../../../../tools/dotconverter/src/converter/cad/materials/cadMaterialUtils";
import {
  synchronizeThreeSceneGraphNodes,
  setViewForCadDemo,
  setViewForObjDemo
} from "../utils/MiscUtils";
import {__APP_INFO__} from "../../../globals";

//console.log("ShaderChunk.meshlambert_frag: ", ShaderChunk.meshlambert_frag);

//ShaderChunk.meshlambert_frag = patchMeshLambertMaterialFragmentShaderToRenderCadLike (ShaderChunk.meshlambert_frag);


/**
 * Contains entry point for the application - initializes it and ensures that
 * it runs each frame (main loop).
 */
class DotviewerAppMain
{
  /**
   * Scene with non-point cloud objects, i.e. graph edges, text labels,
   * glyphs etc.
   *
   * @see [documentation] scenes.md
   */
  sceneDrawnOver: DrawnOverScene = new Scene ();

  /**
   * Scene with (parts of) limitbox. We need it because three.js clipping
   * mechanism can fuck up rendering of limitbox.
   *
   * @see [documentation] scenes.md
   */
  sceneDrawnOverLimitbox: DrawnOverSceneLimitbox = new Scene ();

  /**
   * The main scene - scene which contains points of the point cloud.
   *
   * @see [documentation] scenes.md
   */
  scenePointCloud: MainScene = new Scene ();

  /**
   * For measuring time between frames. Not used very much.
   */
  clock = new Clock ();

  modelInfo: ModelInfo;
  pointCloudInfo: PointCloudInfo;
  cadInfo: CadInfo;

  applicationWindow: ApplicationWindow;
  picking: Picking;
  masterCamera: MasterCamera;
  pointCloud: PointCloud;
  masterRenderer: MasterRenderer;
  appControl: Controller;
  cameraTarget: CameraTarget;
  masterNavigation: MasterNavigation;
  applicationObjectsManager: ApplicationObjectsManager;
  limitbox: Limitbox;
  uiInterfaceForViewer: UiInterfaceForViewer;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // empty
  }

  async init({
               modelInfo,
               //pointCloudInfo,
               //cadInfo,
               uiInterfaceForViewer,
               store,
               stateManager,
             }:
               {
                 // pointCloudInfo?: PointCloudInfo,
                 // cadInfo?: CadInfo,
                 modelInfo: ModelInfo,
                 uiInterfaceForViewer: UiInterfaceForViewer,
                 store: Store,
                 stateManager: StateManager,
               })
  {

    try
    {

      /////////////////////////////////////////////////////////////////
      // APP REFERENCES
      /////////////////////////////////////////////////////////////////

      // [DEV]
      DotviewerAppMain._instance = this;

      this.modelInfo = modelInfo;

      // FIXME later delete this and query modelInfo instead
      this.pointCloudInfo = modelInfo.pointCloudInfo;
      this.cadInfo = modelInfo.cadInfo;

      this.uiInterfaceForViewer = uiInterfaceForViewer;

      _dev_registerDevGlobals_priorityStuff (this);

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

      this.scenePointCloud.userData.isPointCloudScene = true;

      // window.global_scenePointCloud = this.scenePointCloud;
      // window.global_sceneDrawnOver = this.sceneDrawnOver;
      // window.global_sceneDrawnOverLimitbox = this.sceneDrawnOverLimitbox;
      //
      // this.scenePointCloud._customName = "main";
      // this.sceneDrawnOver._customName = "aux";
      // this.sceneDrawnOverLimitbox._customName = "aux limitbox";


      // TODO remove
      //addSupportForSelectiveObjectRendering (this.scenePointCloud);
      //addSupportForSelectiveObjectRendering (this.sceneDrawnOver);
      //addSupportForSelectiveObjectRendering (this.sceneDrawnOverLimitbox);

      /////////////////////
      // REFERENCE FRAME
      /////////////////////

      const referenceFrame = new Object3D ();

      // [DEV]
      if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
      {
        referenceFrame.name = "reference frame";
      }

      this.scenePointCloud.add (referenceFrame);

      ////////////////////////////////////////////

      // watch out, need to be initialized later!
      this.applicationWindow = new ApplicationWindow (
        {
          store: store,
        }
      );

      this.picking = new Picking
      ({
        applicationWindow: this.applicationWindow,
        referenceFrame: referenceFrame,
        pointCloudInfo: this.pointCloudInfo,
        sceneDrawnOver: this.sceneDrawnOver,
      });

      ////////////////////////////////////////////
      // NODE LOADER
      ////////////////////////////////////////////

      /**
       * Loader which will be used for loading this point cloud's node data.
       * Depends on the point cloud format.
       */
      const nodeLoader = await createNodeLoaderForPointCloud ({
        pointCloudInfo: this.pointCloudInfo,
        picking       : this.picking,
      });

      ////////////////////////////////////////////
      // POINT CLOUD LOAD
      ////////////////////////////////////////////

      // ok, can be anywhere
      const octreeInfo = new OctreeInfo
      ({
        pointCloudAttributesInfo: this.pointCloudInfo.pointCloudAttributesInfo,

        spacing: this.pointCloudInfo.cloudInfo.spacing,
        hierarchyStepSize: this.pointCloudInfo.cloudInfo.hierarchyStepSize,

        boundingBox: this.pointCloudInfo.boundingBox,
        tightBoundingBox: this.pointCloudInfo.tightBoundingBox,

        offset: this.pointCloudInfo.offset,
        nodeLoader: nodeLoader,

        pointCloudInfo: this.pointCloudInfo,
      });

      const afterRootLoadCallback = (rootGeometryNode: OctreeGeometryNode) =>
      {
        this.uiInterfaceForViewer.getUiInstance ().hideSplashScreenAndShowApplication ();

        if (this.pointCloudInfo.pointCloudAttributesInfo.isAttributePresent (INTENSITY) ||
          this.pointCloudInfo.pointCloudAttributesInfo.isAttributePresent (INTENSITY_LASZ))
        {
          // Immediately after the root node is loaded, we need to find out
          // range of values for intensity.
          // It's defined as uint16 for LAS/LAZ, but it seems that sometimes it's
          // just uint8. Moreover, when the point cloud is in BIN, then we don't
          // have info about it at all. So we have to find out in all cases.
          stateManager.updateIntensityRangeInStore (rootGeometryNode);

          // TODO We shall modify converter program so it writes min and max appearing values
          // TODO for each attribute (well, for almost each - we don't need this e.g. for color)
          // TODO Then we wouldn't need to dynamically try to find out like we do now.
          // TODO We will can just read the info from cloud info file and init
          // TODO the filtering settings "correctly" right from the start.
        }
      };

      octreeInfo.loadRoot (afterRootLoadCallback);

      ////////////////////////////////////////////
      // MASTER CAMERA
      ////////////////////////////////////////////

      // we need to pass getter into MasterCamera since the master navigation
      // doesn't exist yet at this point (note: previously, we have been
      // solving issues of instances not existing yet by making and calling
      // functions like `setReferenceToMasterRenderer`,
      // `setReferenceToApplicationObjectsManager` etc., but passing
      // getters is cleaner)
      const getMasterNavigation = () => this.masterNavigation;

      // (must be after canvas init)
      this.masterCamera = new MasterCamera
      ({
        scenePointCloud: this.scenePointCloud,
        picking: this.picking,
        applicationWindow: this.applicationWindow,
        pointCloudInfo: this.pointCloudInfo,
        referenceFrame: referenceFrame,
        store: store,
        getMasterNavigation,
      });

      ////////////////////////////////////////////
      // POINT CLOUD OCTREE
      ////////////////////////////////////////////

      // must be after OctreeInfo
      this.pointCloud = new PointCloud
      ({
        picking: this.picking,
        octreeInfo: octreeInfo,
        masterCamera: this.masterCamera,
        referenceFrame: referenceFrame,
        applicationWindow: this.applicationWindow,
        store: store,
        pointCloudInfo: this.pointCloudInfo,
      });

      stateManager.updateHeightRangeInStore (this.pointCloud.getBoundingBoxWorld());

      ////////////////////////////////////////////
      // MASTER RENDERER
      ////////////////////////////////////////////

      this.masterRenderer = new MasterRenderer
      ({
        pointCloud: this.pointCloud,
        mainPointCloudMaterial: this.pointCloud.getMaterial(),
        mainPointCloudDummyMaterial: this.pointCloud.getMaterialDummyColor(),
        depthMaterial: this.pointCloud.getDepthMaterial(),
        masterCamera: this.masterCamera,
        scenePointCloud: this.scenePointCloud,
        sceneDrawnOver: this.sceneDrawnOver,
        sceneDrawnOverLimitbox: this.sceneDrawnOverLimitbox,
        store: store,
        parentElementForRenderingArea: uiInterfaceForViewer.getRootHtmlElement (),
      });

      // TODO move to MasterRenderer()? maybe not
      this.picking.setReferenceToMasterRenderer (this.masterRenderer);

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

      this.appControl = new Controller ({
        scenePointCloud: this.scenePointCloud, // FIXME
        picking: this.picking,
        masterCamera: this.masterCamera,
        rendererDomElement: this.masterRenderer.getRendererDomElement (),
        applicationWindow: this.applicationWindow,
        pointCloud: this.pointCloud,
        store: store,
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
          target: referencesRegistry.target,
          store: store,
          scene: this.sceneDrawnOver,
          uiInterfaceForViewer: this.uiInterfaceForViewer,
          applicationWindow: this.applicationWindow,
        });

      ///////////////////////////////////////////////////////////////////
      // INIT CAMERA NAVIGATION TYPES
      ///////////////////////////////////////////////////////////////////

      this.masterNavigation = new MasterNavigation (
        {
          masterCamera: this.masterCamera,
          applicationWindow: this.applicationWindow,
          appControl: this.appControl,
          picking: this.picking,
          pointCloud: this.pointCloud,
          pointCloudInfo: this.pointCloudInfo,
          store: store,
          uiInterfaceForViewer: this.uiInterfaceForViewer,
          cameraTarget: this.cameraTarget,
        }
      );

      /////////////////////////////////////////////////////////////////
      // PREPARING THE STARTING VIEW
      /////////////////////////////////////////////////////////////////

      this.masterCamera.initalizeInitialCameraNavigationView();

      /////////////////////////////////////////////////////////////////
      // ASSEMBLING APPLICATION OBJECTS MANAGER
      /////////////////////////////////////////////////////////////////

      this.applicationObjectsManager = new ApplicationObjectsManager (
        {
          scenePointCloud: this.scenePointCloud,
          sceneDrawnOver: this.sceneDrawnOver,
          sceneDrawnOverLimitbox: this.sceneDrawnOverLimitbox,
          appControl: this.appControl,
          masterCamera: this.masterCamera,
          masterRenderer: this.masterRenderer,
          picking: this.picking,
          uiInterfaceForViewer: this.uiInterfaceForViewer,
          applicationWindow: this.applicationWindow,
          store: store,
          cameraTarget: this.cameraTarget,
        }
      );

      this.pointCloud.setReferenceToApplicationObjectsManager (this.applicationObjectsManager);

      ////////////////////////////////////////////
      // ENSURE FORCE UPDATE AFTER WINDOW RESIZE
      ////////////////////////////////////////////

      // important to that glyphs etc. are properly resized after browser window
      // changes size
      this.applicationWindow.updateObjectAfterResize (() =>
      {
        this.update(true);
      });

      ////////////////////////////////////////////
      // LIMITBOX
      ////////////////////////////////////////////

      // We shall create limitbox after we set the initial view onto
      // the point cloud, since it initializes its default size depending
      // on the current view.
      //this.applicationObjectsManager.createLimitbox ();

      ////////////////////////////////////////////
      // [DEV]
      ////////////////////////////////////////////

      // DomGlyph._dbg_init({
      //   masterCamera: this.masterCamera,
      //   masterRenderer: this.masterRenderer,
      //   applicationWindow: this.applicationWindow,
      // });

      /////////////////////////////////////////////////////////////////

      console.log("%c window.cadModel: ", "color: yellow", window.cadModel);

      // FIXME [cad] ugly as fuck :) ^_^
      if (window.cadModel)
      {
        if (!window.objModel)
        {
          console.log("init cad model!!!");

          // We have to create a "clone" of reference frame, because attaching
          // CAD to reference frame fucks up selective rendering of limitbox
          // (some limitbox handles are rendered "multiple" times and weirdly).
          // By doing this, we circumvent the problem and we still get
          // the effect of reference frame affecting the CAD model.
          const referenceFrameForCad = new Object3D();
          referenceFrameForCad.name = "reference frame for CAD (synced with normal reference frame)";
          this.scenePointCloud.add (referenceFrameForCad);

          synchronizeThreeSceneGraphNodes ({
            nodeThatWillInherit: referenceFrameForCad,
            nodeToInheritFrom: referenceFrame,
            synchronizeVisibility: false,
          });

          const cadRendering = new CadRendering({
            cadModel: window.cadModel,

            parentSceneGraphNodeForCadScene: referenceFrameForCad,

            masterCamera: this.masterCamera,
          });

          window.cadRendering = cadRendering;
        }
      }

      // CAD surfaces:
      // cameraPosition: Array(3) [ -5.553026549992545, 7.17807138917903, 18.124976429789296 ]
      // cameraRotation: Array(4) [ -0.16442362908547276, 0.09358167995482546, 0.01567202700284404, 0.9818155259236928 ]
      // cameraTarget: Array(3) [ -8.599821388406474, 1.620327244701022, 2.287400707956398 ]

      /////////////////////////////////////////////////////////////////
      // EXECUTING THE MAIN LOOP
      /////////////////////////////////////////////////////////////////

      console.warn ("Remember to uncomment try-catch on mainLoopBound() for production!");

      // [DEV]
      _dev_registerDevGlobals_auxiliaryStuff (this);


      if (window.cadModel)
      {
        if (!window.objModel)
        {
          // FIXME just for CAD demo
          //setViewForCadDemo();
        }
        else
        {
          //setViewForObjDemo();
        }
      }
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
    this._mainLoop();
  }

  // Notice that we use arrow function to initialize - that's because we need
  // 'this' to be bound to the instance. Useful for passing
  // into the requestAnimationFrame().
  /**
   * Main loop of the application. Performed every frame. Does updates,
   * computations etc. and renders the point cloud and application objects like
   * graphs etc.
   */
  private _mainLoop = () =>
  {
    // [DEV] do not execute another loop if some exception has occurred
    if (!_dev_exceptionOccurred)
    {
      // schedule execution of the main loop for the next frame
      requestAnimationFrame (this._mainLoop);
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

      this.picking.update ();

      //////////////////////////////
      // UPDATE POINT CLOUD
      //////////////////////////////

      this.pointCloud.update ();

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

      this.uiInterfaceForViewer.getUiInstance().updateProgressLoaderNodes (this.pointCloud.getNodesLoadProgress());

      //////////////////////////////////////////////////////////////////////
      // MISC UPDATE
      //////////////////////////////////////////////////////////////////////

      this.masterCamera.increaseCurrentFrame();

      //////////////////////////////////////////////////////////////////////
    }
    catch (err)
    {
      _dev_exceptionOccurred = true;

      console.error (err);
      console.error (err.stack);
      debugger;
    }
  };

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // TODO rename this method to something like .updateObjects()
  /**
   * Calls .update() methods for objects. These methods generally must be called
   * each frame, because they e.g. compute distance to the camera and such.
   */
  update(force = false)
  {
    // Note:
    // Watch for correct implementation of object update methods; we usually
    // update objects only if they can currently receive events. However, it
    // can happen that we should update an object even if it cannot currently
    // receive events.

    this.applicationObjectsManager.updateAllObjects(force);

    this.cameraTarget.update(force);

    this.appControl.masterNavigation.update();

    // [DEV]
    //DomGlyph._dbg_update();
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  static _instance: DotviewerAppMain;
}

////////////////////////////////////////////////////////////////////////////////
// [DEV]
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Flag signalizing if an exception has occurred in the application.
 */
let _dev_exceptionOccurred = false;

/**
 * [DEV] We register some global variables on the window object, which is useful
 * during development (we can test stuff using browser console). This function
 * registers "priority stuff" - reference to main class instance etc. It needs
 * to be called very early during initialization phase of the main class,
 * because some code may depend on these globals (may depend only during
 * the development, of course).
 */
async function _dev_registerDevGlobals_priorityStuff (app: DotviewerAppMain)
{
  // FIXME uncomment the guard when the app is finished, but for now init always, since some old unrefactored code depends on it
  //if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
  {
    const THREE = await import(/* webpackMode: "eager" */ "three");

    Object.assign (window,
      {
        // useful for testing stuff in console
        THREE: THREE,

        Limitbox: Limitbox,
        SpriteGlyph: SpriteGlyph,

        mainApp:
          {
            value: app,
          },
        app: app,

        __APP_COMPILATION_INFO:
          {
            appVersion: __APP_INFO__.appVersion,
            lastCommitHash: __APP_INFO__.lastCommitHash,
            compiledAt: __APP_INFO__.compiledAt,
          },

        global_scenePointCloud: app.scenePointCloud,
        global_sceneDrawnOver: app.sceneDrawnOver,
        global_sceneDrawnOverLimitbox: app.sceneDrawnOverLimitbox,
      });

    // @ts-ignore
    app.scenePointCloud._customName = "main";
    // @ts-ignore
    app.sceneDrawnOver._customName = "aux";
    // @ts-ignore
    app.sceneDrawnOverLimitbox._customName = "aux limitbox";
  }
}

/**
 * [DEV]
 * @see _dev_registerDevGlobals_priorityStuff
 */
function _dev_registerDevGlobals_auxiliaryStuff (app: DotviewerAppMain)
{
  // FIXME uncomment the guard when the app is finished, but for now init always, since some old unrefactored code depends on it
  //if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
  {
    Object.assign (window,
      {
        pointcloud: app.pointCloud,
        limitbox: app.applicationObjectsManager.limitboxManager.getMainLimitbox(),
      });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {DotviewerAppMain};
