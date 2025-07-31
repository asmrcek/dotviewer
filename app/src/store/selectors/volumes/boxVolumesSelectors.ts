import {Selector} from "reselect";
import {AppState} from "../../state/definition/AppState";
import {SBoxVolumePlain} from "../../state/types/volumes/boxVolumeTypes";
import {Uuid} from "../../../types/types";
import {serializableObjectOfTypeByUuidSelector} from "../types";

////////////////////////////////////////////////////////////////////////////////
// PLAIN BOX VOLUMES
////////////////////////////////////////////////////////////////////////////////

/**
 * Selector for retrieval of ALL box volumes.
 */
export const boxVolumesPlainSelector: Selector<AppState, AppState["serializedObjects"]["boxVolumesPlain"]> = (state) => state.serializedObjects.boxVolumesPlain;

/**
 * Selector for retrieval of concrete plain box volume.
 */
export const boxVolumePlainSelector: serializableObjectOfTypeByUuidSelector<SBoxVolumePlain> = (uuid: Uuid, state: AppState) => state.serializedObjects.boxVolumesPlain[uuid];

////////////////////////////////////////////////////////////////////////////////
// LIMITBOX SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const limitboxSelector: Selector<AppState, AppState["options"]["limitboxSettings"]> = (state) => state.options.limitboxSettings;
export const limitboxMatrixSelector: Selector<AppState, AppState["options"]["limitboxSettings"]["matrix"]> = (state) => state.options.limitboxSettings.matrix;
export const limitboxSetPoseAutomaticallySelector: Selector<AppState, AppState["options"]["limitboxSettings"]["boxVolumeSetPoseAutomatically"]> = (state) => state.options.limitboxSettings.boxVolumeSetPoseAutomatically;
export const limitboxActiveSelector: Selector<AppState, AppState["options"]["limitboxSettings"]["active"]> = (state) => state.options.limitboxSettings.active;
export const limitboxVisibleSelector: Selector<AppState, AppState["options"]["limitboxSettings"]["visible"]> = (state) => state.options.limitboxSettings.visible;
