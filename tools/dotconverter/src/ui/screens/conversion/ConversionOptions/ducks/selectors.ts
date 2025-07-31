import {DotconverterState} from "../../../../store/state/types";
import {OptionsStateSlice} from "./types";
import {SliceSelector} from "../../../../store/types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = OptionsStateSlice;

export const conversionTypeSelector: SliceSelector<state, slice, "conversionType"> = (state) => state.conversion.conversionOptions.conversionType;
export const conversionResultTypeSelector: SliceSelector<state, slice, "conversionResultType"> = (state) => state.conversion.conversionOptions.conversionResultType;

export default
{
  conversionTypeSelector,
  conversionResultTypeSelector,
};
