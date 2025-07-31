"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const types_1 = require("./types");
////////////////////////////////////////////////////////////////////////////////
exports.defaultMinimizeOpts = {
    removeComments: false,
    compress: false,
};
exports.defaultUglifyOpts = {
    mangleSafely: false,
    outputSourceMaps: false,
    whitelist: [],
};
// TODO delete, won't be used?
/**
 * Array of commonly used extensions for shader files.
 */
exports.shaderFilesExtensions = [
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
exports.includeTokenRegexesMap = new Map([
    [
        types_1.IncludeTokenTypes.DOLLAR,
        /\$([\w-.]+)/gi
    ],
    [
        types_1.IncludeTokenTypes.HASH,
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
exports.includeTokenResolveTypeMap = new Map([
    [
        types_1.IncludeTokenTypes.DOLLAR,
        types_1.IncludeResolveTypes.LOCAL,
    ],
    [
        types_1.IncludeTokenTypes.HASH,
        types_1.IncludeResolveTypes.LOCAL,
    ],
]);
