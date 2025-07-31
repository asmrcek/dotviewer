/**
 * This file contains various important constants for Webpack compilation, and
 * also for initializing the app with the correct options.
 */

////////////////////////////////////////////////////////////////////////////////

import {
  CompilationModes, DotviewerInitConfig,
} from "../utils/types";

////////////////////////////////////////////////////////////////////////////////

export const DEV_WEBPACK_BUILD_OPTIONS_FILE_PATH_IN_PROJECT_ROOT = "./_webpack_build-options_readonly.json";

export const dotviewerConfigToUseName: ConfigNames = "standard";

/**
 * Returns filename of the HTML that is output of the webpack compilation.
 */
export function getOutputHtmlFilename (configName: string)
{
  return dotviewerInitConfigs[configName].buildOptions.outputHtmlFilename;
}

/**
 * Name of output folders for webpack compilation script, for development
 * and production mode.
 */
export const getDestinationDir: {[mode in CompilationModes]: ((configName: ConfigNames) => string)} =
{
  development: (configName) => `build/${dotviewerInitConfigs[configName].buildOptions.outputSubdirectory}`,
  production : (configName) => `dist/${dotviewerInitConfigs[configName].buildOptions.outputSubdirectory}`,
};

////////////////////////////////////////

/**
 * Available config names (settings for particular projects).
 */
export type ConfigNames =
  "standard" |
  "dummy"
;

////////////////////////////////////////////////////////////////////////////////

/**
 * Objects describing app settings for particular projects.
 */
export const dotviewerInitConfigs: {[configName in ConfigNames]?: DotviewerInitConfig} =
  {
    "standard":
      {
        buildOptions:
          {
            outputHtmlTitle: "Dotviewer",

            outputHtmlFilename: "dotviewer.html",
            outputSubdirectory: "dotviewer_standard",
          },
      },
  };
