import {Selector} from "reselect";
import {AppState} from "../state/definition/AppState";

////////////////////////////////////////////////////////////////////////////////

type CameraSettings = AppState["options"]["cameraSettings"]["general"];
type CurrentCamera = AppState["options"]["cameraSettings"]["currentCameraNavigation"];

export type CameraSettingsSelector<T> = Selector<AppState,T>;

export const currentCameraNavigationSelector: CameraSettingsSelector<CurrentCamera> = (state) => state.options.cameraSettings.currentCameraNavigation;

export const currentCameraNavigationCameraActiveTypeSelector: CameraSettingsSelector<CurrentCamera["cameraActiveType"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraActiveType;

export const currentCameraNavigationCameraFovPerspectiveSelector: CameraSettingsSelector<CurrentCamera["cameraFovPerspective"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraFovPerspective;

export const currentCameraNavigationCameraSetPoseAutomaticallySelector: CameraSettingsSelector<CurrentCamera["cameraSetPoseAutomatically"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraSetPoseAutomatically;
export const currentCameraNavigationCameraPositionSelector: CameraSettingsSelector<CurrentCamera["cameraPosition"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraPosition;
export const currentCameraNavigationCameraRotationSelector: CameraSettingsSelector<CurrentCamera["cameraRotation"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraRotation;
export const currentCameraNavigationCameraTargetSelector: CameraSettingsSelector<CurrentCamera["cameraTarget"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraTarget;

export const currentCameraNavigationCameraSetNearAndFarAutomaticallySelector: CameraSettingsSelector<CurrentCamera["cameraSetNearAndFarAutomatically"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraSetNearAndFarAutomatically;
export const currentCameraNavigationCameraNearPerspectiveSelector: CameraSettingsSelector<CurrentCamera["cameraNearPerspective"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraNearPerspective;
export const currentCameraNavigationCameraFarPerspectiveSelector: CameraSettingsSelector<CurrentCamera["cameraFarPerspective"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraFarPerspective;

export const currentCameraNavigationCameraNearOrthoSelector: CameraSettingsSelector<CurrentCamera["cameraFarOrtho"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraNearOrtho;
export const currentCameraNavigationCameraFarOrthoSelector: CameraSettingsSelector<CurrentCamera["cameraFarOrtho"]> = (state) => state.options.cameraSettings.currentCameraNavigation.cameraFarOrtho;

export const cameraOrthoNearTypeSelector: CameraSettingsSelector<CameraSettings["cameraOrthoNearType"]> = (state) => state.options.cameraSettings.general.cameraOrthoNearType;
export const cameraWarnAboutTargetNearSelector: CameraSettingsSelector<CameraSettings["cameraWarnAboutTargetNear"]> = (state) => state.options.cameraSettings.general.cameraWarnAboutTargetNear;
export const cameraIsFlipYZSelector: CameraSettingsSelector<CameraSettings["cameraIsFlipYZ"]> = (state) => state.options.cameraSettings.general.cameraIsFlipYZ;
export const cameraTargetVisibleSelector: CameraSettingsSelector<CameraSettings["cameraTargetVisible"]> = (state) => state.options.cameraSettings.general.cameraTargetVisible;
