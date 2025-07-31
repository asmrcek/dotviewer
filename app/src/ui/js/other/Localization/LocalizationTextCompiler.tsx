import React  from "react";

import InfoTextDefaultSymbolsDictionary from "./LocalizationTextCompilerDefaultSymbolsDictionary";

////////////////////////////////////////////////////////////////////////////////

/**
 * Can replace text token(s) in a given string by another text (that possibly
 * contains HTML) token.
 *
 * Used for "compiling" info texts that contain tokens
 * like "RMB", "DOM_VK_CONTROL". Tokens are replaced with HTML elements that
 * visually represents mouse and keyboard buttons.
 *
 * Used as a singleton.
 */
class LocalizationTextCompiler
{
  /**
   * @type {LocalizationTextCompiler}
   * @private
   */
  static _instance = null;

  /**
   * @param {Object.<string,string>} symbolsToReplaceDict   dictionary used for compilation
   */
  constructor (symbolsToReplaceDict = InfoTextDefaultSymbolsDictionary)
  {
    ///////////////////////////////////
    // SAFETY CHECK
    ///////////////////////////////////

    if (LocalizationTextCompiler._instance)
    {
      throw new Error("LocalizationTextCompiler class has already been initialized (it's a singleton).");
    }

    LocalizationTextCompiler._instance = this;

    ///////////////////////////////////
    // COMPILER VARIABLES
    ///////////////////////////////////

    /**
     * Dictionary (key-value pairs) which is used for compilation.
     * When used in compilation, each key from this dictionary is replaced
     * by its associated value.
     *
     * @type {Object.<string,string>}
     * @private
     */
    this._symbolsToReplaceDict = symbolsToReplaceDict;

    /**
     * Cache where we store React elements for already compiled strings.
     * Keyed by the strings itself.
     *
     * @type {Map.<string,ReactElement>}
     * @private
     */
    this._compiledTexts = new Map();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Compiles the given text and returns React element with the result.
   * If the text has already been compiled before, it's retrieved from
   * the cache.
   *
   * @param   {string}        textToCompile   text that (possibly) contains tokens that can be replaced (by HTML, by other text, ...)
   * @returns {ReactElement}
   */
  getCompiledText (textToCompile)
  {
    if (this._compiledTexts.has (textToCompile))
    {
      return this._compiledTexts.get (textToCompile);
    }
    else
    {
      let compiledText = textToCompile;

      // replace all symbols from dictionary with their replacements
      Object.entries (this._symbolsToReplaceDict)
            .forEach (([symbol, replacement]) =>
              compiledText = compiledText.replace (new RegExp(`${symbol}`, "g"), replacement));

      // create React element (doing this, we can have HTML in the text)
      const compiledTextNode = (
        <span dangerouslySetInnerHTML={{ __html: compiledText}}>
        </span>
      );

      this._compiledTexts.set (textToCompile, compiledTextNode);

      return compiledTextNode;
    }
  }
}

const localizationTextCompiler = new LocalizationTextCompiler();

////////////////////////////////////////////////////////////////////////////////

export {localizationTextCompiler};
