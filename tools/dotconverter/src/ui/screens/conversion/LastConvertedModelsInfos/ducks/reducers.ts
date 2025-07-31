import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers, Reducer} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {LastConvertedModelsInfosStateSlice} from "./types";
import {lastConvertedModelsInfosSelector} from "./selectors";

import update from "immutability-helper";
// import {conversionResultTypeSelector, conversionTypeSelector} from "./selectors";
// import {OptionsStateSlice} from "./types";

////////////////////////////////////////////////////////////////////////////////

type slice = LastConvertedModelsInfosStateSlice;

export type LastConvertedModelsInfosAction = ActionType<typeof actions>;

export const lastConvertedModelsInfosReducer: Reducer<slice, LastConvertedModelsInfosAction> = (state = lastConvertedModelsInfosSelector(defaultDotconverterState), action) =>
{
  switch (action.type)
  {
    case getType (actions.addLastConvertedModelInfo):
    {
      return update (state,
        {
          [action.payload.modelInformation.modelUuid]:
            {
              $set: action.payload,
            }
        });
    }
      break;

    case getType (actions.addAllLastConvertedModelInfo):
    {
      return action.payload;
    }
      break;

    case getType (actions.deleteLastConvertedModelInfo):
    {
      return update (state,
        {
          $unset: [action.payload],
        });
    }
      break;

    case getType (actions.deleteAllLastConvertedModelInfo):
    {
      return {};
    }
      break;

    default:
    {
      return state;
    }
  }
};
//
// export const lastConvertedModelsInfosReducerX = combineReducers<
//   slice, LastConvertedModelsInfosAction>(
//   {
//     conversionType: (state = conversionTypeSelector (defaultDotconverterState), action) =>
//     {
//       switch (action.type)
//       {
//         case getType (actions.changeConversionType):
//         {
//           return action.payload;
//         }
//           break;
//
//         default:
//         {
//           return state;
//         }
//       }
//     },
//
//     conversionResultType: (state = conversionResultTypeSelector (defaultDotconverterState), action) =>
//     {
//       switch (action.type)
//       {
//         case getType (actions.changeConversionResultType):
//         {
//           return action.payload;
//         }
//           break;
//
//         default:
//         {
//           return state;
//         }
//       }
//     },
// });

export default lastConvertedModelsInfosReducer;
