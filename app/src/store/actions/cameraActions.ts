import {AppState} from "../state/definition/AppState";
import {CameraNavigationViewState} from "../state/types/camera/cameraTypes";

////////////////////////////////////////////////////////////////////////////////
// ACTION TYPES
////////////////////////////////////////////////////////////////////////////////

export const CURRENT_CAMERA_NAVIGATION_CHANGE = "CURRENT_CAMERA_NAVIGATION_CHANGE";

export const CURRENT_CAMERA_NAVIGATION_CAMERA_ACTIVE_TYPE_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_ACTIVE_TYPE_CHANGE";

export const CURRENT_CAMERA_NAVIGATION_CAMERA_FOV_PERSPECTIVE_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_FOV_PERSPECTIVE_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_ZOOM_ORTHO_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_ZOOM_ORTHO_CHANGE";

export const CURRENT_CAMERA_NAVIGATION_CAMERA_SET_POSE_AUTOMATICALLY_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_SET_POSE_AUTOMATICALLY_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_POSITION_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_POSITION_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_ROTATION_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_ROTATION_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_TARGET_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_TARGET_CHANGE";

export const CURRENT_CAMERA_NAVIGATION_CAMERA_SET_NEAR_AND_FAR_AUTOMATICALLY_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_SET_NEAR_AND_FAR_AUTOMATICALLY_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_PERSPECTIVE_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_PERSPECTIVE_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_PERSPECTIVE_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_PERSPECTIVE_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_ORTHO_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_ORTHO_CHANGE";
export const CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_ORTHO_CHANGE = "CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_ORTHO_CHANGE";

export const CAMERA_ORTHO_NEAR_TYPE_CHANGE = "CAMERA_ORTHO_NEAR_TYPE_CHANGE";
export const CAMERA_WARN_ABOUT_TARGET_NEAR_CHANGE = "CAMERA_WARN_ABOUT_TARGET_NEAR_CHANGE";
export const CAMERA_IS_FLIP_YZ_CHANGE = "CAMERA_IS_FLIP_YZ_CHANGE";
export const CAMERA_TARGET_VISIBLE_CHANGE = "CAMERA_TARGET_VISIBLE_CHANGE";

////////////////////////////////////////////////////////////////////////////////
// ACTION CREATORS
////////////////////////////////////////////////////////////////////////////////

export const changeCurrentCameraNavigation = (value: CameraNavigationViewState) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraActiveType = (value: CameraNavigationViewState["cameraActiveType"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_ACTIVE_TYPE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraZoomOrtho = (value: CameraNavigationViewState["cameraZoomOrtho"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_ZOOM_ORTHO_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraFovPerspective = (value: CameraNavigationViewState["cameraFovPerspective"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_FOV_PERSPECTIVE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraSetPoseAutomatically = (value: CameraNavigationViewState["cameraSetPoseAutomatically"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_SET_POSE_AUTOMATICALLY_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraPosition = (value: CameraNavigationViewState["cameraPosition"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_POSITION_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraRotation = (value: CameraNavigationViewState["cameraRotation"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_ROTATION_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraTarget = (value: CameraNavigationViewState["cameraTarget"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_TARGET_CHANGE,
  payload:
    {
      value,
    },
});

// export const changeCurrentCameraNavigationCameraTargetFromUi = (value: SVector3, objectWrapper: ThreeObjectStoreWrapper<Vector3>) =>
// {
//   objectWrapper.updateValueFromChangeObjectFromUiActionCreator (value);
//
//   return changeCurrentCameraNavigationCameraTarget (value);
// };
// export const changeCurrentCameraNavigationCameraTargetFromApp = changeCurrentCameraNavigationCameraTarget;

export const changeCurrentCameraNavigationCameraSetNearAndFarAutomatically = (value: CameraNavigationViewState["cameraSetNearAndFarAutomatically"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_SET_NEAR_AND_FAR_AUTOMATICALLY_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCurrentCameraNavigationCameraNearPerspective = (value: CameraNavigationViewState["cameraNearPerspective"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_PERSPECTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeCurrentCameraNavigationCameraFarPerspective = (value: CameraNavigationViewState["cameraFarPerspective"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_PERSPECTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeCurrentCameraNavigationCameraNearOrtho = (value: CameraNavigationViewState["cameraNearOrtho"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_NEAR_ORTHO_CHANGE,
  payload:
    {
      value,
    },
});
export const changeCurrentCameraNavigationCameraFarOrtho = (value: CameraNavigationViewState["cameraFarOrtho"]) => ({
  type   : CURRENT_CAMERA_NAVIGATION_CAMERA_FAR_ORTHO_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCameraIsFlipYz = (value: AppState["options"]["cameraSettings"]["general"]["cameraIsFlipYZ"]) => ({
  type   : CAMERA_IS_FLIP_YZ_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCameraOrthoNearType = (value: AppState["options"]["cameraSettings"]["general"]["cameraOrthoNearType"]) => ({
  type   : CAMERA_ORTHO_NEAR_TYPE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCameraWarnAboutTargetNear = (value: AppState["options"]["cameraSettings"]["general"]["cameraWarnAboutTargetNear"]) => ({
  type   : CAMERA_WARN_ABOUT_TARGET_NEAR_CHANGE,
  payload:
    {
      value,
    },
});

export const changeCameraTargetVisible = (value: AppState["options"]["cameraSettings"]["general"]["cameraTargetVisible"]) => ({
  type   : CAMERA_TARGET_VISIBLE_CHANGE,
  payload:
    {
      value,
    },
});
