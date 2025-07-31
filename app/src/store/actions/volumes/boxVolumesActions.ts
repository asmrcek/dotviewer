import {SLimitbox} from "../../state/types/volumes/boxVolumeTypes";
import {Uuid} from "../../../types/types";
import {SBoxVolumePlain} from "../../state/types/volumes/boxVolumeTypes";

////////////////////////////////////////////////////////////////////////////////
// ACTION TYPES
////////////////////////////////////////////////////////////////////////////////

export const BOX_VOLUME_PLAIN_ADD = "BOX_VOLUME_PLAIN_ADD";
export const BOX_VOLUME_PLAIN_MATRIX_CHANGE = "BOX_VOLUME_PLAIN_MATRIX_CHANGE";

export const LIMITBOX_ACTIVE_CHANGE = "LIMITBOX_ACTIVE_CHANGE";
export const LIMITBOX_VISIBLE_CHANGE = "LIMITBOX_VISIBLE_CHANGE";
export const LIMITBOX_MATRIX_CHANGE = "LIMITBOX_MATRIX_CHANGE";

////////////////////////////////////////////////////////////////////////////////
// ACTION CREATORS
////////////////////////////////////////////////////////////////////////////////

//////////////////////////////////////////////////////////////////////
// BOX VOLUMES
//////////////////////////////////////////////////////////////////////

export const addBoxVolumePlain = (uuid: Uuid, value: SBoxVolumePlain) => ({
  type   : BOX_VOLUME_PLAIN_ADD,
  payload:
    {
      uuid,
      value,
    },
});

export const changeMatrixBoxVolumePlain = (uuid: Uuid, value: SBoxVolumePlain["matrix"]) => ({
  type   : BOX_VOLUME_PLAIN_MATRIX_CHANGE,
  payload:
    {
      uuid,
      value,
    },
});

export type BoxVolumesActionTypes =
  ReturnType<typeof addBoxVolumePlain> |
  ReturnType<typeof changeMatrixBoxVolumePlain>
  ;

//////////////////////////////////////////////////////////////////////
// LIMITBOX
//////////////////////////////////////////////////////////////////////

export const changeLimitboxActive = (value: SLimitbox["active"]) => ({
  type   : LIMITBOX_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeLimitboxVisible = (value: SLimitbox["visible"]) => ({
  type   : LIMITBOX_VISIBLE_CHANGE,
  payload:
    {
      value,
    },
});

export const changeLimitboxMatrix = (value: SLimitbox["matrix"]) => ({
  type   : LIMITBOX_MATRIX_CHANGE,
  payload:
    {
      value,
    },
});

export type LimitboxActionTypes =
  ReturnType<typeof changeLimitboxActive> |
  ReturnType<typeof changeLimitboxVisible> |
  ReturnType<typeof changeLimitboxMatrix>
  ;
