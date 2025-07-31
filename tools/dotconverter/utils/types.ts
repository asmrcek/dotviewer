import {CompilationModes, IconForElectronAppOptions} from "../../../utils/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Object with general converter application info. Injected by Webpack at
 * compilation time.
 */
export type ConverterAppInfo =
  {
    /**
     * Version of the application. Will contain value from
     * package.json's .version property.
     */
    appVersion: string,

    /**
     * Name of the application. Will contain value from
     * package.json's .name property.
     */
    appName: string,

    compilationTarget: DotconverterCompilationTarget,

    compilationMode: CompilationModes,

    /**
     * TRUE if the application was compiled in "development" mode.
     * Obviously, it always have opposite value than .isProductionBuild.
     */
    isDevBuild: boolean,

    /**
     * TRUE if the application was compiled in "production" mode.
     */
    isProductionBuild: boolean,

    /**
     * TRUE if the application is desktop Electron application, and it was
     * packaged. Note that if you use this variable, you should probably check
     * first that the application is actually an Electron app, like this:
     *
     * if (compilationTarget === DotconverterCompilationTarget.desktop)
     * {
     *   if (isPackagedElectronApp)
     *   {
     *     // it's Electron app, packaged
     *
     *     // note: if you want to also know whether packaged Electron app was
     *     // executed via EXE file or from cmd, use our custom
     *     // .isRunningElectronAppViaExe() method
     *   }
     *   else
     *   {
     *     // it's Electron app, unpackaged
     *
     *     // note: since unpackaged app doesn't (cannot) have EXE file,
     *     // using .isRunningElectronAppViaExe() is pointless - it will
     *     // always return FALSE
     *   }
     * }
     * else
     * {
     *   // it's not Electron app at all!
     * }
     */
    isPackagedElectronApp: boolean,

    features:
      {
        explicitViewerPreviewScreen: boolean,
        previewActions: boolean,
      },
  };

/**
 * Possible compilation targets.
 * It's important that enums' names are same as their values - that's because
 * webpack gets compilation target as env variable (like "env.compilationTarget=node"),
 * and that is a string. If you want to rename any enum, you also have
 * to modify scripts at package.json, namely the bits with "env.compilationTarget".
 */
export enum DotconverterCompilationTarget
{
  /**
   * Electron desktop app.
   */
  desktop = "desktop",

  /**
   * Node.js CLI app.
   */
  node = "node",

  // TODO just temporary
  /**
   * [DEV] just temporary for ui prototyping
   */
  ui = "ui",
}

/**
 * Arguments that can be passed as env variables into webpack script.
 *
 * Example:
 * If we invoke webpack by the following command,
 *
 * npm run webpack --env.packageApp --env.someArg=false --env.otherArg=9
 *
 * ... then the env object will look like this:
 *
 * {
 *   packageApp: true,
 *   someArg: false,
 *   otherArg: 9,
 * }
 */
export type DotconverterEnvArguments =
  {
    compilationTarget: DotconverterCompilationTarget,

    /**
     * TRUE if we shall package the application into Electron desktop app.
     */
    packageApp?: boolean,

    /**
     * If TRUE, packaged application will be zipped; if FALSE, packaged
     * application will be available un-zipped as directory.
     */
    zipPackagedApp?: boolean,
  };

export enum ElectronAppType
{
  unpackaged = "unpackaged",
  packaged = "packaged",
}

// TODO later generalize, rename to something like "IsomorphicAppBuildOptions" and move to dotviewer's root utils/types.ts file
// TODO update: really? Now, I don't think so...
/**
 * Contains options for compilation.
 */
export type DotconverterBuildOptions =
  {
    /**
     * Title of the application window (Electron app). Written into output HTML
     * into its <title> tag.
     */
    applicationTitle: {[mode in CompilationModes]: string},

    /**
     * Output directory (for both packaged and unpackaged compiled app).
     *
     * Typically "build/" for development, "dist/" for production.
     */
    destinationDir: {[mode in CompilationModes]: string},

    /**
     * Output directory for the compiled node.js app target. This directory
     * will be subdirectory of .destinationDir.
     */
    outputDirectoryNode: string,

    /**
     * Specifies whether the CSS should be minimized (for css-loader options).
     */
    minimizeCss: {[mode in CompilationModes]: boolean},

    /**
     * Specifies whether to generate source maps.
     */
    sourceMap: {[mode in CompilationModes]: boolean},

    /**
     * Options for the main electron desktop application.
     */
    electronTargetBuildOpts: ElectronTargetBuildOpts,
  };

export type ElectronTargetBuildOpts =
  {
    /**
     * Path to the main thread of the electron app.
     */
    mainThreadFilepath: string,

    /**
     * Path to the renderer thread of the electron app.
     */
    rendererThreadFilepath: string,

    /**
     * Output directories for unpackaged and packaged versions of
     * the electron app. Directories specified in the object will
     * be subdirectory of .destinationDir (that property isn't part of this
     * object, it will come from build options which this object is a part of,
     * e.g. from the DotconverterBuildOptions).
     */
    outputDir: {[electronAppType in ElectronAppType]: string},

    electronPackaging: ElectronPackagingOpts,
  };

/**
 * Options related to packaged Electron application.
 */
export type ElectronPackagingOpts =
  {
    // /**
    //  * Output directory for the compiled packaged app. This directory will
    //  * be subdirectory of .destinationDir (that property isn't part of this
    //  * object, it will come from build options which this object is a part of,
    //  * e.g. from the DotconverterBuildOptions).
    //  */
    // outputDirectory: string,

    /**
     * Path to extra resources (sometimes called "static assets") directory
     * that will be included along both unpackaged and packaged app.
     * These resources include e.g. point cloud converter C++ program.
     */
    extraResource: string,

    /**
     * If TRUE, the application will be packaged for all possible platforms
     * (win, mac, linux).
     *
     * We usually use FALSE - in that case, application will be packaged
     * for the platform on which this webpack script is running (so, probably
     * Windows x64).
     *
     * @see https://github.com/electron-userland/electron-packager#supported-platforms
     */
    packageForAllPlatforms: boolean,

    /**
     * If TRUE, the application sources in packaged application will be
     * packed into an ASAR archive, which is a simple tar-like archive that
     * concatenates files.
     *
     * If FALSE, the application sources in packaged application will be
     * "visible" in /resources/app directory. It's not a big deal though,
     * since those are minified/uglified anyway.
     *
     * @see https://electronjs.org/docs/tutorial/application-packaging
     */
    asar: boolean,

    iconOptions?: IconForElectronAppOptions,

    /**
     * Name of the ZIP file with the packaged application(s).
     * If .packageForAllPlatforms is FALSE, then the zip file will contain
     * only one packaged application (probably the win x64 version). If it's
     * TRUE, it will contain packaged applications for all platforms
     * (win, mac, linux).
     */
    zipFileName: string,
  };
