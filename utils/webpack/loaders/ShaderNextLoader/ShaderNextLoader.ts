/**
 * This is a simple webpack loader for GLSL shaders so you can import/require
 * them in your app. It will return the shader as a string.
 *
 * You can use include directives in your shader code to insert code chunks from
 * different files (chunks cannot contain include directives, tough).
 * The loader supports removal of comments and minification.
 *
 * Uglification is possible as well - to some degree, i.e. only stuff that is
 * safe to uglify will be uglified. Attribute, uniform and varying variables
 * won't be uglified. If you will be further modifying the shader at runtime
 * (e.g. by you'll prepend some define directives), you need to be extra
 * careful if the new prepended code depends on the rest of
 * the shader (and vice-versa). You can provide a "whitelist" - an array
 * containing strings (or even regular expressions, but as strings!).
 * Whitelisted stuff won't be uglified. However, it's recommended that instead
 * of providing a whitelist, you use special @extern directives directly in
 * codes of your shaders, like this:
 *
 * --- someChunk.glsl ---
 * ... (some code here)
 *
 * // @extern useDithering;
 * // @extern combine_.*;
 *
 * ... (some code here)
 *
 * ---
 *
 * In the example above, we define "useDithering" as @extern, so all occurrences
 * of it will NOT be uglified. The second @extern is actually a regex, so all
 * occurrences of stuff like "combine_this", "combine_that" won't be uglified.
 * Be careful with regexes - you need to properly escape them, in the same way
 * as if you were creating it via new RegExp().
 *
 * A nice thing is that all macros that are statically in some preprocessor
 * if, ifdef etc. directives, are automatically marked as @extern. For example:
 *
 * --- someChunk.glsl ---
 * ... (some code here)
 *
 * #if defined(point_shape_circle)
 *  ... (some code here)
 * #endif
 *
 * ... (some code here)
 *
 * ---
 *
 * The "point_shape_circle" macro will be marked as @extern automatically - you
 * DO NOT need to mark it manually.
 *
 * The whole uglification is "global" in the context of a concrete shader
 * (because all shader chunks of a concrete shader are combined into one big
 * shader file), which means that if in some
 * shader chunks there are variables/functions/whatever named e.g. "slope",
 * all occurrences of "slope" will have same combined name, even if the "slope"
 * comes from different shader chunks.
 *
 * The whole functionality is based on regular expressions, no AST analysis is
 * performed, just so you know. This means that we don't distinguish between
 * variables, functions, local variables etc. It's not something you should care
 * about, but it's good to know.
 *
 * The loader is "compatible" with shader-loader (https://www.npmjs.com/package/shader-loader, https://github.com/Makio64/shader-loader),
 * i.e. it will work as its drop-in replacement.
 *
 * The code functionality is based on regular expressions, no AST analysis is
 * performed.
 *
 * @example
 * How to use - basic example:
 *
 * // in your webpack config:
 *
 * module: {
 *    rules: [
 *      {
 *        test  : /\.(glsl|vs|fs|vert|frag)$/,
 *        loader: "shader-next-loader",
 *        options:
 *          {
 *            glsl:
 *              {
 *                chunkPath: path.resolve (__dirname, "app/shaders/chunks"),
 *              },
 * 
 *            minimize: true,
 *            uglify: false,
 *          }
 *      }
 *    ]
 *  }
 *
 * //
 *
 * In the example above, you can use include directives in your shaders like
 * this to include code chunks:
 *
 * #include <someChunk>
 * $someChunk
 *
 * (someChunk is a file located at app/shaders/chunks/someChunk.glsl)
 *
 * The result shader will be minimized (removed comments and unnecessary
 * whitespaces).
 *
 * @author tonda.smrcek@gmail.com
 */

////////////////////////////////////////////////////////////////////////////////

import {loader} from "webpack";
import path from "path";
import fs from "fs";
import util from "util";
const readFileAsync = util.promisify (fs.readFile);

const loaderUtils = require("loader-utils");
const fse = require("fs-extra");

import os from "os";

import {
  IncludeInfo, IncludeResolveTypes,
  IncludeTokenTypes,
  MinimizeOpts,
  ShaderNextLoaderOpts, UglifyOpts
} from "./types";
import {
  defaultMinimizeOpts, defaultUglifyOpts,
  includeTokenRegexesMap,
  includeTokenResolveTypeMap
} from "./constants";
import {
  gatherSpecialVariables,
  generateReservedWordsAsBigRegex,
  GLSL_reservedWords,
} from "./ShaderNextLoaderUtils";

////////////////////////////////////////////////////////////////////////////////
// LOADER
////////////////////////////////////////////////////////////////////////////////

