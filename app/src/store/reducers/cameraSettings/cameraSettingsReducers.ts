import {AppState} from "../../state/definition/AppState";
import {clonePlainObject} from "../../../viewer/js/utils/MiscUtils";
import {defaultAppState} from "../../state/definition/default/defaultAppState";
import {
  CAMERA_IS_FLIP_YZ_CHANGE, CAMERA_ORTHO_NEAR_TYPE_CHANGE,
  CAMERA_TARGET_VISIBLE_CHANGE,
  CAMERA_WARN_ABOUT_TARGET_NEAR_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_ACTIVE_TYPE_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_ORTHO_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_PERSPECTIVE_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_FOV_PERSPECTIVE_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_ORTHO_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_PERSPECTIVE_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_POSITION_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_ROTATION_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_SET_NEAR_AND_FAR_AUTOMATICALLY_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_SET_POSE_AUTOMATICALLY_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_TARGET_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CAMERA_ZOOM_ORTHO_CHANGE,
  CURRENT_CAMERA_NAVIGATION_CHANGE
} from "../../actions";
import update from "immutability-helper";

////////////////////////////////////////////////////////////////////////////////

export const cameraSettingsGeneralReducer = (state: AppState["options"]["cameraSettings"]["general"] = clonePlainObject (defaultAppState.options.cameraSettings.general), action) =>
{
  switch (action.type)
  {
    case CAMERA_ORTHO_NEAR_TYPE_CHANGE:
      return update (state,
        {
          cameraOrthoNearType:
            {
              $set: action.payload.value,
            },
        });

    case CAMERA_WARN_ABOUT_TARGET_NEAR_CHANGE:
      return update (state,
        {


          cameraWarnAboutTargetNear:
            {
              $set: action.payload.value,
            },
        });

    case CAMERA_IS_FLIP_YZ_CHANGE:
      return update (state,
        {


          cameraIsFlipYZ:
            {
              $set: action.payload.value,
            },
        });

    case CAMERA_TARGET_VISIBLE_CHANGE:
      return update (state,
        {
          cameraTargetVisible:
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

export const currentCameraNavigationReducer = (state: AppState["options"]["cameraSettings"]["currentCameraNavigation"] = clonePlainObject (defaultAppState.options.cameraSettings.currentCameraNavigation), action) =>
{
  switch (action.type)
  {
    case CURRENT_CAMERA_NAVIGATION_CHANGE:
      return update (state,
        {
          $set: action.payload.value,
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_ACTIVE_TYPE_CHANGE:
      return update (state,
        {
          cameraActiveType:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_FOV_PERSPECTIVE_CHANGE:
      return update (state,
        {
          cameraFovPerspective:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_ZOOM_ORTHO_CHANGE:
      return update (state,
        {
          cameraZoomOrtho:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_SET_POSE_AUTOMATICALLY_CHANGE:
      return update (state,
        {
          cameraSetPoseAutomatically:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_POSITION_CHANGE:
      return update (state,
        {
          cameraPosition:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_ROTATION_CHANGE:
      return update (state,
        {
          cameraRotation:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_TARGET_CHANGE:
      return update (state,
        {
          cameraTarget:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_SET_NEAR_AND_FAR_AUTOMATICALLY_CHANGE:
      return update (state,
        {
          cameraSetNearAndFarAutomatically:
            {
              $set: action.payload.value,
            },

        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_PERSPECTIVE_CHANGE:
      return update (state,
        {
          cameraNearPerspective:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_PERSPECTIVE_CHANGE:
      return update (state,
        {
          cameraFarPerspective:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_ORTHO_CHANGE:
      return update (state,
        {
          cameraNearOrtho:
            {
              $set: action.payload.value,
            },
        });

    case CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_ORTHO_CHANGE:
      return update (state,
        {
          cameraFarOrtho:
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
