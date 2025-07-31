import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {conversionResultTypeSelector, conversionTypeSelector} from "./selectors";
import {OptionsStateSlice} from "./types";

////////////////////////////////////////////////////////////////////////////////

type slice = OptionsStateSlice;

export type OptionsAction = ActionType<typeof actions>;

export const conversionOptionsReducer = combineReducers<
  slice, OptionsAction>(
  {
    conversionType: (state = conversionTypeSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeConversionType):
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

    conversionResultType: (state = conversionResultTypeSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeConversionResultType):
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

export default conversionOptionsReducer;