export default function shaderNextLoader (this: loader.LoaderContext, source: string)
{
  //////////////////////////////////////////////////////
  // SHADER FINAL CODE
  //////////////////////////////////////////////////////

  /**
   * The final shader code after insertion of includes, possibly after
   * minification etc.
   */
  let finalShaderCode: string;

  /**
   * The final shader code returned from the loader. It's .finalShaderCode in
   * a form of a module export.
   */
  let finalShaderCodeForExport: string;

  //////////////////////////////////////////////////////
  // OPTIONS RETRIEVAL
  //////////////////////////////////////////////////////

  const options: ShaderNextLoaderOpts = loaderUtils.getOptions(this) || {};

  const localChunksPath = (options.glsl && options.glsl.chunksPath)
    ? options.glsl.chunksPath
    : this.context;

  const exactResolveRootPath = (options.glsl && options.glsl.exactResolveRootPath)
    ? options.glsl.exactResolveRootPath
    : this.context;

  let outputToFilePath: string;
  if (options.outputToFile)
  {
    const filename = `shader-next-loader__${path.basename (this.resourcePath)}`;

    // no directory specified, save to current working directory
    if (options.outputToFile === true)
    {
      outputToFilePath = path.resolve (process.cwd(), filename);
    }
    else
    {
      outputToFilePath = path.resolve (options.outputToFile, filename);
    }
  }

  let minimizeOpts: MinimizeOpts;
  if (options.minimize)
  {
    // shorthand specification
    if (options.minimize === true)
    {
      const minimizeOpts_: MinimizeOpts =
        {
          removeComments: true,
          compress: true,
        };

      minimizeOpts = minimizeOpts_;
    }
    // specified by object
    else
    {
      // compression of code whose comments aren't removed is currently not supported
      if (options.minimize.compress && !options.minimize.removeComments)
      {
        console.warn(`shader-next-loader: minimize.compress option set to true, but minimize.removeComments is false/undefined, which is prohibited. Setting minimize.removeComments to true.`);

        minimizeOpts = JSON.parse (JSON.stringify(options.minimize));
        minimizeOpts.removeComments = true;
      }
      else
      {
        minimizeOpts = options.minimize;
      }
    }
  }
  // omitted, use default
  else
  {
    minimizeOpts = defaultMinimizeOpts;
  }

  let uglifyOpts: UglifyOpts;
  if (options.uglify)
  {
    // currently, we don't support uglification when comments aren't removed
    if (!minimizeOpts.removeComments)
    {
      console.warn(`shader-next-loader: uglification turned on, but minimize.removeComments option set to true, but minimize.removeComments is false/undefined, which is prohibited. Setting minimize.removeComments to true.`);

      minimizeOpts = JSON.parse (JSON.stringify(minimizeOpts || {}));
      minimizeOpts.removeComments = true;
    }

    // shorthand specification
    if (options.uglify === true)
    {
      const uglifyOpts_: UglifyOpts =
        {
          mangleSafely    : true,
          outputSourceMaps: true,
          whitelist       : [],
          outputReservedWords: false,
        };

      uglifyOpts = uglifyOpts_;
    }
    // specified by object
    else
    {
      if ((options.uglify.whitelist && (Object.keys(options.uglify.whitelist).length > 0)) && !options.uglify.mangleSafely)
      {
        console.warn(`shader-next-loader: whitelist of names for uglification (name mangling) specified, but uglify.mangleSafely is set to false/undefined. Specification of whitelist will have no effect, since shader won't be uglified.`);
      }
      
      uglifyOpts = JSON.parse (JSON.stringify(options.uglify));
    }
  }
  else
  {
    uglifyOpts = defaultUglifyOpts;
  }

  if (uglifyOpts.outputSourceMaps)
  {
    const filename = `shader-next-loader__sourceMap__${path.basename (this.resourcePath)}.json`;

    // no directory specified, save to current working directory
    if (uglifyOpts.outputSourceMaps === true)
    {
      uglifyOpts.outputSourceMaps = path.resolve (process.cwd(), filename);
    }
    else
    {
      uglifyOpts.outputSourceMaps = path.resolve (uglifyOpts.outputSourceMaps, filename);
    }
  }

  if (uglifyOpts.outputReservedWords)
  {
    const filename = `shader-next-loader__reservedWords__${path.basename (this.resourcePath)}.json`;

    // no directory specified, save to current working directory
    if (uglifyOpts.outputReservedWords === true)
    {
      uglifyOpts.outputReservedWords = path.resolve (process.cwd(), filename);
    }
    else
    {
      uglifyOpts.outputReservedWords = path.resolve (uglifyOpts.outputReservedWords, filename);
    }
  }

  //////////////////////////////////////////////////////
  // WEBPACK LOADER STUFF
  //////////////////////////////////////////////////////

  if (this.cacheable)
  {
    this.cacheable();
  }

  const callback = this.async();

  //////////////////////////////////////////////////////
  // SHADER LOADER EXECUTION
  //////////////////////////////////////////////////////

  const shaderProcessing = new ShaderComposer ({
    origShaderCode: source,
    loaderContext: this,
  });

  shaderProcessing.composeShader (localChunksPath, exactResolveRootPath).then (composedShaderCode =>
  {
    if (options.minimize || options.uglify)
    {
      const optimizedCode = ShaderOptimizator.optimizeShader (composedShaderCode, minimizeOpts, uglifyOpts, this.resourcePath);

      return Promise.resolve (optimizedCode);
    }
    else
    {
      return Promise.resolve (composedShaderCode);
    }
  }).then (shaderCode =>
  {
    finalShaderCode = shaderCode;

    if (options.outputToFile)
    {
      // TODO catch errors?
      fse.outputFileSync (outputToFilePath, finalShaderCode);

      console.log(`\nshader-next-loader: Processed shader source '${this.resourcePath}' saved at '${outputToFilePath}'.\n`);
    }

    finalShaderCodeForExport = `module.exports = ${JSON.stringify(finalShaderCode)}`;

    callback (null, finalShaderCodeForExport);
  });
};

