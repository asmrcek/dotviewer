import {SSerializedObject} from "./serializedObjectsTypes";
import {SMatrix4} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Types and values that didn't fit anywhere else.
 */

////////////////////////////////////////////////////////////////////////////////

/**
 * All serialized objects of given type T are stored in the store under a certain
 * property. It's a dictionary keyed by serialized object's UUIDs, values are
 * serialization info for objects. Example of usage for plain box volumes:
 *
 * application state =
 * {
 *   ...
 *
 *   serializedObjects =
 *   {
 *     ...
 *
 *     plainBoxVolumes: SerializedObjectsGroup<SPlainBoxVolume>
 *
 *     ...
 *   }
 *
 *   ...
 * }
 */
export type SerializedObjectsGroup<T extends SSerializedObject> =
  {
    [uuid: string]: T,
  };

/**
 * 4x4 identity matrix. Used often for initial "dummy" values, e.g. of box
 * volumes matrices.
 */
export const IdentityMatrix4: SMatrix4 = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
