////////////////////////////////////////////////////////////////////////////////

// Specification of possible point cloud file formats and their
// point attributes.

////////////////////////////////////////////////////////////////////
// DEFINITION
////////////////////////////////////////////////////////////////////

/**
 * @typedef   {Object}                      PointCloudFileFormat
 * @property  {string}                      _enumName
 * @property  {string}                      extension          extension of the file format, with a dot, e.g. ".las"
 * @property  {PointCloudAttributesFormat}  attributesFormat   specifies format of point attributes of the file format
 */

/**
 * Object that holds dictionary of possible (point) attributes formats for
 * the corresponding file format (e.g. LAS file format has
 * like 3 attribute formats). It also contains .defaultAttributesFormat
 * field that tells us which format to use as default (when we encounter
 * point cloud in a corresponding file format).
 *
 * @typedef {Object.<number|string,*[]>} PointCloudAttributesFormat
 */

/**
 * @type {Object.<string,PointCloudFileFormat>}
 */
const PointCloudFileFormats =
  {
    // Note: Watch out, names MUST be consistent with what Converter program writes
    // into the cloud info file as format

    BIN:
      {
        extension: ".bin",
        // no implicit format for binary file, it can have many variations
        // (it's defined in cloud info file)
      },

    LAS:
      {
        extension: ".las",
        attributesFormat:
          {
            // will be set dynamically a while later
            defaultAttributesFormat: null,

            /////////////////
            // LAS FORMATS
            /////////////////

            // http://www.asprs.org/wp-content/uploads/2010/12/asprs_las_format_v12.pdf, slide 10/13
            2:
              [
                "POSITION_CARTESIAN",
                "INTENSITY",
                //"RETURNS_AND_SCAN_AND_FLIGHT",
                "RETURN_NUMBER",
                "NUMBER_OF_RETURNS",
                "SCAN_DIRECTION_FLAG",
                "EDGE_OF_FLIGHT_LINE",

                "CLASSIFICATION",
                "SCAN_ANGLE_RANK",
                "USER_DATA",
                "POINT_SOURCE_ID",
                "COLOR_LASZ",
              ],

            // TODO in the future, there can be another records for point data record formats 0, 1, 3 etc.
          }
      },

    LAZ:
      {
        extension: ".laz",

        // the rest will be filled a while later, and will be same as for LAS
      },
  };

////////////////////////////////////////////////////////////////////
// POST-INIT
////////////////////////////////////////////////////////////////////

// Setting default version for formats
PointCloudFileFormats.LAS.attributesFormat.defaultAttributesFormat = PointCloudFileFormats.LAS.attributesFormat[2];

// LAZ is same as LAS, so copy LAS stuff
PointCloudFileFormats.LAZ.attributesFormat = PointCloudFileFormats.LAS.attributesFormat;

for (let fileFormatName of Object.keys (PointCloudFileFormats))
{
  PointCloudFileFormats[fileFormatName]._enumName = fileFormatName;
}

////////////////////////////////////////////////////////////////////////////////

export {PointCloudFileFormats};
