"use strict";
/**
 * Contains lists of reserved words, identifiers and utility functions that
 * revolve around retrieval of these identifiers and generation of regular
 * expression from that. We can use that regular expression in our shader loader
 * to check whether an identifier may be uglified or not.
 */
////////////////////////////////////////////////////////////////////////////////
Object.defineProperty(exports, "__esModule", { value: true });
const fse = require("fs-extra");
////////////////////////////////////////////////////////////////////////////////
/**
 * List of WebGL shader reserved names.
 *
 * @see https://github.com/KhronosGroup/WebGL/blob/master/sdk/tests/conformance/glsl/misc/shader-with-reserved-words.html
 */
const GLSL_1_0_17_words = [
    "attribute",
    "const",
    "uniform",
    "varying",
    "break",
    "continue",
    "do",
    "for",
    "while",
    "if",
    "else",
    "in",
    "out",
    "inout",
    "float",
    "int",
    "void",
    "bool",
    "true",
    "false",
    "lowp",
    "mediump",
    "highp",
    "precision",
    "invariant",
    "discard",
    "return",
    "mat2",
    "mat3",
    "mat4",
    "vec2",
    "vec3",
    "vec4",
    "ivec2",
    "ivec3",
    "ivec4",
    "bvec2",
    "bvec3",
    "bvec4",
    "sampler2D",
    "samplerCube",
    "struct",
];
/**
 * List of WebGL shader reserved names. Supposedly future ones, but we'll treat
 * is as "present" ones.
 *
 * @see https://github.com/KhronosGroup/WebGL/blob/master/sdk/tests/conformance/glsl/misc/shader-with-reserved-words.html
 */
const GLSL_1_0_17_FutureWords = [
    "asm",
    "class",
    "union",
    "enum",
    "typedef",
    "template",
    "this",
    "packed",
    "goto",
    "switch",
    "default",
    "inline",
    "noinline",
    "volatile",
    "public",
    "static",
    "extern",
    "external",
    "interface",
    "flat",
    "long",
    "short",
    "double",
    "half",
    "fixed",
    "unsigned",
    "superp",
    "input",
    "output",
    "hvec2",
    "hvec3",
    "hvec4",
    "dvec2",
    "dvec3",
    "dvec4",
    "fvec2",
    "fvec3",
    "fvec4",
    "sampler1D",
    "sampler3D",
    "sampler1DShadow",
    "sampler2DShadow",
    "sampler2DRect",
    "sampler3DRect",
    "sampler2DRectShadow",
    "sizeof",
    "cast",
    "namespace",
    "using",
    "__foo",
    "foo__",
    "gl_foo",
    "webgl_foo",
];
/**
 * Incomplete (!!!) list of GLSL functions. I wasn't able to find such list in
 * any official resource, so I created one myself. Better than nothing.
 *
 * IMPORTANT:
 * If shader contains some function whose identifier isn't in this list, it will
 * became broken. Luckily it's easy to fix: just add such identifier to this
 * list.
 *
 * @see https://cgg.mff.cuni.cz/~pepca/lectures/pdf/hw-06-glsl.en.pdf
 */
const GLSL_functions = [
    "abs",
    "sign",
    "dot",
    "mod",
    "modf",
    "exp",
    "exp2",
    "log",
    "log2",
    "pow",
    "frexp",
    "ldexp",
    "packfoo",
    "unpackfoo",
    "sqrt",
    "inversesqrt",
    "step",
    "mix",
    "smoothstep",
    "fma",
    "min",
    "max",
    "clamp",
    "ceil",
    "floor",
    "fract",
    "round",
    "roundEven",
    "degrees",
    "radians",
    "cross",
    "length",
    "normalize",
    "reflect",
    "refract",
    "sin",
    "cos",
    "tan",
    "sinh",
    "cosh",
    "tanh",
    "asin",
    "acos",
    "atan",
    "asinh",
    "acosh",
    "atand",
    "transpose",
    "inverse",
    "outerProduct",
    "equal",
    "notEqual",
    "isinf",
    "isnan",
    "not",
    "all",
    "any",
    "texture",
    "textureProj",
    "textureGather",
    "textureGrad",
    "textureLod",
    "noise",
    "noiseX",
    "dFdx",
    "dFdy",
    "fwidth",
    "texture2D",
];
const GLSL_swizzling = [
    ...generatePermutationsWithRepeat(["r", "g", "b", "a"]),
    ...generatePermutationsWithRepeat(["x", "y", "z", "w"]),
    ...generatePermutationsWithRepeat(["s", "t", "p", "q"]),
];
/**
 * Generates all permutations (with repeat) of elements in the array.
 *
 * For example, for array ["a", "b"], the result would be:
 * ["a", "b", "aa", "ab", "ba", "bb"]
 *
 * Used for generating reserved words for swizzling (e.g. words xxyz, xyyx etc.).
 *
 * Note:
 * This function may be replaced by calling ShaderOptimizator.getAllPermutations,
 * but whatever.
 *
 * @param   arr   e.g. ["r", "g", "b", "a"]
 * @returns       array with permutations, e.g. ["rgba", "rgab", "rabg", etc.]
 */
