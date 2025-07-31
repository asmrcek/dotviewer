import {
  INPUT_FILE_CAD_CHANGE,
} from "./types";
import {createAction} from "typesafe-actions";
import {
  inputFileCadSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeInputFileCad = createAction (INPUT_FILE_CAD_CHANGE, resolve =>
{
  return (value: ReturnType<typeof inputFileCadSelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeInputFileCad,
  };

export default actions;
