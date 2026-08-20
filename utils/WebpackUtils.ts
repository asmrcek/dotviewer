/**
 * This file contains various utility methods used mainly by webpack
 * compilation scripts (webpack config scripts).
 *
 * Note:
 * Since we re-use this file across several projects, please bump the version
 * number when you made ANY changes and change last update date if possible.
 *
 * Last update: 7 Jun 2019
 *
 * @version 1.0.0
 */

////////////////////////////////////////////////////////////////////////////////

import fs from "fs";
import fse from "fs-extra";
import path from "path";
import os from "os";
import util from "util";

import _rimraf from "rimraf";
const rimraf = util.promisify (_rimraf);

import archiver, {Archiver, ArchiverOptions} from "archiver";
import {DotconverterBuildOptions} from "../tools/dotconverter/utils/types";
import {DEV_WEBPACK_BUILD_OPTIONS_FILE_PATH_IN_PROJECT_ROOT} from "./constants";

import webpack from "webpack";
import klawSync = require("klaw-sync");

import archiverZipEncrypted from "archiver-zip-encrypted";
import {execSync} from "child_process";

archiver.registerFormat("zip-encrypted", archiverZipEncrypted);

////////////////////////////////////////////////////////////////////////////////
// FILE UTILS
////////////////////////////////////////////////////////////////////////////////

/**
 * Construct a filepath to the temporary directory placed in the system
 * path (system path is something like C:/Users/joe/AppData/Local/Temp/).
 *
 * @param   tmpDirectoryName   name of the temp directory
 * @returns                    e.g. C:/Users/joe/AppData/Local/Temp/myTempDirectory
 */
function _getTmpDirectoryPath (tmpDirectoryName: string): string
{
  return path.join (os.tmpdir(), tmpDirectoryName);
}

/**
 * Makes a temporary directory placed in the system path.
 *
 * @see _getTmpDirectoryPath
 * @see ensureTmpDirectorySync
 * @param   tmpDirectoryName    name of the temp directory to be created
 * @returns                     full path to the temp directory in system path
 */
export async function ensureTmpDirectory (tmpDirectoryName: string)
{
  const tmpDirectoryPath = _getTmpDirectoryPath (tmpDirectoryName);

  try
  {
    await fse.ensureDir (tmpDirectoryPath);
  }
  catch (err)
  {
    throw new Error(`Cannot ensure/make temporary directory at ${tmpDirectoryPath}.`);
  }

  return tmpDirectoryPath;
}

/**
 * Makes a temporary directory placed in the system path (sync version).
 *
 * @see _getTmpDirectoryPath
 * @see ensureTmpDirectory
 * @param   tmpDirectoryName  name of the temp directory to be created
 * @returns                   full path to the temp directory in system path
 */
export function ensureTmpDirectorySync (tmpDirectoryName: string)
{
  const tmpDirectoryPath = _getTmpDirectoryPath (tmpDirectoryName);

  try
  {
    fse.ensureDirSync (tmpDirectoryPath);
  }
  catch (err)
  {
    throw new Error (`Cannot ensure/make temporary directory at ${tmpDirectoryPath}.`);
  }

  return tmpDirectoryPath;
}

////////////////////////////////////////////////////////////////////////////////
// ZIPPING
////////////////////////////////////////////////////////////////////////////////

export type ZipDirectoryOpts = Partial<ZipEncryptedArchiverOptions> &
  {
    /**
     * Directory to be zipped (including everything inside it, i.e. subdirectories
     * and such).
     *
     * Note: when using the function for zipping packaged Electron app, it's the
     * directory where are the directories with packaged applications
     * (remember, we may package app for multiple platforms).
     */
    sourceDir: string,

    /**
     * Output directory, i.e. where the zip archive of zipFileName will be saved.
     * Can be same as source directory.
     *
     * @example
     * outputDir = "C:/zippedDirectories"
     * zipFileName = "factory.zip"
     *
     * ... then the zip archive will be saved to "C:/zippedDirectories/factory.zip"
     */
    outputDir: string,

    /**
     * Name of the ZIP file that will be created and saved into output directory.
     */
    zipFileName: string,

    /**
     * Compression level (for zlib that is used to zip the file).
     * It's a number between 0 and 9:
     *
     * 0 = store only /fastest/
     * ...
     * 9 = best compression /slowest/
     */
    compressionLevel?: number,

    /**
     * If TRUE, then the packaged app folders (well, actually everything
     * inside directoryWithPackagedApp /but not the directory itself/) will
     * be deleted after the zipping is over.
     */
    deleteOriginalFiles?: boolean,

    /**
     * @see archiverAddDirectoryToZip
     */
    usePatchedDirectoryAdding?: boolean,
  };

/**
 * Options passed into Archiver's constructor when creating archive with password
 * functionality.
 */
