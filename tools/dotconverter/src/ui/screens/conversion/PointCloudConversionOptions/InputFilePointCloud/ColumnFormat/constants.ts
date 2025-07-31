import {PointAttributeDefinition, PointAttributesDefinitions} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Exact definitions of point attributes.
 */
export const pointAttributesDefinitions: PointAttributesDefinitions =
  {
    position:
      {
        letters : ["x", "y", "z"],
        required: true,
      },

    normal:
      {
        letters: ["X", "Y", "Z"],
      },

    color:
      {
        letters: ["r", "g", "b"],
      },

    intensity:
      {
        letters: ["i"],
      },
  };

/**
 * Set which contains fields (letters) that are allowed to be present in the
 * column format. It's a combination of all point attributes' letters, plus "s"
 * letter (for skipping a column).
 */
export const allowedFieldsInColumnFormatSet = new Set<string> (
  Object.values (pointAttributesDefinitions).reduce ((acc: string[], val: PointAttributeDefinition) =>
  {
    return [...acc, ...val.letters];
  }, ["s"])
);
