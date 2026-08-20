////////////////////////////////////////////////////////////////////////////////
// WEBPACK COMPILATION SCRIPT
////////////////////////////////////////////////////////////////////////////////

// Available scripts (type into the command line when in project root):
// (see package.json)

// Build: npm run build
// - does development build of the application
// - no minification, no obfuscation, ...
// - initial build is slower, sub-sequential builds are faster due to caching

// Deploy: npm run deploy
// - does production build of the application
// - minified, obfuscated, ...
// - slowest build, it's slow every time (because no caching, minification, etc.)

// Watch: npm run watch
// - similar to Build, but after the initial build, it watches for changes
//   and rebuilds the application when a change occurs (you may have to shift
//   focus from IDE to another window so the IDE will actually save the file
//   and thus the watch operation will be triggered)
// - use this during the development, builds are faster then those in Build
// - if you change anything in this webpack script, you need to stop the command
//   and launch it again otherwise new changed won't be picked

////////////////////////////////////////////////////////////////////////////////

import {AppAudienceTypes} from "./app/src/types/enums";
import {AppInfo} from "./app/src/types/types";
import {
  CompilationModes,
  CompilationTarget,
  DotviewerBuildOptions, PackageJson
} from "./utils/types";

import webpack, {DefinePlugin} from "webpack";
import path from 'path';
import {getIfUtils, removeEmpty} from "webpack-config-utils";

import HtmlWebpackPlugin from "html-webpack-plugin";
import CleanWebpackPlugin from "clean-webpack-plugin";

// TODO use TerserPlugin instead???
import UglifyJsPlugin  from "uglifyjs-webpack-plugin";
import TerserPlugin from 'terser-webpack-plugin';

import MiniCssExtractPlugin from "mini-css-extract-plugin";
import OptimizeCSSAssetsPlugin from "optimize-css-assets-webpack-plugin";

import WebpackShellPluginNext from "webpack-shell-plugin-next";
import fse from "fs-extra";
import {
  getCurrentLocalTimeString, getLastGitCommitShaHash,
  webpackPluginDeleteFileFactory,
} from "./utils/WebpackUtils";

import cssnano from "cssnano";
import {
  ConfigNames,
  dotviewerConfigToUseName,
  dotviewerInitConfigs, getDestinationDir, getOutputHtmlFilename
} from "./config/config_variables";

const PACKAGE: PackageJson = require ("./package.json");

////////////////////////////////////////////////////////////////////////////////
// WEBPACK CONFIG
////////////////////////////////////////////////////////////////////////////////

/**
 * When set to `true`, composed GLSL shaders will be outputted to the compilation
 * directory (when building for production, along with source maps, reserved
 * words etc.).
 */
const OUTPUT_SHADER_BUILD_INFO = false;

