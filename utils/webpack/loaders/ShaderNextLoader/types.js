"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Specifies how the identificator of the include will be resolved.
 *
 * Local includes will resolve to a file (stored in specified chunks directory)
 * that is named same as the identificator and has ".glsl" suffix.
 *
 * Exact includes will resolve to a file that is stored at the location
 * specified by the identificator.
 */
var IncludeResolveTypes;
(function (IncludeResolveTypes) {
    IncludeResolveTypes[IncludeResolveTypes["LOCAL"] = 0] = "LOCAL";
    IncludeResolveTypes[IncludeResolveTypes["EXACT"] = 1] = "EXACT";
})(IncludeResolveTypes = exports.IncludeResolveTypes || (exports.IncludeResolveTypes = {}));
/**
 * Types for several variations of include tokens that may appear in shader code.
 */
var IncludeTokenTypes;
(function (IncludeTokenTypes) {
    /**
     * E.g. $clipping
     */
    IncludeTokenTypes[IncludeTokenTypes["DOLLAR"] = 0] = "DOLLAR";
    /**
     * E.g. #include <clipping>, #include "../clipping.vs"
     */
    IncludeTokenTypes[IncludeTokenTypes["HASH"] = 1] = "HASH";
})(IncludeTokenTypes = exports.IncludeTokenTypes || (exports.IncludeTokenTypes = {}));