////////////////////////////////////////////////////////////////////////////////
// COMPOSER AND OPTIMIZATOR
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains method for producing "composed shader code", i.e. shader code where 
 * include tokens are replaced by referenced include chunks (shader code chunks).
 */
class ShaderComposer
{
  private readonly loaderContext: loader.LoaderContext;

  /**
   * The original shader code how it was received into the loader.
   */
  private readonly origShaderCode: string;

  /**
   * The original shader code with comments stripped off.
   */
  private readonly noCommentsOrigShaderCode: string;

  /**
   * Shader code with all includes (i.e. chunks) inserted. Otherwise unmodified.
   */
  private composedShaderCode: string;

  /**
   * Dictionary with information about includes (chunks) in the shader code.
   */
  private shaderIncludes: {[id: string]: IncludeInfo} = {};

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      origShaderCode,
      loaderContext,
    }:
      {
        origShaderCode: string,
        loaderContext: loader.LoaderContext,
      })
  {
    this.loaderContext = loaderContext;

    this.origShaderCode = origShaderCode;
    this.noCommentsOrigShaderCode = ShaderOptimizator.removeComments (origShaderCode);
  }

////////////////////////////////////////////////////////////////////////////////
// --- METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Transforms the original shader code such that all include tokens will be
   * replaced by the corresponding shader code chunks.
   *
   * @returns   promise that resolves to shader code with includes chunks inserted
   */
  async composeShader (localChunksPath: string, exactResolveRootPath: string)
  {
    const includeInfos = ShaderComposer.parseAllIncludes (this.noCommentsOrigShaderCode);

    if (includeInfos.length > 0)
    {
      // note: it's better to save under token rather than
      // identifier (if we save under identifier, then if we include chunk in
      // shader twice - once in $ style and once with # style, the first include
      // won't be actually included; including chunk twice will probably
      // result in shader compilation error with most of shader source codes,
      // though...)
      includeInfos.forEach (includeInfo => this.shaderIncludes[includeInfo.includeToken] = includeInfo);

      await Promise.all (
        Object.values (this.shaderIncludes)
              .map (includeInfo => this.loadIncludeChunkFromDisk (includeInfo, localChunksPath, exactResolveRootPath))
      );
    }

    this.composedShaderCode = this.insertIncludesContentIntoShader (this.origShaderCode);

    return this.composedShaderCode;
  }

  //////////////////////////////////////////////////////////////////////////////
  // INCLUDE TOKENS PARSING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Parses shader code (code should be already with comments stripped off) for
   * all includes.
   * 
   * @param   noCommentsShaderCode  shader code with comments removed (otherwise unmodified)
   * @returns                       array with information about all includes in the shader
   */
  private static parseAllIncludes (noCommentsShaderCode: string)
  {
    const dollarLocalIncludeInfos = ShaderComposer.parseIncludesOfTokenType (noCommentsShaderCode, IncludeTokenTypes.DOLLAR);
    const hashLocalIncludeInfos = ShaderComposer.parseIncludesOfTokenType (noCommentsShaderCode, IncludeTokenTypes.HASH);

    const allLocalIncludeInfos: IncludeInfo[] = [
      ...dollarLocalIncludeInfos,
      ...hashLocalIncludeInfos,
    ];

    return allLocalIncludeInfos;
  }

  private static doesShaderCodeContainIncludes (noCommentsShaderCode: string)
  {
    return (ShaderComposer.parseAllIncludes (noCommentsShaderCode).length > 0);
  }

  /**
   * Finds specified include tokens in shader code (tokens instructs us to
   * insert a shader chunk at the token location).
   *
   * @param   noCommentsShaderCode  code of the shader, with comments already removed
   * @param   includeTokenType      which include token type we shall parse from code
   * @returns                       array with information about includes of specified token type
   */
  private static parseIncludesOfTokenType (noCommentsShaderCode: string, includeTokenType: IncludeTokenTypes)
  {
    const includeTokenRegex = new RegExp (includeTokenRegexesMap.get(includeTokenType));

    const includeInfos: IncludeInfo[] = [];

    let curMatch: RegExpExecArray;
    while ((curMatch = includeTokenRegex.exec(noCommentsShaderCode)) !== null)
    {
      // e.g. "$clipping", "#include <clipping>"
      const includeToken = curMatch[0];

      // e.g. "clipping"
      const includeIdentificator = curMatch[1];
      if (!includeIdentificator)
      {
        console.error (`Match: `, includeToken);
        throw new Error (`Cannot extract include identificator from match.`);
      }

      const includeInfo: IncludeInfo =
        {
          includeToken,
          includeIdentificator,
          includeTokenType,
          includeResolveType: includeTokenResolveTypeMap.get (includeTokenType),
          // will be retrieved later
          includeContent: "",
        };

      includeInfos.push (includeInfo);
    }

    return includeInfos;
  }

  /**
   * Loads content of include token (shader chunk) from the disk.
   *
   * @param   includeInfo           information about the include token
   * @param   localChunksPath       absolute path on disk where we should look for local includes (local chunks), i.e. include referenced like #include <clipping>
   * @param   exactResolveRootPath  aboslute path on disk from which we should resolve "exact" includes, i.e. includes referenced like #include "../../clipping.glsl"
   * @returns                       content of include (shader chunk)
   */
  private async loadIncludeChunkFromDisk (includeInfo: IncludeInfo, localChunksPath: string, exactResolveRootPath: string)
  {
    const {includeIdentificator, includeResolveType} = includeInfo;

    let chunkPath: string;

    switch (includeResolveType)
    {
      case IncludeResolveTypes.LOCAL:
      {
        // no extension in the identificator, assume glsl
        if (path.extname (includeIdentificator) === "")
        {
          chunkPath = path.resolve (localChunksPath, `${includeIdentificator}.glsl`);
        }
        else
        {
          chunkPath = path.resolve (localChunksPath, includeIdentificator);

          // note: If we have a chunk like "clipping.something.glsl" in our
          // chunks directory, we cannot include it with e.g. #include <clipping.something>,
          // since then the code above will assume that extension is ".something".
          // Let's hope nobody names their chunks like that.
          // Such chunk would need to be included e.g. like #include <clipping.something.glsl>
        }
      }
      break;

      case IncludeResolveTypes.EXACT:
      {
        chunkPath = path.resolve (exactResolveRootPath, includeIdentificator);
      }
      break;

      default:
      {
        throw new Error (`shader-next-loader: Unknown include resolve type.`);
      }
    }

    this.loaderContext.dependency (chunkPath);

    return readFileAsync (chunkPath, "utf-8")
      .then (origShaderChunkCode =>
      {
        const noCommentsShaderChunkCode = ShaderOptimizator.removeComments (origShaderChunkCode);
        if (ShaderComposer.doesShaderCodeContainIncludes(noCommentsShaderChunkCode))
        {
          throw new Error(`shader-next-loader: Shader chunks cannot contain include tokens, only the main shader file can. Please remove include tokens from shader chunk '${chunkPath}'.`);
        }

        includeInfo.includeContent = origShaderChunkCode;
      })
      .catch (err =>
      {
        console.error (`shader-next-loader: Unable to load shader chunk '${includeIdentificator}': \n ${err.toString()}`);
      });
  }

  /**
   * Inserts contents of include tokens (shader chunks) into the shader code
   * at the place where the tokens are written.
   *
   * @param   origShaderCode
   * @returns                 shader code where include tokens were replaced by contents of include (shader) chunks
   */
  private insertIncludesContentIntoShader (origShaderCode: string)
  {
    let shaderCodeWithIncludesInserted = origShaderCode;

    Object.values (this.shaderIncludes).forEach ((includeInfo: IncludeInfo) =>
    {
      let regex: RegExp;
      switch (includeInfo.includeTokenType)
      {
        case IncludeTokenTypes.DOLLAR:
        {
          // We must prepend \ (actually \\ since it needs to be escaped) so the
          // $ is actually recognized as plain char and not a special char.
          // We must also append \b so e.g. chunk include "$foo" won't be
          // matched also in "$fooBar"
          regex = new RegExp ("\\" + includeInfo.includeToken + "\\b", "gi");
        }
        break;

        case IncludeTokenTypes.HASH:
        {
          regex = new RegExp (includeInfo.includeToken, "gi");
        }
        break;

        default:
        {
          throw new Error(`Unknown include style of chunk, cannot replace it.`);
        }
      }

      shaderCodeWithIncludesInserted = shaderCodeWithIncludesInserted.replace (regex, includeInfo.includeContent);
    });

    return shaderCodeWithIncludesInserted;
  }
}

