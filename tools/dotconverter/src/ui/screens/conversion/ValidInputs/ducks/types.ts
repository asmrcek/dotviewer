import {DotconverterState} from "../../../../store/state/types";

////////////////////////////////////////////////////////////////////////////////

export const CONVERSION_INPUTS_VALID_CHANGE = "CONVERSION_INPUTS_VALID_CHANGE";
export const POINT_CLOUD_INPUTS_VALID_CHANGE = "POINT_CLOUD_INPUTS_VALID_CHANGE";
export const CAD_INPUTS_VALID_CHANGE = "CAD_INPUTS_VALID_CHANGE";
export const GEO_ORTHOPHOTO_INPUTS_VALID_CHANGE = "GEO_ORTHOPHOTO_INPUTS_VALID_CHANGE";

export type ValidInputsStateSlice = DotconverterState["conversion"]["validInputs"];
