import {DotconverterState} from "../../../../store/state/types";
import {
  CONVERSION_RESULT_TYPE_CHANGE,
  CONVERSION_TYPE_CHANGE, OptionsStateSlice
} from "./types";

import {createAction} from "typesafe-actions";

////////////////////////////////////////////////////////////////////////////////

type slice = OptionsStateSlice;

export const changeConversionType = createAction (CONVERSION_TYPE_CHANGE, resolve =>
{
  return (value: slice["conversionType"]) => resolve(value);
});

export const changeConversionResultType = createAction (CONVERSION_RESULT_TYPE_CHANGE, resolve =>
{
  return (value: slice["conversionResultType"]) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeConversionType,
    changeConversionResultType,
  };

export default actions;
