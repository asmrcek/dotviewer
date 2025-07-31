import {
  DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP,
  interpolateString,
} from "../../../../viewer/js/utils/StringUtils";
import {LocalizationTexts} from "./LocalizationTexts";
import {localizationTextCompiler} from "./LocalizationTextCompiler";

////////////////////////////////////////////////////////////////////////////////

/**
 * The class which manages retrieving of ALL texts displayed in the application.
 * It returns a different version of text for phones (tablets, ...) and PCs.
 *
 * Used as a singleton.
 *
 * ---
 *
 * Usage:
 *
 * Consider having these texts, doesn't matter from where it's coming:
 *
 * LocalizationTexts = {
 *   greetUser:
 *   {
 *     mouseDevice: 'Hi {name}',
 *   },
 *
 *   navigationHelp:
 *   {
 *     mouseDevice: 'Drag mouse to change view.',
 *     touchDevice: 'Tap and drag to change view.',
 *   },
 *
 *   closeConfirm: 'Do you really want to close the app?'
 * }
 *
 * Now, here in this file (with the Localization class), we create the singleton
 * passing that texts object:
 *
 * const localization = new Localization (LocalizationTexts);
 *
 * We shall initialize the singleton before the first usage, usually in
 * application initialization phase (e.g. when UI is being created):
 *
 * // here we say that we will be displaying localization for devices that
 * // support touch input (i.e. phones)
 * localization.init ({displayLocalizationForTouchDevices: true});
 *
 * Then, anywhere in the app where we import the localization file, we can use:
 *
 * localization.greetUser({name: "Tonda"})
 * -> returns "Hi Tonda"
 *
 * The text definition didn't contain record for touch device version of text,
 * so it's assumed it's same as for mouse device version.
 *
 * localization.navigationHelp()
 * -> returns "Tap and drag to change view."
 *
 * The text definition contained record for touch device version, so it was used.
 * The text didn't have any variables that needed to be interpolated, so
 * we didn't have to pass object with interpolation info.
 *
 * Note that localization.greetUser, localization.navigationHelp are of
 * type LocalizationText, i.e. they're functions - we have created them from
 * corresponding LocalizationTextDefinition.
 *
 * ---
 */
class Localization
{
  /**
   * @type {Localization}
   * @private
   */
  static _instance = null;

