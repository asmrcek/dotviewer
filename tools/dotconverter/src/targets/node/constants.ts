import {CONVERTER_EXTRA_RESOURCE_DIR_NAME} from "../../../config/config_variables";
import path from "path";
import {
  EXAMPLE_CAD_DXF_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR,
  EXAMPLE_CAD_FBX_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR,
  EXAMPLE_POINTCLOUD_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR,
  POINTCLOUD_CONVERTER_PROGRAM_PATH_AT_EXTRA_RESOURCE_DIR
} from "../../converter/constants";

////////////////////////////////////////////////////////////////////////////////

// location of extra resource directory (as "seen" from node.js app root) - well,
// the extra resource dir is at the root itself
const EXTRA_RESOURCE_AT_NODEJS_APP = path.join ("./", CONVERTER_EXTRA_RESOURCE_DIR_NAME);

export const POINTCLOUD_CONVERTER_PROGRAM_PATH__NODEJS_APP = path.join (EXTRA_RESOURCE_AT_NODEJS_APP, POINTCLOUD_CONVERTER_PROGRAM_PATH_AT_EXTRA_RESOURCE_DIR);
export const EXAMPLE_POINTCLOUD_TO_CONVERT_PATH__NODEJS_APP = path.join (EXTRA_RESOURCE_AT_NODEJS_APP, EXAMPLE_POINTCLOUD_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR);
export const EXAMPLE_CAD_DXF_TO_CONVERT_PATH__NODEJS_APP = path.join (EXTRA_RESOURCE_AT_NODEJS_APP, EXAMPLE_CAD_DXF_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR);
export const EXAMPLE_CAD_FBX_TO_CONVERT_PATH__NODEJS_APP = path.join (EXTRA_RESOURCE_AT_NODEJS_APP, EXAMPLE_CAD_FBX_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR);

/**
 * [DEV] An example of a shell command for invocation of conversion of the
 * example point cloud. It's not used whatsoever, but may be useful for
 * development/debugging (mainly problems with weird/incorrect point cloud
 * conversions), since launching C++ converter program via cmd is faster than
 * specifying all the stuff for our app.
 */
const _DEV_EXAMPLE_SHELL_COMMAND_FOR_CONVERTING_POINTCLOUD = "extra_resource/pointcloud_converter_program/windows_x64/PotreeConverter.exe extra_resource/examples_to_convert/pointclouds/podelusy_teren_dotviewer.txt -o test_model_podelusy_and_regions/pointcloud/ -f xyzXYZ -a NORMAL --output-format BINARY --overwrite";