function generatePermutationsWithRepeat(arr) {
    const permutations = [];
    function _generatePermutationsWithRepeat(arr, curPerm = "") {
        if (curPerm.length === arr.length)
            return;
        for (let i = 0; i < arr.length; i++) {
            const newPerm = curPerm + arr[i];
            permutations.push(newPerm);
            _generatePermutationsWithRepeat(arr, newPerm);
        }
    }
    _generatePermutationsWithRepeat(arr);
    // sort lexicographically (not necessary, but better)
    return permutations.sort((a, b) => a.length - b.length);
}
const GLSL_other = [
    "main",
    // preprocessor
    "define",
    "undef",
    "if",
    "ifdef",
    "ifndef",
    "else",
    "elif",
    "endif",
    "error",
    "pragma",
    "extension",
    "version",
    "line",
];
/**
 * @see https://threejs.org/docs/index.html#api/en/renderers/webgl/WebGLProgram
 */
const threeJs_reservedWords = [
    "position",
    "normal",
    "uv",
    "color",
    "uv2",
    "modelMatrix",
    "modelViewMatrix",
    "projectionMatrix",
    "viewMatrix",
    "normalMatrix",
    "cameraPosition",
    "morphTarget0",
    "morphTarget1",
    "morphTarget2",
    "morphTarget3",
    "morphTarget4",
    "morphTarget5",
    "morphTarget6",
    "morphTarget7",
    "morphNormal0",
    "morphNormal1",
    "morphNormal2",
    "morphNormal3",
    "skinIndex",
    "skinWeight",
];
const GLSL_reservedWords = [
    ...GLSL_1_0_17_words,
    ...GLSL_1_0_17_FutureWords,
    ...GLSL_functions,
    ...GLSL_swizzling,
    ...GLSL_other,
    ...threeJs_reservedWords,
];
exports.GLSL_reservedWords = GLSL_reservedWords;
////////////////////////////////////////////////////////////////////////////////
/**
 * Creates a big regular expression from the passed array.
 *
 * @param   reservedWords   array with reserved words
 */
function generateReservedWordsAsBigRegex(reservedWords) {
    // Since reserved words contain stuff like __foo, webgl_foo etc. where foo is
    // a placeholder for any valid identifier, we have to convert the whole list
    // to regexes, and construct appropriate regexes for foo placeholders.
    const GLSL_reservedWordsRegexesAsStrings = reservedWords.map(reservedWord => {
        let reservedWordRegexAsString;
        // foo is a placeholder, we need to construct appropriate regex for that part
        if (reservedWord.includes("foo")) {
            // foo at the start, e.g. foo__bar: foo cannot start with number, must start with alphanumeric or underscore
            // foo anywhere else, e.g. webgl_foo: foo can be any alphanumeric + underscore
            const fooRegex = reservedWord.startsWith("foo") ? "^[A-Za-z_][A-Za-z0-9_]*" : "[A-Za-z0-9_]*";
            reservedWordRegexAsString = reservedWord.replace("foo", fooRegex);
        }
        // it's just a regular string, simply convert to regex
        else {
            reservedWordRegexAsString = reservedWord;
        }
        // TODO shouldn't be better to use \\b and \\b instead of ^ and $?
        // prepend ^ and append $ so it matches words only, not subwords (if we
        // don't do this, then e.g. "index" is matched by "in" reserved word)
        reservedWordRegexAsString = `^${reservedWordRegexAsString}$`;
        return reservedWordRegexAsString;
    });
    const GLSL_reservedWordsBigRegex = new RegExp(GLSL_reservedWordsRegexesAsStrings.join("|"), "g");
    //console.log("GLSL_reservedWordsBigRegex: ", GLSL_reservedWordsRegexesAsStrings)
    // TODO [DEV]
    //fse.outputJsonSync("reserved_words.json", GLSL_reservedWordsRegexesAsStrings, {spaces: 2});
    return {
        reservedWordsBigRegex: GLSL_reservedWordsBigRegex,
        reservedWordsAsString: GLSL_reservedWordsRegexesAsStrings,
    };
}
exports.generateReservedWordsAsBigRegex = generateReservedWordsAsBigRegex;
/**
 * Can be used to gathers identifiers of stuff like attribute, uniforms,
 * varyings etc.
 *
 * @param   str                         string content where to search
 * @param   specialVariableIdentifier   e.g. "attribute", "uniform"
 * @returns                             array of identifiers
 */
function gatherSpecialVariables(str, specialVariableIdentifier) {
    // typical line looks like: "attribute vec4 position;",
    // but may be also "uniform mat4 someMatrix[9];"
    const specialVariableRegex = new RegExp(`${specialVariableIdentifier}\\s+\\w+\\s+([a-zA-Z_][a-zA-Z_0-9]*)\\s*(?:\\[.*\])*;`, "gm");
    const specialVariableIdentifiers = [];
    let curMatch;
    while ((curMatch = specialVariableRegex.exec(str)) !== null) {
        const matchedIdentifier = curMatch[1];
        if (matchedIdentifier) {
            specialVariableIdentifiers.push(matchedIdentifier);
        }
        else {
            throw new Error(`Cannot extract identifier for special variable '${specialVariableIdentifier}', from string: '${str}'`);
        }
    }
    return specialVariableIdentifiers;
}
exports.gatherSpecialVariables = gatherSpecialVariables;
