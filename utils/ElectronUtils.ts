/**
 * Contains various utility functions related to Electron desktop applications.
 */

////////////////////////////////////////////////////////////////////////////////

import path from "path";
import {exec} from "child_process";
import {CompilationModes} from "./types";
import argparse from "argparse";
import {DotconverterCompilationTarget} from "../tools/dotconverter/utils/types";

// important to do it like this
declare var process;

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a minimalist package.json for the packaged Electron app. We don't
 * want to include the regular package.json of the application, since it
 * contains stuff not relevant for runtime of the packaged app.
 *
 * @param appPackageJson    "full" (regular) package.json of the application, with all the dependencies, npm scripts definitions and such; some properties (like name, main entry, version etc.) will be copied from it
 */
export function createPackageJsonForElectronApp (appPackageJson: any)
{
  return {
    "name"       : appPackageJson.name,
    "version"    : appPackageJson.version,
    "description": appPackageJson.description,

    // extremely important
    "main": appPackageJson.main,

    // this is not strictly necessary, but may be useful, so why not
    "scripts": {
      "start": "electron ."
    },

    "keywords"       : [...appPackageJson.keywords],
    "author"         : appPackageJson.author,
    "license"        : appPackageJson.license,
    "devDependencies": {},
    "dependencies"   : {}
  };
}

/**
 * Checks whether an Electron application was executed via exe file.
 *
 * For electron instances of unpackaged apps, it will always return FALSE, since
 * unpackaged app doesn't/cannot have EXE file and thus it must have been executed
 * via cmd by using electron command.
 *
 * For electron instances of packaged app, it will always return TRUE, since
 * packaged app is... well, is packaged, so it has EXE file and must be run via
 * EXE file, it cannot be run via cmd by using electron command (well, theoretically
 * it can - if we don't use ASAR during packaging, the app is buried in the
 * produced directory in its "unpackaged" form so it's possible to launch it
 * via cmd and electron command, but we don't do that).
 *
 * If you just want to know whether you're running packaged application or not,
 * you can just use check against application info object that we inject
 * into compiled applications by Webpack, i.e. against
 * ConverterAppInfo.isPackagedElectronApp (more precisely, __CONVERTER_APP_INFO__
 * for converter app) or AppInfo (for 3D viewer app). See the documentation at
 * ConverterAppInfo.isPackagedElectronApp for more information.
 *
 * @see   ConverterAppInfo.isPackagedElectronApp
 * @param electron  SHOULD BE an electron instance of packaged application
 */
export function isRunningElectronAppViaExe (electron)
{
  // console.log("electron: ", electron);
  // console.log("electron.app: ", electron.app);
  // console.log("electron.remote.app: ", electron.remote.app);

  // The check is simple - when the app is packaged, the electron will consider
  // itself as in production mode. When the app is unpacked, the electron will
  // consider itself as in development mode. So all we have to do is to find out
  // the current mode of the Electron app.

  // (the following 4 lines were copied from electron-is-dev package)
  const app = electron.app || electron.remote.app;
  const isEnvSet = 'ELECTRON_IS_DEV' in process.env;
  const getFromEnv = parseInt(process.env.ELECTRON_IS_DEV, 10) === 1;
  const isDev = isEnvSet ? getFromEnv : !app.isPackaged;

  // running unpackaged app, i.e. via command line
  if (isDev)
  {
    return false;
  }
  // running packaged app, i.e. via exe file
  else
  {
    return true;
  }
}

/**
 * Retrieves path to the extra resources that are bundled along the Electron
 * desktop application. Works for all combinations of development/production,
 * unpackaged/packaged application types.
 *
 * Note that the first argument is an electron instance: this may be weird, yes.
 * It's because file with this function (i.e. electron utils file) is placed in
 * the whole Dotviewer project root, however, we don't have (and don't want) to
 * install electron into node_modules of Dotviewer project root. So, the
 * solution is that we pass electron instance from the calling site to this
 * function, i.e. like this:
 *
 * (some file e.g. in Dotconverter Electron desktop app directories):
 * import electron from "electron"
 * ...
 * getElectronExtraResourcesPath (electron, "directoryWithExtraResources");
 *
 * IMPORTANT:
 * We assume that when we compile the app so that's in unpackaged, the extra
 * resources directory is copied manually into the directory with compiled
 * unpackaged app!
 *
 * @param electron                    instance of electron
 * @param extraResourceDirectoryName  name of the directory with extra resources
 */
