import {DotconverterState} from "../../../state/types";

////////////////////////////////////////////////////////////////////////////////

export const LAST_CONVERTED_MODEL_INFO_UI_CHANGE = "LAST_CONVERTED_MODEL_INFO_UI_CHANGE";
export const LAST_CONVERTED_MODEL_INFO_UI_CREATE = "LAST_CONVERTED_MODEL_INFO_UI_CREATE";
export const PATH_EXISTENCE_INFO_CHANGE = "PATH_EXISTENCE_INFO_CHANGE";

export const GEO_ORTHOPHOTO_PIXEL_SIZE_SOURCE_CHANGE = "GEO_ORTHOPHOTO_PIXEL_SIZE_SOURCE_CHANGE";
export const GEO_ORTHOPHOTO_USED_TIFF_WORLD_FILE_CHANGE = "GEO_ORTHOPHOTO_USED_TIFF_WORLD_FILE_CHANGE";

export type NonPersistentDataStateSlice = DotconverterState["nonPersistentData"];