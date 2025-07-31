
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import update from "immutability-helper";

import * as actions from "./actions";
import {NonPersistentDataStateSlice} from "./types";
import {defaultDotconverterState} from "../../../state/constants";
import {
  geoOrthoPhotoPixelSizeSourceSelector,
  lastConvertedModelsInfosUiSelector,
  pathExistenceInfoSelector
} from "./selectors";
import {createEmptyConvertedModelInfoUi} from "../../../state/postInit";
import {addLastConvertedModelInfo} from "../../../../screens/conversion/LastConvertedModelsInfos/ducks/actions";

////////////////////////////////////////////////////////////////////////////////

//type actions2 = actions & addLastConvertedModelInfo;

const allActions =
  {
    ...actions,
    addLastConvertedModelInfo,
  };

type slice = NonPersistentDataStateSlice;

//type NonPersistentDataActions = ActionType<typeof actions>;
type NonPersistentDataActions = ActionType<typeof allActions>;

export const nonPersistentDataReducer = combineReducers<slice, NonPersistentDataActions> (
  {
    lastConvertedModelsInfosUi: (state = lastConvertedModelsInfosUiSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (allActions.addLastConvertedModelInfo):
        {
          return update (state,
            {
              [action.payload.modelInformation.modelUuid]:
                {
                  $set: createEmptyConvertedModelInfoUi(),
                }
            });
        }
          break;

        case getType (allActions.changeLastConvertedModelInfoUi):
        {
          //return action.payload;

          return update (state,
            {
              [action.meta.modelUuid]:
                {
                  $merge: action.payload,
                }
            });
        }
          break;

        case getType (allActions.createLastConvertedModelInfoUi):
        {
          return update (state,
            {
              [action.payload]:
                {
                  $set: createEmptyConvertedModelInfoUi(),
                }
            });
        }
          break;

        default:
        {
          return state;
        }
      }
    },

    pathExistenceInfo: (state = pathExistenceInfoSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (allActions.changePathExistenceInfo):
        {
          return update (state,
            {
              [action.payload.filePath]:
                {
                  $set: action.payload.pathExists,
                }
            });
        }
          break;

        default:
        {
          return state;
        }
      }
    },

    geoOrthoPhotoConversion: (state = defaultDotconverterState.nonPersistentData.geoOrthoPhotoConversion, action) =>
    {
      switch (action.type)
      {
        case getType (allActions.changeGeoOrthoPhotoPixelSizeSource):
        {
          return update (state,
            {
              pixelSizeSource:
                {
                  $set: action.payload,
                }
            });
        }
          break;

        case getType (allActions.changeGeoOrthoPhotoUsedTiffWorldFile):
        {
          return update (state,
            {
              usedTiffWorldFile:
                {
                  $set: action.payload,
                }
            });
        }
          break;

        default:
        {
          return state;
        }
      }
    },

  });

export default nonPersistentDataReducer;
