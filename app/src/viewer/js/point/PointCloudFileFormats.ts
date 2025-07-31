import {
  BinaryFormatPointAttributeNames,
  PointAttributeNames
} from "./PointAttributesDefinitions";

////////////////////////////////////////////////////////////////////////////////

/**
 * Supported point attribute definition for binary file format of point cloud.
 *
 * Note that we take care that these string enums correspond to point attributes
 * defined in our application (in PointAttributesDefinitions.ts). In other words,
 * if "POSITION_CARTESIAN" is among the point attributes in PointCloudManifestFile,
 * it will "map" into POSITION_CARTESIAN object in PointAttributesDefinitions.ts.
 *
 * May appear in PointCloudManifestFile in .pointAttributes.
 *
 * @see PointCloudManifestFile.pointAttributes
 */
export type BinaryFormatInputPointAttributeNames = BinaryFormatPointAttributeNames;

/**
 * Point attribute name indicating that the point cloud is in LAS format.
 * May appear in PointCloudManifestFile in .pointAttributes.
 *
 * @see PointCloudManifestFile.pointAttributes
 */
export type LasFormatInputPointAttributeName = "LAS";

/**
 * Point attribute name indicating that the point cloud is in LAZ format.
 * May appear in PointCloudManifestFile in .pointAttributes.
 *
 * @see PointCloudManifestFile.pointAttributes
 */
export type LazFormatInputPointAttributeName = "LAZ";

// (probably won't be used?)
// export type LaszFormatPointAttributeNames =
//   "POSITION_CARTESIAN" |
//   "INTENSITY" |
//   "RETURN_NUMBER" |
//   "NUMBER_OF_RETURNS" |
//   "SCAN_DIRECTION_FLAG" |
//   "EDGE_OF_FLIGHT_LINE" |
//   "CLASSIFICATION" |
//   "SCAN_ANGLE_RANK" |
//   "USER_DATA" |
//   "POINT_SOURCE_ID" |
//   "COLOR_LASZ";

/**
 * List of file format names (identificators) supported by our application.
 * Used for constraining PointCloudFileFormat type.
 */
export type SupportedFileFormatNames =
  "BIN" |
  LasFormatInputPointAttributeName |
  LazFormatInputPointAttributeName;

/**
 * Enum representing LAS/LAZ classification classes.
 *
 * Note: Corresponds to LAS/LAZ Point Data Record Format 0-5.
 */
export enum ClassificationClasses
  {
    CREATED_NEVER_CLASSIFIED = 0,
    UNCLASSIFIED = 1,
    GROUND = 2,
    LOW_VEGETATION = 3,
    MEDIUM_VEGETATION = 4,
    HIGH_VEGETATION = 5,
    BUILDING = 6,
    LOW_POINT_NOISE = 7,
    MODEL_KEY_POINT_MASS_POINT = 8,
    WATER = 9,
    OVERLAP_POINTS = 12,
  }

/**
 * Mapping between LAS/LAZ classification class values to their names.
 */
export const ClassificationClassesNames: {[classificationClass in ClassificationClasses]: string} =
  {
    [ClassificationClasses.CREATED_NEVER_CLASSIFIED]: "created (never classified)",
    [ClassificationClasses.UNCLASSIFIED]: "unclassified",
    [ClassificationClasses.GROUND]: "ground",
    [ClassificationClasses.LOW_VEGETATION]: "low vegetation",
    [ClassificationClasses.MEDIUM_VEGETATION]: "medium vegetation",
    [ClassificationClasses.HIGH_VEGETATION]: "high vegetation",
    [ClassificationClasses.BUILDING]: "building",
    [ClassificationClasses.LOW_POINT_NOISE]: "low point noise",
    [ClassificationClasses.MODEL_KEY_POINT_MASS_POINT]: "mass point",
    [ClassificationClasses.WATER]: "water",
    [ClassificationClasses.OVERLAP_POINTS]: "overlap points",
  };

// TODO probably move later somewhere else
/**
 * Retrieves name of the classification class for the given classification class
 * value.
 *
 * @returns classification class name as defined in LAS/LAZ standard
 */
