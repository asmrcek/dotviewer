"use strict";

////////////////////////////////////////////////////////////////////////////////

import {isProductionMode, MiscUtils} from "../utils/MiscUtils";

/**
 * Class for displaying text on-screen.
 * Useful for printing (watching changes of) debug info that changes each
 * frame - it's uncomfortable and slow to output such info to the console.
 */
class DebugText
{
  /**
   * @param {*}       instanceId    key under which is this instance stored in the list (map) of all instances
   * @param {string}  [text]        the initial text
   * @param {Object}  [cssOptions]  CSS options for the text
   */
  constructor (instanceId,
               text,
               cssOptions = {},
               )
  {
    /**
     * @type {*}
     */
    this.instanceId = instanceId;

    /**
     * Element that will display the text.
     *
     * @type {HTMLElement}
     */
    this.onscreenElement = document.createElement("div");

    // copy the default CSS options
    const usedCssOptions = Object.assign ({}, DebugText.defaultCssOptions);

    // overwrite default CSS with given css options (note that usually not
    // all css options are given, so not all default CSS is ovewritten)
    Object.assign (usedCssOptions, cssOptions);

    // apply the CSS
    Object.assign (this.onscreenElement.style, usedCssOptions);

    // we want to have the onscreen element on the top
    this.onscreenElement.style.zIndex = 9999999999;

    if (!isProductionMode())
    {
      document.body.appendChild(this.onscreenElement);
    }

    if (text)
    {
      this.updateText (text);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////

  /**
   * @param {string} newText
   */
  updateText (newText)
  {
    if (!isProductionMode())
    {
      this.onscreenElement.innerHTML = newText;
    }
  }

  //////////////////////////////////////////////////////////////////////////
  // VISIBILITY
  //////////////////////////////////////////////////////////////////////////

  show()
  {
    this._setVisibility (true);
  }

  hide()
  {
    this._setVisibility (false);
  }

  /**
   * @param   {boolean} visibility
   * @private
   */
  _setVisibility (visibility)
  {
    const cssProperty = visibility ? "block" : "none";

    this.onscreenElement.style.display = cssProperty;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Convenience method for fast printing.
   *
   * Example usage:
   *
   * .print ("debug text")
   *
   * -> will create instance with id "defaultInstance" and default CSS options,
   * if it doesn't exist yet. It will print "debug text".
   * Each time you invoke the method without specified id, the default
   * id and CSS will be used.
   *
   * .print ("debug text", "cntNodesId", {color: yellow})
   *
   * -> will create instance with "cntNodesId" if it doesn't exist yet, with
   * CSS that is same as the default CSS options except for font color, which
   * is yellow here.
   *
   * @param {string}  text
   * @param {*}       [instanceId]
   * @param {Object}  [cssOptions]
   */
  static print (text, instanceId = DebugText.defaultInstanceId, cssOptions = {})
  {
    let instance = DebugText.instances.get (instanceId);

    if (!instance)
    {
      const passedOptions = Object.assign ({}, cssOptions);

      if (typeof cssOptions.top === "undefined")
      {
        const defaultTop = DebugText.defaultCssOptions.top;

        // 10% vertical space between records
        // (TODO maybe it would be better to make a single parent div positioned at the top right corner and then just add divs to it and they would stack automatically, but whatever)
        passedOptions.top = `calc(${defaultTop} + ${DebugText.instances.size * 10}%`;
      }

      instance = new DebugText (instanceId, text, passedOptions);

      DebugText.instances.set (instanceId, instance);
    }

    instance.updateText (text);
  }

  /**
   * Retrieves an instance with the given id.
   *
   * @param   {*}         instanceId    id of the instance
   * @returns {DebugText}
   */
  static getInstanceById (instanceId = DebugText.defaultInstanceId)
  {
    return DebugText.instances.get (instanceId);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Map of all created instances.
   *
   * @type {Map<*, DebugText>}
   */
  static instances = new Map();

  /**
   * ID of the default instance.
   *
   * @type {string}
   */
  static defaultInstanceId = "defaultInstance";

  /**
   * Default CSS options. If CSS property listed in default options isn't
   * specified in the cssOptions passed into the constructor, then the property
   * will have the default value stored in this object.
   *
   * @type {Object.<string,*>}
   */
  static defaultCssOptions =
  {
    position: "absolute",
    left: "55%",
    top: "4px",

    fontFamily: "Verdana",
    fontSize: "20px",

    padding: "2px 4px",
    borderRadius: "4px",

    color: "red",
    backgroundColor: "blue",
  };
}

////////////////////////////////////////////////////////////////////////////////

export {DebugText};
