import {
  IncludeResolveTypes,
  IncludeTokenTypes,
  MinimizeOpts,
  UglifyOpts
} from "./types";

////////////////////////////////////////////////////////////////////////////////

export const defaultMinimizeOpts: MinimizeOpts =
  {
    removeComments: false,
    compress: false,
  };

export const defaultUglifyOpts: UglifyOpts =
  {
    mangleSafely    : false,
    outputSourceMaps: false,
    whitelist       : [],
  };

// TODO delete, won't be used?
/**
 * Array of commonly used extensions for shader files.
 */
export const shaderFilesExtensions = [
  ".vs",
  ".fs",
  ".vert",
  ".frag",
  ".vsh",
  ".fsh",
  ".glslv",
  ".glslf",
  ".vshader",
  ".fshader",
  ".glsl",
];

/**
 * Mapping from include token type to regex that "specifies" that token type.
 * This information is important for parsing.
 */
export const includeTokenRegexesMap = new Map<IncludeTokenTypes, RegExp>([
  [
    IncludeTokenTypes.DOLLAR,
    /\$([\w-.]+)/gi
  ],

  [
    IncludeTokenTypes.HASH,
    /#include\s*<(\s*[\w-.]+\s*)>/gi

    // (don't support #include "../../someFile.vs", or #include '../../someFile.vs' yet)
    // /#include\s*[<"']\s*[\w-.]+\s*[>"']/gi
  ],
]);

/**
 * Mapping from include token type to resolve type.
 * This information is important for loading include file (chunk) that is
 * referenced by the token.
 */
export const includeTokenResolveTypeMap = new Map<IncludeTokenTypes, IncludeResolveTypes>([
  [
    IncludeTokenTypes.DOLLAR,
    IncludeResolveTypes.LOCAL,
  ],

  [
    IncludeTokenTypes.HASH,
    IncludeResolveTypes.LOCAL,
  ],
]);
