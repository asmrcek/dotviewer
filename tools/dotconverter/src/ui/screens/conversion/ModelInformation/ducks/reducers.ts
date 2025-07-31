import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {ModelInformationStateSlice} from "./types";
import {
  modelNameSelector,
  modelTitleSelector, modelUuidSelector,
  outputDirectorySelector
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

type slice = ModelInformationStateSlice;

export type ModelInformationAction = ActionType<typeof actions>;

export const modelInformationReducer = combineReducers<
  slice, ModelInformationAction>(
  {
    modelUuid: (state = modelUuidSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeModelUuid):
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

    modelName: (state = modelNameSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeModelName):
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

    modelTitle: (state = modelTitleSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeModelTitle):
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

    outputDirectory: (state = outputDirectorySelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeOutputDirectory):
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

export default modelInformationReducer;
