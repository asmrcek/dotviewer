import {
  SerializedObjectsTypes,
  SSerializedObject
} from "../serializedObjectsTypes";
import {generateObjectUuid} from "../../../../viewer/js/utils/MathUtils";
import {IdentityMatrix4} from "../types";
import {SMatrix4} from "../../../../types/types";

////////////////////////////////////////////////////////////////////////////////

export type SBoxVolume = SSerializedObject &
  {
    boxVolumeSetPoseAutomatically?: boolean,

    /**
     * Matrix of the box volume. We can decompose it into position, rotation and
     * scale (size).
     */
    matrix?: SMatrix4,

    /**
     * Visible definition of the box volume, i.e. if it should be displayed visually.
     */
    visible: boolean,
  };

export type SBoxVolumePlain = SBoxVolume &
  {
    type: SerializedObjectsTypes.VOLUME_MEASUREMENT,
  };

export type SLimitbox = SBoxVolume &
  {
    type: SerializedObjectsTypes.LIMITBOX,

    /**
     * Active definition of the limitbox, i.e. whether it clips stuff or not.
     */
    active: boolean,
  };

////////////////////////////////////////////////////////////////////////////////
// DEFAULT LIMITBOX
////////////////////////////////////////////////////////////////////////////////

export const USE_DEFAULT_LIMITBOX = null;
export type TYPE_USE_DEFAULT_LIMITBOX = null;

/**
 * We want the default limitbox to always have the same UUID.
 */
export const DEFAULT_LIMITBOX_UUID = generateObjectUuid();

export const DEFAULT_LIMITBOX: SLimitbox =
  {
    uuid: DEFAULT_LIMITBOX_UUID,
    type: SerializedObjectsTypes.LIMITBOX,
    name: "Limitbox",

    // dummy
    matrix: [...IdentityMatrix4] as SMatrix4,

    boxVolumeSetPoseAutomatically: true,

    visible: true,
    active: true,
  };
