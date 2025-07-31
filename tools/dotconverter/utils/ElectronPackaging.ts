/**
 * Script that exposes a single function which takes care of packaging an
 * application into Electron desktop app. Some other tasks are
 * performed as well, e.g. generation of icon for the desktop app executable.
 */

////////////////////////////////////////////////////////////////////////////////

import packager from 'electron-packager';
import icongen from 'icon-gen';
import util from 'util';
import path from 'path';
import webpack from "webpack";

// FIXME we can delete this and use fse instead?
import _rimraf from 'rimraf';
const rimraf = util.promisify (_rimraf);

import fse from 'fs-extra';

import {
  ensureTmpDirectory,
  webpackPluginFiredOnDoneHookFactory,
  zipDirectory,
} from "../../../utils/WebpackUtils";
import {IconForElectronAppOptions, PackageJson} from "../../../utils/types";
import {createPackageJsonForElectronApp} from "../../../utils/ElectronUtils";
import {CONVERTER_TEMPORARY_FOLDER_IN_SYSTEM_PATH} from "../config/config_variables";
import {DotconverterEnvArguments, ElectronPackagingOpts} from "./types";

////////////////////////////////////////////////////////////////////////////////
// WEBPACK PLUGIN
////////////////////////////////////////////////////////////////////////////////

/**
 * Factory method for creating instances of a webpack plugin that takes care
 * of bootstrapping (creating) and optionally also packaging an electron app.
 * Be aware that you NEED to use this plugin even if you don't want to package
 * the electron app - the plugin doesn't just package the app, it does also
 * variety of other things (inits package.JSON for the app and such).
 *
 * You call this method with appropriate options (specific to the electron app
 * you want to create) and it will return an instance of webpack plugin that
 * can be used in the .plugins field of webpack config object.
 * @returns webpack plugin that will be able to bootstrap/create and also package Electron app
 */
