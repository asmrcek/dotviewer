import {AppState} from "../../state/definition/AppState";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import {
  GLYPH_SCALE_MODE_CHANGE,
  SHOW_HELP_BAR_CHANGE,
  SHOW_STATUS_INDICATOR_CHANGE
} from "../../actions";
import update from "immutability-helper";

////////////////////////////////////////////////////////////////////////////////

export const generalSettingsReducer = (state: AppState["options"]["generalSettings"] = clonePlainObject (defaultAppState.options.generalSettings), action) =>
{
  switch (action.type)
  {
    case GLYPH_SCALE_MODE_CHANGE:
      return update (state,
        {
          glyphScaleMode:
            {
              $set: action.payload.value,
            },
        });


    case SHOW_HELP_BAR_CHANGE:
      return update (state,
        {
          showHelpBar:
            {
              $set: action.payload.value,
            },
        });

    case SHOW_STATUS_INDICATOR_CHANGE:
      return update (state,
        {
          showStatusIndicator:
            {
              $set: action.payload.value,
            },
        });

    default:
    {
      return state;
    }
      break;
  }
};
