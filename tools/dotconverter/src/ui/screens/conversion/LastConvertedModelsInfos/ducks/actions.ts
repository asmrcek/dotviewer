import {
  ConvertedModelInfo,
  DotconverterState
} from "../../../../store/state/types";
import {
  LAST_CONVERTED_MODEL_INFO_ADD,
  LAST_CONVERTED_MODEL_INFO_ADD_ALL,
  LAST_CONVERTED_MODEL_INFO_DELETE,
  LAST_CONVERTED_MODEL_INFO_DELETE_ALL,
  LastConvertedModelsInfosStateSlice,
} from "./types";

import {createAction} from "typesafe-actions";

////////////////////////////////////////////////////////////////////////////////

export const addLastConvertedModelInfo = createAction (LAST_CONVERTED_MODEL_INFO_ADD, resolve =>
{
  return (value: ConvertedModelInfo) => resolve(value);
});

export const deleteLastConvertedModelInfo = createAction (LAST_CONVERTED_MODEL_INFO_DELETE, resolve =>
{
  return (modelUuid: DotconverterState["conversion"]["modelInformation"]["modelUuid"]) => resolve(modelUuid);
});

// TODO maybe we can delete this, we do something like this in store/state post init
export const addAllLastConvertedModelInfo = createAction (LAST_CONVERTED_MODEL_INFO_ADD_ALL, resolve =>
{
  return (value: LastConvertedModelsInfosStateSlice) => resolve(value);
});

export const deleteAllLastConvertedModelInfo = createAction (LAST_CONVERTED_MODEL_INFO_DELETE_ALL, resolve =>
{
  return () => resolve();
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    addLastConvertedModelInfo,
    deleteLastConvertedModelInfo,
    addAllLastConvertedModelInfo,
    deleteAllLastConvertedModelInfo,
  };

export default actions;
