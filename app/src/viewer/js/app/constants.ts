// Note that the base (i.e. root) directory from which paths from this file
// are resolved is the directory in which the output HTML file is located, not the
// directory where THIS file is located or where file importing the path
// variable is located.

////////////////////////////////////////////////////////////////////////////////

import {__APP_INFO__} from "../../../globals";

const POINT_CLOUD_PATH_DEFAULT_PRODUCTION = "pointcloud/";

const POINT_CLOUD_PATH_DEFAULT_DEV = "../../examples/bin/piskovna/";

export const POINT_CLOUD_PATH_DEFAULT =
  __APP_INFO__.isProductionBuild ? POINT_CLOUD_PATH_DEFAULT_PRODUCTION : POINT_CLOUD_PATH_DEFAULT_DEV;

/**
 * Name of the file which holds serialized state of the model.
 */
export const SERIALIZED_STATE_FILENAME = "state.json";

/**
 * @see LazPerfModule#setPrintInfo
 */
export const ALLOW_LAZ_PERF_PRINTING_OF_INFO = false;
