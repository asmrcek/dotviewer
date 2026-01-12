import * as THREE from "three";
import {NetFileLoader} from "../net/NetFileLoader.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around shaders.
 *
 * @namespace
 */
const ShaderUtils =
  {
    ////////////////////////////////////////////////////////////////////////////
    // DOWNLOAD
    ////////////////////////////////////////////////////////////////////////////

    // (not used anymore)
    /**
     * [DEV] Downloads shaders from the definition file and returns almost
     * the same object, but instead of shader filepaths, it will contain
     * shader code.
     *
     * Not used anymore.
     *
     * @param   {ShaderDefinitionsJson} allShaderDefinitions
     * @returns {Promise}
     */
    async downloadShaders (allShaderDefinitions)
    {
      /**
       * @type {ShaderDefinition}
       */
      const allShaderSources = {};

      for (let [shaderName, shaderDefinition] of Object.entries(allShaderDefinitions))
      {
        // we use Object.assign so we transfer also other potential properties
        // (there are no other properties except .vertexShader and .fragmentShader,
        // but in the future, there may be)
        const curShaderSources = allShaderSources[shaderName] = Object.assign ({}, shaderDefinition);

        const vertexShaderPromise = NetFileLoader.downloadFile (shaderDefinition.vertexShader);
        const fragmentShaderPromise = NetFileLoader.downloadFile (shaderDefinition.fragmentShader);

        try
        {
          // download source concurrently (not that it matters since we do this
          // only in development/compilation...)
          [curShaderSources.vertexShader,
           curShaderSources.fragmentShader] = await Promise.all ([vertexShaderPromise, fragmentShaderPromise]);
        }
        catch (err)
        {
          console.error(`Unable to download shader sources for program ${shaderName}`);
          throw new Error(err);
        }
      }

      return allShaderSources;
    },

    ////////////////////////////////////////////////////////////////////////////
    // GLSL MACRO TRANSFORMERS
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Function which will produce a string that defines a GLSL define macro.
     * Note that only value is passed into the method! The name of the define
     * is (must be) usually captured by a closure, like this:
     *
     * const transparencyTransformer = shaderDefineWithValue ("transparency_value");
     *
     * The .shaderDefineWithValue() has define name (key) as its argument, and
     * dynamically creates an instance of ShaderDefineTransformer function:
     *
     * return (defineValue) =>
     * {
     *   return `${shaderDefineKey} ${defineValue}`;
     * };
     *
     * Then, when we call e.g.:
     *
     * transparencyTransformer (0.9)
     *
     * ... it will produce string "transparency_value 0.9".
     *
     * The body of ShaderDefineTransformer can be, of course, more complicated:
     *
     * return (defineValue) =>
     * {
     *   const res = Math.max (defineValue, 1);
     *
     *   return `${shaderDefineKey} ${res}`;
     * };
     *
     * transparencyTransformer (1.6) -> "transparency_value 1"
     * transparencyTransformer (0.9) -> "transparency_value 0.9"
     *
     * @typedef {Function}                        ShaderDefineTransformer
     * @param   {string|number|boolean|number[]}  defineValue
     * @returns {string}
     */

    /**
     * Returns a default function for transforming shader define macro that
     * contains a value.
     *
     * Example:
     *
     * const transformer = shaderDefineWithValue ("perspective_value");
     *
     * transformer (true);
     *
     * ... produces "perspective_value true".
     *
     * transformer (0.456);
     *
     * ... produces "perspective_value 0.456".
     *
     * @param   {string}                  shaderDefineKey   name of the GLSL macro define
     * @returns {ShaderDefineTransformer}
     */
    shaderDefineWithValue (shaderDefineKey)
    {
      return function defaultTransformerForDefineWithValue (defineValue)
      {
        // If the value is true or false, we convert it to int number.
        // We do that because it's easier to work with ints in shader macros.
        if (defineValue.constructor === Boolean)
        {
          if (defineValue === true)
          {
            defineValue = 1;
          }
          else
          {
            defineValue = 0;
          }
        }

        return `${shaderDefineKey} ${defineValue}`;
      };
    },

    ////////////////////////////////////////////////////////////////////////////
    // [DEV]
    ////////////////////////////////////////////////////////////////////////////

    /**
     * [DEV]
     *
     * Prints shader source code that is actually used by the browser when
     * the browser runs on ANGLE emulation (typically on Windows).
     *
     * !!! Currently supports only vertex shader
     * (but trivial to implement to add fragment shader support)
     *
     * The used shader in HLSL is printed, as well as the original shader in
     * GLSL.
     *
     * Note that this will work only if extension WEBGL_debug_shader extension
     * is turned on. To turn on Chrome, it's necessary to turn it on in
     * the chrome:://flags, or via command line with the following command:
     *
     * --enable-privileged-webgl-extensions
     *
     * Also don't forget that you also need to allow file access to local drive
     * if you execute it from localhost. For example, for Chrome, the flags
     * would be then:
     *
     * --allow-file-access-from-files --enable-privileged-webgl-extension
     *
     * @link https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_debug_shaders
     *
     * @param {string} vertexShaderSource   source code for the shader
     */
    printShaderSourceANGLE (vertexShaderSource)
    {
      // NOTE for getTranslatedShaderSource to work, you must run chrome with
      // --enable-privileged-webgl-extensions

      //////////////////////////////////////
      // SAFETY CHECKS
      //////////////////////////////////////

      if (!vertexShaderSource)
      {
        // if you don't want to pass shader to the method, you can drop it here
        // into the template string

        // vertexShaderSource = ``;
      }

      if (!vertexShaderSource)
      {
        throw new Error("No shader source given. Cannot print ANGLE shader code.");
      }

      //////////////////////////////////////
      // SHADER COMPILATION
      //////////////////////////////////////

      const gl = new THREE.WebGLRenderer().getContext();

      const vertexShader = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vertexShader, vertexShaderSource);
      gl.compileShader(vertexShader);

      if (!gl.getShaderParameter (vertexShader, gl.COMPILE_STATUS))
      {
        console.log ("invalid shader : " + gl.getShaderInfoLog (vertexShader));
        const lines = vertexShaderSource.split ('\n');

        for (let i in lines)
        {
          console.log (i, lines[i]);
        }
      }

      // get source in HLSL language
      const hlsl = gl.getExtension("WEBGL_debug_shaders").getTranslatedShaderSource(vertexShader);

      //////////////////////////////////////
      // PRINT HLSL SHADER + ORIGINAL GLSL
      //////////////////////////////////////

      const fixNewlines = (text) =>
      {
        return text.replace(/\n/g, "<br>");
      };

      const fixTabs = (text) =>
      {
        return text.replace(/\t/g, "    ");
      };

      let hlslForPrint = fixNewlines (hlsl);
      hlslForPrint = "Time: " + (new Date().toUTCString()) + "<br><br>" + hlslForPrint;

      const vertexShaderSourceForPrint = fixTabs(fixNewlines(vertexShaderSource));

      hlslForPrint = hlslForPrint + `<br><br><br><br><br><br><br><br><br><br><br><br><br><br><br><br><br><br>
--------------------------------------------------------------------------------------------------------------------------------------------ORIGINAL SOURCE-------
<br><br>`;
      hlslForPrint = hlslForPrint + vertexShaderSourceForPrint;

      // display
      MiscUtils.openInNewWindow(hlslForPrint);
      console.log(hlslForPrint);
    },



    /*
    Test case for console:

    We want this string to test:
//
vec4 color;
vec4 alpha;

function fuckMe()
{
  let str = '--> ';

  for (let i = 0; i < 2; i++)
  {
    str += `mrdat ${i}`;
  }

  return str;
}

vec3 someShit;
//

However, since we need to type it into the console, we need to enclose it in
the ``. But we have `` in the code as well, so we need to do a little trickery
with replaces and such before. So to test it, do this:

//
var glslTestCode = `
vec4 color;
vec4 alpha;

function fuckMe()
{
  let str = '--> ';

  for (let i = 0; i < 2; i++)
  {
    str += ''mrdat #{i}'';
  }

  return str;
}

vec3 someShit;
`;

glslTestCode = glslTestCode.replace(/''/g, "`");
glslTestCode = glslTestCode.replace(/#/g, "$");

var preprocessedGlsl = ShaderUtils._dev_preprocessShader (glslTestCode);
//
*/

    // TODO Currently it's just a proof of concept [DEV] function.
    /**
     * Preprocesses GLSL shader source that contains function() blocks (so
     * it's actually invalid GLSL).
     * Each function() block MUST return a string. The function block is then
     * replaced by the string value it returned. The result is valid GLSL.
     *
     * @param   {string} shaderCode   GLSL source that contains function() blocks
     * @returns {string}              valid GLSL
     * @private
     */
    _dev_preprocessShader (shaderCode)
    {

      /**
       * Searches the given code for the next function() block.
       * Helper function.
       *
       * @param {string} code         GLSL shader code with function() blocks
       * @param {number} startIndex   from which char we shall start search
       * @returns {*}
       */
      function findFunctionBodyInCode (code, startIndex = 0)
      {
        const functionKeywordPos = code.indexOf("function", startIndex);

        // no more function in file
        if (functionKeywordPos === -1)
        {
          return null;
        }

        const openingCurlyBracePos = code.indexOf("{", functionKeywordPos);

        if (openingCurlyBracePos === -1)
        {
          throw new Error ("Found function keyword, but no opening brace.");
        }

        let cntOpenedBraces = 1;

        let curPos = openingCurlyBracePos + 1;

        while (cntOpenedBraces > 0)
        {
          if (curPos > code.length)
          {
            throw new Error ("Function doesn't contain closing brace. Code length: ", code.length);
          }

          if (code[curPos] === "{")
          {
            cntOpenedBraces++;
          }
          else if (code[curPos] === "}")
          {
            cntOpenedBraces--;
          }

          curPos++;
        }

        return {
          functionBody: code.substring (openingCurlyBracePos + 1, curPos - 1),
          beforeFunctionPosition: functionKeywordPos,
          afterFunctionPosition: curPos,
        };
      }

      /**
       * This is actually the function that preprocesses.
       *
       * @param {string} code   GLSL code with function() blocks
       * @returns {*}
       */
      function parseGlslJs (code)
      {
        let curPosition = 0;

        // we store string results of function() blocks in list of info objects,
        // since we will do the replacement in the end, not during
        const replacementInfos =
          [
          ];

        // find function() blocks in the GLSL
        while (true)
        {
          const functionExtractionResult = findFunctionBodyInCode (code, curPosition);

          if (!functionExtractionResult)
          {
            break;
          }

          const {functionBody, beforeFunctionPosition, afterFunctionPosition} = functionExtractionResult;

          // create a function from the parsed body and execute
          const func = new Function(functionBody);
          const funcVal = func();

          replacementInfos.push (
            {
              pos: beforeFunctionPosition,
              len: afterFunctionPosition - beforeFunctionPosition,
              str: funcVal,
            }
          );

          curPosition = afterFunctionPosition;
        }

        // replace function() blocks with their results
        let codeReplaced = code;
        for (let replacement of replacementInfos)
        {
          console.log(`replacing from ${replacement.pos}, length ${replacement.len}`);
          codeReplaced = stringSplice (codeReplaced, replacement.pos, replacement.len, replacement.str);
        }

        return codeReplaced;
      }

      /**
       * Like .splice() for arrays, but for strings.
       *
       * Helper function.
       *
       * @param str
       * @param index
       * @param count
       * @param add
       * @returns {*}
       */
      stringSplice = function(str, index, count, add) {
        if (index < 0) {
          index = str.length + index;
          if (index < 0) {
            index = 0;
          }
        }

        return str.slice(0, index) + (add || "") + str.slice(index + count);
      };

      /////////////////////////////////

      return parseGlslJs (shaderCode);
    }

  };

////////////////////////////////////////////////////////////////////////////////

export {ShaderUtils};
