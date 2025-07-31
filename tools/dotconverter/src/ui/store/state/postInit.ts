import {ConvertedModelInfoUi, DotconverterState} from "./types";

////////////////////////////////////////////////////////////////////////////////

export function postInitState (state: DotconverterState)
{
  state.nonPersistentData =
    {
      ...state.nonPersistentData,

      lastConvertedModelsInfosUi: initEmptyConvertedModelInfosUiForRecordsAlreadyInState (state),
    };

  return state;
}

export function initEmptyConvertedModelInfosUiForRecordsAlreadyInState (state: DotconverterState)
{
  const lastConvertedModelsInfosUi: DotconverterState["nonPersistentData"]["lastConvertedModelsInfosUi"] = {};
  Object.keys (state.conversion.lastConvertedModelsInfos).forEach(modelUuid =>
  {
    lastConvertedModelsInfosUi[modelUuid] = createEmptyConvertedModelInfoUi();
  });

  return lastConvertedModelsInfosUi;
}

export function createEmptyConvertedModelInfoUi()
{
  const emptyConvertedModelInfoUi: ConvertedModelInfoUi =
    {
      expanded: false,
    };

  return emptyConvertedModelInfoUi;
}
