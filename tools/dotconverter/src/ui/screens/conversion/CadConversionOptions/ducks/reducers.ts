import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {
  CadConversionOptionsStateSlice,
} from "./types";
import {
  inputFileCadSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

type slice = CadConversionOptionsStateSlice;

export type CadConversionOptionsAction = ActionType<typeof actions>;

export const cadConversionOptionsReducer = combineReducers<
  slice, CadConversionOptionsAction>(
  {
    inputFileCad: (state = inputFileCadSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeInputFileCad):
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

export default cadConversionOptionsReducer;
