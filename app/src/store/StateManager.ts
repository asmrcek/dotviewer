import {createStore, Store} from "redux";
import {rootReducer} from "./reducers";
import {
  defaultAppState} from "./state/definition/default/defaultAppState";
import {
  VisualizationSettings
} from "./state/types/visualization/visualizationTypes";
import {fetchFileAsync} from "../viewer/js/utils/NetUtils";
import {
  changeHeightFilterRangeDef} from "./actions/visualization/visualizationActions";
import {PointAttributesInfo} from "../viewer/js/point/PointAttributesInfo";
import {
  heightFilterRangeDefSelector,
  intensityFilterRangeDefSelector, visualizationSettingsSelector
} from "./selectors";
import {PointAttribute} from "../viewer/js/point/PointAttributesDefinitions";
import {Box3, TypedArray} from "three";
import {getHeightCoordinate} from "../viewer/js/utils/GeometricUtils";
import {OctreeGeometryNode} from "../viewer/js/pointcloud/OctreeGeometryNode";
import {AppState} from "./state/definition/AppState";
import {
  ThreeJsBufferNamesAndHeight,
  VisualizationInfoForPointAttribute
} from "./state/types/visualization/visualizationTypes";
import {
  defaultVisualizationSettings,
} from "./state/definition/default/visualization/defaultVisualizationSettings";
import {currentCameraNavigationSelector} from "./selectors/cameraSelectors";
import {
  CameraNavigationViewState,
  DEFAULT_CAMERA_NAVIGATION_VIEW_STATE,
  USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE
} from "./state/types/camera/cameraTypes";
import {clonePlainObject} from "../viewer/js/utils/MiscUtils";

// [DEV]
import * as actions from "./actions/index";
import {
  DEFAULT_LIMITBOX,
  USE_DEFAULT_LIMITBOX
} from "./state/types/volumes/boxVolumeTypes";
import {limitboxSelector} from "./selectors/volumes/boxVolumesSelectors";
import {PointCloudInfo} from "../viewer/js/point/PointCloudInfo";
import {
  changeEntireVisualizationSettings,
  changeIntensityFilterRangeDef
} from "./actions/visualization/visualizationActions";
import {__APP_INFO__} from "../globals";
import {applyConfigFromUrlOrInlineVariablePart1} from "../adhoc/addons";

////////////////////////////////////////////////////////////////////////////////

// TODO If fetching of definition from server fails (due to network error), we shouldn't
// upload definition to server. However, if it fails because of "not found error", it's
// ok to upload it.

// FIXME rename to StoreManager?
/**
 * Manages initialization, upload and retrieval of the application definition.
 */
class StateManager
{
  store: Store;

  /**
   * URL where definition is available for download.
   */
  private _stateFilepath: string;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // probably nothing here
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Initializes the Redux store by downloading the definition object from provided
   * path (and possibly post-processing it).
   *
   * @param stateFilepath   URL where definition is stored
   * @param pointCloudInfo
   */
  async initializeStore (
    {
      stateFilepath,
      pointCloudInfo,
    }:
      {
        stateFilepath: string,
        pointCloudInfo?: PointCloudInfo,
      }): Promise<Store>
  {
    this._stateFilepath = stateFilepath;

    let state = await this._retrieveState();

    state = applyConfigFromUrlOrInlineVariablePart1(state);

    try
    {
      this._postProcessStateBeforeStoreCreation (state, pointCloudInfo);
    }
    catch (err)
    {
      throw new Error (err);
    }

    if (__APP_INFO__.isDevBuild)
    {
      console.log("Initial state: ", state);
    }


    const store: Store = createStore (rootReducer, state);

    //const store: Store = createStore (rootReducer, state);

    this.store = store;

    ////////////////////////////////////////
    // [DEV]
    ////////////////////////////////////////

    // FIXME only for CAD demo
    //if (__APP_INFO__.isDevBuild)
    {
      // @ts-ignore
      window.store = store;

      this._devExposeReduxActions();
    }

    ////////////////////////////////////////

    if (pointCloudInfo)
    {
      pointCloudInfo.setReferenceToStore (store);
    }

    ////////////////////////////////////////

    return store;
  }

