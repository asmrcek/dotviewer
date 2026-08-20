import {displayErrorInSplashScreen, initUi} from "../ui/js/Ui";
import {PointCloudInfo} from "../viewer/js/point/PointCloudInfo";
import {DotviewerAppMain} from "../viewer/js/app/DotviewerAppMain";
import {ViewerInterfaceForUi} from "../ui/js/other/CommunicationInterfaces/ViewerInterfaceForUi";
import {fetchFileAsync} from "../viewer/js/utils/NetUtils";
import {
  SERIALIZED_STATE_FILENAME
} from "../viewer/js/app/constants";
import {StateManager} from "../store/StateManager";
import {StoreWatcher} from "../store/StoreWatcher";
import {ReferencesRegistry} from "../store/ReferencesRegistry";
import {__APP_INFO__} from "../globals";
import {ModelInfo} from "./ModelInfo";
import {Store} from "redux";
import path from "path";
import {
  applyConfigFromUrlOrInlineVariablePart2,
  initAddonLogo
} from "../adhoc/addons";
import {
  DisplayQualitySettingsUtils
} from "../ui/js/other/Settings/DisplayQualitySettings";

////////////////////////////////////////////////////////////////////////////////

export const stateManager = new StateManager ();

// our custom store watcher instance
/**
 * Store watcher instance without overrides. Most objects can should use this
 * instead of instantiating their own instance.
 */
const storeWatcher = new StoreWatcher ();

const referencesRegistry = new ReferencesRegistry();

export {
  storeWatcher as reduxWatch,
  storeWatcher as reduxWatchUiOld,

  referencesRegistry,
};

/**
 * Initializes application's store (fetches state JSON, creates the store and
 * may also perform some additional initializations/transformations on the
 * state).
 *
 * @returns initialized redux store ready-to-use in app
 */
async function _initStore (modelInfo: ModelInfo)
{
  // TODO temporary, we have to decide where we will be putting state json, it would be probably better to have the json in special folder, so something like path.join (modelInfo.modelBaseDir, "userdata/", STATE_FILEPATH)
  const stateFilepath = path.join (modelInfo.modelBaseDir, SERIALIZED_STATE_FILENAME);

  // (moved to top so we can export it for dev)
  //const stateManager = new StateManager ();

  let store: Store;
  try
  {
    store = await stateManager.initializeStore ({
      stateFilepath,

      // FIXME pass modelInfo instead
      pointCloudInfo: modelInfo.pointCloudInfo,
    });
  }
  catch (err)
  {
    throw new Error(`Failed to initialize store. Detailed error: '${err.toString()}'`);
  }

  // FIXME just temp
  storeWatcher.dbgInit (stateManager.store);
  referencesRegistry.dbgInit (stateManager.store);

  return store;
}

/**
 * Function that is called whenever something during application init goes bad.
 * It terminates the application.
 */
function terminateApplicationInit (err: any)
{
  if (!__APP_INFO__._dev_uiOnly)
  {
    // since this is a fatal error and we cannot continue, let the user
    // know that something gone wrong so he won't sit there and wait
    // like an idiot
    displayErrorInSplashScreen ();

    console.trace();

    throw new Error (err);
  }
  else
  {
    console.error("Some fatal error occurred, but since ui only flag is turned on, the app continues to run.");
  }
}

/**
 * Entry point to the application (think of it as main() ).
 */
