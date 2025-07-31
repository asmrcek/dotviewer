import {
  CAD_INPUTS_VALID_CHANGE,
  CONVERSION_INPUTS_VALID_CHANGE,
  GEO_ORTHOPHOTO_INPUTS_VALID_CHANGE,
  POINT_CLOUD_INPUTS_VALID_CHANGE,
} from "./types";

import {createAction} from "typesafe-actions";
import {
  cadInputsValidSelector,
  conversionInputsValidSelector,
  geoOrthoPhotoInputsValidSelector,
  pointCloudInputsValidSelector
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeConversionInputsValid = createAction (CONVERSION_INPUTS_VALID_CHANGE, resolve =>
{
  return (value: ReturnType<typeof conversionInputsValidSelector>) => resolve(value);
});

export const changePointCloudInputsValid = createAction (POINT_CLOUD_INPUTS_VALID_CHANGE, resolve =>
{
  return (value: ReturnType<typeof pointCloudInputsValidSelector>) => resolve(value);
});

export const changeCadInputsValid = createAction (CAD_INPUTS_VALID_CHANGE, resolve =>
{
  return (value: ReturnType<typeof cadInputsValidSelector>) => resolve(value);
});

export const changeGeoOrthoPhotoInputsValid = createAction (GEO_ORTHOPHOTO_INPUTS_VALID_CHANGE, resolve =>
{
  return (value: ReturnType<typeof geoOrthoPhotoInputsValidSelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeConversionInputsValid,
    changePointCloudInputsValid,
    changeCadInputsValid,
    changeGeoOrthoPhotoInputsValid,
  };

export default actions;