export function getElectronExtraResourcesPath (electron, extraResourceDirectoryName: string)
{
  if (isRunningElectronAppViaExe (electron))
  {
    return path.join (process.resourcesPath, extraResourceDirectoryName);
  }
  else
  {
    // this is important: when we call the function from renderer process of
    // Electron, electron.app isn't defined - we have to look
    // into electron.remote.app
    const app = electron.app || electron.remote.app;

    // process.resourcesPath points to node_modules, e.g. it's something
    // like C:\projects\web\job\dotviewer\application\browser\desktop\dotconverter\node_modules\electron\dist\resources
    // That's not very helpful. So, we cannot use process.resourcesPath - but we
    // don't need it, since we know that when we compile unpackaged build,
    // we copy the extra resources manually (in our webpack script) into
    // the same directory as the Electron app. So we just retrieve the path to
    // the electron path and append extra resource directory name to it.
    return path.join (app.getAppPath(), extraResourceDirectoryName);
  }
}

export function getElectronAppPath (electron): string
{
  const app = electron.app || electron.remote.app;

  return app.getAppPath();

  // if (isRunningElectronAppViaExe (electron))
  // {
  //   // FIXME seems like this is wrong and we should use app.getAppPath() ???
  //   return path.dirname (app.getAppPath());
  // }
  // else
  // {
  //   return app.getAppPath();
  // }
}

// Results of app.getAppPath() and process.resourcesPath when called from
// Electron app - don't delete this, may be useful:

// app.getAppPath():
// build, unpackaged (cmd execution), no asar: C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\build\unpackaged
// build, unpackaged (cmd execution), asar:    C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\build\unpackaged
// build, packaged (desktop app), no asar:     C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\build\packaged\dotconverter-win32-x64\resources\app
// build, packaged (desktop app), asar:        C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\build\packaged\dotconverter-win32-x64\resources\app.asar
// dist, unpackaged (cmd execution), no asar:  C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\dist\unpackaged
// dist, unpackaged (cmd execution), asar:     C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\dist\unpackaged
// dist, packaged (desktop app), no asar:      C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\dist\packaged\dotconverter-win32-x64\resources\app
// dist, packaged (desktop app), asar:         C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\dist\packaged\dotconverter-win32-x64\resources\app.asar

// process.resourcesPath:
// [xx] build, unpackaged (cmd execution), no asar: C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\node_modules\electron\dist\resources
// [xx] build, unpackaged (cmd execution), asar:    C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\node_modules\electron\dist\resources
// [OK] build, packaged (desktop app), no asar:     C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\build\packaged\dotconverter-win32-x64\resources
// [OK] build, packaged (desktop app), asar:        C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\build\packaged\dotconverter-win32-x64\resources
// [xx] dist, unpackaged (cmd execution), no asar:  C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\node_modules\electron\dist\resources
// [xx] dist, unpackaged (cmd execution), asar:     C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\node_modules\electron\dist\resources
// [OK] dist, packaged (desktop app), no asar:      C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\dist\packaged\dotconverter-win32-x64\resources
// [OK] dist, packaged (desktop app), asar:         C:\projects\web\job\dotviewer\application\browser\tools\dotconverter\dist\packaged\dotconverter-win32-x64\resources

////////////////////////////////////////////////////////////////////////////////
// ELECTRON APP LAUNCH
////////////////////////////////////////////////////////////////////////////////

/**
 * Possible "application types". The application may be either unpackaged, or
 * packaged (packaged application = unpackaged application that was packaged
 * e.g. by electron-packager).
 */
type DesktopApplicationType = "unpackaged" | "packaged";

const DEFAULT_MODE: CompilationModes = "development";
const DEFAULT_APP_TYPE: DesktopApplicationType = "unpackaged";

/**
 * Launches Electron desktop application.
 *
 * This function is never called on its own, its always called from some
 * "start app script" node.js script which passes the appropriate options
 * into it, along with the command line arguments (--mode, --type etc.,
 * see the code).
 */
