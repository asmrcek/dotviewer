import {DotconverterState} from "../../../../store/state/types";
import {ValidInputsStateSlice} from "./types";
import {SliceSelector} from "../../../../store/types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = ValidInputsStateSlice;

export const webAppPreviewInputsValidSelector: SliceSelector<state, slice, "webAppPreviewInputsValid"> = (state) => state.webAppPreview.validInputs.webAppPreviewInputsValid;

export default
{
  webAppPreviewInputsValidSelector,
};
