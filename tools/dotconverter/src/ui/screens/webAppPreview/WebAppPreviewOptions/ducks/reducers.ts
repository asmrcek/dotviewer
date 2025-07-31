import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {
  WebAppPreviewOptionsStateSlice,
} from "./types";
import {
  inputFileWebAppPreviewSelector,
  nameWebAppPreviewSelector, openPreviewImmediatelySelector,
  previousRoutePathWebAppPreviewSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

type slice = WebAppPreviewOptionsStateSlice;

export type WebAppPreviewOptionsAction = ActionType<typeof actions>;

export const webAppPreviewOptionsReducer = combineReducers<
  slice, WebAppPreviewOptionsAction>(
  {
    inputFileWebAppPreview: (state = inputFileWebAppPreviewSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeInputFileWebAppPreview):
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

    nameWebAppPreview: (state = nameWebAppPreviewSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeNameWebAppPreview):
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

    previousRoutePathWebAppPreview: (state = previousRoutePathWebAppPreviewSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changePreviousRoutePathWebAppPreview):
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

    openPreviewImmediately: (state = openPreviewImmediatelySelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeOpenPreviewImmediately):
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

export default webAppPreviewOptionsReducer;
