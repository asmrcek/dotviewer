import {DotconverterState} from "../../../../store/state/types";
import {SliceSelector} from "../../../../store/types";
import {CadConversionOptionsStateSlice} from "./types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = CadConversionOptionsStateSlice;

export const inputFileCadSelector: SliceSelector<state, slice, "inputFileCad"> = (state) => state.conversion.cadConversionOptions.inputFileCad;

export default
{
  inputFileCadSelector,
};