export function startElectronApplication (
  {
    buildDestinationDirectories,
    outputDirectoriesForDesktopAppTypes,
  }:
    {
      /**
       * Names of directories into which the application is built. Usually
       * something like:
       *
       * {
       *   development: "build/",
       *   production: "dist/",
       * }
       */
      buildDestinationDirectories: {[mode in CompilationModes]: string},

      /**
       * Names of directories into which the packaged are unpackaged application
       * is built. Usually something like:
       *
       * {
       *   unpackaged: "desktop_unpackaged/",
       *   packaged: "desktop_packaged/",
       * }
       */
      outputDirectoriesForDesktopAppTypes: {[appType in DesktopApplicationType]: string},
    })
{
  /////////////////////////////////////////////////////////
  // ARGUMENTS RETRIEVAL
  /////////////////////////////////////////////////////////

  const ArgumentParser = argparse.ArgumentParser;

  const parser = new ArgumentParser ({
    version: "1.0.0",
    addHelp: true,
    description: "Start electron app script"
  });
  
  parser.addArgument(
    [ "-m", "--mode" ],
    {
      defaultValue: DEFAULT_MODE,
      help: "Specifies which kind of application built you want to start ('development' or 'production').",
    }
  );
  
  parser.addArgument(
    [ "-t", "--type" ],
    {
      defaultValue: DEFAULT_APP_TYPE,
      help: "Specifies which type of application built you want to start ('unpackaged' or 'packaged').",
    }
  );
  
  parser.addArgument(
    [ "-e", "--exe" ],
    {
      help: "Specifies path to the exe file of packaged application built. Applicable only when --type is 'packaged', otherwise ignored.",
    }
  );
  
  const args = parser.parseArgs();

  console.dir(args);

  // mode argument (development vs production)
  // (corresponds to webpack "mode" used for compiling the app)
  const mode: CompilationModes = args.mode as CompilationModes;

  // application type argument (unpackaged vs packaged)
  // (note: Be aware that when we execute the unpackaged Electron app, the Electron app
  // itself will be considered as in "development" mode. When we execute packaged
  // Electron app, it be considered as in "production" mode. In other words:
  // the mode inside Electron app doesn't correspond to the mode here in this
  // script.)
  const appType: DesktopApplicationType = args.type as DesktopApplicationType;

  // path to packaged application executable argument
  const pathToAppExecutable: string = args.exe;

  ///////////////////////////////////////
  // SAFETY CHECKS
  ///////////////////////////////////////

  if ((mode !== "development") && (mode !== "production"))
  {
    throw new Error(`Cannot execute the Electron app - wrong "mode" argument (was '${mode}', expected 'development' or 'production')`);
  }

  if ((appType !== "unpackaged") && (appType !== "packaged"))
  {
    throw new Error(`Cannot execute the Electron app - wrong "application type" argument (was '${appType}', expected 'unpackaged' or 'packaged')`);
  }

  if (appType === "packaged")
  {
    // it's vital that path to the application executable is specified, so if
    // it isn't available, we have to terminate the script
    if (!pathToAppExecutable)
    {
      throw new Error (`"Path to application executable" argument wasn't specified, cannot start the packaged app. You should pass path like 'dotconverter-win32-x64/dotconverter.exe' (the 'dotconverter-win32-x64' directory in this example shall be located in the '${mode}/${appType}/ directory').`);
    }
  }

  /////////////////////////////////////////////////////////
  // LAUNCH APP
  /////////////////////////////////////////////////////////

  let pathToElectronApp: string;

  if (appType === "unpackaged")
  {
    pathToElectronApp = path.join (process.cwd(), buildDestinationDirectories[mode], outputDirectoriesForDesktopAppTypes[appType]);

    // for unpackaged desktop app, we need to change cwd to the directory where
    // the app is in order for paths to function correctly in the app
    process.chdir (pathToElectronApp);
  }
  else
  {
    pathToElectronApp = path.join (process.cwd(), buildDestinationDirectories[mode], outputDirectoriesForDesktopAppTypes[appType], pathToAppExecutable);

    // (no need to change cwd for unpackaged app, since it's EXE)
  }

  let execCommand: string;
  if (appType === "unpackaged")
  {
    // if app is unpackaged, we have to use electron to launch it from
    // the app directory
    execCommand = `electron ${pathToElectronApp}`;
  }
  else
  {
    // app is packaged, the command will just execute the exe
    execCommand = `${pathToElectronApp}`;
  }

  console.log(`Executing Electron app (mode: '${mode}', application type: '${appType}') from '${path.resolve(pathToElectronApp)}'.\n`);

  exec (execCommand, (error, stdout, stderr) =>
  {
    if (error)
    {
      console.error(`The Electron application at '${path.resolve(pathToElectronApp)}' couldn't have been executed. Possible causes: `);
      console.error(` - you don't have electron npm package installed globally`);
      console.error(` - app was compiled wrongly`);
      console.error(` - app doesn't exist: you actually zipped the app, so the exe doesn't exists (it's inside the zip)`);
      console.error(` - app doesn't exist: you forgot to build the app (maybe you have built for development, but specified to run production build or vice-versa)`);
      console.error(` - app doesn't exist: you have built a production version via deploy command and thus packaged app is (usually) zipped, so exe file cannot be executed`);
      console.error(` - app doesn't exist: you changed folder (path) into where the (${appType}) compiled app is written and haven't updated this path in this script (script that launches the app)`);

      console.error(`\nDetailed error info: ${error}`);

      process.exit(1);
    }
  });
}
