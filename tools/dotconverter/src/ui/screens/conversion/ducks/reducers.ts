import {combineReducers, Reducer} from "redux";
import conversionOptionsReducer, {OptionsAction} from "../ConversionOptions/ducks/reducers";
import modelInformationReducer from "../ModelInformation/ducks/reducers";
import pointCloudConversionOptionsReducer
  from "../PointCloudConversionOptions/ducks/reducers";
import cadConversionOptionsReducer
  from "../CadConversionOptions/ducks/reducers";
import {validInputsReducer} from "../ValidInputs/ducks/reducers";
import lastConvertedModelsInfosReducer
  from "../LastConvertedModelsInfos/ducks/reducers";
import update from "immutability-helper";
import {ActionType, getType} from "typesafe-actions";

import * as actions from "./actions";

////////////////////////////////////////////////////////////////////////////////

import {ConversionStateSlice} from "./types";
import geoOrthoPhotoOptionsReducer
  from "../GeoOrthoPhotoConversionOptions/ducks/reducers";
type ConversionActions = ActionType<typeof actions>;

const conversionScreenReducer: Reducer<ConversionStateSlice> = (state: ConversionStateSlice, action: ConversionActions) =>
{
  switch (action.type)
  {
    case getType (actions.replaceConversion):
    {
      return update (state,
        {
          $merge: action.payload,
        });
    }
      break;

    default:
    {
      return conversionScreenReducerClassic (state, action);
    }
  }
};

const conversionScreenReducerClassic = combineReducers<ConversionStateSlice> (
  {
    validInputs: validInputsReducer,

    conversionOptions: conversionOptionsReducer,

    modelInformation: modelInformationReducer,
    pointCloudConversionOptions: pointCloudConversionOptionsReducer,
    cadConversionOptions: cadConversionOptionsReducer,
    geoOrthoPhotoConversionOptions: geoOrthoPhotoOptionsReducer,

    lastConvertedModelsInfos: lastConvertedModelsInfosReducer,
  });

export default conversionScreenReducer;
