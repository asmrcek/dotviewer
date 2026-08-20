import {AppState} from "../../state/definition/AppState";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import update from "immutability-helper";
import {
  CLIP_MODE_CHANGE,
  EDL_NEIGHBOR_COUNT_CHANGE,
  EDL_RADIUS_CHANGE,
  EDL_STRENGTH_CHANGE,
  EDL_STRENGTH_AMPLIFIED_CHANGE,
  MAX_POINT_SIZE_CHANGE,
  MIN_POINT_SIZE_CHANGE,
  OPACITY_CHANGE,
  POINT_COLOR_TYPE_CHANGE,
  POINT_SHAPE_CHANGE,
  POINT_SIZE_CHANGE,
  POINT_SIZE_TYPE_CHANGE,
  SINGLE_POINT_COLOR_CHANGE,
  USE_EDL_CHANGE,
  USE_LOGARITHMIC_BUFFER_CHANGE,
  USE_SINGLE_POINT_COLOR_CHANGE, EDL_PASS_TYPE_CHANGE
} from "../../actions";

////////////////////////////////////////////////////////////////////////////////

export const materialSettingsReducer = (state: AppState["options"]["materialSettings"] = clonePlainObject (defaultAppState.options.materialSettings), action) =>
{
  switch (action.type)
  {
    case POINT_SHAPE_CHANGE:
    {
      return update (state,
        {
          pointShape:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case POINT_SIZE_TYPE_CHANGE:
    {
      return update (state,
        {
          pointSizeType:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case USE_LOGARITHMIC_BUFFER_CHANGE:
    {
      return update (state,
        {
          useLogarithmicDepthBuffer:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case MIN_POINT_SIZE_CHANGE:
    {
      return update (state,
        {
          minSize:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case MAX_POINT_SIZE_CHANGE:
    {
      return update (state,
        {
          maxSize:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case POINT_SIZE_CHANGE:
    {
      return update (state,
        {
          pointSize:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case OPACITY_CHANGE:
    {
      return update (state,
        {
          opacity:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case POINT_COLOR_TYPE_CHANGE:
    {
      return update (state,
        {
          pointColorType:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case USE_SINGLE_POINT_COLOR_CHANGE:
    {
      return update (state,
        {
          useSinglePointColor:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case SINGLE_POINT_COLOR_CHANGE:
    {
      return update (state,
        {
          singlePointColor:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case CLIP_MODE_CHANGE:
    {
      return update (state,
        {
          clipMode:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case USE_EDL_CHANGE:
    {
      return update (state,
        {

          useEDL:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case EDL_PASS_TYPE_CHANGE:
    {
      return update (state,
        {
          edlPassType:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case EDL_STRENGTH_CHANGE:
    {
      return update (state,
        {
          edlStrength:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case EDL_STRENGTH_AMPLIFIED_CHANGE:
    {
      return update (state,
        {
          edlStrengthAmplified:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case EDL_RADIUS_CHANGE:
    {
      return update (state,
        {
          edlRadius:
            {
              $set: action.payload.value,
            },

        });
    }
      break;

    case EDL_NEIGHBOR_COUNT_CHANGE:
    {
      return update (state,
        {
          edlNeighborCount:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    default:
    {
      return state;
    }
      break;
  }
};
