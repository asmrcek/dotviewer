
import {combineReducers} from "redux";
import conversionScreenReducer from "../screens/conversion/ducks/reducers";
import nonPersistentDataReducer
  from "./uncategorized/NonPersistentData/ducks/reducers";
import {ActionType, getType} from "typesafe-actions";

////////////////////////////////////////////////////////////////////////////////

import * as actionsConversion from "../screens/conversion/ducks/actions";
import webAppPreviewScreenReducer
  from "../screens/webAppPreview/ducks/reducers";
type ConversionActions = ActionType<typeof actionsConversion>;

const rootReducer = combineReducers (
  {
    nonPersistentData: nonPersistentDataReducer,
    webAppPreview: webAppPreviewScreenReducer,
    conversion: conversionScreenReducer,
  }
);

export const DotconverterRootReducer = rootReducer;
export default rootReducer;