export function initApplication()
{
  ///////////////////////////////////////
  // DETECT ENVIRONMENT
  ///////////////////////////////////////

  if (__APP_INFO__.isDevBuild)
  {
    console.log("DEVELOPMENT.");
  }
  else
  {
    // well, we strip out console.log in production, so this won't be displayed...
    console.log("PRODUCTION.");

    // TODO uncomment? Otherwise three.js will be able to write to console
    //MiscUtils.suppressWindowConsole();
  }

  ///////////////////////////////////////
  // INIT APP
  ///////////////////////////////////////

  // We wait until all scripts, CSS and stuff is loaded
  window.addEventListener ("load", async function startLoadingResources ()
    {
      const modelInfo = new ModelInfo ();

      ///////////////////////////////////////////////////////////////////
      // LOADING OF RESOURCES
      ///////////////////////////////////////////////////////////////////

      try
      {
        await modelInfo.loadManifestFiles ();

        if (modelInfo.cadAvailable)
        {
          const cadModel = await modelInfo.obtainCadModel ();
        }
      }
      catch (err)
      {
        // console.error (`Cannot download and/or deserialize CAD model at '${cadModelFilePath}'.
        //     Unfortunately, it's not possible to continue further without it.
        //     Please check that it exists.`);

        terminateApplicationInit (err);
      }

      ///////////////////////////////////
      // STATE JSON FETCH + STORE INIT
      ///////////////////////////////////

      let store: Store;
      try
      {
        store = await _initStore (modelInfo);
      }
      catch (err)
      {
        terminateApplicationInit (err);
      }

      ///////////////////////////////////////////////////////////////////
      // INTERLINK VIEWER APPLICATION WITH USER INTERFACE
      ///////////////////////////////////////////////////////////////////

      const viewerInterfaceForUi = new ViewerInterfaceForUi (
        {
          store         : store,
          // FIXME pass modelInfo instead
          pointCloudInfo: modelInfo.pointCloudInfo,

          // TODO add cadInfo?

          // FIXME remove, query directly in class
          isProduction: __APP_INFO__.isProductionBuild,
        }
      );

      // initialize the UI and pass along the interface which the UI
      // can use to access the viewer (at this point, it has only access to
      // settings though; the instance of viewer class doesn't exist yet)
      const uiInterfaceForViewer = initUi (viewerInterfaceForUi);

      let viewerInstance;

      if (!__APP_INFO__._dev_uiOnly)
      {
        try
        {
          // viewerInstance = new DotviewerAppMain ({
          //   pointCloudInfo,
          //   uiInterfaceForViewer,
          //   store,
          // });

          viewerInstance = new DotviewerAppMain ();

          await viewerInstance.init ({
            //pointCloudInfo,
            //cadInfo,
            modelInfo,
            uiInterfaceForViewer,
            store,
            stateManager,
          });
        }
        catch (err)
        {
          console.error ("Cannot initialize viewer application - something gone wrong.");

          terminateApplicationInit (err);
        }
      }
      else
      {
        viewerInstance = {
          dummy                  : "dummy",
          setUiInterfaceForViewer: () =>
          {
          },
        };
      }

      viewerInterfaceForUi.setViewerInstance (viewerInstance);

      // TODO remove from here! We do this in after-root-node-load callback!
      // FIXME but what if we're in CAD only mode? maybe add condition here...
      if (__APP_INFO__._dev_uiOnly)
      {
        uiInterfaceForViewer.getUiInstance ().hideSplashScreenAndShowApplication ();
      }

      //////////////////////////////////////////////////////
      // ADDONS (LOGO, SHARE LINK AND URL/HARDCODED INLINE CONFIG)
      //////////////////////////////////////////////////////

      initAddonLogo();
      applyConfigFromUrlOrInlineVariablePart2();

      //////////////////////////////////////////////////////
      // START THE APPLICATION
      //////////////////////////////////////////////////////

      // for some reason, necessary so that appropriate properties corresponding
      // to preset are initialized correctly
      DisplayQualitySettingsUtils.setDisplayQualityFromPreset (
        store.getState().options.displaySettings.displayQuality, store.getState());

      if (!__APP_INFO__._dev_uiOnly)
      {
        viewerInstance.startMainLoop ();
      }
      else
      {
        console.warn ("Viewer application not executed - flag for UI only development is set.");
      }
    }
  );
}

////////////////////////////////////////////////////////////////////////////////
// NOTES
////////////////////////////////////////////////////////////////////////////////

/*
Caution: Devices with Chrome < 43 don't support proxies and CSS transitions,
and also don't support fetch.
The app likely won't fully run on these. Generally the app will run on
Chrome 43+, which means e.g. Android 4.1+).
Fetch can be replaced by calling NetFileLoader.downloadFile(pointCloudManifestFilePath, "json") instead of .fetchFileAsync.
*/

////////////////////////////////////////////////////////////////////////////////