export function electronAppBootstrapAndPackagingPluginFactory (
  {
    env,
    opts,
    PACKAGE,
    electronPackagingBuildOptions,
    outputPathElectronUnpackaged,
    outputPathElectronPackaged,
  }:
    {
      // TODO potentially change type if we are to use function for packaging non-dotconverter electron app
      env: DotconverterEnvArguments,

      opts: webpack.Configuration,
      PACKAGE: PackageJson,
      electronPackagingBuildOptions: ElectronPackagingOpts,

      /**
       * Path to the directory where unpackaged electron app resides.
       */
      outputPathElectronUnpackaged: string,

      /**
       * Path to the directory where packaged electron app should reside.
       */
      outputPathElectronPackaged: string,
    })
{
  // @ts-ignore FIXME: Somehow, packages from browser/node_modules/webpack and browser/tools/dotconverter/node_modules/webpack are being mixed up.
  return webpackPluginFiredOnDoneHookFactory ("ElectronAppBootstrapAndPackaging", async (stats: webpack.Stats) =>
  {
    //////////////////////////////////
    // PACKAGE.JSON GENERATION
    //////////////////////////////////

    // We need to generate a minimalist package.json for our
    // Electron app (we could just copy over the package.json,
    // but we don't want that, that package.json contains a lot
    // of unnecessary info for runtime).

    const electronAppPackageJson: PackageJson = createPackageJsonForElectronApp (PACKAGE);

    // Save package.json in human-readable form to unpackaged
    // output path! The entirety of the compiled application is here.
    await fse.outputJson (path.join (outputPathElectronUnpackaged, "package.json"), electronAppPackageJson, {
      spaces: 2,
    });

    //////////////////////////////////
    // APPLICATION NOT BEING PACKAGED
    //////////////////////////////////

    // application is not being packaged - in that case, we have
    // to manually copy the extra resources
    if (!env.packageApp)
    {
      console.log ("Starting copying of extra resources to directory with app... (this happens only for unpackaged builds)");

      try
      {
        await fse.copy (electronPackagingBuildOptions.extraResource, path.join (outputPathElectronUnpackaged, electronPackagingBuildOptions.extraResource));

        console.log ("Finished copying of extra resources to directory with app.");
      }
      catch (err)
      {
        throw new Error (`Cannot copy extra resources to directory with app.`);
      }
    }

    //////////////////////////////////
    // APPLICATION BEING PACKAGED
    //////////////////////////////////

    if (env.packageApp)
    {
      await packageApplication ({
        packageForAllPlatforms: electronPackagingBuildOptions.packageForAllPlatforms,
        inputDirectory        : outputPathElectronUnpackaged,
        outputDirectory       : outputPathElectronPackaged,

        iconOptions: electronPackagingBuildOptions.iconOptions,

        tmpDirectoryName: CONVERTER_TEMPORARY_FOLDER_IN_SYSTEM_PATH,

        extraResource: electronPackagingBuildOptions.extraResource,
        asar         : electronPackagingBuildOptions.asar,
      });

      // if we're packaging, we typically don't want to keep
      // unpackaged version of app, so we delete it
      try
      {
        await fse.remove (outputPathElectronUnpackaged);

        // Note: If you, for some reason, decide to keep the
        // unpackaged directory, beware of the fact that if you
        // execute the electron application from it and inspect
        // the __CONVERTER_APP_INFO__.isPackagedElectronApp, it
        // will say "true". This may seem like a mistake (since
        // you clearly executed unpackaged app, right?), but
        // it makes perfect sense: the unpackaged directory with
        // compiled app was just an intermediate-step in this
        // case, we needed it so we could package the app.
      }
      catch (err)
      {
        console.warn ("Cannot remove directory with unpackaged electron app (it's no longer needed since the app was already packaged). This isn't a big problem.");
      }

      if (env.zipPackagedApp)
      {
        await zipDirectory ({
          sourceDir          : outputPathElectronPackaged,
          outputDir          : outputPathElectronPackaged,
          zipFileName        : electronPackagingBuildOptions.zipFileName,
          deleteOriginalFiles: true,
        });
      }
    }

    //////////////////////////////////
    // MISC
    //////////////////////////////////

    // production deployment, but no zipping - print warning
    // that it's better to zip if one wants to distribute
    // the app
    if ((opts.mode === "production") && env.packageApp && !env.zipPackagedApp)
    {
      console.log ("Note: A packaged production version of application was created, but it wasn't zipped. If you want to distribute the app easily via one file, consider zipping it (use appropriate NPM script in package.json for that).");
    }
  });

  // return (compiler) =>
  // {
  //   compiler.hooks.done.tap ("ElectronAppBootstrapAndPackaging", async (compilation) =>
  //   {
  //     //////////////////////////////////
  //     // PACKAGE.JSON GENERATION
  //     //////////////////////////////////
  //
  //     // We need to generate a minimalist package.json for our
  //     // Electron app (we could just copy over the package.json,
  //     // but we don't want that, that package.json contains a lot
  //     // of unnecessary info for runtime).
  //
  //     const electronAppPackageJson: PackageJson = createPackageJsonForElectronApp (PACKAGE);
  //
  //     // Save package.json in human-readable form to unpackaged
  //     // output path! The entirety of the compiled application is here.
  //     await fse.outputJson (path.join (outputPathElectronUnpackaged, "package.json"), electronAppPackageJson, {
  //       spaces: 2,
  //     });
  //
  //     //////////////////////////////////
  //     // APPLICATION NOT BEING PACKAGED
  //     //////////////////////////////////
  //
  //     // application is not being packaged - in that case, we have
  //     // to manually copy the extra resources
  //     if (!env.packageApp)
  //     {
  //       console.log ("Starting copying of extra resources to directory with app... (this happens only for unpackaged builds)");
  //
  //       try
  //       {
  //         await fse.copy (electronPackagingBuildOptions.extraResource, path.join (outputPathElectronUnpackaged, electronPackagingBuildOptions.extraResource));
  //
  //         console.log ("Finished copying of extra resources to directory with app.");
  //       }
  //       catch (err)
  //       {
  //         throw new Error (`Cannot copy extra resources to directory with app.`);
  //       }
  //     }
  //
  //     //////////////////////////////////
  //     // APPLICATION BEING PACKAGED
  //     //////////////////////////////////
  //
  //     if (env.packageApp)
  //     {
  //       await packageApplication ({
  //         packageForAllPlatforms: electronPackagingBuildOptions.packageForAllPlatforms,
  //         inputDirectory        : outputPathElectronUnpackaged,
  //         outputDirectory       : outputPathElectronPackaged,
  //
  //         iconOptions: electronPackagingBuildOptions.iconOptions,
  //
  //         tmpDirectoryName: CONVERTER_TEMPORARY_FOLDER_IN_SYSTEM_PATH,
  //
  //         extraResource: electronPackagingBuildOptions.extraResource,
  //         asar         : electronPackagingBuildOptions.asar,
  //       });
  //
  //       // if we're packaging, we typically don't want to keep
  //       // unpackaged version of app, so we delete it
  //       try
  //       {
  //         await fse.remove (outputPathElectronUnpackaged);
  //
  //         // Note: If you, for some reason, decide to keep the
  //         // unpackaged directory, beware of the fact that if you
  //         // execute the electron application from it and inspect
  //         // the __CONVERTER_APP_INFO__.isPackagedElectronApp, it
  //         // will say "true". This may seem like a mistake (since
  //         // you clearly executed unpackaged app, right?), but
  //         // it makes perfect sense: the unpackaged directory with
  //         // compiled app was just an intermediate-step in this
  //         // case, we needed it so we could package the app.
  //       }
  //       catch (err)
  //       {
  //         console.warn ("Cannot remove directory with unpackaged electron app (it's no longer needed since the app was already packaged). This isn't a big problem.");
  //       }
  //
  //       if (env.zipPackagedApp)
  //       {
  //         await zipDirectory ({
  //           directoryWithPackagedApp : outputPathElectronPackaged,
  //           outputDirectoryForZipFile: outputPathElectronPackaged,
  //           zipFileName              : electronPackagingBuildOptions.zipFileName,
  //         });
  //       }
  //     }
  //
  //     //////////////////////////////////
  //     // MISC
  //     //////////////////////////////////
  //
  //     // production deployment, but no zipping - print warning
  //     // that it's better to zip if one wants to distribute
  //     // the app
  //     if ((opts.mode === "production") && env.packageApp && !env.zipPackagedApp)
  //     {
  //       console.log ("Note: A packaged production version of application was created, but it wasn't zipped. If you want to distribute the app easily via one file, consider zipping it (use appropriate NPM script in package.json for that).");
  //     }
  //   });
  // };
}

