import {DotconverterState} from "../../../../store/state/types";

////////////////////////////////////////////////////////////////////////////////

export const MODEL_UUID_CHANGE = "MODEL_UUID_CHANGE";
export const MODEL_NAME_CHANGE = "MODEL_NAME_CHANGE";
export const MODEL_TITLE_CHANGE = "MODEL_TITLE_CHANGE";
export const OUTPUT_DIRECTORY_CHANGE = "OUTPUT_DIRECTORY_CHANGE";

export type ModelInformationStateSlice = DotconverterState["conversion"]["modelInformation"];
