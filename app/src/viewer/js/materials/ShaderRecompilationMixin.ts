import {PointShape} from "../../../types/enums";
import {pointShapeSelector, StateSelector} from "../../../store/selectors";
import {Constructor} from "../../../types/types";
import {getShaderDefineForSelector} from "../../../store/other/storeShaderDefines";
import {MasterCamera} from "../view/MasterCamera";
import {Store} from "redux";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {ShaderMaterialParameters} from "three/three-core";

////////////////////////////////////////////////////////////////////////////////

/**
 * Dictionary of shader define names and their values. Actually, in our case,
 * the name also contains a value, but that doesn't matter. The properties
 * from this objects are passed into GLSL shader like this:
 *
 * #define propertyName1 propertyValue1
 * #define propertyName2 propertyValue2
 * ... etc.
 *
 * Example:
 *
 * const defines =
 * {
 *   size: 9,
 *   "radius 16": "",
 * }
 *
 * ->
 *
 * #define size 9
 * #define radius 16
 *
 * As we said earlier, our defines object have properties in the form demonstrated
 * by the radius property, i.e. both name and value of define are stored in
 * the name, and the value is empty.
 */
type ShaderDefines =
  {
    [defineNameAndValue: string]: string,
  };

/**
 * Definition of code injection (modification) into shader source code.
 */
export type ShaderInjectionDefinition =
  {
    /**
     * The token in shader source code that (if found) will be replaced with
     * the .injectionContent. It's a regular expression, but usually it's
     * actually only a "string converted to regexp", i.e. in shader such token
     * is a string, for example "#INJECT_filterValues_classification".
     */
    tokenToReplace: RegExp,

    /**
     * Code that will replace .tokenToReplace in the shader source code.
     */
    injectionContent: string,
  };

////////////////////////////////////////////////////////////////////////////////

