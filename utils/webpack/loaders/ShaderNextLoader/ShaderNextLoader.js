"use strict";
// TODO: Haven't yet created include tokens for "global" chunks (i.e. for stuff like #include "../../something.glsl").
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : new P(function (resolve) { resolve(result.value); }).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const util_1 = __importDefault(require("util"));
const readFileAsync = util_1.default.promisify(fs_1.default.readFile);
const loaderUtils = require("loader-utils");
const fse = require("fs-extra");
const os_1 = __importDefault(require("os"));
const types_1 = require("./types");
const constants_1 = require("./constants");
const ShaderNextLoaderUtils_1 = require("./ShaderNextLoaderUtils");
////////////////////////////////////////////////////////////////////////////////
// LOADER
////////////////////////////////////////////////////////////////////////////////
function shaderNextLoader(source) {
    //////////////////////////////////////////////////////
    // SHADER FINAL CODE
    //////////////////////////////////////////////////////
    /**
     * The final shader code after insertion of includes, possibly after
     * minification etc.
     */
    let finalShaderCode;
    /**
     * The final shader code returned from the loader. It's .finalShaderCode in
     * a form of a module export.
     */
    let finalShaderCodeForExport;
    //////////////////////////////////////////////////////
    // OPTIONS RETRIEVAL
    //////////////////////////////////////////////////////
    const options = loaderUtils.getOptions(this) || {};
    const localChunksPath = (options.glsl && options.glsl.chunksPath)
        ? options.glsl.chunksPath
        : this.context;
    const exactResolveRootPath = (options.glsl && options.glsl.exactResolveRootPath)
        ? options.glsl.exactResolveRootPath
        : this.context;
    let outputToFilePath;
    if (options.outputToFile) {
        const filename = `shader-next-loader__${path_1.default.basename(this.resourcePath)}`;
        // no directory specified, save to current working directory
        if (options.outputToFile === true) {
            outputToFilePath = path_1.default.resolve(process.cwd(), filename);
        }
        else {
            outputToFilePath = path_1.default.resolve(options.outputToFile, filename);
        }
    }
    let minimizeOpts;
    if (options.minimize) {
        // shorthand specification
        if (options.minimize === true) {
            const minimizeOpts_ = {
                removeComments: true,
                compress: true,
            };
            minimizeOpts = minimizeOpts_;
        }
        // specified by object
        else {
            // compression of code whose comments aren't removed is currently not supported
            if (options.minimize.compress && !options.minimize.removeComments) {
                console.warn(`shader-next-loader: minimize.compress option set to true, but minimize.removeComments is false/undefined, which is prohibited. Setting minimize.removeComments to true.`);
                minimizeOpts = JSON.parse(JSON.stringify(options.minimize));
                minimizeOpts.removeComments = true;
            }
            else {
                minimizeOpts = options.minimize;
            }
        }
    }
    // omitted, use default
    else {
        minimizeOpts = constants_1.defaultMinimizeOpts;
    }
    let uglifyOpts;
    if (options.uglify) {
        // currently, we don't support uglification when comments aren't removed
        if (!minimizeOpts.removeComments) {
            console.warn(`shader-next-loader: uglification turned on, but minimize.removeComments option set to true, but minimize.removeComments is false/undefined, which is prohibited. Setting minimize.removeComments to true.`);
            minimizeOpts = JSON.parse(JSON.stringify(minimizeOpts || {}));
            minimizeOpts.removeComments = true;
        }
        // shorthand specification
        if (options.uglify === true) {
            const uglifyOpts_ = {
                mangleSafely: true,
                outputSourceMaps: true,
                whitelist: [],
                outputReservedWords: false,
            };
            uglifyOpts = uglifyOpts_;
        }
        // specified by object
        else {
            if ((options.uglify.whitelist && (Object.keys(options.uglify.whitelist).length > 0)) && !options.uglify.mangleSafely) {
                console.warn(`shader-next-loader: whitelist of names for uglification (name mangling) specified, but uglify.mangleSafely is set to false/undefined. Specification of whitelist will have no effect, since shader won't be uglified.`);
            }
            uglifyOpts = JSON.parse(JSON.stringify(options.uglify));
        }
    }
    else {
        uglifyOpts = constants_1.defaultUglifyOpts;
    }
    if (uglifyOpts.outputSourceMaps) {
        const filename = `shader-next-loader__sourceMap__${path_1.default.basename(this.resourcePath)}.json`;
        // no directory specified, save to current working directory
        if (uglifyOpts.outputSourceMaps === true) {
            uglifyOpts.outputSourceMaps = path_1.default.resolve(process.cwd(), filename);
        }
        else {
            uglifyOpts.outputSourceMaps = path_1.default.resolve(uglifyOpts.outputSourceMaps, filename);
        }
    }
    if (uglifyOpts.outputReservedWords) {
        const filename = `shader-next-loader__reservedWords__${path_1.default.basename(this.resourcePath)}.json`;
        // no directory specified, save to current working directory
        if (uglifyOpts.outputReservedWords === true) {
            uglifyOpts.outputReservedWords = path_1.default.resolve(process.cwd(), filename);
        }
        else {
            uglifyOpts.outputReservedWords = path_1.default.resolve(uglifyOpts.outputReservedWords, filename);
        }
    }
    //////////////////////////////////////////////////////
    // WEBPACK LOADER STUFF
    //////////////////////////////////////////////////////
    if (this.cacheable) {
        this.cacheable();
    }
    const callback = this.async();
    //////////////////////////////////////////////////////
    // SHADER LOADER EXECUTION
    //////////////////////////////////////////////////////
    const shaderProcessing = new ShaderComposer({
        origShaderCode: source,
        loaderContext: this,
    });
    shaderProcessing.composeShader(localChunksPath, exactResolveRootPath).then(composedShaderCode => {
        if (options.minimize || options.uglify) {
            const optimizedCode = ShaderOptimizator.optimizeShader(composedShaderCode, minimizeOpts, uglifyOpts, this.resourcePath);
            return Promise.resolve(optimizedCode);
        }
        else {
            return Promise.resolve(composedShaderCode);
        }
    }).then(shaderCode => {
        finalShaderCode = shaderCode;
        if (options.outputToFile) {
            // TODO catch errors?
            fse.outputFileSync(outputToFilePath, finalShaderCode);
            console.log(`\nshader-next-loader: Processed shader source '${this.resourcePath}' saved at '${outputToFilePath}'.\n`);
        }
        finalShaderCodeForExport = `module.exports = ${JSON.stringify(finalShaderCode)}`;
        callback(null, finalShaderCodeForExport);
    });
}
exports.default = shaderNextLoader;
;
////////////////////////////////////////////////////////////////////////////////
// COMPOSER AND OPTIMIZATOR
////////////////////////////////////////////////////////////////////////////////
/**
 * Contains method for producing "composed shader code", i.e. shader code where
 * include tokens are replaced by referenced include chunks (shader code chunks).
 */
