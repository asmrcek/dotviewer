import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {GeoOrthoPhotoConversionOptionsStateSlice} from "./types";
import {
  inputFileGeoOrthoPhotoSelector,
  pixelSizeGeoOrthoPhotoSelector
} from "./selectors";

import update from "immutability-helper";

////////////////////////////////////////////////////////////////////////////////

type slice = GeoOrthoPhotoConversionOptionsStateSlice;

export type GeoOrthoPhotoOptionsAction = ActionType<typeof actions>;

export const geoOrthoPhotoOptionsReducer = combineReducers<
  slice, GeoOrthoPhotoOptionsAction>(
  {
    inputFileGeoOrthoPhoto: (state = inputFileGeoOrthoPhotoSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeInputFileGeoOrthoPhoto):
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

    pixelSizeGeoOrthoPhoto: (state = pixelSizeGeoOrthoPhotoSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changePixelSizeGeoOrthoPhoto):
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

export default geoOrthoPhotoOptionsReducer;
