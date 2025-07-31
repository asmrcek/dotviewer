
import * as actions from "./actions";
import {defaultDotconverterState} from "../../../../store/state/constants";
import {ValidInputsStateSlice} from "./types";
import {ActionType, getType} from "typesafe-actions";
import {combineReducers} from "redux";
import {
  cadInputsValidSelector,
  conversionInputsValidSelector,
  geoOrthoPhotoInputsValidSelector,
  pointCloudInputsValidSelector
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

type slice = ValidInputsStateSlice;
type ValidInputsAction = ActionType<typeof actions>;

export const validInputsReducer = combineReducers<
  slice, ValidInputsAction>(
  {
    conversionInputsValid: (state = conversionInputsValidSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeConversionInputsValid):
        {
          return action.payload;
        }
          break;

        default:
        {
          return state;
        }
      }
    },

    pointCloudInputsValid: (state = pointCloudInputsValidSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changePointCloudInputsValid):
        {
          return action.payload;
        }
          break;

        default:
        {
          return state;
        }
      }
    },

    cadInputsValid: (state = cadInputsValidSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeCadInputsValid):
        {
          return action.payload;
        }
          break;

        default:
        {
          return state;
        }
      }
    },

    geoOrthoPhotoInputsValid: (state = geoOrthoPhotoInputsValidSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeGeoOrthoPhotoInputsValid):
        {
          return action.payload;
        }
          break;

        default:
        {
          return state;
        }
      }
    },
  });
