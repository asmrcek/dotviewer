////////////////////////////////////////////////////////////////////////////////
// NOTICE
////////////////////////////////////////////////////////////////////////////////

/*
This file exports object of type ShaderDefinitionsJson which contains
filepaths for shader files.

However, this file is actually never used in the application as-is; it's
transformed during the compilation and then it returns object of
type ShaderDefinitions, where filepaths are replaced by the actual shader code.

Note: Be careful if you rename exports from this file - you'll have to edit
this also in compilation script (gulpfile).
*/

////////////////////////////////////////////////////////////////////////////////

/**
 * Structure of the shaders definitions JSON file. It's an object where keys are
 * names of shaders, and values are ShaderDefinitionInJSON.
 *
 * Note that the object is actually not a JSON anymore, but JS module instead.
 *
 * @typedef {Object.<string,ShaderDefinitionJson>}  ShaderDefinitionsJson
 */

/**
 * Object that describers a shader in the shader definition js file.
 *
 * In case of production version, the ShaderDefinitionsJson has the same
 * content as ShaderDefinitions, .vertexShader and .fragmentShader already
 * contain source code of the shader, not just filepaths.
 *
 * @typedef   {Object}    ShaderDefinitionJson
 * @property  {string}    vertexShader                      filepath of the vertex shader (e.g. "shaders/edl_and_splat.vs")
 * @property  {string}    fragmentShader                    filepath of the fragment shader (e.g. "shaders/edl_and_splat.fs")
 */


/**
 * @typedef {Object.<string,ShaderDefinition>}  ShaderDefinitions
 */

/**
 * Pulled from shaders definition JSON/JS file.
 *
 * @typedef   {Object}  ShaderDefinition
 * @property  {string}  vertexShader              source code of the vertex shader
 * @property  {string}  fragmentShader            source code of the fragment shader
 */

/**
 * @type {ShaderDefinitionsJson|ShaderDefinitions}
 */
const ShadersDefinitions =
  {
    "POINTCLOUD_RENDER_SHADERS":
      {
        "vertexShader": "src/viewer/shaders/pointcloud.vs",
        "fragmentShader": "src/viewer/shaders/pointcloud.fs",
      },

    "EDL_AND_SPLAT_SHADERS":
      {
        "vertexShader": "src/viewer/shaders/edl_and_splat.vs",
        "fragmentShader": "src/viewer/shaders/edl_and_splat.fs",
      },
  };

export {ShadersDefinitions};

// (although we don't usually make default exports, we make an exception here,
// it makes it easier to require the file in build script)
export default ShadersDefinitions;
