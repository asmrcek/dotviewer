import {DotconverterState} from "../../../../store/state/types";
import {SliceSelector} from "../../../../store/types";
import {
  GeoOrthoPhotoConversionOptionsStateSlice,
} from "./types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = GeoOrthoPhotoConversionOptionsStateSlice;

export const inputFileGeoOrthoPhotoSelector: SliceSelector<state, slice, "inputFileGeoOrthoPhoto"> = (state) => state.conversion.geoOrthoPhotoConversionOptions.inputFileGeoOrthoPhoto;
export const pixelSizeGeoOrthoPhotoSelector: SliceSelector<state, slice, "pixelSizeGeoOrthoPhoto"> = (state) => state.conversion.geoOrthoPhotoConversionOptions.pixelSizeGeoOrthoPhoto;

export default
{
  inputFileGeoOrthoPhotoSelector,
  pixelSizeGeoOrthoPhotoSelector,
};
