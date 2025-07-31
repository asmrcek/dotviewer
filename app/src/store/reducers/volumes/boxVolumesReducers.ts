import update from "immutability-helper";
import {AppState} from "../../state/definition/AppState";
import {
  BOX_VOLUME_PLAIN_ADD,
  BOX_VOLUME_PLAIN_MATRIX_CHANGE,
  LIMITBOX_ACTIVE_CHANGE,
  LIMITBOX_MATRIX_CHANGE,
  LIMITBOX_VISIBLE_CHANGE,
} from "../../actions";
import {
  BoxVolumesActionTypes,
  LimitboxActionTypes
} from "../../actions/volumes/boxVolumesActions";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";

////////////////////////////////////////////////////////////////////////////////

export const boxVolumesPlainReducer = (state: AppState["serializedObjects"]["boxVolumesPlain"] = clonePlainObject (defaultAppState.serializedObjects.boxVolumesPlain), action: BoxVolumesActionTypes) =>
{
  switch (action.type)
  {
    case BOX_VOLUME_PLAIN_ADD:
    {
      return update (state,
        {
          $merge:
            {
              [action.payload.uuid]: action.payload.value,
            }
        });
    }
    break;


    case BOX_VOLUME_PLAIN_MATRIX_CHANGE:
    {
      return update (state,
        {
          [action.payload.uuid]:
            {
              matrix:
                {
                  $set: action.payload.value,
                }
            }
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

export const limitboxSettingsReducer = (state: AppState["options"]["limitboxSettings"] = clonePlainObject (defaultAppState.options.limitboxSettings), action: LimitboxActionTypes) =>
{
  switch (action.type)
  {
    case LIMITBOX_ACTIVE_CHANGE:
    {
      return update (state,
        {
          active:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case LIMITBOX_VISIBLE_CHANGE:
    {
      return update (state,
        {
          visible:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case LIMITBOX_MATRIX_CHANGE:
    {
      return update (state,
        {
          matrix:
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
