import {defaultDotconverterState} from "../../../../store/state/constants";
import {combineReducers} from "redux";
import {ActionType, getType} from "typesafe-actions";
import * as actions from "./actions";
import {
  PointCloudConversionOptionsStateSlice
} from "./types";
import {
  columnFormatSelector, inputFilePointCloudSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

type slice = PointCloudConversionOptionsStateSlice;

export type PointCloudConversionOptionsAction = ActionType<typeof actions>;

export const pointCloudConversionOptionsReducer = combineReducers<
  slice, PointCloudConversionOptionsAction>(
  {
    inputFilePointCloud: (state = inputFilePointCloudSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeInputFilePointCloud):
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

    columnFormat: (state = columnFormatSelector (defaultDotconverterState), action) =>
    {
      switch (action.type)
      {
        case getType (actions.changeColumnFormat):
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

export default pointCloudConversionOptionsReducer;