class ShaderComposer {
    ////////////////////////////////////////////////////////////////////////////////
    // --- CONSTRUCTOR ---
    ////////////////////////////////////////////////////////////////////////////////
    constructor({ origShaderCode, loaderContext, }) {
        /**
         * Dictionary with information about includes (chunks) in the shader code.
         */
        this.shaderIncludes = {};
        this.loaderContext = loaderContext;
        this.origShaderCode = origShaderCode;
        this.noCommentsOrigShaderCode = ShaderOptimizator.removeComments(origShaderCode);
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
    composeShader(localChunksPath, exactResolveRootPath) {
        return __awaiter(this, void 0, void 0, function* () {
            const includeInfos = ShaderComposer.parseAllIncludes(this.noCommentsOrigShaderCode);
            if (includeInfos.length > 0) {
                // note: it's better to save under token rather than
                // identifier (if we save under identifier, then if we include chunk in
                // shader twice - once in $ style and once with # style, the first include
                // won't be actually included; including chunk twice will probably
                // result in shader compilation error with most of shader source codes,
                // though...)
                includeInfos.forEach(includeInfo => this.shaderIncludes[includeInfo.includeToken] = includeInfo);
                yield Promise.all(Object.values(this.shaderIncludes)
                    .map(includeInfo => this.loadIncludeChunkFromDisk(includeInfo, localChunksPath, exactResolveRootPath)));
            }
            this.composedShaderCode = this.insertIncludesContentIntoShader(this.origShaderCode);
            return this.composedShaderCode;
        });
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
    static parseAllIncludes(noCommentsShaderCode) {
        const dollarLocalIncludeInfos = ShaderComposer.parseIncludesOfTokenType(noCommentsShaderCode, types_1.IncludeTokenTypes.DOLLAR);
        const hashLocalIncludeInfos = ShaderComposer.parseIncludesOfTokenType(noCommentsShaderCode, types_1.IncludeTokenTypes.HASH);
        const allLocalIncludeInfos = [
            ...dollarLocalIncludeInfos,
            ...hashLocalIncludeInfos,
        ];
        return allLocalIncludeInfos;
    }
    static doesShaderCodeContainIncludes(noCommentsShaderCode) {
        return (ShaderComposer.parseAllIncludes(noCommentsShaderCode).length > 0);
    }
    /**
     * Finds specified include tokens in shader code (tokens instructs us to
     * insert a shader chunk at the token location).
     *
     * @param   noCommentsShaderCode  code of the shader, with comments already removed
     * @param   includeTokenType      which include token type we shall parse from code
     * @returns                       array with information about includes of specified token type
     */
    static parseIncludesOfTokenType(noCommentsShaderCode, includeTokenType) {
        const includeTokenRegex = new RegExp(constants_1.includeTokenRegexesMap.get(includeTokenType));
        const includeInfos = [];
        let curMatch;
        while ((curMatch = includeTokenRegex.exec(noCommentsShaderCode)) !== null) {
            // e.g. "$clipping", "#include <clipping>"
            const includeToken = curMatch[0];
            // e.g. "clipping"
            const includeIdentificator = curMatch[1];
            if (!includeIdentificator) {
                console.error(`Match: `, includeToken);
                throw new Error(`Cannot extract include identificator from match.`);
            }
            const includeInfo = {
                includeToken,
                includeIdentificator,
                includeTokenType,
                includeResolveType: constants_1.includeTokenResolveTypeMap.get(includeTokenType),
                // will be retrieved later
                includeContent: "",
            };
            includeInfos.push(includeInfo);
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
    loadIncludeChunkFromDisk(includeInfo, localChunksPath, exactResolveRootPath) {
        return __awaiter(this, void 0, void 0, function* () {
            const { includeIdentificator, includeResolveType } = includeInfo;
            let chunkPath;
            switch (includeResolveType) {
                case types_1.IncludeResolveTypes.LOCAL:
                    {
                        // no extension in the identificator, assume glsl
                        if (path_1.default.extname(includeIdentificator) === "") {
                            chunkPath = path_1.default.resolve(localChunksPath, `${includeIdentificator}.glsl`);
                        }
                        else {
                            chunkPath = path_1.default.resolve(localChunksPath, includeIdentificator);
                            // note: If we have a chunk like "clipping.something.glsl" in our
                            // chunks directory, we cannot include it with e.g. #include <clipping.something>,
                            // since then the code above will assume that extension is ".something".
                            // Let's hope nobody names their chunks like that.
                            // Such chunk would need to be included e.g. like #include <clipping.something.glsl>
                        }
                    }
                    break;
                case types_1.IncludeResolveTypes.EXACT:
                    {
                        chunkPath = path_1.default.resolve(exactResolveRootPath, includeIdentificator);
                    }
                    break;
                default:
                    {
                        throw new Error(`shader-next-loader: Unknown include resolve type.`);
                    }
            }
            this.loaderContext.dependency(chunkPath);
            return readFileAsync(chunkPath, "utf-8")
                .then(origShaderChunkCode => {
                const noCommentsShaderChunkCode = ShaderOptimizator.removeComments(origShaderChunkCode);
                if (ShaderComposer.doesShaderCodeContainIncludes(noCommentsShaderChunkCode)) {
                    throw new Error(`shader-next-loader: Shader chunks cannot contain include tokens, only the main shader file can. Please remove include tokens from shader chunk '${chunkPath}'.`);
                }
                includeInfo.includeContent = origShaderChunkCode;
            })
                .catch(err => {
                console.error(`shader-next-loader: Unable to load shader chunk '${includeIdentificator}': \n ${err.toString()}`);
            });
        });
    }
    /**
     * Inserts contents of include tokens (shader chunks) into the shader code
     * at the place where the tokens are written.
     *
     * @param   origShaderCode
     * @returns                 shader code where include tokens were replaced by contents of include (shader) chunks
     */
    insertIncludesContentIntoShader(origShaderCode) {
        let shaderCodeWithIncludesInserted = origShaderCode;
        Object.values(this.shaderIncludes).forEach((includeInfo) => {
            let regex;
            switch (includeInfo.includeTokenType) {
                case types_1.IncludeTokenTypes.DOLLAR:
                    {
                        // We must prepend \ (actually \\ since it needs to be escaped) so the
                        // $ is actually recognized as plain char and not a special char.
                        // We must also append \b so e.g. chunk include "$foo" won't be
                        // matched also in "$fooBar"
                        regex = new RegExp("\\" + includeInfo.includeToken + "\\b", "gi");
                    }
                    break;
                case types_1.IncludeTokenTypes.HASH:
                    {
                        regex = new RegExp(includeInfo.includeToken, "gi");
                    }
                    break;
                default:
                    {
                        throw new Error(`Unknown include style of chunk, cannot replace it.`);
                    }
            }
            shaderCodeWithIncludesInserted = shaderCodeWithIncludesInserted.replace(regex, includeInfo.includeContent);
        });
        return shaderCodeWithIncludesInserted;
    }
}
/**
 * Namespace that contains methods for shader code optimizations (minification,
 * uglification, ...).
 */
class ShaderOptimizator {
    ////////////////////////////////////////////////////////////////////////////////
    // --- CONSTRUCTOR ---
    ////////////////////////////////////////////////////////////////////////////////
    constructor() {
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
    static removeComments(code) {
        let newContent = code;
        // remove comments
        newContent = newContent.replace(/(\/\*([\s\S]*?)\*\/)|(\/\/(.*)$)/gm, "\n");
        // collapse consecutive empty lines into a single one
        newContent = newContent.replace(/\n\s*\n/g, "\n\n");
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
    static gatherLocalMacroIdentifiers(noCommentsCode) {
        const localMacroIdentifiers = [];
        const macroRegex = /#define\s*(\w*)/gm;
        let curMatch;
        while ((curMatch = macroRegex.exec(noCommentsCode)) !== null) {
            // e.g. "$clipping", "#include <clipping>"
            const macroToken = curMatch[0];
            const macroIdentificator = curMatch[1];
            if (!macroIdentificator) {
                console.error(`Match: `, macroToken);
                throw new Error(`Cannot extract macro identificator from match.`);
            }
            localMacroIdentifiers.push(macroIdentificator);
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
    static gatherExternDeclarations(composedShaderCode) {
        const externalIdentifiers = [];
        // find lines like "// @extern someIdentifier;", but also lines which represent regexes like "// @extern coloring_.*;"
        //const externRegex = /\s*\/\/\s*@extern\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/gm;
        const externRegex = /\s*\/\/\s*@extern\s+(.*)\s*;/gm;
        let curMatch;
        while ((curMatch = externRegex.exec(composedShaderCode)) !== null) {
            const externalIdentifier = curMatch[1];
            if (externalIdentifier) {
                externalIdentifiers.push(externalIdentifier);
            }
            else {
                // TODO provide more info? like from which shader, at which index?
                throw new Error(`shader-next-loader: Cannot extract external identifier name/regex.`);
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
    static getAllPermutations(alphabet, permutationLength) {
        const list = [...alphabet];
        function getPermutations(list, maxLen) {
            // Copy initial values as arrays
            const perm = list.map(val => {
                return [val];
            });
            // Our permutation generator
            function generate(perm, maxLen, currLen) {
                // Reached desired length
                if (currLen === maxLen) {
                    return perm;
                }
                // For each existing permutation
                for (let i = 0, len = perm.length; i < len; i++) {
                    const currPerm = perm.shift();
                    // Create new permutation
                    for (let k = 0; k < list.length; k++) {
                        perm.push(currPerm.concat(list[k]));
                    }
                }
                // Recurse
                return generate(perm, maxLen, currLen + 1);
            }
            // Start with size 1 because of initial values
            return generate(perm, maxLen, 1);
        }
        // this will be array of string arrays, i.e.:
        // [["a", "a", "a"], ["a", "a", "b"], ...] but we want array of strings, i.e.
        // something like ["aaa", "aab", ...], so we have to convert it.
        const arrayOfPermutationArrays = getPermutations(list, 3);
        const permutations = arrayOfPermutationArrays.map(permutationArray => permutationArray.join(""));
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
    static uglifyShader({ composedShaderCode, noCommentsCode, compressedShaderCode, whitelist, outputReservedWordsToFilePath, }) {
        /////////////////////////////////////////////////////
        // RESERVED WORDS REGEX CREATION
        /////////////////////////////////////////////////////
        const localMacroIdentifiers = ShaderOptimizator.gatherLocalMacroIdentifiers(noCommentsCode);
        const externalIdentifiers = ShaderOptimizator.gatherExternDeclarations(composedShaderCode);
        // Gather attribute, uniform and varying variable identifiers.
        // We don't want to uglify these, since they're "global" - attributes and
        // uniforms exist also in JS part of code, and varyings exist in
        // corresponding fragment shader. But we want to only do local uglification,
        // i.e. uglify only stuff that is not dependent on outside code at all.
        const specialReservedIdentifiers = [
            ...ShaderNextLoaderUtils_1.gatherSpecialVariables(noCommentsCode, "attribute"),
            ...ShaderNextLoaderUtils_1.gatherSpecialVariables(noCommentsCode, "uniform"),
            ...ShaderNextLoaderUtils_1.gatherSpecialVariables(noCommentsCode, "varying"),
        ];
        const reservedWords = ShaderNextLoaderUtils_1.generateReservedWordsAsBigRegex([
            ...ShaderNextLoaderUtils_1.GLSL_reservedWords,
            ...specialReservedIdentifiers,
            ...externalIdentifiers,
            ...whitelist,
        ]);
        const GLSL_allReservedStuffBigRegex = reservedWords.reservedWordsBigRegex;
        if (outputReservedWordsToFilePath) {
            fse.outputJsonSync(outputReservedWordsToFilePath, reservedWords.reservedWordsAsString, { spaces: 2 });
        }
        /////////////////////////////////////////////////////
        let splittedByLines = noCommentsCode.split(/\r?\n/);
        // Throw out lines with preprocessor directives. We have already gathered
        // local #define macros. The rest is either external ("global") macros or
        // lines which we don't want to parse at all, e.g. lines with #pragma and
        // stuff.
        const contentWithoutPreprocessorLines = splittedByLines
            .filter(str => {
            return !(/#/.test(str));
        })
            .join("\n");
        const identifiersToUglify = [
            // add identifiers of local macros
            ...localMacroIdentifiers,
            // Find all identifiers in the code, throw out duplicates (that's the stuff
            // with Set), and filter out identifiers which are reserved.
            // @ts-ignore
            ...new Set(contentWithoutPreprocessorLines.match(plainRegexes.legalIdentifierRegex).filter(identifier => {
                return !identifier.match(GLSL_allReservedStuffBigRegex);
            }))
        ];
        /////////////////////////////////////////////////////
        // UGLIFICATION
        /////////////////////////////////////////////////////
        const sourceMap = ShaderOptimizator.generateUglifySourceMap(identifiersToUglify, GLSL_allReservedStuffBigRegex);
        // if compressed code was given, we will uglify that (note: compressed code
        // also doesn't contain comments); otherwise we'll uglify code without comments
        let codeToUglify = compressedShaderCode || noCommentsCode;
        // replace original identifiers in code with their uglified names
        Object.keys(sourceMap).forEach(sourceMapKey => {
            //codeToUglify = codeToUglify.replace (new RegExp(`${sourceMapKey}\\b`, "gm"), sourceMap[sourceMapKey]);
            codeToUglify = codeToUglify.replace(new RegExp(`\\b${sourceMapKey}\\b`, "gm"), sourceMap[sourceMapKey]);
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
    static generateUglifySourceMap(identifiersToUglify, reservedWordsRegexp) {
        const uglificationAlphabet = "abcdefghijklmnopqrstuvwxyz";
        let uglifiedWordsLength = 3;
        // there are 17576 3-element permutations from 26 characters, if that's not
        // enough, increase to 4-element (there are 456 976 of those, which should be
        // plenty)
        if (identifiersToUglify.length > 17576) {
            console.warn(`shader-next-loader: increasing uglified word length from 3 to 4.`);
            uglifiedWordsLength = 4;
        }
        const availableUglyNames = ShaderOptimizator.getAllPermutations(uglificationAlphabet, uglifiedWordsLength);
        // mapping between original name -> uglified name
        const sourceMap = {};
        for (let i = 0, curUglyNameIdx = 0; i < identifiersToUglify.length; i++) {
            const identifierToUglify = identifiersToUglify[i];
            // iterate until allowable ugly name is found
            while (availableUglyNames[curUglyNameIdx].match(reservedWordsRegexp)) {
                curUglyNameIdx++;
                if (curUglyNameIdx >= availableUglyNames.length) {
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
    static compressShader(noCommentsCode) {
        let modifiedContent = noCommentsCode;
        // run all regexes which can be run now
        modifiedContent = modifiedContent.replace(replaceRegexes.convertTabsToWhitespaces.search, replaceRegexes.convertTabsToWhitespaces.replace);
        modifiedContent = modifiedContent.replace(replaceRegexes.simplifyFloatNumbers.search, replaceRegexes.simplifyFloatNumbers.replace);
        /////////////////////////////////////////////////////
        // split code by newlines
        let splittedByLines = modifiedContent.split(plainRegexes.newlineRegex);
        // throw out empty lines (important for correct newline insertion for # lines)
        splittedByLines = splittedByLines.filter(curStr => curStr.length > 0);
        // Run regexes on individual lines.
        // We have to be careful around lines that contain #, i.e. lines with
        // preprocessor directives.
        // Those must be on their own line.
        let nextIdx = 0;
        splittedByLines = splittedByLines
            .map(str => {
            nextIdx++;
            // the current line contains a preprocessor directive
            if (/#/.test(str)) {
                // note: we cannot move collapsing whitespaces and removing multiple
                // outside, since then we wouldn't be able to split by newlines
                // (those regexes kill newlines)
                let adjustedStrWithPreprocessorDirective = str
                    .replace(replaceRegexes.collapseMultipleWhitespaces.search, replaceRegexes.collapseMultipleWhitespaces.replace)
                    .replace(replaceRegexes.removeUnnecessaryWhitespaces.search, replaceRegexes.removeUnnecessaryWhitespaces.replace)
                    // remove whitespace before #
                    .replace(/^\s*#/, "#");
                // if the next line contains preprocessor stuff as well, we don't put
                // newline after the line (the newline will be inserted at the next
                // iteration, when next # line will be processed)
                if (/#/.test(splittedByLines[nextIdx])) {
                    return (os_1.default.EOL + adjustedStrWithPreprocessorDirective);
                }
                else {
                    return (os_1.default.EOL + adjustedStrWithPreprocessorDirective + os_1.default.EOL);
                }
            }
            else {
                return (str
                    .replace(replaceRegexes.collapseMultipleWhitespaces.search, replaceRegexes.collapseMultipleWhitespaces.replace)
                    .replace(replaceRegexes.removeUnnecessaryWhitespaces.search, replaceRegexes.removeUnnecessaryWhitespaces.replace)
                    .trim());
            }
        });
        /////////////////////////////////////////////////////
        // assemble lines back to a single string
        modifiedContent = splittedByLines.join("");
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
    static optimizeShader(composedShaderCode, minimizeOpts, uglifyOpts, resourcePath) {
        let modifiedContent = composedShaderCode;
        let noCommentsCode;
        if ((minimizeOpts.removeComments || minimizeOpts.compress) || uglifyOpts) {
            noCommentsCode = ShaderOptimizator.removeComments(composedShaderCode);
        }
        if (minimizeOpts.removeComments) {
            modifiedContent = noCommentsCode;
        }
        let compressedShaderCode;
        if (minimizeOpts.compress) {
            compressedShaderCode = ShaderOptimizator.compressShader(noCommentsCode);
            modifiedContent = compressedShaderCode;
        }
        let uglifiedShaderCode;
        if (uglifyOpts && uglifyOpts.mangleSafely) {
            const uglificationResult = ShaderOptimizator.uglifyShader({
                composedShaderCode,
                noCommentsCode,
                compressedShaderCode,
                whitelist: uglifyOpts.whitelist,
                // (we can be sure that the variable is string because we made it so
                // at the start of the loader)
                outputReservedWordsToFilePath: uglifyOpts.outputReservedWords,
            });
            uglifiedShaderCode = uglificationResult.uglifiedShader;
            modifiedContent = uglifiedShaderCode;
            const sourceMap = uglificationResult.sourceMap;
            if (uglifyOpts.outputSourceMaps) {
                fse.outputJsonSync(uglifyOpts.outputSourceMaps, sourceMap, { spaces: 2 });
                console.log(`shader-next-loader: Source maps for shader source '${resourcePath}' saved at '${uglifyOpts.outputSourceMaps}'.\n`);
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
const plainRegexes = {
    newlineRegex: /\r?\n/,
    legalIdentifierRegex: /[a-zA-Z_][a-zA-Z_0-9]*/g,
};
/**
 * Dictionary with objects that list regular expression and replacement string.
 * Usually used in .replace() function.
 */
const replaceRegexes = {
    // delete both multi-line and single-line comments
    // (http://upshots.org/javascript/javascript-regexp-to-remove-comments)
    removeComments: {
        search: new RegExp((/(\/\*([\s\S]*?)\*\/)|(\/\/(.*)$)/).source, "gm"),
        replace: "\n",
    },
    // collapses 2+ whitespace characters to a single space
    collapseMultipleWhitespaces: {
        search: new RegExp(/\s\s+/.source, "gm"),
        replace: " ",
    },
    convertTabsToWhitespaces: {
        search: new RegExp(/\t/.source, "gm"),
        replace: " ",
    },
    // removes whitespaces around braces, brackets, semicolons etc.
    removeUnnecessaryWhitespaces: {
        search: new RegExp(/\s*[(){},;*+/\-=><&|]\s*/.source, "gm"),
        replace: (str) => str.trim(),
    },
    // converts numbers like "0.796", "2.0" to ".796", "2."
    simplifyFloatNumbers: {
        search: new RegExp(/(\d+\.)0|0(\.\d+)/.source, "gm"),
        replace: "$1$2",
    },
};
