////////////////////////////////////////////////////////////////////////////////
// WEBPACK COMPILATION SCRIPT
////////////////////////////////////////////////////////////////////////////////

// Available scripts (type into the command line when in project root):
// (see package.json)

// Build: npm run build
// - does development build of the application
// - no minification, no obfuscation, ...
// - initial build is slower (around 40-60s), sub-sequential builds are
//   faster due to caching (4-10s)

// Deploy: npm run deploy
// - does production build of the application
// - minified, obfuscated, ...
// - slowest build, it's slow every time (because no caching, minification, etc.)

// Watch: npm run watch
// - similar to Build, but after the initial build, it watches for changes
//   and rebuilds the application when a change occurs (you may have to shift
//   focus from IDE to another window so the IDE will actually save the file
//   and thus the watch operation will be triggered)
// - use this during the development, builds are faster (1-5s) then those in Build

////////////////////////////////////////////////////////////////////////////////

const webpack = require ('webpack');
const path = require ('path');
const {getIfUtils, removeEmpty} = require ('webpack-config-utils');

const HtmlWebpackPlugin = require ('html-webpack-plugin');
const CleanWebpackPlugin = require ('clean-webpack-plugin');

const UglifyJsPlugin = require ('uglifyjs-webpack-plugin');
const MiniCssExtractPlugin = require ("mini-css-extract-plugin");
const OptimizeCSSAssetsPlugin = require ("optimize-css-assets-webpack-plugin");

const WebpackShellPlugin = require ('webpack-shell-plugin');

const HardSourceWebpackPlugin = require('hard-source-webpack-plugin');

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains options for builds depending on their type (dev vs production).
 *
 * @type {Object}
 */
const buildOptions =
  {
    // output folder for packaged app
    destinationDir:
      {
        production: "dist",
        development: "build",
      },

    sourceMap:
      {
        production: false,
        development: true,
      },
  };

