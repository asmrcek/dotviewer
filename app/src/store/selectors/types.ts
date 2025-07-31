import {SSerializedObject} from "../state/types/serializedObjectsTypes";
import {Uuid} from "../../types/types";
import {AppState} from "../state/definition/AppState";

////////////////////////////////////////////////////////////////////////////////

export type serializableObjectOfTypeByUuidSelector<T extends SSerializedObject> = (uuid: Uuid, state: AppState) => T;

/**
 * Usually, a serializableObjectOfTypeByUuidSelector with already bounded
 * uuid and definition arguments.
 *
 * @see serializableObjectOfTypeByUuidSelector
 */
export type concreteSerializableObjectSelector<T extends SSerializedObject> = () => T;
