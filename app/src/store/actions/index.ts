import {
  ClipMode,
  DisplayQualityPresets, EdlPassType,
  GlyphScaleMode,
  NavigationType,
  PointColorType,
  PointShape,
  PointSizeType
} from "../../types/enums";
import {SColor} from "../../types/types";
import {AppState} from "../state/definition/AppState";
import {SVector2} from "../../types/types";

//[DEV] re-export for exposing all actions for debugging
export * from "./cameraActions";
export * from "./volumes/boxVolumesActions";

// TODO correctly annotate action creator return objects

////////////////////////////////////////////////////////////////////////////////
// --- AppState.options ---
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// GENERAL SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const GLYPH_SCALE_MODE_CHANGE = "GLYPH_SCALE_MODE_CHANGE";
export const SHOW_HELP_BAR_CHANGE = "SHOW_HELP_BAR_CHANGE";
export const SHOW_STATUS_INDICATOR_CHANGE = "SHOW_STATUS_INDICATOR_CHANGE";

export const changeGlyphScaleMode = (value: GlyphScaleMode) => ({
  type: GLYPH_SCALE_MODE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeShowHelpBar = (value: boolean) => ({
  type: SHOW_HELP_BAR_CHANGE,
  payload:
    {
      value,
    },
});

export const changeShowStatusIndicator = (value: boolean) => ({
  type: SHOW_STATUS_INDICATOR_CHANGE,
  payload:
    {
      value,
    },
});

////////////////////////////////////////////////////////////////////////////////
// CAMERA SETTINGS
////////////////////////////////////////////////////////////////////////////////




















































////////////////////////////////////////////////////////////////////////////////
// LIMITBOX SETTINGS
////////////////////////////////////////////////////////////////////////////////

// moved








////////////////////////////////////////////////////////////////////////////////
// NAVIGATION SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const NAVIGATION_TYPE_CHANGE = "NAVIGATION_TYPE_CHANGE";

export const ORBIT_NAV_PAN_SPEED_MOUSE_CHANGE = "ORBIT_NAV_PAN_SPEED_MOUSE_CHANGE";
export const ORBIT_NAV_PAN_SPEED_KEYBOARD_CHANGE = "ORBIT_NAV_PAN_SPEED_KEYBOARD_CHANGE";
export const ORBIT_NAV_ROTATION_SPEED_CHANGE = "ORBIT_NAV_ROTATION_SPEED_CHANGE";
export const ORBIT_NAV_DOLLY_SPEED_CHANGE = "ORBIT_NAV_DOLLY_SPEED_CHANGE";

export const FLY_NAV_PAN_SPEED_MOUSE_CHANGE = "FLY_NAV_PAN_SPEED_MOUSE_CHANGE";
export const FLY_NAV_PAN_SPEED_KEYBOARD_CHANGE = "FLY_NAV_PAN_SPEED_KEYBOARD_CHANGE";
export const FLY_NAV_ROTATION_SPEED_CHANGE = "FLY_NAV_ROTATION_SPEED_CHANGE";

export const DRAG_NAV_PAN_SPEED_KEYBOARD_CHANGE = "DRAG_NAV_PAN_SPEED_KEYBOARD_CHANGE";
export const DRAG_NAV_ROTATION_SPEED_CHANGE = "DRAG_NAV_ROTATION_SPEED_CHANGE";
export const DRAG_NAV_DOLLY_SPEED_CHANGE = "DRAG_NAV_DOLLY_SPEED_CHANGE";


export const changeNavigationType = (value: NavigationType) => ({
  type: NAVIGATION_TYPE_CHANGE,
  payload:
    {
      value,
    },
});


export const changeOrbitNavPanSpeedMouse = (value: number) => ({
  type: ORBIT_NAV_PAN_SPEED_MOUSE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeOrbitNavPanSpeedKeyboard = (value: number) => ({
  type: ORBIT_NAV_PAN_SPEED_KEYBOARD_CHANGE,
  payload:
    {
      value,
    },
});

export const changeOrbitNavRotationSpeed = (value: number) => ({
  type: ORBIT_NAV_ROTATION_SPEED_CHANGE,
  payload:
    {
      value,
    },
});

export const changeOrbitNavDollySpeed = (value: number) => ({
  type: ORBIT_NAV_DOLLY_SPEED_CHANGE,
  payload:
    {
      value,
    },
});


export const changeFlyNavPanSpeedMouse = (value: number) => ({
  type: FLY_NAV_PAN_SPEED_MOUSE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeFlyNavPanSpeedKeyboard = (value: number) => ({
  type: FLY_NAV_PAN_SPEED_KEYBOARD_CHANGE,
  payload:
    {
      value,
    },
});

export const changeFlyNavRotationSpeed = (value: number) => ({
  type: FLY_NAV_ROTATION_SPEED_CHANGE,
  payload:
    {
      value,
    },
});


export const changeDragNavPanSpeedKeyboard = (value: number) => ({
  type: DRAG_NAV_PAN_SPEED_KEYBOARD_CHANGE,
  payload:
    {
      value,
    },
});

export const changeDragNavRotationSpeed = (value: number) => ({
  type: DRAG_NAV_ROTATION_SPEED_CHANGE,
  payload:
    {
      value,
    },
});

export const changeDragNavDollySpeed = (value: number) => ({
  type: DRAG_NAV_DOLLY_SPEED_CHANGE,
  payload:
    {
      value,
    },
});

////////////////////////////////////////////////////////////////////////////////
// DISPLAY SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const RENDER_WINDOW_WIDTH_CHANGE = "RENDER_WINDOW_WIDTH_CHANGE";
export const RENDER_WINDOW_HEIGHT_CHANGE = "RENDER_WINDOW_HEIGHT_CHANGE";

export const DISPLAY_QUALITY_CHANGE = "DISPLAY_QUALITY_CHANGE";
export const DISPLAY_RESOLUTION_COEFF_CHANGE = "DISPLAY_RESOLUTION_COEFF_CHANGE";
export const DISPLAY_BACKGROUND_COLOR_CHANGE = "DISPLAY_BACKGROUND_COLOR_CHANGE";

export const DISPLAY_MAX_VISIBLE_POINTS_CHANGE = "DISPLAY_MAX_VISIBLE_POINTS_CHANGE";
export const DISPLAY_MIN_NODE_PIXEL_SIZE_CHANGE = "DISPLAY_MIN_NODE_PIXEL_SIZE_CHANGE";

export const POINT_COLOR_CONTRAST_CHANGE = "POINT_COLOR_CONTRAST_CHANGE";
export const POINT_COLOR_GAMMA_CHANGE = "POINT_COLOR_GAMMA_CHANGE";
export const POINT_COLOR_BRIGHTNESS_CHANGE = "POINT_COLOR_BRIGHTNESS_CHANGE";


export const changeRenderWindowWidth = (value: number) => ({
  type: RENDER_WINDOW_WIDTH_CHANGE,
  payload:
    {
      value,
    },
});

export const changeRenderWindowHeight = (value: number) => ({
  type: RENDER_WINDOW_HEIGHT_CHANGE,
  payload:
    {
      value,
    },
});


export const changeDisplayQuality = (value: DisplayQualityPresets) => ({
  type: DISPLAY_QUALITY_CHANGE,
  payload:
    {
      value,
    },
});

export const changeDisplayResolutionCoeff = (value: SVector2) => ({
  type: DISPLAY_RESOLUTION_COEFF_CHANGE,
  payload:
    {
      value,
    },
});

export const changeDisplayBackgroundColor = (value: SColor) => ({
  type: DISPLAY_BACKGROUND_COLOR_CHANGE,
  payload:
    {
      value,
    },
});


export const changeDisplayMaxVisiblePoints = (value: number) => ({
  type: DISPLAY_MAX_VISIBLE_POINTS_CHANGE,
  payload:
    {
      value,
    },
});

export const changeDisplayMinNodePixelSize = (value: number) => ({
  type: DISPLAY_MIN_NODE_PIXEL_SIZE_CHANGE,
  payload:
    {
      value,
    },
});

export const changePointColorContrast = (value: AppState["options"]["displaySettings"]["pointColorContrast"]) => ({
  type: POINT_COLOR_CONTRAST_CHANGE,
  payload:
    {
      value,
    },
});

export const changePointColorGamma = (value: AppState["options"]["displaySettings"]["pointColorGamma"]) => ({
  type: POINT_COLOR_GAMMA_CHANGE,
  payload:
    {
      value,
    },
});

export const changePointColorBrightness = (value: AppState["options"]["displaySettings"]["pointColorBrightness"]) => ({
  type: POINT_COLOR_BRIGHTNESS_CHANGE,
  payload:
    {
      value,
    },
});

////////////////////////////////////////////////////////////////////////////////
// DEV SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const DEV_LOCK_VISIBLE_NODES_CHANGE = "DEV_LOCK_VISIBLE_NODES_CHANGE";
export const DEV_SHOW_OCTREE_BOUNDING_BOX_CHANGE = "DEV_SHOW_OCTREE_BOUNDING_BOX_CHANGE";

export const changeDevLockVisibleNodes = (value: boolean) => ({
  type: DEV_LOCK_VISIBLE_NODES_CHANGE,
  payload:
    {
      value,
    },
});

export const changeDevShowOctreeBoundingBox = (value: boolean) => ({
  type: DEV_SHOW_OCTREE_BOUNDING_BOX_CHANGE,
  payload:
    {
      value,
    },
});

////////////////////////////////////////////////////////////////////////////////
// MATERIAL SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const POINT_SHAPE_CHANGE = "POINT_SHAPE_CHANGE";
export const POINT_SIZE_TYPE_CHANGE = "POINT_SIZE_TYPE_CHANGE";
export const USE_LOGARITHMIC_BUFFER_CHANGE = "USE_LOGARITHMIC_BUFFER_CHANGE";

export const MIN_POINT_SIZE_CHANGE = "MIN_POINT_SIZE_CHANGE";
export const MAX_POINT_SIZE_CHANGE = "MAX_POINT_SIZE_CHANGE";
export const POINT_SIZE_CHANGE = "POINT_SIZE_CHANGE";
export const OPACITY_CHANGE = "OPACITY_CHANGE";
export const POINT_COLOR_TYPE_CHANGE = "POINT_COLOR_TYPE_CHANGE";
export const USE_SINGLE_POINT_COLOR_CHANGE = "USE_SINGLE_POINT_COLOR_CHANGE";
export const SINGLE_POINT_COLOR_CHANGE = "SINGLE_POINT_COLOR_CHANGE";

export const CLIP_MODE_CHANGE = "CLIP_MODE_CHANGE";

export const USE_EDL_CHANGE = "USE_EDL_CHANGE";
export const EDL_PASS_TYPE_CHANGE = "EDL_PASS_TYPE_CHANGE";
export const EDL_STRENGTH_CHANGE = "EDL_STRENGTH_CHANGE";
export const EDL_STRENGTH_AMPLIFIED_CHANGE = "EDL_STRENGTH_AMPLIFIED_CHANGE";
export const EDL_RADIUS_CHANGE = "EDL_RADIUS_CHANGE";
export const EDL_NEIGHBOR_COUNT_CHANGE = "EDL_NEIGHBOR_COUNT_CHANGE";


export const changePointShape = (value: PointShape) => ({
  type: POINT_SHAPE_CHANGE,
  payload:
    {
      value,
    },
});

export const changePointSizeType = (value: PointSizeType) => ({
  type: POINT_SIZE_TYPE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeUseLogarithmicBuffer = (value: boolean) => ({
  type: USE_LOGARITHMIC_BUFFER_CHANGE,
  payload:
    {
      value,
    },
});


export const changeMinPointSize = (value: number) => ({
  type: MIN_POINT_SIZE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeMaxPointSize = (value: number) => ({
  type: MAX_POINT_SIZE_CHANGE,
  payload:
    {
      value,
    },
});

export const changePointSize = (value: number) => ({
  type: POINT_SIZE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeOpacity = (value: number) => ({
  type: OPACITY_CHANGE,
  payload:
    {
      value,
    },
});

export const changePointColorType = (value: PointColorType) => ({
  type: POINT_COLOR_TYPE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeUseSinglePointColor = (value: boolean) => ({
  type: USE_SINGLE_POINT_COLOR_CHANGE,
  payload:
    {
      value,
    },
});

export const changeSinglePointColor = (value: SColor) => ({
  type: SINGLE_POINT_COLOR_CHANGE,
  payload:
    {
      value,
    },
});


export const changeClipMode = (value: ClipMode) => ({
  type: CLIP_MODE_CHANGE,
  payload:
    {
      value,
    },
});


export const changeUseEdl = (value: boolean) => ({
  type: USE_EDL_CHANGE,
  payload:
    {
      value,
    },
});

export const changeEdlPassType = (value: EdlPassType) => ({
  type: EDL_PASS_TYPE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeEdlStrength = (value: number) => ({
  type: EDL_STRENGTH_CHANGE,
  payload:
    {
      value,
    },
});

export const changeEdlStrengthAmplified = (value: boolean) => ({
  type: EDL_STRENGTH_AMPLIFIED_CHANGE,
  payload:
    {
      value,
    },
});

export const changeEdlRadius = (value: number) => ({
  type: EDL_RADIUS_CHANGE,
  payload:
    {
      value,
    },
});

export const changeEdlNeighborCount = (value: number) => ({
  type: EDL_NEIGHBOR_COUNT_CHANGE,
  payload:
    {
      value,
    },
});

////////////////////////////////////////////////////////////////////////////////
// VISUALIZATION SETTINGS
////////////////////////////////////////////////////////////////////////////////
