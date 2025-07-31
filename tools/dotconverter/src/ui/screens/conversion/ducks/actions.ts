import {createAction} from "typesafe-actions";
import {CONVERSION_REPLACE} from "./types";
import {ConvertedModelInfo} from "../../../store/state/types";

////////////////////////////////////////////////////////////////////////////////

export const replaceConversion = createAction (CONVERSION_REPLACE, resolve =>
{
  return (convertedModelInfo: ConvertedModelInfo) => resolve(convertedModelInfo);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    replaceConversion,
  };

export default actions;