/**
 * Namespace that contains methods for shader code optimizations (minification,
 * uglification, ...).
 */
class ShaderOptimizator
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor()
  {
    // empty, no member methods so far
  }

////////////////////////////////////////////////////////////////////////////////
// --- METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UTILS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Removes both single-line and multi-line comments from the given string.
   */
  static removeComments (code: string)
  {
    let newContent = code;

    // remove comments
    newContent = newContent.replace (/(\/\*([\s\S]*?)\*\/)|(\/\/(.*)$)/gm, "\n");

    // collapse consecutive empty lines into a single one
    newContent = newContent.replace (/\n\s*\n/g, "\n\n");

    return newContent;
  }

  /**
   * Gathers all macros that are statically defined within shader code, i.e.
   * macros from constructs like this:
   *
   * #define someMacro
   *
   * #if defined(anotherMacro)
   *
   * etc.
   *
   * @param   noCommentsCode
   * @returns                 list of macro names statically defined in shader
   */
  private static gatherLocalMacroIdentifiers (noCommentsCode: string)
  {
    const localMacroIdentifiers: string[] = [];
    const macroRegex = /#define\s*(\w*)/gm;

    let curMatch: RegExpExecArray;
    while ((curMatch = macroRegex.exec(noCommentsCode)) !== null)
    {
      // e.g. "$clipping", "#include <clipping>"
      const macroToken = curMatch[0];

      const macroIdentificator = curMatch[1];
      if (!macroIdentificator)
      {
        console.error (`Match: `, macroToken);
        throw new Error (`Cannot extract macro identificator from match.`);
      }

      localMacroIdentifiers.push (macroIdentificator);
    }

    return localMacroIdentifiers;
  }

  /**
   * Gathers @extern declarations from the shader code, i.e. stuff like this:
   *
   * // @extern someVariableOrMacroNameThatWillBeInjectedAtRuntime;
   * // @extern filter_.*;
   *
   * Extern declarations may be actually regular expressions; just beware of
   * the fact that you have to write them escaped, since they will be passed
   * to the RegExp constructor, so if you want to e.g. use \b as word boundary,
   * you need to actually write \\b.
   *
   * @param   composedShaderCode
   * @returns array of extracted extern identifiers (strings or regular expressions in from of strings)
   */
  private static gatherExternDeclarations (composedShaderCode: string)
  {
    const externalIdentifiers: string[] = [];

    // find lines like "// @extern someIdentifier;", but also lines which represent regexes like "// @extern coloring_.*;"
    //const externRegex = /\s*\/\/\s*@extern\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/gm;
    const externRegex = /\s*\/\/\s*@extern\s+(.*)\s*;/gm;

    let curMatch: RegExpExecArray;
    while ((curMatch = externRegex.exec(composedShaderCode)) !== null)
    {
      const externalIdentifier = curMatch[1];

      if (externalIdentifier)
      {
        externalIdentifiers.push (externalIdentifier);
      }
      else
      {
        // TODO provide more info? like from which shader, at which index?
        throw new Error (`shader-next-loader: Cannot extract external identifier name/regex.`);
      }
    }

    return externalIdentifiers;
  }

  /**
   * Returns all permutations (with repeated) of specified length, composed
   * from characters in the given alphabet.
   *
   * If you wish to know beforehand the number of such permutations, you can use
   * online calculators such as https://keisan.casio.com/exec/system/1223625156.
   *
   * For alphabet with 26 chars (e.g. lowercase english alphabet, a to z) and
   * permutation length 3, it's 17576.
   *
   * Source code from:
   * @see https://stackoverflow.com/questions/23305747/javascript-permutation-generator-with-permutation-length-parameter
   * @see https://stackoverflow.com/a/23306461
   *
   * @param alphabet            string with letters that will be used in the generated permutations
   * @param permutationLength   length of (all) permutations
   */
  private static getAllPermutations (alphabet: string, permutationLength: number): string[]
  {
    const list = [...alphabet];

    function getPermutations (list, maxLen)
    {
      // Copy initial values as arrays
      const perm = list.map (val =>
      {
        return [val];
      });

      // Our permutation generator
      function generate (perm, maxLen, currLen)
      {
        // Reached desired length
        if (currLen === maxLen)
        {
          return perm;
        }

        // For each existing permutation
        for (let i = 0, len = perm.length; i < len; i++)
        {
          const currPerm = perm.shift ();

          // Create new permutation
          for (let k = 0; k < list.length; k++)
          {
            perm.push (currPerm.concat (list[k]));
          }
        }

        // Recurse
        return generate (perm, maxLen, currLen + 1);
      }

      // Start with size 1 because of initial values
      return generate (perm, maxLen, 1);
    }

    // this will be array of string arrays, i.e.:
    // [["a", "a", "a"], ["a", "a", "b"], ...] but we want array of strings, i.e.
    // something like ["aaa", "aab", ...], so we have to convert it.
    const arrayOfPermutationArrays = getPermutations (list, 3);

    const permutations: string[] = arrayOfPermutationArrays.map (permutationArray => permutationArray.join(""));

    return permutations;
  }

  //////////////////////////////////////////////////////////////////////////////
  // UGLIFICATION, MINIFICATION, COMPRESSION...
  //////////////////////////////////////////////////////////////////////////////

  /**
   * "Uglifies" shader by renaming functions, variables etc. We try to be
   * careful, i.e. the uglification is only "local" (attribute, uniform and
   * varying varialbe names aren't uglified etc.).
   *
   * NOTE:
   * Currently, we don't support uglification of shader code from which comments
   * haven't been removed.
   *
   * @param   composedShaderCode
   * @param   noCommentsCode
   * @param   compressedShaderCode
   * @param   whitelist                       array of names (strings or even regular expressions) that will not be uglified
   * @param   outputReservedWordsToFilePath   if specified, it's filename (path) where reserved words will be saved (useful for debugging)
   * @returns                                 shader code where names have been uglified (mangled/renamed). If compressedShaderCode was given, we'll uglify that; otherwise noCommentsCode will be uglified
   */
  private static uglifyShader (
    {
      composedShaderCode,
      noCommentsCode,
      compressedShaderCode,
      whitelist,
      outputReservedWordsToFilePath,
    }:
      {
        composedShaderCode: string,
        noCommentsCode: string,
        compressedShaderCode?: string,
        whitelist?: string[],
        outputReservedWordsToFilePath?: string,
      }
  )
  {
    /////////////////////////////////////////////////////
    // RESERVED WORDS REGEX CREATION
    /////////////////////////////////////////////////////

    const localMacroIdentifiers = ShaderOptimizator.gatherLocalMacroIdentifiers (noCommentsCode);
    const externalIdentifiers: string[] = ShaderOptimizator.gatherExternDeclarations (composedShaderCode);

    // Gather attribute, uniform and varying variable identifiers.
    // We don't want to uglify these, since they're "global" - attributes and
    // uniforms exist also in JS part of code, and varyings exist in
    // corresponding fragment shader. But we want to only do local uglification,
    // i.e. uglify only stuff that is not dependent on outside code at all.
    const specialReservedIdentifiers =
      [
        ...gatherSpecialVariables (noCommentsCode, "attribute"),
        ...gatherSpecialVariables (noCommentsCode, "uniform"),
        ...gatherSpecialVariables (noCommentsCode, "varying"),
      ];

    const reservedWords = generateReservedWordsAsBigRegex ([
      ...GLSL_reservedWords,
      ...specialReservedIdentifiers,
      ...externalIdentifiers,
      ...whitelist,
    ]);
    const GLSL_allReservedStuffBigRegex = reservedWords.reservedWordsBigRegex;

    if (outputReservedWordsToFilePath)
    {
      fse.outputJsonSync(outputReservedWordsToFilePath, reservedWords.reservedWordsAsString, {spaces: 2});
    }

    /////////////////////////////////////////////////////

    let splittedByLines = noCommentsCode.split(/\r?\n/);

    // Throw out lines with preprocessor directives. We have already gathered
    // local #define macros. The rest is either external ("global") macros or
    // lines which we don't want to parse at all, e.g. lines with #pragma and
    // stuff.
    const contentWithoutPreprocessorLines = splittedByLines
      .filter (str =>
      {
        return !(/#/.test (str));
      })
      .join ("\n");

    const identifiersToUglify: string[] = [
      // add identifiers of local macros
      ...localMacroIdentifiers,
      // Find all identifiers in the code, throw out duplicates (that's the stuff
      // with Set), and filter out identifiers which are reserved.
      // @ts-ignore
      ...new Set (contentWithoutPreprocessorLines.match (plainRegexes.legalIdentifierRegex).filter (identifier =>
      {
        return !identifier.match (GLSL_allReservedStuffBigRegex);
      }))
    ];

    /////////////////////////////////////////////////////
    // UGLIFICATION
    /////////////////////////////////////////////////////

    const sourceMap = ShaderOptimizator.generateUglifySourceMap (identifiersToUglify, GLSL_allReservedStuffBigRegex);

    // if compressed code was given, we will uglify that (note: compressed code
    // also doesn't contain comments); otherwise we'll uglify code without comments
    let codeToUglify = compressedShaderCode || noCommentsCode;

    // replace original identifiers in code with their uglified names
    Object.keys (sourceMap).forEach (sourceMapKey =>
    {
      //codeToUglify = codeToUglify.replace (new RegExp(`${sourceMapKey}\\b`, "gm"), sourceMap[sourceMapKey]);

      codeToUglify = codeToUglify.replace (new RegExp(`\\b${sourceMapKey}\\b`, "gm"), sourceMap[sourceMapKey]);
    });

    return {
      uglifiedShader: codeToUglify,
      sourceMap: sourceMap,
    };
  }

  /**
   * Generates ugly names for each (exact) identifier in the passed array, and
   * makes sure that the generated ugly name isn't a reserved by GLSL or
   * forbidden.
   *
   * The resulting dictionary may (and will be) used for the actual uglification
   * of identifiers in the shader code.
   *
   * @param   identifiersToUglify   list of identifiers that will be uglified
   * @param   reservedWordsRegexp   big regular expression that encompasses all reserved GLSL identificators plus other forbidden identificators (e.g. defined macros, defined @extern names etc.)
   * @returns                       dictionary where keys are original identifiers and values are their ugly names
   */
  private static generateUglifySourceMap (identifiersToUglify: string[], reservedWordsRegexp: RegExp)
  {
    const uglificationAlphabet = "abcdefghijklmnopqrstuvwxyz";
    let uglifiedWordsLength = 3;

    // there are 17576 3-element permutations from 26 characters, if that's not
    // enough, increase to 4-element (there are 456 976 of those, which should be
    // plenty)
    if (identifiersToUglify.length > 17576)
    {
      console.warn(`shader-next-loader: increasing uglified word length from 3 to 4.`);

      uglifiedWordsLength = 4;
    }

    const availableUglyNames = ShaderOptimizator.getAllPermutations (uglificationAlphabet, uglifiedWordsLength);

    // mapping between original name -> uglified name
    const sourceMap: {[originalName: string]: string} = {};

    for (let i = 0, curUglyNameIdx = 0; i < identifiersToUglify.length; i++)
    {
      const identifierToUglify = identifiersToUglify[i];

      // iterate until allowable ugly name is found
      while (availableUglyNames[curUglyNameIdx].match(reservedWordsRegexp))
      {
        curUglyNameIdx++;

        if (curUglyNameIdx >= availableUglyNames.length)
        {
          // we ran out of available generated ugly names (we should increase uglifiedWordsLength)
          throw new Error("shader-next-loader: not enough ugly names.");
        }
      }

      sourceMap[identifierToUglify] = availableUglyNames[curUglyNameIdx++];
    }

    return sourceMap;
  }

  /**
   * Removes unnecessary whitespaces from the shader code.
   *
   * NOTE:
   * Currently doesn't support compression of shader code that is only composed,
   * i.e. it always assumes shader code without comments (composed shader code
   * with comments stripped off).
   *
   * @param   noCommentsCode      shader code with comments stripped off
   * @returns                     shader code with unnecessary whitespaces removed
   */
  private static compressShader (noCommentsCode: string)
  {
    let modifiedContent = noCommentsCode;

    // run all regexes which can be run now
    modifiedContent = modifiedContent.replace (replaceRegexes.convertTabsToWhitespaces.search, replaceRegexes.convertTabsToWhitespaces.replace);
    modifiedContent = modifiedContent.replace (replaceRegexes.simplifyFloatNumbers.search, replaceRegexes.simplifyFloatNumbers.replace);

    /////////////////////////////////////////////////////

    // split code by newlines
    let splittedByLines = modifiedContent.split (plainRegexes.newlineRegex);
    // throw out empty lines (important for correct newline insertion for # lines)
    splittedByLines = splittedByLines.filter (curStr => curStr.length > 0);

    // Run regexes on individual lines.
    // We have to be careful around lines that contain #, i.e. lines with
    // preprocessor directives.
    // Those must be on their own line.
    let nextIdx = 0;
    splittedByLines = splittedByLines
      .map (str =>
      {
        nextIdx++;

        // the current line contains a preprocessor directive
        if (/#/.test (str))
        {
          // note: we cannot move collapsing whitespaces and removing multiple
          // outside, since then we wouldn't be able to split by newlines
          // (those regexes kill newlines)
          let adjustedStrWithPreprocessorDirective = str
            .replace (replaceRegexes.collapseMultipleWhitespaces.search, replaceRegexes.collapseMultipleWhitespaces.replace)
            .replace (replaceRegexes.removeUnnecessaryWhitespaces.search, replaceRegexes.removeUnnecessaryWhitespaces.replace)
            // remove whitespace before #
            .replace (/^\s*#/, "#")
          ;

          // if the next line contains preprocessor stuff as well, we don't put
          // newline after the line (the newline will be inserted at the next
          // iteration, when next # line will be processed)
          if (/#/.test (splittedByLines[nextIdx]))
          {
            return (os.EOL + adjustedStrWithPreprocessorDirective);
          }
          else
          {
            return (os.EOL + adjustedStrWithPreprocessorDirective + os.EOL);
          }
        }
        else
        {
          return (str
              .replace (replaceRegexes.collapseMultipleWhitespaces.search, replaceRegexes.collapseMultipleWhitespaces.replace)
              .replace (replaceRegexes.removeUnnecessaryWhitespaces.search, replaceRegexes.removeUnnecessaryWhitespaces.replace)
              .trim ()
          );
        }
      });

    /////////////////////////////////////////////////////

    // assemble lines back to a single string
    modifiedContent = splittedByLines.join ("");

    return modifiedContent;
  }

  /**
   * Optimizes shader by removing unnecessary whitespaces, uglifies names etc.
   *
   * @param composedShaderCode
   * @param minimizeOpts
   * @param uglifyOpts
   * @param resourcePath        webpack resource path (we need it for log purpose)
   * @returns
   */
  static optimizeShader (composedShaderCode: string, minimizeOpts: MinimizeOpts, uglifyOpts: UglifyOpts, resourcePath: string)
  {
    let modifiedContent = composedShaderCode;

    let noCommentsCode: string;
    
    if ((minimizeOpts.removeComments || minimizeOpts.compress) || uglifyOpts)
    {
      noCommentsCode = ShaderOptimizator.removeComments (composedShaderCode);
    }

    if (minimizeOpts.removeComments)
    {
      modifiedContent = noCommentsCode;
    }

    let compressedShaderCode: string;
    if (minimizeOpts.compress)
    {
      compressedShaderCode = ShaderOptimizator.compressShader (noCommentsCode);
      modifiedContent = compressedShaderCode;
    }

    let uglifiedShaderCode: string;
    if (uglifyOpts && uglifyOpts.mangleSafely)
    {
      const uglificationResult = ShaderOptimizator.uglifyShader ({
        composedShaderCode,
        noCommentsCode,
        compressedShaderCode,
        whitelist: uglifyOpts.whitelist,
        // (we can be sure that the variable is string because we made it so
        // at the start of the loader)
        outputReservedWordsToFilePath: uglifyOpts.outputReservedWords as string,
      });

      uglifiedShaderCode = uglificationResult.uglifiedShader;
      modifiedContent = uglifiedShaderCode;

      const sourceMap = uglificationResult.sourceMap;

      if (uglifyOpts.outputSourceMaps)
      {
        fse.outputJsonSync(uglifyOpts.outputSourceMaps, sourceMap, {spaces: 2});

        console.log(`\nshader-next-loader: Source maps for shader source '${resourcePath}' saved at '${uglifyOpts.outputSourceMaps}'.\n`);
      }
    }

    return modifiedContent;
  }
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Dictionary with plain regular expressions.
 * Usually used in .match() function.
 */
const plainRegexes =
  {
    newlineRegex: /\r?\n/,
    legalIdentifierRegex: /[a-zA-Z_][a-zA-Z_0-9]*/g,
  };

/**
 * Dictionary with objects that list regular expression and replacement string.
 * Usually used in .replace() function.
 */
const replaceRegexes =
  {
    // delete both multi-line and single-line comments
    // (http://upshots.org/javascript/javascript-regexp-to-remove-comments)
    removeComments:
      {
        search : new RegExp ((/(\/\*([\s\S]*?)\*\/)|(\/\/(.*)$)/).source, "gm"),
        replace: "\n",
      },

    // collapses 2+ whitespace characters to a single space
    collapseMultipleWhitespaces:
      {
        search: new RegExp (/\s\s+/.source, "gm"),
        replace: " ",
      },

    convertTabsToWhitespaces:
      {
        search: new RegExp(/\t/.source, "gm"),
        replace: " ",
      },

    // removes whitespaces around braces, brackets, semicolons etc.
    removeUnnecessaryWhitespaces:
      {
        search: new RegExp (/\s*[(){},;*+/\-=><&|]\s*/.source, "gm"),
        replace: (str) => str.trim(),
      },

    // converts numbers like "0.796", "2.0" to ".796", "2."
    simplifyFloatNumbers:
      {
        search: new RegExp (/(\d+\.)0|0(\.\d+)/.source, "gm"),
        replace: "$1$2",
      },
  };
