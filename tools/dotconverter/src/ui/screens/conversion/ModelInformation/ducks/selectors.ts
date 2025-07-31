import {DotconverterState} from "../../../../store/state/types";
import {ModelInformationStateSlice} from "./types";
import {SliceSelector} from "../../../../store/types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = ModelInformationStateSlice;

export const modelUuidSelector: SliceSelector<state, slice, "modelUuid"> = (state) => state.conversion.modelInformation.modelUuid;
export const modelNameSelector: SliceSelector<state, slice, "modelName"> = (state) => state.conversion.modelInformation.modelName;
export const modelTitleSelector: SliceSelector<state, slice, "modelTitle"> = (state) => state.conversion.modelInformation.modelTitle;
export const outputDirectorySelector: SliceSelector<state, slice, "outputDirectory"> = (state) => state.conversion.modelInformation.outputDirectory;

export default
{
  modelUuidSelector,
  modelNameSelector,
  modelTitleSelector,
  outputDirectorySelector,
};