////////////////////////////////////////////////////////////////////////////////
// APPLICATION PACKAGING
////////////////////////////////////////////////////////////////////////////////

/**
 * Packages the application into Electron desktop application.
 *
 * All paths are relative to the webpack config file (which is at the root of
 * the application being packaged, so root of those paths is same as
 * the application root).
 */
export async function packageApplication (
  {
    packageForAllPlatforms,
    inputDirectory,
    outputDirectory,
    iconOptions,

    tmpDirectoryName,

    extraResource,
    asar,
  }:
    {
      /**
       * If TRUE, app will be packaged for all platforms (win, mac etc.),
       * if FALSE, only for the current one (i.e. for the platform of the
       * machine that executes the compilation script, probably winx64).
       */
      packageForAllPlatforms: boolean,

      /**
       * Where the compiled unpackaged app is located.
       */
      inputDirectory: string,

      /**
       * Where the directory with packaged app will be written.
       */
      outputDirectory: string,

      iconOptions: IconForElectronAppOptions,

      /**
       * Name of the temporary directory that may be created in a system path,
       * if necessary.
       */
      tmpDirectoryName: string,

      /**
       * Extra resources ("static assets") that shall be packaged along; these
       * are typically non-code resources, e.g. examples of point clouds/CADs
       * to convert.
       */
      extraResource: string,

      /**
       * TRUE if the application sources in the packaged application should be
       * packed into an ASAR archive.
       */
      asar: boolean,
    })
{
  ////////////////////////////////////////////////////
  // CLEAN OUTPUT DIRECTORY
  ////////////////////////////////////////////////////

  // The output directory should be probably already wiped out by
  // the CleanWebpackPlugin that ran in the webpack script, but just to be sure.

  try
  {
    // wipe it entirely
    await rimraf (outputDirectory);
  }
  catch (err)
  {
    console.error ("Error - cannot clean output directory for packaged application. Details below: ");
    console.error (err);
  }

  ////////////////////////////////////////////////////
  // ENSURE EXISTENCE OF OUTPUT DIRECTORY
  ////////////////////////////////////////////////////

  try
  {
    await fse.ensureDir (outputDirectory);
  }
  catch (err)
  {
    console.error ("Error - cannot ensure existence of output directory for packaged application. Details below: ");
    console.error (err);
  }

  ////////////////////////////////////////////////////
  // ICON GENERATION
  ////////////////////////////////////////////////////

  let iconOutputDir: string = iconOptions.outputDirectory;

  // if output directory for the icon hasn't been specified, we'll use
  // a temporary directory
  if (!iconOutputDir)
  {
    iconOutputDir = await ensureTmpDirectory (tmpDirectoryName);
  }

  // TODO don't delete this yet, may be useful for cleaning after the ico is packaged
  // the full path to the icon file which will be generated
  const iconFullPath = path.join (iconOutputDir, iconOptions.iconBaseFilename + ".ico");

  try
  {
    console.log("Starting generation of icon for application...");

    await generateIcon ({
      imageToGenerateIconFrom: iconOptions.imageToGenerateIconFrom,
      iconOutputDir: iconOutputDir,
      iconBaseFilename: iconOptions.iconBaseFilename,
    });

    console.log("Finished generation of icon for application.");
  }
  catch (err)
  {
    console.warn ("Error - could not generate icon for the application. This isn't a big problem. Details below:");
    console.warn (err);
  }

  // TODO delete icon from temp folder, if temp folder was used?

  ////////////////////////////////////////////////////
  // APP PACKAGING
  ////////////////////////////////////////////////////

  let packagedAppDirectoriesForEachPlatform: string[];
  try
  {
    console.log("Starting packaging...");

    packagedAppDirectoriesForEachPlatform = await _packageIntoElectronApp (
      {
        packageForAllPlatforms: packageForAllPlatforms,
        inputDirectory: inputDirectory,
        outputDirectory: outputDirectory,
        iconFilePath: iconFullPath,

        extraResource: extraResource,
        asar: asar,
      });

    console.log("Packaging finished.");
  }
  catch (err)
  {
    console.error ("Error - could not package the application. Details below:");
    console.error (err);
  }
}

