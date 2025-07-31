import {combineReducers} from "redux";
import {
  webAppPreviewValidInputsReducer
} from "../ValidInputs/ducks/reducers";

////////////////////////////////////////////////////////////////////////////////

import {WebAppPreviewStateSlice} from "./types";
import webAppPreviewOptionsReducer
  from "../WebAppPreviewOptions/ducks/reducers";

const webAppPreviewScreenReducer = combineReducers<WebAppPreviewStateSlice> (
  {
    validInputs: webAppPreviewValidInputsReducer,
    webAppPreviewOptions: webAppPreviewOptionsReducer,
  });

export default webAppPreviewScreenReducer;
