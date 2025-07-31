import {AppState} from "../../state/definition/AppState";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import {
  DEV_LOCK_VISIBLE_NODES_CHANGE,
  DEV_SHOW_OCTREE_BOUNDING_BOX_CHANGE
} from "../../actions";
import update from "immutability-helper";

////////////////////////////////////////////////////////////////////////////////

export const devSettingsReducer = (state: AppState["options"]["devSettings"] = clonePlainObject (defaultAppState.options.devSettings), action) =>
{
  switch (action.type)
  {
    case DEV_LOCK_VISIBLE_NODES_CHANGE:
    {
      return update (state,
        {
          devLockVisibleNodes:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DEV_SHOW_OCTREE_BOUNDING_BOX_CHANGE:
    {
      return update (state,
        {
          devShowOctreeBoundingBox:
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
