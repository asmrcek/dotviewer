import {
  Math as _Math,
} from "three";
import * as THREE from "three";
import {PointCloudGeneralSettings} from "../app/PointCloudGeneralSettings";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around misc stuff.
 *
 * @namespace
 */
const MiscUtils =
  {
    /**
     * Generates random number in [low,high] interval.
     *
     * @param   {number} low    low limit, inclusive
     * @param   {number} high   high limit, inclusive
     * @returns {number}        number in [low,high]
     */
    generateRandomNumberInRange (low, high)
    {
      const range = high - low;

      const rnd = Math.floor(Math.random()*range);

      return (low + rnd);
    },

    // TODO doesnt work reliably
    // /**
    //  * Extracts value of a variable from the page's URL.
    //  *
    //  * Example:
    //  *
    //  * window.location looks like this:
    //  * www.mysite.com/default.aspx?dest=about&src=help
    //  *
    //  * getQueryVariableFromWindowLocation("src") -> returns "help"
    //  *
    //  * IMPORTANT:
    //  * Not tested very much.
    //  *
    //  * @link https://stackoverflow.com/questions/2090551/parse-query-string-in-javascript
    //  *
    //  * @param   {string} variable   id of the variable in the URL bar
    //  * @returns {string|boolean}    value of the variable in the URL bar or FALSE if not found
    //  */
    // getQueryVariableFromWindowLocation (variable)
    // {
    //   const query = window.location.search.substring (1);
    //   const vars = query.split ("&");
    //
    //   for (let variable of vars)
    //   {
    //     const pair = variable.split ("=");
    //
    //     if (decodeURIComponent (pair[0]) == variable)
    //     {
    //       return decodeURIComponent (pair[1]);
    //     }
    //   }
    //
    //   console.warn ("Query variable '%s' not found in the URL '%s'.", variable, window.location.toString());
    //   return false;
    // },

    /**
     * Converts RGBA color given as number array to CSS.
     *
     * Example input:     [0.5, 0.5, 1.0, 0.25]
     * -> Example output: "rgba(128,128,255,0.25)"
     *
     * Input number array structure:
     *
     * [0] = red, range [0,1]
     * [1] = green, range [0,1]
     * [2] = blue, range [0,1]
     * [3] = alpha (opacity), range [0,1], 1 = no transparency, 0 = full transparency
     *
     * @param {number[]} rgbaArray
     */
    convertColorRgbaArrayToCss (rgbaArray)
    {
      // safety clamping to allowed range and converting to [0,255]
      const rgb = rgbaArray.map (color01 =>
        Math.round (_Math.clamp (color01, 0, 1) * 255)
      );

      const a = _Math.clamp (rgbaArray[3], 0, 1);

      return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
    },

    suppressWindowConsole()
    {
      Object.assign (window.console,
        {
          log: () => {},
          warn: () => {},
          info: () => {},
          error: () => {},
        });
    },

    /**
     * Gets value of the given variable name from the URL.
     *
     * IMPORTANT: The url must contain only one variable, e.g.
     *
     * www.mysite.com/default.aspx?dest=about
     *
     * @param   {string}          variableName    name of the variable to extract from URL
     * @returns {string|boolean}                  value of the variable or FALSE if not found within URL
     * @private
     */
    _dev_getSingleVariableFromWindowLocation (variableName)
    {
      const query = window.location.search.substring(1);

      const variablePos = query.indexOf(variableName);

      if (variablePos === -1)
      {
        console.warn("Single variable '%s' not found in URL query '%s'", variableName, query);
        return false;
      }

      // + 1 for the "="
      return query.substring(query.indexOf(variableName) + variableName.length + 1);
    },

    /**
     * Injects given CSS as inline stylesheet into the document.
     *
     * @param {string} inlineCss    css to be inserted as a string
     */
    injectCss (inlineCss)
    {
      const css = inlineCss;
      const head = document.head || document.getElementsByTagName ("head")[0];
      const style = document.createElement ("style");

      style.type = "text/css";

      if (style.styleSheet)
      {
        style.styleSheet.cssText = css;
      }
      else
      {
        style.appendChild (document.createTextNode (css));
      }

      head.appendChild (style);
    },

    ////////////////////////////////////////////////////////////////////////////
    // ARRAYS
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Checks whether the given array contents are equal.
     *
     * IMPORTANT: Arrays should be sorted, otherwise the method could give
     * wrong results, since we compare just by simple for-loop.
     *
     * @param   {*[]|Float32Array}    firstArr
     * @param   {*[]|Float32Array}    secondArr
     * @returns {boolean}             TRUE if arrays have same content
     */
    areArraysEqual (firstArr, secondArr)
    {
      if (firstArr.length !== secondArr.length)
      {
        return false;
      }
      else
      {
        // compare elem by elem
        for (let i = 0; i < firstArr.length; i++)
        {
          if (firstArr[i] !== secondArr[i])
          {
            return false;
          }
        }
      }

      return true;
    },

    /**
     * Same as .areArraysEqual(), but without the .length check.
     * Used when we're absolutely certain that the two arrays have the same
     * length.
     *
     * @param   {*[]|Float32Array}    firstArr
     * @param   {*[]|Float32Array}    secondArr
     * @returns {boolean}
     */
    areSameLengthArraysEqual (firstArr, secondArr)
    {
      for (let i = 0; i < firstArr.length; i++)
      {
        if (firstArr[i] !== secondArr[i])
        {
          return false;
        }
      }

      return true;
    },

    ////////////////////////////////////////////////////////////////////////////
    // THREE.JS "EXTENSIONS"
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Since THREE.Color class does not support alpha/opacity, we use this
     * class to store information about color and opacity.
     * It is just a container with instance of THREE.Color and opacity value.
     * Three.js Color class is very handy, since we can define the color in
     * many ways using it.
     */
    ColorRGBA: class ColorRGBA
    {
      /**
       * @param {Color}   colorThreeJs
       * @param {number}  opacity
       */
      constructor (colorThreeJs, opacity)
      {
        this._colorThreeJs = colorThreeJs;
        this._opacity = opacity;
      }

      get r()
      {
        return this._colorThreeJs.r;
      }

      get g()
      {
        return this._colorThreeJs.g;
      }

      get b()
      {
        return this._colorThreeJs.b;
      }

      get opacity()
      {
        return this._opacity;
      }

      toVector4()
      {
        return new THREE.Vector4 (
          ...[...this._colorThreeJs.toArray(), this._opacity]
        );
      }
    },

    /**
     * Clones three.js Vector3 that contains custom properties which were added
     * ad-hoc by us. The original .clone() method doesn't support cloning of
     * such properties.
     *
     * IMPORTANT: The custom properties are currently copied shallowly! So it's
     * only safe for primitives (number, string, ...). Objects and arrays will
     * be copied by reference.
     *
     * Can actually be used also for other three.js objects like Vector2,
     * Vector4, probably also for Matrix3, Matrix4.
     *
     * @param   {THREE.Vector3} origVector    three.js vector with custom properties
     * @returns {THREE.Vector3}               cloned vector with
     */
    cloneVectorWithCustomProperties (origVector)
    {
      const clonedVector = new origVector.constructor ();

      // copy all properties
      Object.keys (origVector)
            .forEach (key => clonedVector[key] = origVector[key]);

      // copy vector fields (we have copied them among our custom ones, but as
      // strings; better to copy them now using the original method)
      clonedVector.copy (origVector);

      return clonedVector;
    },

    /**
     * Clones an array of three.js vectors that contain custom properties.
     *
     * @param   {THREE.Vector3[]} vectorArray
     * @returns {THREE.Vector3[]}
     */
    cloneArrayOfVectorsWithCustomProperties (vectorArray)
    {
      return vectorArray.map (vec => MiscUtils.cloneVectorWithCustomProperties (vec));
    },

    ////////////////////////////////////////////////////////////////////////////
    // MISC
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Returns a full filepath for the asset with the given filename.
     *
     * Example:
     *
     * getAssetPath("sprites/camera_target.png")
     * -> will return something like "assets/sprites/camera_target.png"
     *
     * @param   {string} filename   filename of the asset, e.g. "sprites/camera_target.png".
     * @returns {string}
     */
    getAssetPath (filename)
    {
      return (PointCloudGeneralSettings.ASSETS_FOLDER + filename);
    },


    /**
     * [DEV] Opens a new window where the given HTML Element (can be div for
     * example) or variable is printed.
     *
     * Note: If the window doesn't open or some error is thrown, make sure
     * that you allow pop-up windows to open for the page.
     *
     * @param {HTMLElement|*} elementOrVariable   HTML element or variable of arbitrary data type
     */
    openInNewWindow (elementOrVariable = "no data given for print")
    {
      const printWindow = window.open();
      const windowDocument = printWindow.document;

      windowDocument.open();

      if (elementOrVariable instanceof HTMLElement)
      {
        windowDocument.appendChild(elementOrVariable);
      }
      else
      {
        const stringified = JSON.stringify(elementOrVariable, null, "  ");

        windowDocument.write (stringified);

      }

      windowDocument.close();
    },



    ensureCorrectValueType (value)
    {
      if (value === null)
      {
        return null;
      }

      if (typeof value === "undefined")
      {
        return undefined;
      }

      // if the value isn't a string, it's probably already in the correct type
      if (value.constructor !== String)
      {
        return value;
      }

      // check if string contains a boolean
      const booleanValue = MiscUtils.convertToBoolean (value);
      if (booleanValue !== null)
      {
        return booleanValue;
      }

      // check if string contains a number
      if (MiscUtils.isNumber (value))
      {
        return parseFloat (value);
      }

      // check if string contains a null
      if (value === "null")
      {
        return null;
      }

      // check if string contains an undefined
      if (value === "undefined")
      {
        return undefined;
      }

      // it's probably really a string
      return value;
    },

    convertToBoolean (booleanString)
    {
      if (booleanString === "true")
      {
        return true;
      }
      if (booleanString === "false")
      {
        return false;
      }

      return null;
    },

    isNumber (n)
    {
      return ( !isNaN (parseFloat (n)) && isFinite (n) );
    },

    /**
     * Finds the ancestor (of the given object) whose parent is a three.js
     * Scene instance, or null if no such ancestor exists (in other words,
     * the branch with the given object isn't part of any scene).
     *
     * Assumption:
     * That there aren't multiple scenes in a single(!) graph (is that
     * even possible that there could be more?)
     *
     * @param   {Object3D|Group}      obj   for which object we want to find highest ancestor that is not a Scene
     * @returns {Object3D|Group|null}
     */
    findHighestAncestorOfObjectAttachedToScene (obj)
    {
      let curObj = obj;
      while (curObj)
      {
        if (curObj.parent.constructor === THREE.Scene)
        {
          return curObj;
        }

        curObj = curObj.parent;
      }

      return null;
    },

    /**
     * Finds the scene that has given object in its scene graph, i.e. renders
     * it.
     *
     * @param   {Object3D|Group} obj
     * @returns {Object3D|Scene|null} scene that contains the given object or NULL if the object isn't attached to any scene
     */
    findSceneThatOwnsTheObject (obj)
    {
      const highestNonSceneAncestor = MiscUtils.findHighestAncestorOfObjectAttachedToScene(obj);

      if (!highestNonSceneAncestor)
      {
        return null;
      }
      else
      {
        return highestNonSceneAncestor.parent;
      }
    },

    /**
     * @returns {boolean} TRUE if the app runs in production mode
     */
    isProductionMode()
    {
      // However, beware of using this method. The minificators probably wouldn't
      // be able to cut off development dead code when this method is used
      // instead explicitly stating it like below.
      return (typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "production");
    },
  };

export {MiscUtils};