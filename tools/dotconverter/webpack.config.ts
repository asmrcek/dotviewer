////////////////////////////////////////////////////////////////////////////////
// WEBPACK COMPILATION SCRIPT (Dotconverter)
////////////////////////////////////////////////////////////////////////////////

import {
  ConverterAppInfo,
  DotconverterBuildOptions, DotconverterCompilationTarget,
  DotconverterEnvArguments
} from "./utils/types";

import webpack from "webpack";
import path from "path";
import {getIfUtils, removeEmpty} from "webpack-config-utils";

import HtmlWebpackPlugin from "html-webpack-plugin";
import CleanWebpackPlugin from "clean-webpack-plugin";
//import UglifyJsPlugin  from "uglifyjs-webpack-plugin";
// UglifyJsPlugin works only for ES5 code, use this to uglify ES6 code
import TerserPlugin from "terser-webpack-plugin";

import MiniCssExtractPlugin from "mini-css-extract-plugin";
import {
  electronAppBootstrapAndPackagingPluginFactory,
} from "./utils/ElectronPackaging";
import {
  getCurrentLocalTimeString,
  replaceDotsWithUnderscores,
  webpackPluginSaveWebpackBuildOptionsToDiskFactory
} from "../../utils/WebpackUtils";

import fse from "fs-extra";

import {
  DESTINATION_DIR,
  DOTCONVERTER_OUTPUT_HTML_FILENAME,
  CONVERTER_EXTRA_RESOURCE_DIR,
} from "./config/config_variables";
import {CompilationModes} from "../../utils/types";

const DefinePlugin = webpack.DefinePlugin;

import CopyWebpackPlugin from "copy-webpack-plugin";

//import WebpackShellPlugin  from "webpack-shell-plugin";
const PACKAGE = require ("./package.json");

// TODO Node.js compilation target probably won't work? Not tested. Will it be even used? Watch out for preprocessor directive about electron, it may be that we're excluding some important stuff like fse for node.js compilation target...

////////////////////////////////////////////////////////////////////////////////
// COMPILATION OPTIONS
////////////////////////////////////////////////////////////////////////////////

const pathToDotviewerRoot = "../../";

const buildOptions: DotconverterBuildOptions =
  {
    applicationTitle:
      {
        development: `dotc ${getCurrentLocalTimeString()}`,
        production: `Dotconverter ${PACKAGE.version}`,
      },

    destinationDir: DESTINATION_DIR,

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

    outputDirectoryNode: "node/",

    electronTargetBuildOpts:
      {
        mainThreadFilepath: "./src/targets/electron/main/main.ts",
        rendererThreadFilepath: "./src/targets/electron/renderer/renderer.ts",

        outputDir:
          {
            unpackaged: "desktop_unpackaged/",
            packaged: "desktop_packaged/",
          },

        electronPackaging:
          {
            extraResource: CONVERTER_EXTRA_RESOURCE_DIR,
            packageForAllPlatforms: false,
            asar: false,

            iconOptions:
              {
                imageToGenerateIconFrom: path.join (pathToDotviewerRoot, "app/assets/icons/dotconverter_icon.svg"),
                iconBaseFilename: "dotconverter",
                outputDirectory: null,
              },

            // replace dots with underscores in the final zip filename, just to be sure
            zipFileName: `dotconverter_v${replaceDotsWithUnderscores (PACKAGE.version)}.zip`,
          },
      },
  };

////////////////////////////////////////////////////////////////////////////////
// WEBPACK CONFIG
////////////////////////////////////////////////////////////////////////////////

