import {AppState} from "../../state/definition/AppState";
import {
  CloneNonExistentPlainObjectReturnBehavior,
  clonePlainObject
} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import {
  HEIGHT_FILTER_RANGE_DEF_CHANGE} from "../../actions/visualization/visualizationActions";
import update from "immutability-helper";
import {combineReducers, Reducer} from "redux";
import {
  ColoringInfoForPointAttribute, FilteringInfoForPointAttribute,
  VisualizationSettings
} from "../../state/types/visualization/visualizationTypes";
import {
  CLASSIFICATION_COLORING_WEIGHT_CHANGE,
  CLASSIFICATION_FILTER_VALUES_DEF_CHANGE,
  CLASSIFICATION_FILTERING_ACTIVE_CHANGE,
  CLASSIFICATION_VISUALIZATION_PALETTE_CHANGE,
  COLOR_COLORING_WEIGHT_CHANGE,
  COLOR_FILTERING_ACTIVE_CHANGE,
  EDGE_OF_FLIGHT_LINE_COLORING_WEIGHT_CHANGE,
  EDGE_OF_FLIGHT_LINE_FILTERING_ACTIVE_CHANGE,
  HEIGHT_COLORING_WEIGHT_CHANGE,
  HEIGHT_FILTERING_ACTIVE_CHANGE,
  HEIGHT_VISUALIZATION_PALETTE_CHANGE,
  INTENSITY_COLORING_WEIGHT_CHANGE, INTENSITY_FILTER_RANGE_DEF_CHANGE,
  INTENSITY_FILTERING_ACTIVE_CHANGE,
  NORMAL_COLORING_WEIGHT_CHANGE,
  NORMAL_FILTERING_ACTIVE_CHANGE,
  NUMBER_OF_RETURNS_COLORING_WEIGHT_CHANGE,
  NUMBER_OF_RETURNS_FILTERING_ACTIVE_CHANGE,
  POINT_INDEX_COLORING_WEIGHT_CHANGE,
  POINT_INDEX_FILTERING_ACTIVE_CHANGE,
  POINT_SOURCE_ID_COLORING_WEIGHT_CHANGE,
  POINT_SOURCE_ID_FILTERING_ACTIVE_CHANGE,
  POSITION_COLORING_WEIGHT_CHANGE,
  POSITION_FILTERING_ACTIVE_CHANGE,
  RETURN_NUMBER_COLORING_WEIGHT_CHANGE,
  RETURN_NUMBER_FILTERING_ACTIVE_CHANGE,
  SCAN_ANGLE_RANK_COLORING_WEIGHT_CHANGE,
  SCAN_ANGLE_RANK_FILTERING_ACTIVE_CHANGE,
  SCAN_DIRECTION_FLAG_COLORING_WEIGHT_CHANGE,
  SCAN_DIRECTION_FLAG_FILTERING_ACTIVE_CHANGE,
  USER_DATA_COLORING_WEIGHT_CHANGE,
  USER_DATA_FILTERING_ACTIVE_CHANGE
} from "../../actions/visualization/visualizationActions";

////////////////////////////////////////////////////////////////////////////////
// UTILITY FUNCTIONS FOR GENERATING IMMUTABLE-HELPER UPDATE OBJECTS
////////////////////////////////////////////////////////////////////////////////

const makeColoringWeightUpdateQuery = (value: ColoringInfoForPointAttribute["coloringWeight"]) =>
  {
    return {
      coloringInfo:
        {
          coloringWeight:
            {
              $set: value,
            },
        },
    };
  };

const makeVisualizationPaletteUpdateQuery = (value: ColoringInfoForPointAttribute["visualizationPalette"]) =>
{
  return {
    coloringInfo:
      {
        visualizationPalette:
          {
            $set: value,
          },
      },
  };
};

const makeFilteringActiveUpdateQuery = (value: FilteringInfoForPointAttribute["filteringActive"]) =>
{
  return {
    filteringInfo:
      {
        filteringActive:
          {
            $set: value,
          },
      },
  };
};

