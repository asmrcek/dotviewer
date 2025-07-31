import {
  GEO_ORTHOPHOTO_PIXEL_SIZE_SOURCE_CHANGE,
  GEO_ORTHOPHOTO_USED_TIFF_WORLD_FILE_CHANGE,
  LAST_CONVERTED_MODEL_INFO_UI_CHANGE,
  LAST_CONVERTED_MODEL_INFO_UI_CREATE,
  PATH_EXISTENCE_INFO_CHANGE,
} from "./types";
import {lastConvertedModelsInfosUiSelector} from "./selectors";
import {createAction} from "typesafe-actions";
import {
  ConvertedModelInfoUi,
  GeoOrthoPhotoPixelSizeSource
} from "../../../state/types";

////////////////////////////////////////////////////////////////////////////////

export const changeLastConvertedModelInfoUi = createAction (LAST_CONVERTED_MODEL_INFO_UI_CHANGE, resolve =>
{
  return (modelUuid: string, value: ConvertedModelInfoUi) => resolve(value, {modelUuid: modelUuid});
});

export const createLastConvertedModelInfoUi = createAction (LAST_CONVERTED_MODEL_INFO_UI_CREATE, resolve =>
{
  return (modelUuid: string) => resolve(modelUuid);
});

export const changePathExistenceInfo = createAction (PATH_EXISTENCE_INFO_CHANGE, resolve =>
{
  return (filePath: string, pathExists: boolean) => resolve({
    filePath,
    pathExists,
  });
});

export const changeGeoOrthoPhotoPixelSizeSource = createAction (GEO_ORTHOPHOTO_PIXEL_SIZE_SOURCE_CHANGE, resolve =>
{
  return (geoOrthoPhotoPixelSizeSource: GeoOrthoPhotoPixelSizeSource) => resolve(geoOrthoPhotoPixelSizeSource);
});

export const changeGeoOrthoPhotoUsedTiffWorldFile = createAction (GEO_ORTHOPHOTO_USED_TIFF_WORLD_FILE_CHANGE, resolve =>
{
  return (tiffWorldFilePath: string) => resolve(tiffWorldFilePath);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeLastConvertedModelInfoUi,
    createLastConvertedModelInfoUi,
    changePathExistenceInfo,
    changeGeoOrthoPhotoPixelSizeSource,
    changeGeoOrthoPhotoUsedTiffWorldFile,
  };

export default actions;
