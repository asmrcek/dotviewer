
// FIXME convert to enum?
export type CompilationModes = "development" | "production";

/**
 * General type for a package.json file.
 */
export type PackageJson =
  {
      [key: string]: string | string[] | {[key: string]: string | string[]},
  }

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains options for compilation.
 */
export type DotviewerBuildOptions =
  {
    /**
     * Name of the config object to use.
     */
    initConfigToUseName: string,

    /**
     * Actual config object.
     */
    initConfigToUse: DotviewerInitConfig,

    /**
     * Title of the application window. Written into output HTML
     * into its <title> tag.
     */
    applicationTitle: {[mode in CompilationModes]: string},

    /**
     * Output directory.
     *
     * Typically "build/" for development, "dist/" for production.
     *
     * Watch out, it's actually a function. Use it like this:
     *
     * destinationDir["development"]("someConfigName")
     */
    destinationDir: {[mode in CompilationModes]: ((configName: string) => string)},

    /**
     * Names of directories into which the application is built. Usually
     * something like:
     *
     * {
     *   development: "build/porici_wrigley/",
     *   production: "dist/porici_wrigley/",
     * }
     */
    destinationDirsForStartElectronAppScript: {[mode in CompilationModes]: string},

    /**
     * Specifies whether the CSS should be minimized (for css-loader options).
     */
    minimizeCss: {[mode in CompilationModes]: boolean},

    /**
     * Specifies whether to generate source maps.
     */
    sourceMap: {[mode in CompilationModes]: boolean},

    // /**
    //  * Options for the main electron desktop application.
    //  */
    // electronTargetBuildOpts: ElectronTargetBuildOpts,
  };

/**
 * Initialization object for the application.
 */
export type DotviewerInitConfig =
  {
    // /**
    //  * Options related to UI controls. We can influence e.g. which widgets will
    //  * be visible on the screen. Technically we can also make it so that e.g.
    //  * window with help will be opened (and others), but it doesn't make much
    //  * sense to do that. It's possible, though.
    //  */
    // uiControlConfig?: PanoWalkUiState,

    buildOptions:
      {
        /**
         * The title of HTML. Same for both dev and production builds.
         */
        outputHtmlTitle: string,

        /**
         * Name of the output HTML.
         */
        outputHtmlFilename: string,

        /**
         * Into which subdirectory in build destination directory will be the
         * project saved.
         */
        outputSubdirectory: string,
      },
  };

/////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////

/**
 * Options related to generation of icon for packaged (Electron desktop) app.
 */
export type IconForElectronAppOptions =
  {
    /**
     * Image that will be used to generate the icon for the packaged
     * app executable. Can be either SVG or PNG.
     */
    imageToGenerateIconFrom: string,

    /**
     * Output directory where the icon will be generated.
     *
     * If omitted, a temporary directory in system path will be used. Note that
     * the script that generates the icon may delete the icon file after the
     * packaging is done.
     */
    outputDirectory?: string,

    /**
     * Base filename of the icon file that will be generated. For example, if
     * it will be "myIcon", then the generated icon file will be "myIcon.ico".
     */
    iconBaseFilename: string,
  }

/**
 * Object with general converter application info. Injected by Webpack at
 * compilation time.
 */
export type DotviewerAppInfo =
  {
    compilationTarget: CompilationTarget,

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
     * if (compilationTarget === CompilationTarget.desktop)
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
  };

/**
 * Possible compilation targets.
 * It's important that enums' names are same as their values - that's because
 * webpack gets compilation target as env variable (like "env.compilationTarget=node"),
 * and that is a string. If you want to rename any enum, you also have
 * to modify scripts at package.json, namely the bits with "env.compilationTarget".
 */
export enum CompilationTarget
{
  /**
   * Electron desktop app.
   */
  desktop = "desktop",

  /**
   * Classic web app.
   */
  web = "web",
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
export type DotviewerEnvArguments =
  {
    compilationTarget: CompilationTarget,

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
