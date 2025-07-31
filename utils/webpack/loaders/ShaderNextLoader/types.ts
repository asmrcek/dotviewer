
export type ShaderNextLoaderOpts =
  {
    glsl?:
      {
        chunksPath?: string,
        exactResolveRootPath?: string,
      },

    /**
     * If specified as string, it's a directory(!!!) where processed shaders will be
     * saved. If specified as boolean, a current working directory will be used.
     * Name of the output file currently cannot be specified, it's named
     * automatically.
     */
    outputToFile?: string | boolean,
    minimize?: MinimizeOpts | boolean,
    uglify?: UglifyOpts | boolean,
  }

/**
 * Options revolving around minimization of the code, i.e. making it smaller 
 * without affecting it in any functional way.
 */
export type MinimizeOpts =
  {
    /**
     * TRUE if comments from shader source codes shall be removed.
     */
    removeComments?: boolean,

    /**
     * TRUE if shader source codes shall be compressed, i.e. unnecessary white
     * spaces will be removed.
     */
    compress?: boolean,
  };

/**
 * Options revolving around "uglification" of the code, i.e. makiing it less
 * readable (obfuscated).
 */
export type UglifyOpts =
  {
    /**
     * TRUE if indentifiers in shader source shall be mangled.
     */
    mangleSafely?: boolean,

    /**
     * Similar as ShaderNextLoaderOpts.outputToFile, but for source maps.
     */

    /**
     * If specified as string, it's a directory(!!!) where source maps for
     * uglified shaders will be saved. If specified as boolean, a current
     * working directory will be used.
     * Name of the output file currently cannot be specified, it's named
     * automatically.
     */
    outputSourceMaps?: string | boolean,

    /**
     * List of names that won't be subjected to uglification. Will be converted
     * to RegExp objects, so a name can also be a regular expression (in its
     * string form, however).
     *
     * However, it's safer to whitelist specific names directly in shader code
     * using @extern directive, like this:
     *
     * // @extern someWhitelistedName;
     */
    whitelist?: string[],

    /**
     * Similar as ShaderNextLoaderOpts.outputToFile, but for list of reserved
     * words (well, they're actually regexes).
     */

    /**
     * If specified as string, it's a directory(!!!) where list of reserved
     * words (well, they're actually regexes) used during uglification of
     * shaders will be saved. If specified as boolean, a current
     * working directory will be used.
     * Name of the output file currently cannot be specified, it's named
     * automatically.
     */
    outputReservedWords?: string | boolean,
  };

/**
 * Information about parsed include tokens from a shader code.
 */
export type IncludeInfo =
  {
    /**
     * The full string with the include token, e.g. "$clipping", "#include <clipping>"
     */
    includeToken: string,

    /**
     * Identificator of the include, part of .includeToken.
     * For example if .includeToken is "$clipping" or "#include <clipping>",
     * it will be "clipping".
     */
    includeIdentificator: string,

    includeTokenType: IncludeTokenTypes,
    includeResolveType: IncludeResolveTypes,

    /**
     * Code of the file to which the include resolves, i.e. code
     * of a shader chunk.
     */
    includeContent: string,
  };

/**
 * Specifies how the identificator of the include will be resolved.
 *
 * Local includes will resolve to a file (stored in specified chunks directory)
 * that is named same as the identificator and has ".glsl" suffix.
 *
 * Exact includes will resolve to a file that is stored at the location
 * specified by the identificator.
 */
export enum IncludeResolveTypes
{
  LOCAL,
  EXACT,
}

/**
 * Types for several variations of include tokens that may appear in shader code.
 */
export enum IncludeTokenTypes
{
  /**
   * E.g. $clipping
   */
  DOLLAR,

  /**
   * E.g. #include <clipping>, #include "../clipping.vs"
   */
  HASH,
}
