import {DotconverterState} from "../../../../store/state/types";
import {LastConvertedModelsInfosStateSlice} from "./types";
import {Selector} from "reselect";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = LastConvertedModelsInfosStateSlice;

export const lastConvertedModelsInfosSelector: Selector<state,slice> = (state) => state.conversion.lastConvertedModelsInfos;

export default
{
  lastConvertedModelsInfosSelector,
};
