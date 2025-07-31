// TODO delete the file

import {
  EXAMPLE_CAD_DXF_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR,
  EXAMPLE_CAD_FBX_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR,
} from "../../converter/constants";
import {CONVERTER_EXTRA_RESOURCE_DIR_NAME} from "../../../config/config_variables";
import path from "path";

////////////////////////////////////////////////////////////////////////////////

const EXTRA_RESOURCE_AT_WEBDEV_APP = path.join ("./", CONVERTER_EXTRA_RESOURCE_DIR_NAME);

export const EXAMPLE_CAD_DXF_TO_CONVERT_PATH__WEBDEV_APP = path.join (EXTRA_RESOURCE_AT_WEBDEV_APP, EXAMPLE_CAD_DXF_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR);
export const EXAMPLE_CAD_FBX_TO_CONVERT_PATH__WEBDEV_APP = path.join (EXTRA_RESOURCE_AT_WEBDEV_APP, EXAMPLE_CAD_FBX_TO_CONVERT_PATH_AT_EXTRA_RESOURCE_DIR);