const makeFilterValuesDefUpdateQuery = (value: FilteringInfoForPointAttribute["filterValuesDef"]) =>
{
  return {
    filteringInfo:
      {
        filterValuesDef:
          {
            $set: value,
          },
      },
  };
};

const makeFilterRangeDefUpdateQuery = (value: FilteringInfoForPointAttribute["filterRangeDef"]) =>
{
  return {
    filteringInfo:
      {
        filterRangeDef:
          {
            $set: value,
          },
      },
  };
};

////////////////////////////////////////////////////////////////////////////////
// INDIVIDUAL REDUCERS
////////////////////////////////////////////////////////////////////////////////

export const visualizationSettingsPositionReducer = (state: AppState["options"]["visualizationSettings"]["position"] = clonePlainObject (defaultAppState.options.visualizationSettings.position, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case POSITION_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case POSITION_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsColorReducer = (state: AppState["options"]["visualizationSettings"]["color"] = clonePlainObject (defaultAppState.options.visualizationSettings.color, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case COLOR_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case COLOR_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsPointIndexReducer = (state: AppState["options"]["visualizationSettings"]["pointIndex"] = clonePlainObject (defaultAppState.options.visualizationSettings.pointIndex, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case POINT_INDEX_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case POINT_INDEX_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsNormalReducer = (state: AppState["options"]["visualizationSettings"]["normal"] = clonePlainObject (defaultAppState.options.visualizationSettings.normal, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case NORMAL_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case NORMAL_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsIntensityReducer = (state: AppState["options"]["visualizationSettings"]["intensity"] = clonePlainObject (defaultAppState.options.visualizationSettings.intensity, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case INTENSITY_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case INTENSITY_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    case INTENSITY_FILTER_RANGE_DEF_CHANGE:
    {
      return update (state, makeFilterRangeDefUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsReturnNumberReducer = (state: AppState["options"]["visualizationSettings"]["returnNumber"] = clonePlainObject (defaultAppState.options.visualizationSettings.returnNumber, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case RETURN_NUMBER_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case RETURN_NUMBER_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsNumberOfReturnsReducer = (state: AppState["options"]["visualizationSettings"]["numberOfReturns"] = clonePlainObject (defaultAppState.options.visualizationSettings.numberOfReturns, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case NUMBER_OF_RETURNS_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case NUMBER_OF_RETURNS_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsScanDirectionFlagReducer = (state: AppState["options"]["visualizationSettings"]["scanDirectionFlag"] = clonePlainObject (defaultAppState.options.visualizationSettings.scanDirectionFlag, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case SCAN_DIRECTION_FLAG_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case SCAN_DIRECTION_FLAG_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsEdgeOfFlightLineReducer = (state: AppState["options"]["visualizationSettings"]["edgeOfFlightLine"] = clonePlainObject (defaultAppState.options.visualizationSettings.edgeOfFlightLine, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case EDGE_OF_FLIGHT_LINE_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case EDGE_OF_FLIGHT_LINE_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsClassificationReducer = (state: AppState["options"]["visualizationSettings"]["classification"] = clonePlainObject (defaultAppState.options.visualizationSettings.classification, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case CLASSIFICATION_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case CLASSIFICATION_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    case CLASSIFICATION_FILTER_VALUES_DEF_CHANGE:
    {
      return update (state, makeFilterValuesDefUpdateQuery (action.payload.value));
    }
      break;

    case CLASSIFICATION_VISUALIZATION_PALETTE_CHANGE:
    {
      return update (state, makeVisualizationPaletteUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

export const visualizationSettingsScanAngleRankReducer = (state: AppState["options"]["visualizationSettings"]["scanAngleRank"] = clonePlainObject (defaultAppState.options.visualizationSettings.scanAngleRank, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case SCAN_ANGLE_RANK_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case SCAN_ANGLE_RANK_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};
export const visualizationSettingsUserDataReducer = (state: AppState["options"]["visualizationSettings"]["userData"] = clonePlainObject (defaultAppState.options.visualizationSettings.userData, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case USER_DATA_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case USER_DATA_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};
export const visualizationSettingsPointSourceIdReducer = (state: AppState["options"]["visualizationSettings"]["pointSourceId"] = clonePlainObject (defaultAppState.options.visualizationSettings.pointSourceId, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case POINT_SOURCE_ID_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case POINT_SOURCE_ID_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};
export const visualizationSettingsHeightReducer = (state: AppState["options"]["visualizationSettings"]["height"] = clonePlainObject (defaultAppState.options.visualizationSettings.height, CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL), action) =>
{
  switch (action.type)
  {
    case HEIGHT_COLORING_WEIGHT_CHANGE:
    {
      return update (state, makeColoringWeightUpdateQuery (action.payload.value));
    }
      break;

    case HEIGHT_FILTERING_ACTIVE_CHANGE:
    {
      return update (state, makeFilteringActiveUpdateQuery (action.payload.value));
    }
      break;

    case HEIGHT_FILTER_RANGE_DEF_CHANGE:
    {
      return update (state, makeFilterRangeDefUpdateQuery (action.payload.value));
    }
      break;

    case HEIGHT_VISUALIZATION_PALETTE_CHANGE:
    {
      return update (state, makeVisualizationPaletteUpdateQuery (action.payload.value));
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};

////////////////////////////////////////////////////////////////////////////////
// MAIN REDUCER
////////////////////////////////////////////////////////////////////////////////

/**
 * Generates reducer for the whole visualization settings.
 */
export const generateCombinedReducerForVisualizationSettings = (): Reducer =>
{
  // Combine reducers for all possible attributes.
  // Our goal is to run all necessary reducers and ensure that no
  // reducer returns undefined (which is forbidden by Redux's .combineReducers()).

  // It doesn't matter that an attribute doesn't actually appear in
  // the point cloud and/or no default state for it is available. That's because
  // we ensure that in that case, the reducer for such attribute returns null,
  // which is allowed by Redux's .combineReducers().

  // In our case, returning nulls for non-existent attributes/attributes without
  // defaults is achieved by passing CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL
  // option into the .clonePlainObject() method.
  // How come? It's because appropriate state slice is passed to each reducer,
  // e.g. for position attribute reducer, something like state.options.visualizationSettings.position
  // is passed. If the attribute isn't present in the point cloud, then undefined
  // is passed, and default value for state in the reducer's signature is
  // assigned via .clonePlainObject() - so if some default exists, it's assigned
  // and then potentially modified, if no default exists, null is returned.
  // And, of course, if attribute is present in the point cloud, then it surely
  // has a record (value) in the state.

  const combinedReducerVisualization = combineReducers ({
    position         : visualizationSettingsPositionReducer,
    color            : visualizationSettingsColorReducer,
    pointIndex       : visualizationSettingsPointIndexReducer,
    normal           : visualizationSettingsNormalReducer,
    intensity        : visualizationSettingsIntensityReducer,
    returnNumber     : visualizationSettingsReturnNumberReducer,
    numberOfReturns  : visualizationSettingsNumberOfReturnsReducer,
    scanDirectionFlag: visualizationSettingsScanDirectionFlagReducer,
    edgeOfFlightLine : visualizationSettingsEdgeOfFlightLineReducer,
    classification   : visualizationSettingsClassificationReducer,
    scanAngleRank    : visualizationSettingsScanAngleRankReducer,
    userData         : visualizationSettingsUserDataReducer,
    pointSourceId    : visualizationSettingsPointSourceIdReducer,
    height           : visualizationSettingsHeightReducer,
  } as {
    [threeJsBufferName in keyof VisualizationSettings]: Reducer
  });

  // this is actually the returned reducer
  return ((state = defaultAppState.options.visualizationSettings, action) =>
  {
    const combinedStateVisualization = combinedReducerVisualization (state, action);

    // Additional logic: throw out nulls from the produced state object - when a null
    // appears in the object, it means that the attribute isn't
    // present in the point cloud/doesn't have a default
    Object.keys (combinedStateVisualization).forEach (key =>
      {
        if (combinedStateVisualization[key] === null)
        {
          delete combinedStateVisualization[key];
        }
      }
    );

    return combinedStateVisualization;
  });
};
