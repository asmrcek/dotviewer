import {sortNumbersIncreasingly} from "../../utils/ArrayUtils";
import {SerializedObjectsGroup} from "../../../../store/state/types/types";
import {SSerializedObject} from "../../../../store/state/types/serializedObjectsTypes";

////////////////////////////////////////////////////////////////////////////////

/**
 * Finds a suitable automatic name for an application object. This method is
 * most often used for assigning initial names for measurements. Although names
 * of measurements (serialized objects in general) need not to be unique, it's
 * nice to have a system that assigns automatic names somehow sequentially, which
 * is exactly what this function does.
 *
 * Two situations may happen:
 * 1) There are at least one object with an automatic name. For example, consider
 * that all objects names are ["Box Volume 7", "My Box", "Box Volume 2"].
 * We chose the "next" highest number id found amongst the automatic names.
 * In this case, the highest automatic number id is 7 ("Box Volume 7"). So we
 * choose 8 as the number id.
 * We return "Box Volume 8" as the final result.
 *
 * 2) There are not objects with automatic names.
 * We return number id which is equal to the current count of object names.
 * So, if all objects names are ["Box Volume A", "Box 7", "My Box"], we will
 * choose number id 4.
 * We return "Box Volume 4" as the final result.
 *
 * @param   existingObjectsNamesOrSerializedObjects   either array of all existing names (both automatic and non-automatic), or dictionary object from store that holds all the objects in serialized form
 * @param   automaticObjectName                       basis for application object's automatic name, e.g. "Box Volume"
 * @returns                                           chosen automatic name, e.g. "Box Volume 8"
 */
export function assignAutomaticObjectName<T extends SSerializedObject> (existingObjectsNamesOrSerializedObjects: string[] | SerializedObjectsGroup<T>, automaticObjectName: string)
{
  let existingObjectsNames: string[];
  if (Array.isArray(existingObjectsNamesOrSerializedObjects))
  {
    existingObjectsNames = existingObjectsNamesOrSerializedObjects;
  }
  else
  {
    const serializedObjects = existingObjectsNamesOrSerializedObjects;

    existingObjectsNames = Object.values(serializedObjects).map (serializedObject => serializedObject.name);
  }

  // we want to match all names that are looking like "Box Volume 0", "Box Volume 47" etc.
  const automaticObjectNameRegex = new RegExp (`(?:${automaticObjectName} )(\d)$`);

  const automaticNamesIdsSorted = existingObjectsNames
    .map (name =>
      {
        const automaticNameMatch = name.match (automaticObjectNameRegex);

        // if there's a match, the [0] always contains the full match, but
        // we use non-capturing group for the automatic object name since we're
        // only interested in the number id, so we always need to extract the
        // second match (i.e. [1])
        if (automaticNameMatch && (automaticNameMatch.length === 2))
        {
          return parseInt (automaticNameMatch[1], 10);
        }

        // no match, the object name was something like "MyBox", "Something different", etc.
        return null;
      }
    )
    .filter (val => val !== null)
    .sort(sortNumbersIncreasingly);

  const chosenAutomaticNameId = (automaticNamesIdsSorted.length > 0)
    ? automaticNamesIdsSorted[automaticNamesIdsSorted.length-1] + 1
    : existingObjectsNames.length + 1;

  return `${automaticObjectName} ${chosenAutomaticNameId}`;
}
