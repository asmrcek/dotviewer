import {
  INPUT_FILE_GEO_ORTHO_PHOTO_CHANGE,
  PIXEL_SIZE_GEO_ORTHO_PHOTO_CHANGE,
} from "./types";
import {createAction} from "typesafe-actions";
import {
  inputFileGeoOrthoPhotoSelector,
  pixelSizeGeoOrthoPhotoSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeInputFileGeoOrthoPhoto = createAction (INPUT_FILE_GEO_ORTHO_PHOTO_CHANGE, resolve =>
{
  return (value: ReturnType<typeof inputFileGeoOrthoPhotoSelector>) => resolve(value);
});

export const changePixelSizeGeoOrthoPhoto = createAction (PIXEL_SIZE_GEO_ORTHO_PHOTO_CHANGE, resolve =>
{
  return (value: ReturnType<typeof pixelSizeGeoOrthoPhotoSelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeInputFileGeoOrthoPhoto,
    changePixelSizeGeoOrthoPhoto,
  };

export default actions;