  /**
   * Executed before the definition object is used for creation of the Redux store.
   * We may use it e.g. to assign default options objects for some properties
   * without worrying which change callbacks and similar Redux store stuff will
   * fire (since the store doesn't exist yet).
   */
  private _postProcessStateBeforeStoreCreation (state: AppState, pointCloudInfo?: PointCloudInfo)
  {
    // We need to assign the default camera view definition object if it's defined
    // in the definition, and we need to do it now, because a lot of application
    // parts access properties from .currentCameraNavigation such as fov, target
    // and such. It doesn't matter that the values are not valid (i.e. are dummy),
    // yet, we just need some values to be here so errors won't pop out.
    if (currentCameraNavigationSelector (state) === USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE)
    {
      state.options.cameraSettings.currentCameraNavigation = clonePlainObject (DEFAULT_CAMERA_NAVIGATION_VIEW_STATE);
    }

    if (limitboxSelector (state) === USE_DEFAULT_LIMITBOX)
    {
      state.options.limitboxSettings = clonePlainObject (DEFAULT_LIMITBOX);
    }

    if (pointCloudInfo)
    {
      state.options.visualizationSettings = this._initializeVisualizationSettings (state, pointCloudInfo.pointCloudAttributesInfo);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // SPECIFIC STATE SETTINGS TWEAKS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Initializes visualization settings. For attributes that are
   * present in the point cloud and doesn't have record in the current
   * visualization settings in store, it will grab default settings. If there's
   * a record in visualization settings in store, it will be copied over.
   */
  private _initializeVisualizationSettings (state: AppState, pointAttributesInfo: PointAttributesInfo)
  {
    //const visualizationSettingsInStoreAll = visualizationSettingsSelector (this.store.getState ()) || {};
    const visualizationSettingsInStoreAll = visualizationSettingsSelector (state) || {};

    const visualizationInfosGrabbedFromDefaults: VisualizationInfoForPointAttribute[] = [];

    const visualizationSettings: VisualizationSettings = Object
      .values (pointAttributesInfo.attributes)
      // fetch buffer name for each attribute in the point cloud, we use the buffer names in shader defines etc.
      .map ((pointAttribute: PointAttribute): ThreeJsBufferNamesAndHeight => pointAttribute.attributeDefinition.bufferToUse.threeJsBufferName)
      // add "height", it's not an attribute, but we support its visualization
      .concat (["height"])
      .reduce ((tmpVisualizationSettings: VisualizationSettings, bufferName: ThreeJsBufferNamesAndHeight) =>
      {
        const visualizationInfoForAttributeFromStore = visualizationSettingsInStoreAll[bufferName];

        let visualizationInfoForAttribute: VisualizationInfoForPointAttribute;

        // there's already a visualization info in store, just grab it
        if (visualizationInfoForAttributeFromStore)
        {
          visualizationInfoForAttribute = visualizationInfoForAttributeFromStore;
        }
        // no visualization info, grab the default
        else
        {
          if (defaultVisualizationSettings[bufferName])
          {
            // make deep copy using JSON trick (there are no functions in settings,
            // so we can safely do it like this)
            visualizationInfoForAttribute = JSON.parse (JSON.stringify (defaultVisualizationSettings[bufferName]));

            visualizationInfosGrabbedFromDefaults.push (visualizationInfoForAttribute);
          }
          else
          {
            console.warn (`Cannot retrieve default visualization info for point attribute with buffer name "${bufferName}".`);
          }
        }

        tmpVisualizationSettings[bufferName] = visualizationInfoForAttribute;

        return tmpVisualizationSettings;
      }, {});

    if (visualizationInfosGrabbedFromDefaults.length > 0)
    {
      console.warn (`Visualization settings in store will be entirely replaced with new ones, since some point attributes in the point cloud didn't have visualization settings for them in the store. Expect shader recompilation.`);


      // there were already some visualization settings for attribute in the store,
      // so we assume that coloring weights were configured "correctly" for them,
      // and we set 0 weights to all visualization infos that we pull from defaults,
      // as not to change appearance (for example, if the visualization settings
      // in store contained only intensity with color weight 1 and nothing else,
      // then likely a color would be /among others/ pulled from defaults, and
      // it has weight 1 as default, which would be a problem)
      if (Object.keys(visualizationSettings).length > visualizationInfosGrabbedFromDefaults.length)
      {
        visualizationInfosGrabbedFromDefaults.forEach (visualizationInfo =>
        {
          visualizationInfo.coloringInfo.coloringWeight = 0;
        });
      }

      //this.store.dispatch (changeEntireVisualizationSettings (visualizationSettings));
      return visualizationSettings;
    }
    // else: visualization settings for all attributes are already in store, no need to do anything
  }

  /**
   * Updates range of intensity in store based on the intensities in root node.
   */
  updateIntensityRangeInStore (rootPointCloudNode: OctreeGeometryNode)
  {
    // TODO: I suspect the detection doesn't work reliably and fails for point clouds with intensities < 255.
    /**
     * Finds intensity range of the point cloud by looking to the values of intensities
     * in the root node. Even though we're inspecting only the root node of the
     * point cloud, the results should be in 99.99% alright - because of the way
     * how nodes of an octree are created, the root contains points
     * "scattered" / "gathered" from the entire point cloud; it would be a really
     * rare case when intensity would be e.g. [0,65535] but not even one such point
     * in root node (i.e. all points would be in [0,255]). Of course, the best
     * solution would be if Converter program will write this info into point cloud
     * info file, but that isn't the case yet.
     */
    function _getIntensityRangeInModel (root: OctreeGeometryNode)
    {
      const intensityRangeMin = 0;
      let intensityRangeMax = 255;

      // Note: We programmatically alter only maximum intensity value.
      //       Minimum value is always 0.

      // try to estimate by inspecting the root node
      if (root && root.isLoaded ())
      {
        const geometryAttributes = root.getGeometry ().attributes;

        if (geometryAttributes.intensity)
        {
          const intensityValues: TypedArray = geometryAttributes.intensity.array as TypedArray;

          let maxFoundIntensity = 0;
          for (let i = 0; i < intensityValues.length; i++)
          {
            maxFoundIntensity = Math.max (maxFoundIntensity, intensityValues[i]);
          }

          if (maxFoundIntensity <= 1)
          {
            // we consider intensity to be in a FLOAT range [0,1])
            intensityRangeMax = 1;
          }
          else if (maxFoundIntensity <= 256)
          {
            // we consider intensity to be in a UINT8 range [0,255]
            intensityRangeMax = 255;
          }
          else
          {
            // we consider intensity to be in a UINT16 range [0,65535]
            intensityRangeMax = 65535;
          }
        }
        else
        {
          console.error (`Cannot estimate intensity range - intensity attribute not found in the node. 
          This is weird, intensity should be present in the point cloud. Setting it to ${intensityRangeMax}.`);

          //intensityRangeMax = 255;
        }

        // else even if we have checked that point should have this attribute,
        // the clearly don't have it, so nothing we can do here. The intensity
        // just doesn't exist. This should never happen, but you never know.
      }
      else
      {
        console.warn (`Maximum intensity value could not have been 
        resolved - root node not initialized or loaded. This should not happen. 
        For now, setting it to ${intensityRangeMax}.`);
      }

      return {
        rangeMin: intensityRangeMin,
        rangeMax: intensityRangeMax,
      };
    }

    const intensityRange = _getIntensityRangeInModel (rootPointCloudNode);

    const curIntensityFilterRangeDef = intensityFilterRangeDefSelector (this.store.getState ());

    // if the "real" range for intensity data type in the point cloud differs from
    // the current intensity range setting in store, update it
    if (
      (curIntensityFilterRangeDef[0] !== intensityRange.rangeMin) ||
      (curIntensityFilterRangeDef[1] !== intensityRange.rangeMax)
    )
    {
      this.store.dispatch (changeIntensityFilterRangeDef ([intensityRange.rangeMin, intensityRange.rangeMax]));
    }
  }

  /**
   * Updates height range of the point cloud in the store. It's detected from
   * the extent of the point cloud's bounding box.
   */
  updateHeightRangeInStore (pointCloudWorldBoundingBox: Box3)
  {
    const curHeightFilterRangeDef = heightFilterRangeDefSelector (this.store.getState ());

    // Detect only if height range hasn't been detected in the past.
    // UPDATE: Detect always, we may change height coordinate convention in the
    // future, so this is safer.
    // if ((curHeightFilterRangeDef[0] === HEIGHT_RANGE_VALUE_NOT_DEFINED)  &&
    //   (curHeightFilterRangeDef[1] === HEIGHT_RANGE_VALUE_NOT_DEFINED))
    {
      const heightRangeMin = getHeightCoordinate (pointCloudWorldBoundingBox.min);
      const heightRangeMax = getHeightCoordinate (pointCloudWorldBoundingBox.max);

      this.store.dispatch (changeHeightFilterRangeDef ([heightRangeMin, heightRangeMax]));
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // SYNC WITH SERVER
  //////////////////////////////////////////////////////////////////////////////

  private async _retrieveState(): Promise<AppState>
  {
    // TODO fetch definition from server/local storage

    // 1) Try to get definition from server/LS
    // 2) If failed, warn and use default

    let state;

    try
    {
      state = await fetchFileAsync (this._stateFilepath);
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
      console.warn (`Cannot retrieve settings file for the point cloud at '${this._stateFilepath}'.
          The default settings will be used.`);

      state = defaultAppState;
    }

    return state;
  }

  uploadState()
  {
    // TODO save definition to server/local storage

    // 1) Try to save definition to server/LS
    // 2) If failed, retry X times, then warn
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  // TODO wrap in guard against production?
  _devExposeReduxActions()
  {
    // expose all actions (bound so they dispatch automatically when invoked)

    const wrapActionDispatch = (action) =>
    {
      // (action creators may receive other arguments, not just
      // the usual 'value' argument, so we ensure to pass them all doing this)
      return (...args) =>
      {
        this.store.dispatch (action(...args));
      }
    };

    const reduxActions_ = {};
    Object.entries (actions).forEach (([key,val]) =>
    {
      if (typeof val === "function")
      {
        reduxActions_[key] = wrapActionDispatch (val);
      }
    });

    // @ts-ignore
    window.reduxActions = reduxActions_;

    Object.assign (reduxActions, reduxActions_);
  }
}

////////////////////////////////////////////////////////////////////////////////
// [DEV]
////////////////////////////////////////////////////////////////////////////////

const reduxActions = {};
export {reduxActions as reduxActionsUiOld};

////////////////////////////////////////////////////////////////////////////////

export {StateManager};