module.exports = env =>
{
  // console.log ("env:", env);
  // console.log ("env.production:", env.production);
  // console.log ("env.development:", env.development);

  const {ifDevelopment, ifProduction} = getIfUtils (env);

  /////////////////////////////////////
  // GRAB CURRENT BUILD OPTIONS
  /////////////////////////////////////

  const buildType = env.production ? "production" : "development";

  const curBuildOptions = {};
  for (let [optName, optValueObj] of Object.entries(buildOptions))
  {
    curBuildOptions[optName] = optValueObj[buildType];
  }

  /////////////////////////////////////
  // WEBPACK CONFIG
  /////////////////////////////////////

  return {
    entry:
      {
        //app: './app/src/index.js',
        app: './app/src/index.ts',
        splash: './app/styles/dotviewer_app-splash.scss',

        vendor:
          [
            // three
            'three',

            // main React
            'react', 'react-dom',

            // supplementary React
            'prop-types', 'immutability-helper', 'classnames',

            // React widgets
            'rc-slider', 'react-confirm-alert', 'react-custom-scrollbars', 'react-toggle',
          ],
      },

    devtool: ifProduction (curBuildOptions.sourceMap ? 'source-map' : false,
      curBuildOptions.sourceMap ? 'inline-source-map' : false), //  'inline-source-map' eval-cheap-module-source-map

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
              include: path.resolve (__dirname, 'app/src/viewer/shaders'),
              use: removeEmpty (
                [
                  // load shaders
                  {
                    loader: 'shader-loader',

                    // TODO if we ever use shader chunks, this is the options for that
                    // options: {
                    //   glsl: {
                    //     chunkPath: resolve("/glsl/chunks")
                    //   }
                    // }
                  },

                  // "uglify" shaders (remove comments from them)
                  ifProduction ({
                    loader: 'string-replace-loader',
                    options:
                      {
                        multiple:
                          [
                            // delete both multi-line and single-line comments
                            // (http://upshots.org/javascript/javascript-regexp-to-remove-comments)
                            {
                              search: (/(\/\*([\s\S]*?)\*\/)|(\/\/(.*)$)/).source,
                              replace: "\n",
                              flags: "gm",
                            },

                            // since we have deleted comments, a lot of empty
                            // newlines will pop out, so compress consecutive
                            // empty lines into single ones
                            {
                              search: /\n\s*\n/.source,
                              // looks better when we actually replace with 2 lines
                              replace: "\n\n",
                              flags: "g",
                            },
                          ],
                      },
                  }),
                ]),
            },

            // {
            //   test: /\.tsx?$/,
            //   use: 'ts-loader',
            //   exclude: /node_modules/
            // },



            // transpile JS
            {
              //test: /\.js$/,
              test: /\.(tsx?)|(js)$/,

              // don't transpile laz-perf.js worker and stuff in node modules
              exclude: /node_modules|laz-perf/,
              //exclude: /node_modules/,
              use:
                {
                  loader: 'babel-loader',
                  options:
                    {
                      cacheDirectory: false,
                      plugins: removeEmpty([
                               ifProduction("transform-remove-console"),
                             ]),
                    }
                }
            },

            // assemble web workers
            {
              test: /\.worker\.js$/,
              include: path.resolve (__dirname, 'app/src/viewer/js/workers'),
              use:
                {
                  loader: 'worker-loader',
                  options:
                    {
                      name: ifProduction('js/[hash].worker.js', 'js/[name].worker.js'),

                      // note: seems like generating separate files for workers
                      // is better, but if we want to generate generate JS
                      // file per worker, we can uncomment the .inline and .fallback
                      // inline: true,
                      // fallback: false,
                    },
                },
            },

            // we have to create separate rules for images used by viewer app
            // and for images used by UI (= images that appear in CSS/SASS files)
            ...(function loadImageAssetsRules (config)
            {
              return config.map (({include, publicPath}) =>
              {
                return {
                  test: /\.(gif|png|jpe?g|svg)$/i,
                  include: include,
                  use: removeEmpty (
                    [
                      {
                        loader: 'file-loader',
                        options:
                          {
                          name: '[path][name].[ext]', // we can prepend something like "myDir/" to save all files into some dir (may be useful for saving different file types into different folders)
                          context: path.resolve (__dirname, "app/assets/"), // where to look for the files... also strips off app/assets from their filenames
                          outputPath: 'assets/', // name of folder in root where to save stuff
                          publicPath: publicPath,
                        },
                      },

                      // optimize images
                      ifProduction ({
                        loader: 'image-webpack-loader',
                        options:
                          {
                            bypassOnDebug: true,
                          },
                      }),
                    ]),
                };
              })
            }) ([
              // rules for UI images
              {
                include: path.resolve (__dirname, 'app/assets/ui'),

                // Frankly, I'm not entirely sure that this is correct (robust).
                // Maybe it just works because assets folder is located in ../ in
                // both source and build, but whatever, it works.
                publicPath: '../assets/',
              },

              // rules for viewer images
              {
                include: path.resolve (__dirname, 'app/assets/viewer'),
                publicPath: '',
              },
            ]),

            // transpile splash screen SASS to CSS
            {
              test: /dotviewer_app-splash.scss$/,
              include: path.resolve (__dirname, 'app/styles'),
              use:
                [
                  MiniCssExtractPlugin.loader,
                  'css-loader',
                  'sass-loader',
                ],
            },

            // transpile SASS to CSS
            {
              test: /dotviewer_app.scss$/,
              include: path.resolve (__dirname, 'app/styles'),
              use:
                [
                  // TODO try style loader in dev or fuck it?
                  //ifDevelopment ('style-loader', MiniCssExtractPlugin.loader),
                  MiniCssExtractPlugin.loader,
                  {
                    loader: 'css-loader',

                    options:
                      {
                        sourceMap: curBuildOptions.sourceMap,
                      },
                  },
                  {
                    loader: "sass-loader",
                    options:
                      {
                        sourceMap: curBuildOptions.sourceMap,
                      }
                  },
                ],
            },

          ]),
      },

    resolve:
      {
        //extensions: [ '.tsx', '.ts', '.js' ],
        extensions: ['.ts', '.tsx', '.js', '.json'],
        //extensions: ['.js'],
      },

    plugins: removeEmpty (
      [
        new CleanWebpackPlugin ([curBuildOptions.destinationDir]),

        new HtmlWebpackPlugin ({
          title: ifProduction ('Dotviewer', `dotv ${new Date().toUTCString().substring(5)}`),
          filename: 'dotviewer.html',

          template: './app/src/ui/content/entry/index.html',

          favicon: './app/assets/ui/images/brand/favicon.png',

          // we use custom template, so don't inject scripts and stuff automatically
          inject: false,

          // for viewport meta
          mobile: true,

          // template will identify splash screen files by this (sub)string
          splashScreenIdentifier: "splash",

          minify: ifProduction (
            {
              collapseWhitespace: true,
              preserveLineBreaks: true,
            }),
        }),

        new MiniCssExtractPlugin ({
          filename: ifProduction('styles/[name].[hash].css', 'styles/[name].css'),
          chunkFilename: ifProduction('styles/[id].[hash].css', 'styles/[id].css'),
        }),

        // makes sequential full builds faster, watch builds seems unaffected
        //ifDevelopment (new HardSourceWebpackPlugin()),

        // delete not-needed files generated for splash screen
        // (empty JS bundle is generated even though the splash entry is
        // just CSS/SCSS, we don't need it, so we kill it)
        ifProduction (new WebpackShellPlugin ({
          onBuildEnd: [`rimraf ${curBuildOptions.destinationDir}/js/*splash*.js*`]
        })),
      ]),

    optimization:
      {
        splitChunks:
          {
            cacheGroups:
              {
                // package vendor libaries (React, three.js etc.) separately
                vendor:
                  {
                    chunks: 'initial',
                    name: 'vendor',
                    test: 'vendor',
                    enforce: true,
                  },
              }
          },

        minimizer: removeEmpty (
          [
            ifProduction (new UglifyJsPlugin ({

              parallel: true,
              cache: true,

              sourceMap: curBuildOptions.sourceMap,
            })),

            // FIXME inclusion of this plugins fucks up some of our simple sliding animations in React
            //ifProduction (new OptimizeCSSAssetsPlugin ({})),
          ]),
      },

    output:
      {
        filename: ifProduction('js/[name].[chunkhash].bundle.js', 'js/[name].bundle.js'),
        chunkFilename: ifProduction('js/[name].[chunkhash].bundle.js', 'js/[name].bundle.js'),
        path: path.resolve (__dirname, curBuildOptions.destinationDir),
      },
  };
};

