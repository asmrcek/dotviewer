import {
  SerializedObjectsTypes,
  SSerializedObject
} from "../serializedObjectsTypes";
import {CameraTypes} from "../../../../types/enums";
import {SQuaternion} from "../../../../types/types";
import {generateObjectUuid} from "../../../../viewer/js/utils/MathUtils";
import {SVector3} from "../../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Definition of a camera view definition. View definition contains information about
 * both perspective and orthographic camera - this is necessary so the user
 * can switch between perspective and ortho view.
 */
export type CameraNavigationViewState = SSerializedObject &
  {
    type: SerializedObjectsTypes.CAMERA_NAVIGATION_VIEW_STATE,

    /////////////////////
    // TYPE
    /////////////////////

    cameraActiveType: CameraTypes,

    /////////////////////
    // POSE
    /////////////////////

    /**
     * If true, then .cameraPosition, .cameraQuaternion and .cameraTarget
     * won't be taken into account; instead, camera pose will be set automatically
     * (it will focus on the point cloud). Used by the default camera view definition.
     */
    cameraSetPoseAutomatically?: boolean,

    cameraPosition?: SVector3,
    cameraRotation?: SQuaternion,
    cameraTarget?: SVector3,

    /////////////////////
    // FOV
    /////////////////////

    cameraFovPerspective: number,

    cameraZoomOrtho: number,

    /////////////////////
    // NEAR, FAR
    /////////////////////

    /**
     * If true, then .cameraNearPerspective, .cameraFarPerspective,
     * .cameraNearOrtho and .cameraFarOrtho won't be taken into account; instead,
     * near and far values will be computed automatically.
     */
    cameraSetNearAndFarAutomatically?: boolean,

    cameraNearPerspective?: number,
    cameraFarPerspective?: number,

    cameraNearOrtho?: number,
    cameraFarOrtho?: number,
  };

////////////////////////////////////////////////////////////////////////////////
// DEFAULT VIEW STATE
////////////////////////////////////////////////////////////////////////////////

export const USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE = null;
export type TYPE_USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE = null;

/**
 * We want the default view state to always have the same UUID.
 */
export const DEFAULT_CAMERA_NAVIGATION_VIEW_STATE_UUID = generateObjectUuid();

export const DEFAULT_CAMERA_NAVIGATION_VIEW_STATE: CameraNavigationViewState =
  {
    uuid: DEFAULT_CAMERA_NAVIGATION_VIEW_STATE_UUID,
    type: SerializedObjectsTypes.CAMERA_NAVIGATION_VIEW_STATE,
    name: "Automatic view",

    cameraActiveType: CameraTypes.PERSPECTIVE_CAMERA,
    //cameraActiveType: CameraTypes.ORTHO_CAMERA,

    cameraSetPoseAutomatically      : true,
    cameraSetNearAndFarAutomatically: true,

    // dummy values; apart from rotation, we set them to something other than
    // zero vector or similar - if the dummy values won't get overridden
    // by real values, it will help us to spot the problem faster
    cameraPosition: [7,7,7],
    cameraRotation: [0,0,0,1],
    cameraTarget: [-7,-7,-7],

    cameraFovPerspective: 75,

    // FIXME ok or not?
    cameraZoomOrtho: 1,
  };
