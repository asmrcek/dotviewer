import {Uuid} from "../../../types/types";
import {concreteSerializableObjectSelector} from "../../selectors/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * This file contains general definitions that define serialized versions of
 * objects that we need to store on server, such as measurements (graphs).
 * Information from these objects are used to:
 * - display info about objects in UI
 * - hydrate application object instances in viewer application
 *
 * Concrete definitions of serialized versions of objects are in corresponding
 * folders/files.
 */

////////////////////////////////////////////////////////////////////////////////

/**
 * Object that are being serialized in the store implement this interface.
 * Used by e.g. Limitbox and measurements. This interface is implemented by
 * application objects in the viewer part of the application.
 */
export type Serializable<T extends SSerializedObject> =
  {
    /**
     * A selector that retrieves concrete serialized object from the store.
     * In other words, executing it like .serializedObjectSelector() will
     * return us the corresponding object from definition.
     */
    _serializedObjectSelector: concreteSerializableObjectSelector<T>,
  };

/**
 * General interface for serialized objects in the application. All objects
 * we serialize have at least these properties.
 */
export type SSerializedObject =
  {
    /**
     * Unique identificator for the object.
     */
    uuid: Uuid,

    /**
     * Which application object does the serialized object represents.
     */
    type: SerializedObjectsTypes,

    /**
     * Name of the serialized object (assigned automatically, can be changed
     * by the user), e.g. "Box 1, "My point".
     */
    name: string,

    /**
     * Description of the box volume. Nothing is assigned automatically.
     * The user can change it (e.g. to "My first box volume. I really like this
     * box volume, it's great. Look at it.").
     */
    description?: string,
  }

/**
 * Enums for definition of object we serialize. These are measurement graphs,
 * box volumes, limitbox, annotations, ...
 */
export enum SerializedObjectsTypes
{
  CAMERA_NAVIGATION_VIEW_STATE = "camera_navigation_view_state",

  POINT_MEASUREMENT = "point_measurement",
  DISTANCE_MEASUREMENT = "point_measurement",
  ANGLE_MEASUREMENT = "angle_measurement",
  AREA_MEASUREMENT = "area_measurement",

  VOLUME_MEASUREMENT = "volume_measurement",
  LIMITBOX = "limitbox",

  ANNOTATION = "annotation",
}