type ZipEncryptedArchiverOptions = ArchiverOptions &
  {
    /**
     * Password for the archive.
     */
    password: string,

    /**
     * Encryption method for the archive.
     *
     * aes256 is the most safe method, but there are problems with extracting
     * files on Linux (unzip 6.00) and Windows' native unzip in explorer (even on Win 10).
     * (Newer) WinZip and 7-Zip programs can extract these archives just alright.
     *
     * zip20 works okay, but less secure (proven to be breakable).
     *
     * @see https://github.com/artem-karpenko/archiver-zip-encrypted
     */
    encryptionMethod: "aes256" | "zip20",
  };

// FIXME add tmp folder name specification (hardcoded now)

/**
 * Zips the directory (including all its subdirectories) into a ZIP file.
 */
export async function zipDirectory (
  {
    sourceDir,
    outputDir,
    zipFileName,
    compressionLevel = 9,
    deleteOriginalFiles = false,
    usePatchedDirectoryAdding = false,
    password,
    encryptionMethod = "zip20",
  }: ZipDirectoryOpts)
{
  console.log(`Starting zipping of the directory '${sourceDir}'...`);

  if (password)
  {
    console.log(`The archive will be password-protected.`);
  }

  ///////////////////////////////////////////////////////
  // DIRECTORY CHECK
  ///////////////////////////////////////////////////////

  // TODO we should check not just if output dir is same, but also if it's subdir - that would be as bad

  // If the input and output directories are the same, we need to save the ZIP
  // file into another output folder at first. Otherwise, the generated ZIP
  // would contain "itself", although in the corrupted form (in the form of
  // corrupted 1KB file or something like that). We'll later move the ZIP file
  // to the correct output directory.

  let outputDirImmediate: string;

  const sameOutputAndInputDir = (outputDir === sourceDir);
  if (sameOutputAndInputDir)
  {
    // TODO
    // ensure that temp dir for our app exists, and set it as output directory
    // for the ZIP file that will be generated
    //const tmpDirectoryPath = await ensureTmpDirectory (DOTCONVERTER_TEMPORARY_FOLDER_IN_SYSTEM_PATH);
    const tmpDirectoryPath = await ensureTmpDirectory ("dotviewer_tmp");

    //outputDir = tmpDirectoryPath;
    outputDirImmediate = tmpDirectoryPath;

    console.log(`Source and output directory is the same, will perform zipping first into temporary folder '${outputDirImmediate}'.`);
  }
  else
  {
    outputDirImmediate = outputDir;

    // ensure given output directory existence
    try
    {
      await fse.ensureDir (outputDirImmediate);
    }
    catch (err)
    {
      console.error();

      throw new Error (`Error while zipping - cannot ensure output directory existence at '${path.resolve (outputDirImmediate)}'. Detailed error info: '${err}'.`);
    }
  }

  ///////////////////////////////////////////////////////
  // ZIPPING
  ///////////////////////////////////////////////////////

  let outputDirFullPathWithZipFileName: string;
  try
  {
    const result = await _zipDirectory ({
      sourceDir: sourceDir,
      outputDir: outputDirImmediate,
      zipFileName: zipFileName,
      compressionLevel: compressionLevel,
      usePatchedDirectoryAdding: usePatchedDirectoryAdding,
      password: password,
      encryptionMethod: encryptionMethod,
    });

    outputDirFullPathWithZipFileName = result.outputDirFullPathWithZipFileName;

    console.log(`Directory '${sourceDir}' was zipped successfully.`);
  }
  catch (err)
  {
    console.error (`Error - could not zip the directory at '${sourceDir}'. Details below:`);
    console.error (err);
  }

  ///////////////////////////////////////////////////////
  // DELETION OF ORIGINAL FILES
  ///////////////////////////////////////////////////////

  if (deleteOriginalFiles)
  {
    try
    {
      console.log(`... deleting of original (source, i.e. non-zipped) folder at '${sourceDir}'`);

      // FIXME replace with fse?
      await rimraf (`${sourceDir}**/`);
    }
    catch (err)
    {
      console.warn (`Error - could not delete original (source, i.e. non-zipped) folder at '${sourceDir}'. This is not a big problem. Details below:`);
      console.warn (err);
    }
  }

  ///////////////////////////////////////////////////////
  // SAME INPUT AND OUTPUT DIRECTORY - MOVE ZIP FROM TMP
  ///////////////////////////////////////////////////////

  // (the final ouput path is always the same, regardless of whether the
  // input and output directories were same)
  let outputPathFinalFull = path.join (outputDir, zipFileName);

  // We need to move the ZIP file from temporary directory to the desired
  // output directory.
  if (sameOutputAndInputDir)
  {
    try
    {
      console.log(`... moving zipped file from temp folder to specified output directory`);

      await fse.move (outputDirFullPathWithZipFileName, outputPathFinalFull);
    }
    catch (err)
    {
      console.error("Error - cannot move zipped file with packaged app from temporary folder.");
    }
  }

  console.log("Finished zipping of the packaged app.");
  console.log(`You can find the ZIP file at: '${path.resolve(outputPathFinalFull)}'`);
}

