import {AppState} from "../../state/definition/AppState";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import {
  DRAG_NAV_DOLLY_SPEED_CHANGE,
  DRAG_NAV_PAN_SPEED_KEYBOARD_CHANGE,
  DRAG_NAV_ROTATION_SPEED_CHANGE,
  FLY_NAV_PAN_SPEED_KEYBOARD_CHANGE,
  FLY_NAV_PAN_SPEED_MOUSE_CHANGE,
  FLY_NAV_ROTATION_SPEED_CHANGE,
  NAVIGATION_TYPE_CHANGE,
  ORBIT_NAV_DOLLY_SPEED_CHANGE,
  ORBIT_NAV_PAN_SPEED_KEYBOARD_CHANGE,
  ORBIT_NAV_PAN_SPEED_MOUSE_CHANGE,
  ORBIT_NAV_ROTATION_SPEED_CHANGE
} from "../../actions";
import update from "immutability-helper";

////////////////////////////////////////////////////////////////////////////////

export const navigationSettingsGeneralReducer = (state: AppState["options"]["navigationSettings"]["general"] = clonePlainObject (defaultAppState.options.navigationSettings.general), action) =>
{
  switch (action.type)
  {
    case NAVIGATION_TYPE_CHANGE:
    {
      return update (state,
        {
          navigationType:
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

export const orbitNavReducer = (state: AppState["options"]["navigationSettings"]["orbitNav"] = clonePlainObject (defaultAppState.options.navigationSettings.orbitNav), action) =>
{
  switch (action.type)
  {
    case ORBIT_NAV_PAN_SPEED_MOUSE_CHANGE:
    {
      return update (state,
        {
          panSpeedMouse:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case ORBIT_NAV_PAN_SPEED_KEYBOARD_CHANGE:
    {
      return update (state,
        {
          panSpeedKeyboard:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case ORBIT_NAV_ROTATION_SPEED_CHANGE:
    {
      return update (state,
        {
          rotationSpeed:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case ORBIT_NAV_DOLLY_SPEED_CHANGE:
    {
      return update (state,
        {
          dollySpeed:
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

export const flyNavReducer = (state: AppState["options"]["navigationSettings"]["flyNav"] = clonePlainObject (defaultAppState.options.navigationSettings.flyNav), action) =>
{
  switch (action.type)
  {
    case FLY_NAV_PAN_SPEED_MOUSE_CHANGE:
    {
      return update (state,
        {
          panSpeedMouse:
            {
              $set: action.payload.value,
            },
        });
    }
      break;


    case FLY_NAV_PAN_SPEED_KEYBOARD_CHANGE:
    {
      return update (state,
        {
          panSpeedKeyboard:
            {
              $set: action.payload.value,
            },
        });
    }
      break;


    case FLY_NAV_ROTATION_SPEED_CHANGE:
    {
      return update (state,
        {
          rotationSpeed:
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

export const dragNavReducer = (state: AppState["options"]["navigationSettings"]["dragNav"] = clonePlainObject (defaultAppState.options.navigationSettings.dragNav), action) =>
{
  switch (action.type)
  {
    case DRAG_NAV_PAN_SPEED_KEYBOARD_CHANGE:
    {
      return update (state,
        {
          panSpeedKeyboard:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DRAG_NAV_ROTATION_SPEED_CHANGE:
    {
      return update (state,
        {
          rotationSpeed:
            {
              $set: action.payload.value,
            },
        });
    }
      break;

    case DRAG_NAV_DOLLY_SPEED_CHANGE:
    {
      return update (state,
        {
          dollySpeed:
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
