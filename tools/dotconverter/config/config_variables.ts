/**
 * This file contains various important constants for Webpack compilation and
 * Electron packaging.
 */

////////////////////////////////////////////////////////////////////////////////

import {CompilationModes} from "../../../utils/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Filename of the HTML that is output of the webpack compilation (build)
 * of the Dotconverter (do not confuse this with packaging!).
 */
export const DOTCONVERTER_OUTPUT_HTML_FILENAME = "dotconverter.html";

/**
 * Name of output folders for webpack compilation script, for development
 * and production mode.
 */
export const DESTINATION_DIR: {[mode in CompilationModes]: string} =
  {
    development: "build/",
    production : "dist/",
  };

// /**
//  * Output directory (inside DESTINATION_DIR) for compiled, unpackaged app.
//  */
// export const OUTPUT_DIR_ELECTRON_COMPILATION = "desktop_unpackaged/";
//
// /**
//  * Output directory (inside DESTINATION_DIR) for compiled, packaged app.
//  */
// export const OUTPUT_DIR_ELECTRON_PACKAGING = "desktop_packaged/";
//
// /**
//  * Output directory (inside DESTINATION_DIR) for compiled, unpackaged webdev app.
//  */
// export const OUTPUT_DIR_ELECTRON_WEBDEV_COMPILATION = "webdev_unpackaged/";
//
// /**
//  * Output directory (inside DESTINATION_DIR) for compiled, packaged webdev app.
//  */
// export const OUTPUT_DIR_ELECTRON_WEBDEV_PACKAGING = "webdev_packaged/";

/**
 * Path to extra resources (sometimes called "static assets") that can
 * be included along the packaged application. These resources include
 * e.g. point cloud converter C++ program.
 *
 * Whether the extra resources are included is controlled by
 * the corresponding env variable, see DotconverterEnvArguments.
 *
 * The root of the path is the directory where webpack config file is, i.e.
 * the root of the whole Dotconverter directory.
 *
 * @see DotconverterEnvArguments.includeExtraResources
 */
export const CONVERTER_EXTRA_RESOURCE_DIR_NAME = "extra_resource";

// FIXME delete and just use ELECTRON_EXTRA_RESOURCE_DIR_NAME?
export const CONVERTER_EXTRA_RESOURCE_DIR = `./${CONVERTER_EXTRA_RESOURCE_DIR_NAME}/`;

/**
 * Name of the temporary folder in system path that may be created during
 * the compilation or runtime of Dotconverter.
 */
export const CONVERTER_TEMPORARY_FOLDER_IN_SYSTEM_PATH = "dotconverter/";