module.exports = (env: any, opts: webpack.Configuration) =>
{
  console.log ("env:", env);
  console.log ("opts:", opts);

  ////////////////////////////////////////
  // SAFETY CHECKS
  ////////////////////////////////////////

  // terminate if mode is "none", it may fuck up lookup into objects
  // with {[mode in CompilationMode]: string} or similar type, since we didn't
  // take the "none" mode into account
  if (opts.mode === "none")
  {
    throw new Error("The mode option is 'none'. Please use either 'development' or 'production' mode.");
  }

  //////////////////////////////////////////////////////////////////////////////
  // COMPILATION OPTIONS
  //////////////////////////////////////////////////////////////////////////////

  const buildOptions: DotviewerBuildOptions =
    {
      initConfigToUseName: dotviewerConfigToUseName,

      initConfigToUse: dotviewerInitConfigs[dotviewerConfigToUseName],

      applicationTitle:
        {
          development: `dotv ${getCurrentLocalTimeString()}`,
          production: dotviewerInitConfigs[dotviewerConfigToUseName].buildOptions.outputHtmlTitle,
        },

      destinationDir: getDestinationDir,

      destinationDirsForStartElectronAppScript:
        {
          development: getDestinationDir["development"](dotviewerConfigToUseName as ConfigNames),
          production: getDestinationDir["production"](dotviewerConfigToUseName as ConfigNames),
        },

      sourceMap:
        {
          development: true,
          production: false,
        },

      minimizeCss:
        {
          development: false,
          production: true,
        },

      // TODO currently commented out until we make Electron compilation for Dotviewer
      // electronTargetBuildOpts:
      //   {
      //     mainThreadFilepath: "./src/targets/electron/main/main.ts",
      //     rendererThreadFilepath: "./src/targets/electron/renderer/renderer.ts",
      //
      //     outputDir:
      //       {
      //         unpackaged: "desktop_unpackaged/",
      //         packaged: "desktop_packaged/",
      //       },
      //
      //     electronPackaging:
      //       {
      //         extraResource: DOTVIEWER_EXTRA_RESOURCE_DIR,
      //         packageForAllPlatforms: false,
      //         asar: false,
      //
      //         iconOptions:
      //           {
      //             imageToGenerateIconFrom: path.join ("./", "assets/images/icons/dotviewer_icon.svg"),
      //             iconBaseFilename: "dotviewer",
      //             outputDirectory: null,
      //           },
      //
      //         // replace dots with underscores in the final zip filename, just to be sure
      //         zipFileName: `dotviewer_v${replaceDotsWithUnderscores (PACKAGE.version)}.zip`,
      //       },
      //
      //   },
    };

  ////////////////////////////////////////
  // UTILS
  ////////////////////////////////////////

  const {ifDevelopment, ifProduction} = getIfUtils (opts.mode);

  ////////////////////////////////////////
  // MODE-SPECIFIC VARIABLES
  ////////////////////////////////////////

  // Some config variables are depending on the mode, so we have to perform
  // a lookup to get correct value for the current mode.

  const compilationModeEnv: CompilationModes = opts.mode;

  const destinationDir: string = buildOptions.destinationDir[compilationModeEnv](buildOptions.initConfigToUseName);

  // TODO currently commented out until we make Electron compilation for Dotviewer
  //const outputPathElectronUnpackaged = path.resolve (__dirname, destinationDir, buildOptions.electronTargetBuildOpts.outputDir.unpackaged);
  //const outputPathElectronPackaged = path.resolve (__dirname, destinationDir, buildOptions.electronTargetBuildOpts.outputDir.packaged);
  // FIXME extract "web" and add to BuildOptions
  //const outputPathWeb = path.resolve (__dirname, destinationDir, "web");
  const outputPathWeb = path.resolve (__dirname, destinationDir); // TODO append web?

  // FIXME should do a regular switch...
  let outputPath: string;
  if (env.compilationTarget === "desktop")
  {
    if (env.packageApp)
    {
      outputPath = "TODO";
      // TODO currently commented out until we make Electron compilation for Dotviewer
      //outputPath = outputPathElectronPackaged;
    }
    else
    {
      outputPath = "TODO";
      // TODO currently commented out until we make Electron compilation for Dotviewer
      //outputPath = outputPathElectronUnpackaged;
    }
  }
  else
  {
    outputPath = outputPathWeb;
  }

  // Sometimes we need to exclude packages from importing (e.g. fs package), and
  // that must be done at compilation time
  const appPreprocessorOpts =
    {
      __PREPROC__IS_ELECTRON_APP: (env.compilationTarget === CompilationTarget.desktop),
      "ifdef-verbose": true, // add this for verbose output
    };

  /////////////////////////////////////

  const CSSModuleLoader =
    {
      loader : "css-loader",
      options:
        {
          modules       : true,
          // FIXME
          //sourceMap     : buildOptions.sourceMap[compilationModeEnv],
          sourceMap     : true,
          // it's important to set .localIdentName like this, otherwise generated CSS names (in CSS) and CSS names in code (in HTML markup) won't match
          localIdentName: "[path]___[name]__[local]___[hash:base64:5]",

          // FIXME: .minimize causes "options should NOT have additional properties" compilation error
          // TODO: verify the CSS is minimized in production (via other mechanism, e.g. uglification, optimize-css-assets-webpack-plugin or something..)
          //minimize      : buildOptions.minimizeCss[compilationModeEnv],
        }
    };

  const CSSLoader =
    {
      loader : "css-loader",
      options:
        {
          modules  : false,
          // FIXME
          //sourceMap: buildOptions.sourceMap[compilationModeEnv],
          sourceMap: true,
          localIdentName: "[path]___[name]__[local]___[hash:base64:5]",
        }
    };

  const MiniCssExtractPluginLoader =
    {
      loader: MiniCssExtractPlugin.loader,
      options:
        {
          // This is super important for images in our SASS/CSS files to load
          // correctly. The problem is that urls in stylesheets don't get
          // overwritten to the correct location of assets folder. By using the
          // following public path, we point the urls in stylesheets to the
          // correct location from within assets/ can be correctly resolved.
          // (essentially, what this option does is that it will prepend the
          // following public path to all urls found in the stylesheets.)
          publicPath: "../",
        },
    };

  const SassLoader =
    {
      loader: "sass-loader",
      options:
        {
          sassOptions:
            {
              // these will be removed in the future versions of `sass` package,
              // but since we pinned the version in our package.json, we don't
              // care about that now; silence those warning so they won't
              // pollute compilation log
              silenceDeprecations: ["legacy-js-api", "import", "global-builtin", "slash-div", "mixed-decls", "color-functions"],
            },
        },
    };

  /////////////////////////////////////

  const appInfo: AppInfo =
    {
      appAudienceType: AppAudienceTypes.DEVELOPER,
      //appAudienceType   : AppAudienceTypes.STANDALONE,
      //modelBaseDirectory: "model/",
      //modelBaseDirectory: "../../../pointclouds/piskovna/",
      //modelBaseDirectory: "../../../clouds_and_cads/surfaces/",
      //modelBaseDirectory: "../../../../../models/clouds_and_cads/regions_and_surfaces2/",
      modelBaseDirectory: "../../../models/clouds_and_cads/regions_and_surfaces2/",

      isDevBuild       : (compilationModeEnv === "development"),
      isProductionBuild: (compilationModeEnv === "production"),

      appVersion: PACKAGE.version as string,
      lastCommitHash: (compilationModeEnv === "production") ? getLastGitCommitShaHash() : undefined,

      compiledAt: new Date().toUTCString(),
    };

  /////////////////////////////////////
  // WEBPACK CONFIG
  /////////////////////////////////////

  return {

    // [comment out for cad-converter module]
    // (otherwise we would be unable to compile because of winston module)
    /*node:
      {

        fs: "empty",
      },*/


    // [uncomment for cad-converter module]
    //target: 'node',

    //target: 'electron-renderer',
    //target: 'electron-main',

    entry:
      {
        // [comment out for cad-converter module]
        app: "./app/src/index.ts",
        splash: "./app/styles/dotviewer_app-splash.scss",

        vendor:
          [
            // three
            "three",

            // main React
            "react", "react-dom",

            // supplementary React
            "prop-types", "immutability-helper", "classnames",

            // React widgets
            "rc-slider", "react-confirm-alert", "react-custom-scrollbars", "react-toggle",
          ],
      },

    //  'inline-source-map' - good, gives line numbers in source files
    //  'eval-cheap-module-source-map' - sucks, gives line numbers in eval, cannot find out (easily) line number in source
    devtool: ifProduction (buildOptions.sourceMap[compilationModeEnv] ? 'source-map' : false, buildOptions.sourceMap[compilationModeEnv] ? 'inline-source-map' : false),

    watchOptions:
      {
        aggregateTimeout: 1000,
        ignored: /node_modules/,
      },

    module:
      {
        rules: removeEmpty (
          [
            {
              test: /\.(glsl|vs|fs|vert|frag)$/,
              include: path.resolve (__dirname, "app/src/viewer/shaders"),
              use: removeEmpty (
                [
                  // load shaders
                  {
                    // our modificated shader-loader (that handles minimizing)
                    loader: path.resolve (__dirname, "utils/webpack/loaders/ShaderNextLoader/ShaderNextLoader.js"),

                    options:
                      {
                        glsl:
                          {
                            chunksPath: path.resolve ("app/src/viewer/shaders/chunks"),
                          },

                        outputToFile: OUTPUT_SHADER_BUILD_INFO ? path.join (outputPath, "_shaders_build_info/") : undefined,

                        minimize:
                          {
                            removeComments: ifProduction (true, false),
                            compress: ifProduction (true, false),
                            // removeComments: true,
                            // compress: true,
                          },

                        // Note that if you modify shaders a lot, it may be
                        // wise to turn on uglification even for development
                        // builds so you can catch potential errors early.
                        uglify: ifProduction(
                          {
                            mangleSafely: true,

                            outputSourceMaps: OUTPUT_SHADER_BUILD_INFO ? path.join (outputPath, "_shaders_build_info/") : undefined,
                            outputReservedWords: OUTPUT_SHADER_BUILD_INFO ? path.join (outputPath, "_shaders_build_info/") : undefined,

                            whitelist: [
                              // (it's preferred you don't use this and define rather via @extern in shader code itself)
                            ],
                          }
                          , false),
                      }
                  },
                ]),
            },

            // IMPORTANT: worker loader must be BEFORE babel-loader, otherwise
            // error like "You may need an appropriate loader to handle this file type."
            // will occur when TypeScript is used within worker.

            // assemble web workers
            {
              test: /\.worker\.ts$/,
              include: path.resolve (__dirname, 'app/src/viewer/js/workers'),
              use:
                {
                  loader: 'worker-loader',
                  options:
                    {
                      //name: ifProduction('js/[hash].js', 'js/[name].js'),
                      filename: ifProduction('js/[hash].js', 'js/[name].js'),

                      // note: seems like generating separate files for workers
                      // is better, but if we want to generate generate JS
                      // file per worker, we can uncomment the .inline and .fallback
                      // inline: true,
                      // fallback: false,
                    },
                },
            },

            // transpile TS/JS
            {
              test: /\.(tsx?)|(js)$/,

              // don't transpile laz-perf.js worker and stuff in node modules
              // also exclude files like something.min.js
              exclude: /node_modules|laz-perf|.*.min.js/,
              use    :
                {
                  loader : 'babel-loader',
                  options:
                    {
                      cacheDirectory: false,

                      babelrc: false,

                      presets: [
                        "@babel/react",
                        "@babel/typescript"
                      ],

                      plugins: removeEmpty ([
                        "@babel/plugin-proposal-class-properties",
                        "@babel/proposal-object-rest-spread",

                        // not necessary anymore, and also including it will
                        // make dead code elimination non-functional
                        //"@babel/transform-modules-commonjs",

                        "@babel/plugin-syntax-dynamic-import",

                        ifProduction ("transform-remove-console"),
                      ]),
                    }
                }
            },

             {
               test   : /\.(gif|png|jpe?g|svg)$/i,
               include: path.resolve (__dirname, "app/assets/"),
               use    : removeEmpty (
                 [
                   {
                     loader : "file-loader",
                     options:
                       {
                         name      : "[path][name].[ext]", // we can prepend something like "myDir/" to save all files into some dir (may be useful for saving different file definition into different folders)
                         context   : path.resolve (__dirname, "app/assets/"), // where to look for the files... also strips off app/assets from their filenames
                         outputPath: "assets/", // name of folder in root where to save stuff
                         //publicPath: "",
                       },
                   },

                   // optimize images
                   ifProduction ({
                     loader : "image-webpack-loader",
                     options:
                       {
                         bypassOnDebug: true,
                       },
                   }),
                 ]),
             },

            // transpile splash screen SASS to CSS
            // {
            //   test: /dotviewer_app-splash.scss$/,
            //   include: path.resolve (__dirname, 'app/styles'),
            //   use:
            //     [
            //       //MiniCssExtractPlugin.loader,
            //       MiniCssExtractPluginLoader,
            //       //'css-loader',
            //       CSSLoader,
            //       SassLoader,
            //     ],
            // },
            //
            //

            // transpile SASS to CSS
            {
              test: /\.scss$/,
              exclude: /\.module\.scss$/,
              use:
                [
                  //'style-loader',
                  // use instead of style loader
                  MiniCssExtractPluginLoader,

                  CSSLoader,
                  // {
                  //   loader: 'resolve-url-loader',
                  //   options: {
                  //     debug: true,
                  //     //root: path.join(__dirname, 'app/'),
                  //     includeRoot: true,
                  //   },
                  // },

                  // (uncomment to use postcss-loader and friends, here
                  //  with cssnano as an example)
                  // {
                  //   loader: 'postcss-loader',
                  //   options: {
                  //     plugins: [
                  //       cssnano({ preset: ['default',
                  //           {
                  //             // possibly some options
                  //           }] })
                  //     ],
                  //   }
                  // },

                  SassLoader,
                ]
            },

            {
              test: /\.module\.scss$/,
              use:
                [
                  MiniCssExtractPluginLoader,
                  CSSModuleLoader,
                  //postCSSLoader,

                  // {
                  //   loader: 'resolve-url-loader',
                  //   options: {
                  //     debug: true,
                  //   },
                  // },

                  SassLoader,
                ]
            },
          ]),
      },

    resolve:
      {
        extensions: [".ts", ".tsx", ".js", ".json"],

        // FIXME: probably should get rid of dotconverter into separata package, until then,
        //        we need to have this there to prevent compilation errors
        fallback: {
          "fs": false,
          "path": require.resolve("path-browserify"),
          "os": false,
          "https": false,
          "http": false,
          "zlib": false,
          "stream": false,
        },

      },

    plugins: removeEmpty (
      [
        new CleanWebpackPlugin (),

        // so we can import three.js examples (see https://gist.github.com/cecilemuller/0be98dcbb0c7efff64762919ca486a59)
        new webpack.ProvidePlugin({
          "THREE": "three",

          // for some reason, these work in ProvidePlugin and not in resolve.fallback
          process: 'process/browser',
          Buffer: ["buffer", "Buffer"],
        }),

        new HtmlWebpackPlugin ({
          title: buildOptions.applicationTitle[compilationModeEnv],
          filename: getOutputHtmlFilename (dotviewerConfigToUseName),

          template: "./app/src/ui/content/entry/index.html",

          favicon: "./app/assets/ui/images/brand/favicon.png",

          // we use custom template, so don't inject scripts and stuff automatically
          inject: false,

          // for viewport meta
          mobile: true,

          // template will identify splash screen files by this (sub)string
          splashScreenIdentifier: "splash",

          // We need to manually rewrite URLs appearing in splash screen CSS,
          // because its CSS will be inlined to the HTML file.
          splashScreenUrlRewriteForAssets: (splashScreenCss: string) =>
          {
            // rewrites all occurrences of stuff like:
            // url('../assets/some/folder/image.jpg')
            // -> rewrites to:
            // url('assets/some/folder/image.jpg')
            return splashScreenCss.replace(/url\(.*\)/, (match) => match.replace("../assets", "assets"))
          },

          minify: ifProduction (
            {
              collapseWhitespace: true,
              preserveLineBreaks: true,
            }),
        }),

        new MiniCssExtractPlugin ({
          filename: ifProduction("styles/[name].[hash].css", "styles/[name].css"),
          chunkFilename: ifProduction("styles/[id].[hash].css", "styles/[id].css"),
        }),
        
        // Delete not-needed files generated for splash screen
        // (Empty JS bundle is generated even though the splash entry is
        // just CSS/SCSS, we don't need it, so we kill it. Similarly for CSS
        // file of splash screen - it's inlined into HTML, so we don't need it).
        // We don't use fs (or fs-extra) since it doesn't accept regex and it's
        // better not to try to get out splash file name from 
        // webpack's stats.compilation object.
        ifProduction (new WebpackShellPluginNext ({
          onBuildEnd: {
            scripts: [
              `rimraf ${outputPath}/js/*splash*.js*`,
              `rimraf ${outputPath}/styles/*splash*.css*`,
            ],
            // blocking: false,
            // parallel: true
          }
        })),

        new DefinePlugin ({
          __global__APP_INFO__: JSON.stringify (appInfo),
        }),
      ]),
    
    optimization:
      {
        splitChunks:
          {
            cacheGroups:
              {
                // package vendor libraries (React, three.js etc.) separately
                vendor:
                  {
                    chunks: "initial",
                    name: "vendor",
                    test: "vendor",
                    enforce: true,
                  },
              }
          },

        minimize: true,

        minimizer: [new TerserPlugin()],

        // (UPDATE 07/2025 - Not working anymore, we have to use TersePlugin - see above)
        // minimizer: removeEmpty (
        //   [
        //     // ifProduction (new UglifyJsPlugin ({
        //     //   parallel: true,
        //     //   cache: true,
        //     //   sourceMap: buildOptions.sourceMap[compilationModeEnv],
        //     // })),
        //
        //     // matches: every CSS except the splash screen
        //     ifProduction (new OptimizeCSSAssetsPlugin ({
        //       assetNameRegExp: /^((?!splash).)*\.css$/g,
        //       // note: if we uncomment the following line, we get different
        //       // minification behavior even though the plugin uses cssnano as
        //       // the default minificator engine (most importantly for us, when
        //       // the line is uncommented, animation keyframes are renamed which
        //       // may fuck our UI)
        //       cssProcessor: cssnano,
        //     })),
        //
        //     // matches: splash screen CSS
        //     ifProduction (new OptimizeCSSAssetsPlugin ({
        //       assetNameRegExp: /.*(splash)+.*\.css$/g,
        //       cssProcessor: cssnano,
        //       cssProcessorPluginOptions:
        //         {
        //           preset: ["default", {
        //             // note: settings options from https://cssnano.co/guides/optimisations
        //             // doesn't seem to have any effect, if you need to set
        //             // them, don't use css-nano here, but instead in module.rules
        //             // through the postcss-loader
        //           }],
        //         },
        //
        //     })),
        //   ]),
      },

    output:
      {
        filename: ifProduction('js/[name].[chunkhash].bundle.js', 'js/[name].bundle.js'),
        chunkFilename: ifProduction('js/[name].[chunkhash].bundle.js', 'js/[name].bundle.js'),
        path: path.resolve (__dirname, outputPath),
      },
  };
};