function ShaderRecompilationMixin<TBase extends Constructor> (Base: TBase)
{
  abstract class ShaderRecompilationMixinBase extends Base
  {
    /**
     * TRUE if shaders shall be recompiled. We have this flag to prevent
     * multiple unnecessary re-compilations.
     */
    protected _shouldUpdateShaderSource: boolean = false;

    /**
     * Selectors of store properties that cause shader recompilation.
     */
    protected abstract readonly _selectorsWithShaderDefines: StateSelector[];

    protected abstract readonly _masterCamera: MasterCamera;
    protected abstract readonly _store: Store;
    protected abstract readonly _storeWatcher: StoreWatcher;

    /**
     * Checks whether the class using this mixin is the main point cloud
     * material or not (dummy color material counts as the main too).
     */
    abstract isMainMaterial (): boolean;

    /**
     * Retrieves list of objects that specify which tokens in shader source
     * should be replaced with what code. Used for injecting e.g. filter values
     * for point attributes.
     */
    abstract getShaderInjectionDefinitions(): ShaderInjectionDefinition[];

    /**
     * Retrieves shader defines that are not "connected" to the store, i.e. they
     * are computed from something else (e.g. from point attributes present
     * in the point cloud).
     */
    abstract _getNonStoreShaderDefines?(): string[];

    /**
     * Source code of the vertex shader without any injections or any
     * modifications. We need to keep it since we often modify the shader source
     * and inject stuff dynamically into it, and each time we do that, we need
     * to "start" from the original source.
     */
    protected _vertexShaderOriginal: string;

    /**
     * Source oode of the fragment shader without any injections or modifications.
     *
     * @see PointCloudMaterial#_vertexShaderOriginal
     */
    protected _fragmentShaderOriginal: string;

    // three.js RawShaderMaterial properties and methods used by us in this mixin
    abstract defines: ShaderDefines;
    abstract needsUpdate: boolean;
    abstract setValues (parameters: ShaderMaterialParameters): void;

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZER ---
////////////////////////////////////////////////////////////////////////////////

    protected initShaderRecompilationMixin (
      {
        vertexShader,
        fragmentShader,
      }:
        {
          vertexShader: string,
          fragmentShader: string,
        },
    )
    {
      this._vertexShaderOriginal = vertexShader;
      this._fragmentShaderOriginal = fragmentShader;
    }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

    /**
     * Creates a dictionary of defines and their values for the shaders
     * of the material. This is necessary, we plug the resulting object
     * to the Three.js.
     *
     * @returns dictionary specifying defines and their values for shader program of the material
     */
    getShaderDefines (selectors: StateSelector[])
    {
      //////////////////////////////////////////////////
      // GATHERING DEFINES FROM SUBSCRIPTION DEFINITIONS
      //////////////////////////////////////////////////

      const state = this._store.getState ();

      /**
       * Array with defines, without the "#define" keyword.
       *
       * Example:
       *
       * ["point_size_fixed", "size_threshold 4.16"]
       */
      let defines: string[] = selectors.reduce ((tmpDefines, selector) =>
      {
        // (accounts for overridden selectors)
        const propertyValueToPass = this._storeWatcher.getValueForSelector (selector, state);

        tmpDefines.push (getShaderDefineForSelector (state, selector, propertyValueToPass));

        return tmpDefines;
      }, []);

      //////////////////////////////////////////////////
      // GATHERING DEFINES THAT DON'T COME FROM STORE
      //////////////////////////////////////////////////

      const nonStoreShaderDefines = this._getNonStoreShaderDefines();
      if (nonStoreShaderDefines)
      {
        defines.push (...nonStoreShaderDefines);
      }

      ////////////////////////////////////////////////
      // SPLIT MULTI-LINE DEFINES
      ////////////////////////////////////////////////

      // It can happen that define pulled from some setting is multi-line.
      // In that case, we have to detect it and split it into multiple defines.

      for (let i = 0; i < defines.length; i++)
      {
        const defineValue = defines[i];

        if (defineValue.includes ("\n"))
        {
          // delete the element with multiline defines,
          // split it into individual one-line defines and insert them instead
          defines.splice (i, 1, ...defineValue.split ("\n"));
        }
      }

      ////////////////////////////////////////////////
      // KILL EMPTY DEFINES, TRANSFORM INTO OBJECT
      ////////////////////////////////////////////////

      // Some defines may resolve to an empty string - meaning they shouldn't be
      // included, so we delete those.
      // Also we need to transform our array of defines into an object, since
      // Three.js actually expects dictionary object where keys are define names
      // and values are define values, like this:
      //
      // definesForThreeExample =
      //   {
      //     size_threshold: 4.16,
      //     transparency: true,
      //   };
      //
      // As you know, we got defines as strings, i.e. a define name and its
      // value are not separated. That isn't a problem though, because
      // the Three.js generates defines from such dictionary simply by
      // concatenating the key and value, i.e. it will do something
      // like `#define ${key} ${value}` for each record.
      // It's not necessary for us to separate define name and value from
      // our define strings! Knowing how the Three.js generates defines, we just
      // save each of our define as a key into the dictionary, with an
      // empty value, and we're done.

      const definesForThree: ShaderDefines = defines.filter (define => define.length !== 0)
                                                     .reduce ((tmpDefinesForThree, define) =>
                                                     {
                                                       tmpDefinesForThree[define] = "";

                                                       return tmpDefinesForThree;
                                                     }, {});

      ////////////////////////////////////////////////

      return definesForThree;
    }

    /**
     * Sets the flag which tells us to recompile the shader in the
     * next .update() method call.
     *
     * It's important that we define the method as a class property, and we
     * use an arrow function - the method will then have "this" bound to
     * the class instance, so we can pass it around as changeCallback without
     * worrying about context.
     *
     * @param [forceUpdate]   if TRUE, the shader will be recompiled right away
     */
    flagUpdateShaderSource (forceUpdate?: boolean)
    {
      this._shouldUpdateShaderSource = true;

      if (forceUpdate)
      {
        this.tryUpdateShaderSource ();
      }
    };

    /**
     * Injects code into vertex and fragment shader of the material based on
     * the passed injection definitions. Used for injecting e.g. values for
     * point attributes filtering.
     */
    protected _injectCodeIntoShaderSource (shaderInjectionDefinitions: ShaderInjectionDefinition[])
    {
      if (!shaderInjectionDefinitions)
      {
        return;
      }

      // it's important to start every time on original shader sources
      // (the current shader sources may have been already modified and thus
      // won't contain tokens that shall be replaced - they may already contain
      // injected code)
      let vertexShader = this._vertexShaderOriginal;
      let fragmentShader = this._fragmentShaderOriginal;

      shaderInjectionDefinitions.forEach (({tokenToReplace, injectionContent}) =>
      {
        let injectionContentToUse = injectionContent;

        // we put comment before and after injected comment, it's useful in
        // development to know which parts were injected dynamically
        if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
        {
          // TODO Watch out, if the replaced token is within an expression, the following comments will probably fuck it up.
          const INJECTION_COMMENT_START = `\n// --- (start of dynamically injected block "${tokenToReplace.toString()}") ---\n`;
          const INJECTION_COMMENT_END = `\n// --- (end of dynamically injected block "${tokenToReplace.toString()}") ---\n`;

          injectionContentToUse = INJECTION_COMMENT_START + injectionContent + INJECTION_COMMENT_END;
        }

        vertexShader = vertexShader.replace (tokenToReplace, injectionContentToUse);
        fragmentShader = fragmentShader.replace (tokenToReplace, injectionContentToUse);
      });

      // assign modified shaders to the material
      this.setValues({
        vertexShader: vertexShader,
        fragmentShader: fragmentShader,
      });
    }

    /**
     * Recompiles shaders used by the material if the ._shouldUpdateShaderSource
     * flag was set.
     *
     * @see ShaderRecompilationMixin#_shouldUpdateShaderSource
     */
    tryUpdateShaderSource ()
    {
      if (!this._shouldUpdateShaderSource)
      {
        return;
      }

      this._shouldUpdateShaderSource = false;

      console.log ("tryUpdateShaderSource_NEW", this.constructor);

      // shaders may change appearance of point cloud
      this._masterCamera.flagVisualViewChange ();

      ///////////////////////////////////////////////////////
      // UPDATE SHADER DEFINES
      ///////////////////////////////////////////////////////

      this.defines = this.getShaderDefines (this._selectorsWithShaderDefines);

      ///////////////////////////////////////////////////////
      // MODIFY SHADER SOURCE
      ///////////////////////////////////////////////////////

      this._injectCodeIntoShaderSource (this.getShaderInjectionDefinitions());

      ///////////////////////////////////////////////////////

      this.needsUpdate = true;
    }
  }

  return ShaderRecompilationMixinBase;
}

////////////////////////////////////////////////////////////////////////////////

export {ShaderRecompilationMixin};