/**
 * Zips the given directory. This function does not do any safety checks about
 * source/output directory etc., it assumes everything is OKAY.
 *
 * @see https://stackoverflow.com/a/51518100
 * @see https://stackoverflow.com/questions/15641243/need-to-zip-an-entire-directory-using-node-js
 */
function _zipDirectory (
  {
    sourceDir,
    outputDir,
    zipFileName,
    compressionLevel,
    usePatchedDirectoryAdding,
    password,
    encryptionMethod,
  }: {
    sourceDir: ZipDirectoryOpts["sourceDir"],
    outputDir: ZipDirectoryOpts["outputDir"],
    zipFileName: ZipDirectoryOpts["zipFileName"],
    compressionLevel: ZipDirectoryOpts["compressionLevel"],
    usePatchedDirectoryAdding: ZipDirectoryOpts["usePatchedDirectoryAdding"],
    password?: ZipDirectoryOpts["password"],
    encryptionMethod?: ZipDirectoryOpts["encryptionMethod"],
  }): Promise<{outputDirFullPathWithZipFileName: string}>
{
  ///////////////////////////////////////////////////////
  // ARCHIVE INIT
  ///////////////////////////////////////////////////////

  let archive: Archiver;

  if (password)
  {
    const archiveOptions: ZipEncryptedArchiverOptions =
      {
        zlib:
          {
            level: compressionLevel,
          },

        encryptionMethod: encryptionMethod,
        password: password,
      };

    // @ts-ignore archiver doesn't know about zip-encrypted
    archive = archiver ("zip-encrypted", archiveOptions);
  }
  else
  {
    const archiveOptions: ArchiverOptions =
      {
        zlib:
          {
            level: compressionLevel,
          },
      };

    archive = archiver ("zip", archiveOptions);
  }

  // e.g. if outputDir = "C:/zippedDirectories" and zipFileName = "factory.zip",
  // then it will be "C:/zippedDirectories/factory.zip"
  const outputDirFullPathWithZipFileName: string = path.join (outputDir, zipFileName);

  const outputStream = fs.createWriteStream (outputDirFullPathWithZipFileName);

  ///////////////////////////////////////////////////////
  // ARCHIVE CREATION
  ///////////////////////////////////////////////////////

  return new Promise(async (resolve, reject) =>
  {
    if (usePatchedDirectoryAdding)
    {
      await archiverAddDirectoryToZip (archive, sourceDir);
    }
    else
    {
      archive.directory (sourceDir, false);
    }

    archive
      .on("error", err => reject(err))
      .pipe(outputStream);

    outputStream.on("close", () =>
    {
      resolve ({
        outputDirFullPathWithZipFileName: outputDirFullPathWithZipFileName,
      });
    });

    archive.finalize();
  });
}

/**
 * Replacement for archive.directory() function which seems not to be working
 * as of June 2019 (we get error along the lines like "input file is neither Buffer
 * nor Stream").
 *
 * Suspected reason for error:
 * - archive-output-stream.js utility file (used indirectly by archiver package)
 *   incorrectly determines whether something is a stream or not, but
 * - "new Buffer()" construct is deprecated in current Node.js versions also
 *   play a role, and this construct is widely used in utility
 *   files directly/indirectly used by archiver
 *
 * @param archive       instance of Archiver (https://www.npmjs.com/package/archiver)
 * @param directoryPath path to the directory that shall be added to the archive
 */
export async function archiverAddDirectoryToZip (archive: Archiver, directoryPath: string)
{
  ///////////////////////////////////////////////////////
  // SAFETY CHECKS
  ///////////////////////////////////////////////////////

  // TODO check that directoryPath is actually a directory and not a file..

  if (!fse.pathExistsSync(directoryPath))
  {
    throw new Error(`Directory '${directoryPath}' doesn't exist.`);
  }

  ///////////////////////////////////////////////////////
  // GATHERING ALL FILES IN DIRECTORY
  ///////////////////////////////////////////////////////

  const fileInfosInSourceDirectory = klawSync (directoryPath,
    {
      // we don't want directories in the result, only files
      nodir: true,
    });

  ///////////////////////////////////////////////////////
  // ADDING ALL FILES IN DIRECTORY TO ARCHIVE
  ///////////////////////////////////////////////////////

  for (const fileInfo of fileInfosInSourceDirectory)
  {
    const curPath = fileInfo.path;

    let fileAsBuffer: Buffer;
    try
    {
      fileAsBuffer = await fse.readFile (curPath);
    }
    catch (err)
    {
      throw new Error(`Error while adding file to archive - cannot read file at '${curPath}'.`);
    }

    // This is important, if we don't do that and we're adding directory e.g. at
    // the C:/projects/factory, then the archive would contain directory projects,
    // in that will be directory factory, and in that would be the contents. But
    // we don't want that, we want archive to directly contain the contents.
    const pathInSourceDirectory = path.relative (directoryPath, curPath);

    archive.append (fileAsBuffer,
      {
        name: pathInSourceDirectory
      });
  }
}

