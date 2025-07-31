import {DotconverterState} from "../../../../store/state/types";
import {ValidInputsStateSlice} from "./types";
import {SliceSelector} from "../../../../store/types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = ValidInputsStateSlice;

export const conversionInputsValidSelector: SliceSelector<state, slice, "conversionInputsValid"> = (state) => state.conversion.validInputs.conversionInputsValid;
export const pointCloudInputsValidSelector: SliceSelector<state, slice, "pointCloudInputsValid"> = (state) => state.conversion.validInputs.pointCloudInputsValid;
export const cadInputsValidSelector: SliceSelector<state, slice, "cadInputsValid"> = (state) => state.conversion.validInputs.cadInputsValid;
export const geoOrthoPhotoInputsValidSelector: SliceSelector<state, slice, "geoOrthoPhotoInputsValid"> = (state) => state.conversion.validInputs.geoOrthoPhotoInputsValid;

export default
{
  conversionInputsValidSelector,
  pointCloudInputsValidSelector,
  cadInputsValidSelector,
  geoOrthoPhotoInputsValidSelector,
};
