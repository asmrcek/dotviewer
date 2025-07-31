import {AppState} from "../../state/definition/AppState";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import {
  DISPLAY_BACKGROUND_COLOR_CHANGE,
  DISPLAY_MAX_VISIBLE_POINTS_CHANGE,
  DISPLAY_MIN_NODE_PIXEL_SIZE_CHANGE,
  DISPLAY_QUALITY_CHANGE,
  DISPLAY_RESOLUTION_COEFF_CHANGE,
  POINT_COLOR_BRIGHTNESS_CHANGE,
  POINT_COLOR_CONTRAST_CHANGE,
  POINT_COLOR_GAMMA_CHANGE,
  RENDER_WINDOW_HEIGHT_CHANGE,
  RENDER_WINDOW_WIDTH_CHANGE
} from "../../actions";
import update from "immutability-helper";

////////////////////////////////////////////////////////////////////////////////

export const displaySettingsReducer = (state: AppState["options"]["displaySettings"] = clonePlainObject (defaultAppState.options.displaySettings), action) =>
{
  switch (action.type)
  {
    case RENDER_WINDOW_WIDTH_CHANGE:
    {
      return update (state,
        {
          renderWindowWidth:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case RENDER_WINDOW_HEIGHT_CHANGE:
    {
      return update (state,
        {
          renderWindowHeight:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DISPLAY_QUALITY_CHANGE:
    {
      return update (state,
        {
          displayQuality:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DISPLAY_RESOLUTION_COEFF_CHANGE:
    {
      return update (state,
        {
          displayResolutionCoeff:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DISPLAY_BACKGROUND_COLOR_CHANGE:
    {
      return update (state,
        {
          displayBackgroundColor:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DISPLAY_MAX_VISIBLE_POINTS_CHANGE:
    {
      return update (state,
        {
          displayMaxVisiblePoints:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DISPLAY_MIN_NODE_PIXEL_SIZE_CHANGE:
    {
      return update (state,
        {
          displayMinNodePixelSize:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case POINT_COLOR_CONTRAST_CHANGE:
    {
      return update (state,
        {
          pointColorContrast:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case POINT_COLOR_GAMMA_CHANGE:
    {
      return update (state,
        {
          pointColorGamma:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case POINT_COLOR_BRIGHTNESS_CHANGE:
    {
      return update (state,
        {
          pointColorBrightness:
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