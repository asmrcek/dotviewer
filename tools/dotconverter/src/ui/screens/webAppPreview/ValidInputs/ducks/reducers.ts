import * as actions from "./actions";
import {defaultDotconverterState} from "../../../../store/state/constants";
import {ValidInputsStateSlice} from "./types";
import {ActionType, getType} from "typesafe-actions";
import {combineReducers} from "redux";
import {webAppPreviewInputsValidSelector} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

type slice = ValidInputsStateSlice;
type ValidInputsAction = ActionType<typeof actions>;

export const webAppPreviewValidInputsReducer = combineReducers<
  slice, ValidInputsAction>(
  {
    webAppPreviewInputsValid: (state = webAppPreviewInputsValidSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeWebAppPreviewInputsValid):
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