module.exports = (env: DotconverterEnvArguments, opts: webpack.Configuration) =>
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

  const destinationDir = buildOptions.destinationDir[compilationModeEnv];

  const outputPathElectronUnpackaged = path.resolve (__dirname, destinationDir, buildOptions.electronTargetBuildOpts.outputDir.unpackaged);
  const outputPathElectronPackaged = path.resolve (__dirname, destinationDir, buildOptions.electronTargetBuildOpts.outputDir.packaged);

  console.log("outputPathElectronUnpackaged: ", outputPathElectronUnpackaged);

  const outputPathNode = path.resolve (__dirname, destinationDir, buildOptions.outputDirectoryNode);

  // console.log("compilationModeEnv: ", compilationModeEnv);
  // console.log("destinationDir: ", destinationDir);
  // console.log("outputPathElectronUnpackaged: ", outputPathElectronUnpackaged);
  // console.log("outputPathElectronPackaged: ", outputPathElectronPackaged);

  const converterAppInfo: ConverterAppInfo =
    {
      appVersion: PACKAGE.version,
      appName: PACKAGE.name,
      compilationTarget: env.compilationTarget,
      compilationMode: compilationModeEnv,
      isDevBuild: (compilationModeEnv === "development"),
      isProductionBuild: (compilationModeEnv === "production"),
      isPackagedElectronApp: (env.compilationTarget === DotconverterCompilationTarget.desktop) && env.packageApp,

      features:
        {
          // FIXME disable those two if not privileged audience or something..
          explicitViewerPreviewScreen: true,
          previewActions: true,
        },
    };

  // it's not sufficient to just inject converterAppInfo object into compiled app, since
  // sometimes we need to exclude packages from importing (e.g. fs package), and
  // that must be done at compilation time
  const appPreprocessorOpts =
    {
      ...converterAppInfo,

      __PREPROC__IS_ELECTRON_APP: (env.compilationTarget === DotconverterCompilationTarget.desktop),
      __PREPROC__IS_PRIVILEGED_AUDIENCE: true,
      "ifdef-verbose": true, // add this for verbose output
    };

  ////////////////////////////////////////////

  // FIXME will need to alter after updating to new version since there was a breaking change in new version, see https://github.com/webpack-contrib/css-loader/pull/937
  const CSSModuleLoader =
    {
      loader : "css-loader",
      options:
        {
          modules       : true,
          sourceMap     : buildOptions.sourceMap[compilationModeEnv],
          // it's important to set .localIdentName like this, otherwise generated CSS names (in CSS) and CSS names in code (in HTML markup) won't match
          localIdentName: "[path]___[name]__[local]___[hash:base64:5]",

          // necessary, otherwise we cannot use css modules stuff like "composes" in our sass files
          importLoaders: 1,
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
          sourceMap: buildOptions.sourceMap[compilationModeEnv],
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

  ////////////////////////////////////////////
  // COMMON CONFIG
  ////////////////////////////////////////////

  /**
   * Shared config options.
   */
  const commonConfig: webpack.Configuration =
    {
      node: {},

      target: null,

      entry: {},

      devtool: ifProduction (
        buildOptions.sourceMap.production ? "source-map" : false,
        buildOptions.sourceMap.development ? "inline-source-map" : false
      ),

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
                test: /\.(txt|md|ogg)$/i,
                use: "raw-loader",
              },

              // Note: if you ever need web workers (maybe in the future), you
              // have to include the "worker-loader" and appropriate rule before
              // the babel loader. Also, the transpilation to JS rule (which
              // follows) will may need to be modified to exclude certain scripts
              // as well (e.g. laz-worker - if used, etc.).
              // See the webpack config of Dotviewer for that.

              // transpile to JS
              {
                test: /\.(tsx?)|(js)$/,

                // don't transpile stuff in node modules, also exclude files
                // like something.min.js
                exclude: /node_modules|.*.min.js/,
                use:
                  [
                    {
                      loader : "babel-loader",
                      options:
                        {
                          cacheDirectory: false,

                          // when babel.rc in the dotviewer root uses different
                          // config of presets/plugins than the one in
                          // the dotconverter root, the babel.rc file in the
                          // dotviewer root may cause build of dotconverter to fail,
                          // since it seems it may be favored over the babel.rc in
                          // dotconverter root.
                          // To circumvent this, we tell webpack not to work with
                          // babelrc files, and instead supply the "presets" and
                          // "options" directly here. This way, babel.rc file in
                          // dotviewer root will not fuck up our build, since
                          // webpack won't ever look for any babel.rc file.
                          babelrc: false,

                          presets: [
                            "@babel/react",
                            "@babel/typescript"
                          ],

                          plugins: removeEmpty ([
                            "@babel/plugin-proposal-class-properties",
                            "@babel/proposal-object-rest-spread",
                            "@babel/transform-modules-commonjs",
                            "@babel/plugin-syntax-dynamic-import",
                            [
                              "babel-plugin-react-css-modules",
                              {
                                "filetypes":
                                  {
                                    ".scss":
                                      {
                                        "syntax": "postcss-scss"
                                      }
                                  }
                              }
                            ],

                            ifProduction ("transform-remove-console"),
                          ]),
                        }
                    },

                    {
                      loader: "ifdef-loader",
                      options: appPreprocessorOpts,
                    },
                  ]
              },
            ]),
        },

      resolve:
        {
          extensions: [".ts", ".tsx", ".js", ".json"],
        },

      plugins: [
        new DefinePlugin ({
          __global__CONVERTER_APP_INFO__: JSON.stringify (converterAppInfo),
        }),

        // {
        //   apply: webpackPluginSaveWebpackBuildOptionsToDiskFactory (buildOptions),
        // },
      ],

      // note: optimization is run by Webpack only when in production mode
      optimization:
        {
          minimizer: removeEmpty (
            [
              new TerserPlugin ({
                terserOptions:
                  {
                    sourceMap: buildOptions.sourceMap[compilationModeEnv]
                  },

                parallel: true,
                //cache: true,

                //sourceMap: buildOptions.sourceMap[compilationModeEnv],
              }),
            ]),
        },

      output:
        {
          filename: "[name].js",
        },
    };

  ////////////////////////////////////////////
  // ELECTRON DESKTOP APP CONFIG
  ////////////////////////////////////////////

  /**
   * Config options specific to Electron desktop app (the main converter
   * application with user interface and such).
   */
  const electronAppConfig =
    {
      mainThread:
        {
          ...commonConfig,

          name: "mainThread",
          dependencies: ["rendererThread"],

          node:
            {
              ...commonConfig.node,

              // specific node options for this config:

              //( I read that it's a good thing to do this for electron apps,
              // unfortunately at the moment I cannot find source of that claim)
              __dirname: false,
            },

          target: "electron-main",

          entry:
            {
              ...(commonConfig.entry as webpack.EntryObject),

              // specific entries fot this config:
              main: buildOptions.electronTargetBuildOpts.mainThreadFilepath,
            },

          watchOptions:
            {
              ...commonConfig.watchOptions,

              // specific watch options for this config:
            },

          module:
            {
              ...commonConfig.module,

              rules: removeEmpty (
                [
                  ...commonConfig.module.rules,

                  // specific rules for this config:
                ]
              ),

              // specific module options for this config:
            },

          resolve:
            {
              ...commonConfig.resolve,

              extensions:
                [
                  ...commonConfig.resolve.extensions,

                  // specific extensions for this config:
                ],

              // specific resolve options for this config:
            },

          plugins: removeEmpty (
            [
              ...commonConfig.plugins,

              // specific plugins for this config:

            ]),

          optimization:
            {
              ...commonConfig.optimization,

              minimizer: removeEmpty ([
                ...commonConfig.optimization.minimizer,

                // specific minimizers for this config:
              ]),

              // specific optimization options for this config:
            },

          output:
            {
              ...commonConfig.output,

              // the main thread shall be always named same as is the .main field
              // in the package.json
              filename: PACKAGE.main,

              // specific output options for this config:

              path: outputPathElectronUnpackaged,
            },
        },

      rendererThread:
        {
          ...commonConfig,

          name: "rendererThread",

          node:
            {
              ...commonConfig.node,

              // add specific node options for this config:
              __dirname: false,
            },

          target: "electron-renderer",

          entry:
            {
              ...(commonConfig.entry as webpack.EntryObject),

              // add specific entries fot this config:

              renderer: buildOptions.electronTargetBuildOpts.rendererThreadFilepath,
            },

          watchOptions:
            {
              ...commonConfig.watchOptions,

              // add specific watch options for this config
            },

          module:
            {
              ...commonConfig.module,

              rules: removeEmpty (
                [
                  ...commonConfig.module.rules,

                  {
                    // note: yes, it's "oga", not "ogg"...
                    test: /\.(oga)$/i,
                    include: path.resolve (__dirname, "assets/sound"),
                    use: removeEmpty (
                      [
                        {
                          loader: 'file-loader',
                          options:
                            {
                              name: '[path][name].[ext]', // we can prepend something like "myDir/" to save all files into some dir (may be useful for saving different file definition into different folders)
                              context: path.resolve (__dirname, "assets/"), // where to look for the files... also strips off app/assets from their filenames
                              outputPath: "assets/", // name of folder in root where to save stuff
                            },
                        },
                      ]),
                  },

                      {
                        test: /\.(gif|png|jpe?g|svg)$/i,
                        include: path.resolve (__dirname, "assets/images"),
                        use: removeEmpty (
                          [
                            {
                              loader: 'file-loader',
                              options:
                                {
                                  name: '[path][name].[ext]', // we can prepend something like "myDir/" to save all files into some dir (may be useful for saving different file definition into different folders)
                                  context: path.resolve (__dirname, "assets/"), // where to look for the files... also strips off app/assets from their filenames
                                  outputPath: "assets/", // name of folder in root where to save stuff
                                  //publicPath: '../assets/',
                                  publicPath: 'assets/',
                                },
                            },

                            // optimize images
                            ifProduction ({
                              loader: "image-webpack-loader",
                              options:
                                {
                                  bypassOnDebug: true,
                                },
                            }),
                          ]),
                      },

                  // add specific rules for this config:

                  // (though we don't use them much or at all, allow also importing CSS files)
                  {
                    test: /\.css$/,
                    exclude: /\.module\.css$/,
                    use:
                      [
                        MiniCssExtractPluginLoader,
                        CSSLoader,
                      ]
                  },
                  
                  // transpile SASS to CSS
                  {
                    test: /\.scss$/,
                    exclude: /\.module\.scss$/,
                    use:
                      [
                        MiniCssExtractPluginLoader,
                        // MiniCssExtractPluginLoader,
                        // {
                        //   loader: 'resolve-url-loader',
                        //   options: {
                        //     debug: true,
                        //   },
                        // },
                        CSSLoader,

                        //postCSSLoader,

                        "sass-loader",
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

                        "sass-loader",
                    ]
                  },
                ]
              ),

              // add specific module options for this config
            },

          resolve:
            {
              ...commonConfig.resolve,

              extensions:
                [
                  ...commonConfig.resolve.extensions,

                  // add specific extensions for this config
                ],

              // add specific resolve options for this config

            },

          plugins: removeEmpty (
            [
              ...commonConfig.plugins,

              // specific plugins for this config:

              new CleanWebpackPlugin ({
                cleanOnceBeforeBuildPatterns: [outputPathElectronUnpackaged],
              }),

              new HtmlWebpackPlugin ({
                title: buildOptions.applicationTitle[compilationModeEnv],
                filename: DOTCONVERTER_OUTPUT_HTML_FILENAME,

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

              // Electron app bootstrap + potential packaging
              {
                apply: electronAppBootstrapAndPackagingPluginFactory ({
                  env: env,
                  opts: opts,
                  PACKAGE: PACKAGE,
                  electronPackagingBuildOptions: buildOptions.electronTargetBuildOpts.electronPackaging,
                  outputPathElectronUnpackaged: outputPathElectronUnpackaged,
                  outputPathElectronPackaged: outputPathElectronPackaged,
                })
              },
            ]),

          optimization:
            {
              ...commonConfig.optimization,

              minimizer: removeEmpty ([
                ...commonConfig.optimization.minimizer,

                // specific minimizers for this config:
              ]),

              // specific optimization options for this config:
            },

          output:
            {
              ...commonConfig.output,

              // specific output options for this config:

              path: outputPathElectronUnpackaged,
            },
        },
    };

  ////////////////////////////////////////////
  // NODE.JS APP CONFIG
  ////////////////////////////////////////////

  /**
   * Config options specific to Node.js app.
   */
  const nodeAppConfig =
    {
      ...commonConfig,

      node:
        {
          ...commonConfig.node,
        },

      target: "node",

      entry:
        {
          ...(commonConfig.entry as webpack.EntryObject),

          // add specific entries fot this config:

          dotconverter: "./src/targets/node/index.ts",
        },

      watchOptions:
        {
          ...commonConfig.watchOptions,

          // add specific watch options for this config
        },

      module:
        {
          ...commonConfig.module,

          rules: removeEmpty (
            [
              ...commonConfig.module.rules,

              // add specific rules for this config:
            ]
          ),

          // add specific module options for this config
        },

      resolve:
        {
          ...commonConfig.resolve,

          extensions:
            [
              ...commonConfig.resolve.extensions,

              // add specific extensions for this config
            ],

          // add specific resolve options for this config
        },

      plugins: removeEmpty (
        [
          ...commonConfig.plugins,

          // specific plugins for this config:

          new CleanWebpackPlugin ({
            cleanOnceBeforeBuildPatterns: [outputPathNode],
          }),

          // copy over extra resources
          new CopyWebpackPlugin({
            patterns: [
              {

                from: CONVERTER_EXTRA_RESOURCE_DIR,

                // place into root of the output folder
                to: path.join(outputPathNode, CONVERTER_EXTRA_RESOURCE_DIR),
              },
            ]
          }),

          // we need to prepend shebang with magical string so the output file
          // can be actually a CLI application
          new webpack.BannerPlugin ({
            banner: '#!/usr/bin/env node',
            raw: true,
          }),
        ]),

      optimization:
        {
          ...commonConfig.optimization,

          minimizer: removeEmpty ([
            ...commonConfig.optimization.minimizer,

            // specific minimizers for this config:
          ]),

          // specific optimization options for this config:
        },

      output:
        {
          ...commonConfig.output,

          // specific output options for this config:

          path: outputPathNode,
        },
    };

  ////////////////////////////////////////////
  // RETURN APPROPRIATE COMPILATION CONFIG
  ////////////////////////////////////////////

  switch (env.compilationTarget)
  {
    case "desktop":
    {
      return [
        electronAppConfig.mainThread,
        electronAppConfig.rendererThread,
      ];
    }
    break;

    case "node":
    {
      return [
        nodeAppConfig,
      ];
    }
    break;

    default:
    {
      throw new Error(`Cannot compile app - unknown compilation target '${env.compilationTarget}'.`);
    }
    break;
  }
};