/**
 * Generates ICO file (*.ico) from the given image. The image can be SVG or PNG.
 *
 * The function is exported since it's useful also for one-time icon generation
 * (outside of webpack compilation / app packaging procedure).
 *
 * @see https://github.com/akabekobeko/npm-icon-gen
 *
 * @param   imageToGenerateIconFrom   path to the image from which we will generate the icon
 * @param   iconOutputDir             into which directory we will save the generated ICO icon file
 * @param   iconBaseFilename          base name of the ICO file
 * @returns                           array of paths to generated files
 */
export async function generateIcon (
  {
    imageToGenerateIconFrom,
    iconOutputDir,
    iconBaseFilename,
  }:
    {
      imageToGenerateIconFrom: string,
      iconOutputDir: string,
      iconBaseFilename: string,
    })
{
  ////////////////////////////////
  // SAFETY CHECK
  ////////////////////////////////

  if (!iconOutputDir)
  {
    throw new Error("Output directory for the icon not given. Cannot generate the icon.");
  }

  // If the output directory doesn't exist, we have to create it, otherwise
  // iconggen would fail.
  try
  {
    await fse.ensureDir (iconOutputDir);
  }
  catch (err)
  {
    throw new Error(`Cannot ensure that output directory for icon ('${iconOutputDir}') exists.`);
  }

  ////////////////////////////////
  // ICON GENERATION
  ////////////////////////////////

  const pathsToGeneratedFiles: string[] = await icongen (imageToGenerateIconFrom, iconOutputDir,
    {
      report: true,
      ico:
        {
          name: iconBaseFilename,
        },
      //favicon: {},
    });

  ////////////////////////////////

  return {
    // not used, but may be useful...
    pathsToGeneratedFiles,
  };
}

/**
 * Packages the application into Electron desktop application. This is actually
 * only a wrapper function around the electron-packager.
 *
 * All paths are relative to webpack config file (which is at the root of the
 * application, so root of those paths is same as the application root).
 *
 * For info about most of the options, see .packageApplication().
 *
 * @see https://github.com/electron-userland/electron-packager
 * @see packageApplication
 * @returns array of paths to directories with generated packaged applications
 */
async function _packageIntoElectronApp (
  {
    packageForAllPlatforms,
    inputDirectory,
    outputDirectory,
    iconFilePath,
    extraResource,
    asar,
  }:
    {
      packageForAllPlatforms: boolean,
      inputDirectory: string,
      outputDirectory: string,
      /**
       * Path to the icon (*.ico file) which will be used by the generated Electron app executable.
       */
      iconFilePath: string,
      extraResource: string,
      asar: boolean,
    })
{
  const pathsToDirectoriesWithPackagedApplicationsForPlatforms: string[] = await packager ({

    // overwrite destination directory if it already exists
    overwrite: true,

    all: packageForAllPlatforms,
    dir : inputDirectory,
    out : outputDirectory,
    icon: iconFilePath,

    asar: asar,

    // (note: we can actually pass array or strings, not just a single string)
    extraResource: extraResource,
  });

  return pathsToDirectoriesWithPackagedApplicationsForPlatforms;
}

////////////////////////////////////////////////////////////////////////////////
// ZIPPING THE PACKAGED APP
////////////////////////////////////////////////////////////////////////////////


