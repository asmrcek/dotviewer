import {DotconverterState} from "../../../../store/state/types";

////////////////////////////////////////////////////////////////////////////////

export const CONVERSION_TYPE_CHANGE = "CONVERSION_TYPE_CHANGE";
export const CONVERSION_RESULT_TYPE_CHANGE = "CONVERSION_RESULT_TYPE_CHANGE";

export type OptionsStateSlice = DotconverterState["conversion"]["conversionOptions"];