export function getClassificationClassName (classificationClass: number)
{
  const namedClassificationClass: string = ClassificationClassesNames[classificationClass];

  if (!namedClassificationClass)
  {
    // classification classes 10, 11 and 13+
    return "Reserved for ASPRS Definition";
  }

  return namedClassificationClass;
}

////////////////////////////////////////////////////////////////////
// DEFINITION
////////////////////////////////////////////////////////////////////

/**
 * Specifies supported point cloud file format.
 */
export type PointCloudFileFormat =
  {
    /**
     * Name of the variable (key) under which is the file format defined
     * in the PointCloudFileFormats.
     */
    formatName: SupportedFileFormatNames,

    /**
     * Extension of the file format, with a dot, e.g. ".las".
     */
    extension: string,

    /**
     * Specifies format of point attributes of the file format.
     */
    attributesFormat?: PointCloudAttributesFormat,
  };

/**
 * Holds dictionary of possible (point) attributes formats for
 * the corresponding file format (e.g. LAS file format has
 * like 3 attribute formats). It also contains .defaultAttributesFormat
 * field that tells us which format to use as default (when we encounter
 * point cloud in a corresponding file format).
 */
export type PointCloudAttributesFormat =
  {
    /**
     * Possible point attributes formats (e.g. LAS file format has
     * like 3 attribute formats), i.e. list of names of point attributes that
     * appear in files in corresponding file format.
     */
    [formatVersion: number]: PointAttributeNames[],

    /**
     * Which format (i.e. which formatVersion) to use as the default
     * (when we encounter point cloud in a corresponding file format).
     */
    defaultAttributesFormat: number,
  };

/**
 * Specification of supported file formats (of point cloud model) in our app.
 */
const PointCloudFileFormats: {[formatName in SupportedFileFormatNames]: PointCloudFileFormat} =
  {
    // Note: Watch out, names MUST be consistent with what Converter program writes
    // into the cloud info file (PointCloudManifestFile) as format (into .pointAttributes)

    // Side note from potree docs: Coordinates are stored as integers, rather than floats.

    BIN:
      {
        formatName: "BIN",
        extension : ".bin",

        // no implicit format for binary file, it can have many variations
        // (it's defined in PointCloudManifestFile as an array in .pointAttributes)
      },

    LAS:
      {
        formatName      : "LAS",
        extension       : ".las",
        attributesFormat:
          {
            defaultAttributesFormat: 2,

            /////////////////
            // LAS FORMATS
            /////////////////

            // see: http://www.asprs.org/wp-content/uploads/2010/12/asprs_las_format_v12.pdf, slide 10/13
            // IMPORTANT: It's vital that attributes are in the same order as
            // in the specification of LAS/LAZ!
            2:
              [
                // is split into X, Y, Z in specification, but that's ok
                "POSITION_CARTESIAN_LASZ",
                "INTENSITY_LASZ",

                "RETURN_NUMBER",
                "NUMBER_OF_RETURNS",
                "SCAN_DIRECTION_FLAG",
                "EDGE_OF_FLIGHT_LINE",

                "CLASSIFICATION",
                "SCAN_ANGLE_RANK",
                "USER_DATA",
                "POINT_SOURCE_ID",

                // is split into R, G, B in specification, but that's ok
                "COLOR_LASZ",
              ],

            // TODO in the future, there can be another records for point data record formats 0, 1, 3 etc.
          },
      },

    LAZ:
      {
        formatName: "LAZ",
        extension : ".laz",

        // .attributesFormat will be initialized below, and it will be
        // same as for LAS
      },
  };

////////////////////////////////////////////////////////////////////
// POST-INIT
////////////////////////////////////////////////////////////////////

// LAZ is same as LAS, so copy LAS stuff
PointCloudFileFormats.LAZ.attributesFormat = PointCloudFileFormats.LAS.attributesFormat;

////////////////////////////////////////////////////////////////////////////////

export {PointCloudFileFormats};
