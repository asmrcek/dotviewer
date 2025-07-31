/**
 * Name of the JSON file with layer info inside CAD archive file. This name is
 * also used in Dotconvert Revit add-in. If you change it, you need to change
 * it both here and in the add-in code!
 */
export const LAYER_INFO_IN_CAD_ARCHIVE_FILENAME = "layer_info.json";

/**
 * File format (extension) of the CAD archive file that is obtained by exporting
 * from Revit using our Dotconverter Revit add-in.
 */
export const CAD_ARCHIVE_EXTENSION = "zip";

/**
 * The name of the directory in the CAD archive which is placed in the root and
 * contains CAD data exported from Dotconverter Revit add-in.
 *
 * The existence of this directory can be used as a validity check whether the
 * CAD archive file really is a CAD archive. The check isn't bulletproof of
 * course since anybody can easily create an archive with this folder,
 * but whatever, for our purposes it's sufficient.
 */
export const CAD_EXPORT_DATA_DIRECTORY_IN_CAD_ARCHIVE = "cad_export_data";

/**
 * The filepath to the LAYER_INFO_IN_CAD_ARCHIVE_FILENAME inside the CAD archive,
 * as seen from the zip root. Used for validation of CAD archive file, i.e. if
 * the file is found in the CAD archive at this path, we may quite safely assume
 * that the CAD archive is really a CAD archive and not just some regular archive.
 */
export const LAYER_INFO_FILE_IN_CAD_ARCHIVE_PATH = `${CAD_EXPORT_DATA_DIRECTORY_IN_CAD_ARCHIVE}/${LAYER_INFO_IN_CAD_ARCHIVE_FILENAME}`;