////////////////////////////////////////////////////////////////////////////////
// WEBPACK PLUGINS
////////////////////////////////////////////////////////////////////////////////

/**
 * Factory function for creating a webpack plugin that will fire when
 * compilation is done.
 *
 * @param   pluginName      name of the plugin (internal purposes), not very important, but try giving some descriptive name
 * @param   pluginFunction  the code that will be executed (i.e. "code of the plugin")
 * @returns                 a plugin that can be used in webpack config (compilation) file in its .plugins field
 */
export function webpackPluginFiredOnDoneHookFactory (pluginName: string, pluginFunction: (stats: webpack.Stats) => any)
{
  return (compiler: webpack.Compiler) =>
  {
    compiler.hooks.done.tap (pluginName, async (stats: webpack.Stats) =>
    {
      pluginFunction (stats);
    });
  };
}

/**
 * Factory function for creating a webpack plugin that will delete a file after
 * the compilation is over.
 *
 * @param filePath    path to file that will be deleted
 */
export function webpackPluginDeleteFileFactory (filePath: string)
{
  return webpackPluginFiredOnDoneHookFactory ("deleteFile", async (stats: webpack.Stats) =>
  {
    await fse.remove (filePath);
  });
}

// TODO add DotviewerBuildOptions in the future, if necessary
/**
 * Factory function for creating a webpack plugin that saves webpack build
 * options to a file.
 *
 * @param   buildOptions  build options object used in webpack config
 * @returns               the plugin that can be used in webpack config (compilation) file in its .plugins field
 */
export function webpackPluginSaveWebpackBuildOptionsToDiskFactory (buildOptions: DotconverterBuildOptions)
{
  return webpackPluginFiredOnDoneHookFactory ("saveWebpackBuildOptionsToDisk", async (stats: webpack.Stats) =>
  {
    await saveWebpackBuildOptionsToDisk (buildOptions);
  });
}

// TODO add DotviewerBuildOptions in the future, if necessary
/**
 * [DEV] Saves options object which we use in our webpack configs to setup
 * webpack compilation to disk.
 */
async function saveWebpackBuildOptionsToDisk (buildOptions: DotconverterBuildOptions)
{
  try
  {
    await fse.outputJson (DEV_WEBPACK_BUILD_OPTIONS_FILE_PATH_IN_PROJECT_ROOT, buildOptions, {
      spaces: 2,
    });
  }
  catch (err)
  {
    console.error (`Cannot save webpack build options object to disk. This isn't a big problem, however be aware that you likely won't be able to start the application through scripts from package.json.`);
  }
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Returns string representing the local time, e.g. "22 Nov 2018 10:28:47".
 */
export function getCurrentLocalTimeString()
{
  const nowInMs = Date.now();

  // We receive offset in minutes, so we need to convert to ms.
  // (https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset)
  const localOffsetInMs = new Date().getTimezoneOffset() * 60 * 1000;

  // The following holds: Local - TimezoneOffset = UTC
  // So we need to subtract the offset to create date which will be local.
  const localTime = new Date (nowInMs - localOffsetInMs);

  const localTimeFormatted = localTime.toUTCString();

  // UTC string is something like "Thu, 22 Nov 2018 10:28:47 GMT",
  // we want "22 Nov 2018 10:28:47"
  return localTimeFormatted.substring (5, localTimeFormatted.length - 4);
}

/**
 * Replaces dots with underscores in the given string.
 *
 * @param   str
 */
export function replaceDotsWithUnderscores (str: string)
{
  return str.replace(/\./g, "_");
}

/**
 * @returns full SHA hash of the last commit on the currently checked out git branch, or `"unknown"` if it cannot be retrieved (most likely because git is not installed)
 */
export function getLastGitCommitShaHash()
{
  try
  {
    const sha =
      execSync("git rev-parse HEAD", { encoding: "utf8" });

    return sha.trim();
  }
  catch (err)
  {
    console.warn(`Unable to retrieve SHA of the last commit on the currently checked out git branch (you probably don't have git installed). This is not a fatal error preventing the compilation.`);

    return "unknown";
  }
}
