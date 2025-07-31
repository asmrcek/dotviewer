/**
 * Node.js script that launches Electron application (Dotconverter Electron
 * application in this case).
 *
 * It's necessary to pass a few arguments that specify which application shall
 * be launched (whether to launch development or production build, whether to
 * launch unpackaged or packaged version, etc.).
 *
 * Usage:
 *
 * We'll show the usage on an example of Dotconverter desktop app.
 *
 * (IMPORTANT: it's assumed that this script is executed from the root directory
 * of the application we wish to run! i.e. from the directory where the
 * webpack config and package.json for that application is)
 *
 * ts-node utils/start_app_build --mode development --type packaged --exe dotconverter-win32-x64/dotconverter.exe
 * ts-node utils/start_app_build --mode production
 *
 * The first one will run packaged development build via exe file located at
 * the DESTINATION_DIR/OUTPUT_DIR_PACKAGING/dotconverter-win32-x64/dotconverter.exe,
 * the second one will run unpackaged production build (located
 * at DESTINATION_DIR/OUTPUT_DIR_COMPILATION/). Needless to say, the desired b
 * uild must exist (so you have to compile the app before launching this script),
 * otherwise you cannot run the app, obviously.
 *
 * To see all available options, see the code of .startElectronApplication() or
 * invoke this script with -h or --help argument:
 *
 * ts-node utils/start_app_build --help
 *
 * Notes:
 * - since this script is written in TypeScript rather than plain JavaScript,
 *   we have to use "ts-node" to execute it instead of "node".
 * - the "ts-node" command will work only if ts-node is installed globally; you
 *   don't need to install ts-node globally at all, but you need to have it at
 *   least locally. To invoke it locally, replace "ts-node" with something like
 *   "node_modules\ts-node\dist\bin.js", i.e. with the path to the local ts-node
 *   script. Anyway, you don't need to care about this at all, since this
 *   function is usually called via
 */

////////////////////////////////////////////////////////////////////////////////

import {startElectronApplication} from "../../../utils/ElectronUtils";
import {DEV_WEBPACK_BUILD_OPTIONS_FILE_PATH_IN_PROJECT_ROOT} from "../../../utils/constants";
import {DotconverterBuildOptions} from "./types";
import path from "path";

////////////////////////////////////////////////////////////////////////////////
// IMPORTING BUILD OPTIONS
////////////////////////////////////////////////////////////////////////////////

// Our webpack config (compilation) script serializes used build options and
// saves them to the disk. We read this file to find out where the compiled
// apps are located.

const pathToBuildOptionsFile = path.join (process.cwd(), DEV_WEBPACK_BUILD_OPTIONS_FILE_PATH_IN_PROJECT_ROOT);
let buildOptionsFile: DotconverterBuildOptions;

try
{
  buildOptionsFile = require (pathToBuildOptionsFile);
}
catch (err)
{
  throw new Error(`Cannot start the app - file with serialized build options cannot be opened from location '${path.resolve (pathToBuildOptionsFile)}'. Because of this, the script doesn't know where to look for the compiled app. Maybe you actually forgot to compile the application? Try to re/compile it and try again. Detailed error info: '${err}'`);
}

////////////////////////////////////////////////////////////////////////////////

// call the function for starting the Electron app with specific options
// for Dotconverter
startElectronApplication ({
  buildDestinationDirectories        : buildOptionsFile.destinationDir,

  // TODO what about webdev app?
  outputDirectoriesForDesktopAppTypes: buildOptionsFile.electronTargetBuildOpts.outputDir,
});
