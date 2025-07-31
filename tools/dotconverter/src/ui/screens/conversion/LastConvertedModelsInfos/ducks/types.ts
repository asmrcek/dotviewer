import {DotconverterState} from "../../../../store/state/types";

////////////////////////////////////////////////////////////////////////////////

export const LAST_CONVERTED_MODEL_INFO_ADD = "LAST_CONVERTED_MODEL_INFO_ADD";
export const LAST_CONVERTED_MODEL_INFO_DELETE = "LAST_CONVERTED_MODEL_INFO_DELETE";
export const LAST_CONVERTED_MODEL_INFO_ADD_ALL = "LAST_CONVERTED_MODEL_INFO_ADD_ALL";
export const LAST_CONVERTED_MODEL_INFO_DELETE_ALL = "LAST_CONVERTED_MODEL_INFO_DELETE_ALL";

export type LastConvertedModelsInfosStateSlice = DotconverterState["conversion"]["lastConvertedModelsInfos"];
