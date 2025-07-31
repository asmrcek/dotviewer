import {
  MODEL_NAME_CHANGE, MODEL_TITLE_CHANGE, MODEL_UUID_CHANGE,
  OUTPUT_DIRECTORY_CHANGE
} from "./types";
import {createAction} from "typesafe-actions";
import {
  modelNameSelector,
  modelTitleSelector, modelUuidSelector,
  outputDirectorySelector
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeModelUuid = createAction (MODEL_UUID_CHANGE, resolve =>
{
  return (value: ReturnType<typeof modelUuidSelector>) => resolve(value);
});

export const changeModelName = createAction (MODEL_NAME_CHANGE, resolve =>
{
  return (value: ReturnType<typeof modelNameSelector>) => resolve(value);
});

export const changeModelTitle = createAction (MODEL_TITLE_CHANGE, resolve =>
{
  return (value: ReturnType<typeof modelTitleSelector>) => resolve(value);
});

export const changeOutputDirectory = createAction (OUTPUT_DIRECTORY_CHANGE, resolve =>
{
  return (value: ReturnType<typeof outputDirectorySelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeModelUuid,
    changeModelName,
    changeModelTitle,
    changeOutputDirectory,
  };

export default actions;
