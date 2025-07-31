import {DotconverterState} from "../../../state/types";
import {
  NonPersistentDataStateSlice
} from "./types";
import {Selector} from "reselect";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
//type slice = NonPersistentDataStateSlice;

export const lastConvertedModelsInfosUiSelector: Selector<state, NonPersistentDataStateSlice["lastConvertedModelsInfosUi"]> = (state) => state.nonPersistentData.lastConvertedModelsInfosUi;
export const pathExistenceInfoSelector: Selector<state, NonPersistentDataStateSlice["pathExistenceInfo"]> = (state) => state.nonPersistentData.pathExistenceInfo;
export const geoOrthoPhotoPixelSizeSourceSelector: Selector<state, NonPersistentDataStateSlice["geoOrthoPhotoConversion"]["pixelSizeSource"]> = (state) => state.nonPersistentData.geoOrthoPhotoConversion.pixelSizeSource;
export const geoOrthoPhotoUsedTiffWorldFileSelector: Selector<state, NonPersistentDataStateSlice["geoOrthoPhotoConversion"]["usedTiffWorldFile"]> = (state) => state.nonPersistentData.geoOrthoPhotoConversion.usedTiffWorldFile;

//export const lastConvertedModelsInfoUiSelector: Selector<state, NonPersistentDataStateSlice["lastConvertedModelsInfosUi"]> = (state) => state.nonPersistentData.lastConvertedModelsInfosUi;

export default
{
  lastConvertedModelsInfosUiSelector,
  pathExistenceInfoSelector,
  geoOrthoPhotoPixelSizeSourceSelector,
  geoOrthoPhotoUsedTiffWorldFileSelector,
};