  /**
   * Initializes the localization system with texts.
   *
   * Since we init the singleton instance right away, here in the same file,
   * we don't have info about whether the application runs on touch device etc.
   * available, so the constructor does nothing. Use .init() for actually
   * setting stuff like that.
   *
   * @param {LocalizationTextDefinitionEnum} localizationTexts    object that contains localization text objects
   */
  constructor (localizationTexts)
  {
    ///////////////////////////////////
    // SAFETY CHECK
    ///////////////////////////////////

    if (Localization._instance)
    {
      throw new Error("Localization class has already been initialized (it's a singleton).");
    }

    Localization._instance = this;

    ///////////////////////////////////
    // LOCALIZATION VARIABLES
    ///////////////////////////////////

    /**
     * Object with texts.
     *
     * @type {LocalizationTextDefinitionEnum}
     * @private
     */
    this._localizationTexts = localizationTexts;

    /**
     * Contains information about localization text objects, e.g. number of
     * variables that are needed to be interpolated within texts etc.
     *
     * @type {Map.<LocalizationTextDefinition,Object>}
     * @private
     */
    this._localizationTextsInfo = new Map();

    ///////////////////////////////////
    // LOCALIZATION STATE VARIABLES
    ///////////////////////////////////

    // (shall be set using .init() after creation)

    /**
     * If TRUE, then the localization system will be returning texts for
     * touch devices. Otherwise, it will be returning texts for devices with
     * mouse.
     *
     * @type {boolean}
     * @private
     */
    this._displayLocalizationForTouchDevices = null;

    /////////////////////////////////////////////////////////////
    // CONVERT PROPERTIES TO FUNCTION "GETTERS"
    /////////////////////////////////////////////////////////////

    // We don't want to refer to texts in the code by using a construct like:
    // StringUtils.interpolateString (localization._localizationTexts.greetUser, {name: "Tonda"})

    // We want to use a construct like:
    // localization.greetUser ({name: "Tonda"})

    // ... so that's what the for cycle below does.

    // Please note that localization.greetUser will be of LocalizationText type,
    // NOT of LocalizationTextDefinition type (see below).

    /**
     * Returns a text. The method isn't actually used by itself, it's assigned
     * as a callback to properties (properties are named after text ids) on
     * singleton (this happens in the constructor, right below this function
     * is defined), and it has .localizationTextDef argument already bound.
     *
     * We can also call it "help text localization retriever", but that name
     * is too long.
     *
     * @typedef {function}                    LocalizationText
     * @param   {LocalizationTextDefinition}  localizationTextDef                 object with localization text definition; already bound
     * @param   {Object.<string,string>}      [interpolationInfo]                 object where keys are names of interpolation variables in the localization definition, and values are strings that should replace those variables
     * @param   {boolean}                     [compileText=true]                  if TRUE, then the method will "compile" the text and return React element with the compiled text; if FALSE, just pure text is returned
     * @param   {boolean}                     [returnLocalizationTextDefinition]  if TRUE, then the only thing the function will done is to return the .localizationTextDef that is bound to it; useful e.g. for extracting additional info about the text from LocalizationTextDefinition (because we usually pass around instances of LocalizationText and not LocalizationTextDefinition around the application, and LocalizationText itself doesn't have this available)
     * @returns {string|ReactElement}
     * @private
     */

    /**
     * @type {LocalizationText|LocalizationTextDefinition}
     * @private
     */
    function _retrieveLocalizationText (localizationTextDef, interpolationInfo = {}, compileText = true, returnLocalizationTextDefinition = false)
    {
      if (returnLocalizationTextDefinition)
      {
        return localizationTextDef;
      }

      const localizationInfo = this._localizationTextsInfo.get (localizationTextDef);

      const useMouseText =
        !this._displayLocalizationForTouchDevices ||
        // also display text for mouse when touch version isn't defined
        (this._displayLocalizationForTouchDevices && (typeof localizationTextDef.touchDevice === "undefined"));

      const cntInterpolatedVariables =
        useMouseText
          ? localizationInfo.cntInterpolatedVariables.mouseDevice
          : localizationInfo.cntInterpolatedVariables.touchDevice;

      let text;

      // if there's no variables to interpolate in the text, return it right away
      if (cntInterpolatedVariables === 0)
      {
        // return (this._displayLocalizationForTouchDevices
        //     ? localizationTextDef.touchDevice
        //     : localizationTextDef.mouseDevice
        // );

        text = useMouseText
          ? localizationTextDef.mouseDevice
          : localizationTextDef.touchDevice;
      }
      else
      {
        //////////////////////////////////
        // SAFETY CHECKS
        //////////////////////////////////

        // It's a simple check, we don't verify that provided variables are
        // actually the ones used in the text, but it's sufficient enough to
        // catch errors during the development.

        if (!interpolationInfo ||
          Object.keys (interpolationInfo).length < cntInterpolatedVariables)
        {
          console.error (`The localization text def contains
          ${cntInterpolatedVariables} interpolated variables, but not all of
          them were defined in the interpolation object. Text def:
          '${useMouseText
            ? localizationTextDef.mouseDevice
            : localizationTextDef.touchDevice}'`);
          console.error("By the way, since touch text hasn't been defined, mouse text has been requested.");
          console.error ("Given interpolation object: ", interpolationInfo);

          // return empty string so we don't display un-interpolated one
          text = "";
        }
        else
        {
          // return StringUtils.interpolateString (
          //   this._displayLocalizationForTouchDevices
          //     ? localizationTextDef.touchDevice
          //     : localizationTextDef.mouseDevice,
          //   interpolationInfo,
          //   StringUtils.DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP,
          // );

          text = interpolateString (
            useMouseText
              ? localizationTextDef.mouseDevice
              : localizationTextDef.touchDevice,
            interpolationInfo,
            DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP,
          );
        }
      }

      return compileText ? localizationTextCompiler.getCompiledText(text) : text;
    }

    for (let [locTextId, localizationDef] of Object.entries (this._localizationTexts))
    {
      ///////////////////////////////////
      // GENERATE "GETTER" FOR TEXT
      ///////////////////////////////////

      // save under a property on this very object, the name of the property
      // is same as the text id
      this[locTextId] = _retrieveLocalizationText.bind (this, localizationDef);

      ///////////////////////////////////
      // INIT TEXT INFO
      ///////////////////////////////////

      // For each text definition object, we'll keep another object that will hold
      // various info about it. Currently, it just holds number of interpolated
      // variables in each of the localizations inside the definition object.

      const localizationDefInfo =
        {
          cntInterpolatedVariables: {},
        };
      this._localizationTextsInfo.set (localizationDef, localizationDefInfo);

      //console.log("localizationDef: ", localizationDef);

      // find out number of interpolated variables and store into info object
      for (let [localizationDeviceName, localizationText] of Object.entries (localizationDef))
      {
        // LocalizationTextDefinition may contain also other properties that
        // do not hold texts (e.g. .info property), skip those
        if (localizationText.constructor !== String)
        {
          continue;
        }

        const interpolatedVariablesMatches = localizationText.match (DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP);

        const cntInterpolatedVariables = interpolatedVariablesMatches ? interpolatedVariablesMatches.length : 0;

        localizationDefInfo.cntInterpolatedVariables[localizationDeviceName] = cntInterpolatedVariables;
      }

      ///////////////////////////////////
      // COMPILE
      ///////////////////////////////////

      // for (let [localizationDeviceName, localizationText] of Object.entries (localizationDef))
      // {
      //   localizationDef[localizationDeviceName] = localizationTextCompiler.getCompiledText (localizationText);
      // }
    }
  }

  /**
   * Initializes definition of the localization system.
   *
   * Shall be called at least once during the application, usually in the
   * application initialization phase (e.g. when creating the UI).
   *
   * @param {boolean} displayLocalizationForTouchDevices
   */
  init ({displayLocalizationForTouchDevices = false})
  {
    this._displayLocalizationForTouchDevices = displayLocalizationForTouchDevices;
  }
}

/**
 * @type {Localization}
 */
const localization = new Localization (LocalizationTexts);

////////////////////////////////////////////////////////////////////////////////

// [DEV]
window.localization = localization;

export {localization};
