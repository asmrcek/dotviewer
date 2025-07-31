
////////////////////////////////////////////////////////////////////////////////

/*
This file generates the default dictionary used for compilation of info texts.

See LocalizationTextCompiler.js
*/

////////////////////////////////////////////////////////////////////////////////

/**
 * Keys are "codenames" for keyboard keys, values are
 * corresponding (human-readable) names of those keys.
 *
 * @typedef {Object.<string,string>} KeyboardKeysToNamesDict
 */

/**
 * @type {KeyboardKeysToNamesDict}
 */
const keysToNamesDict =
  {
    DOM_VK_CANCEL: "Cancel",
    DOM_VK_HELP: "Help",
    DOM_VK_BACK_SPACE: "Backspace",
    DOM_VK_TAB: "Tab",
    DOM_VK_CLEAR: "Clear",
    DOM_VK_RETURN: "Enter",
    DOM_VK_ENTER: "Enter",
    DOM_VK_SHIFT: "Shift",
    DOM_VK_CONTROL: "Ctrl",
    DOM_VK_ALT: "Alt",
    DOM_VK_PAUSE: "Pause",
    DOM_VK_CAPS_LOCK: "Caps Lock",
    DOM_VK_ESCAPE: "ESC",
    DOM_VK_SPACE: "Space",
    DOM_VK_PAGE_UP: "Page Up",
    DOM_VK_PAGE_DOWN: "Page Down",
    DOM_VK_END: "End",
    DOM_VK_HOME: "Home",
    DOM_VK_LEFT: "Left",
    DOM_VK_UP: "Up",
    DOM_VK_RIGHT: "Right",
    DOM_VK_DOWN: "Down",
    DOM_VK_PRINTSCREEN: "Print Screen",
    DOM_VK_INSERT: "Insert",
    DOM_VK_DELETE: "Delete",
    DOM_VK_0: "0",
    DOM_VK_1: "1",
    DOM_VK_2: "2",
    DOM_VK_3: "3",
    DOM_VK_4: "4",
    DOM_VK_5: "5",
    DOM_VK_6: "6",
    DOM_VK_7: "7",
    DOM_VK_8: "8",
    DOM_VK_9: "9",
    DOM_VK_SEMICOLON: ";",
    DOM_VK_EQUALS: "=",
    DOM_VK_A: "A",
    DOM_VK_B: "B",
    DOM_VK_C: "C",
    DOM_VK_D: "D",
    DOM_VK_E: "E",
    DOM_VK_F: "F",
    DOM_VK_G: "G",
    DOM_VK_H: "H",
    DOM_VK_I: "I",
    DOM_VK_J: "J",
    DOM_VK_K: "K",
    DOM_VK_L: "L",
    DOM_VK_M: "M",
    DOM_VK_N: "N",
    DOM_VK_O: "O",
    DOM_VK_P: "P",
    DOM_VK_Q: "Q",
    DOM_VK_R: "R",
    DOM_VK_S: "S",
    DOM_VK_T: "T",
    DOM_VK_U: "U",
    DOM_VK_V: "V",
    DOM_VK_W: "W",
    DOM_VK_X: "X",
    DOM_VK_Y: "Y",
    DOM_VK_Z: "Z",
    DOM_VK_CONTEXT_MENU: "Context",
    DOM_VK_NUMPAD0: "Num 0",
    DOM_VK_NUMPAD1: "Num 1",
    DOM_VK_NUMPAD2: "Num 2",
    DOM_VK_NUMPAD3: "Num 3",
    DOM_VK_NUMPAD4: "Num 4",
    DOM_VK_NUMPAD5: "Num 5",
    DOM_VK_NUMPAD6: "Num 6",
    DOM_VK_NUMPAD7: "Num 7",
    DOM_VK_NUMPAD8: "Num 8",
    DOM_VK_NUMPAD9: "Num 9",
    DOM_VK_MULTIPLY: "*",
    DOM_VK_ADD: "+",
    DOM_VK_SEPARATOR: "Separator", // wtf?
    DOM_VK_SUBTRACT: "-",
    DOM_VK_DECIMAL: ".",
    DOM_VK_DIVIDE: "/",
    DOM_VK_F1: "F1",
    DOM_VK_F2: "F2",
    DOM_VK_F3: "F3",
    DOM_VK_F4: "F4",
    DOM_VK_F5: "F5",
    DOM_VK_F6: "F6",
    DOM_VK_F7: "F7",
    DOM_VK_F8: "F8",
    DOM_VK_F9: "F9",
    DOM_VK_F10: "F10",
    DOM_VK_F11: "F11",
    DOM_VK_F12: "F12",
    DOM_VK_F13: "F13",
    DOM_VK_F14: "F14",
    DOM_VK_F15: "F15",
    DOM_VK_F16: "F16",
    DOM_VK_F17: "F17",
    DOM_VK_F18: "F18",
    DOM_VK_F19: "F19",
    DOM_VK_F20: "F20",
    DOM_VK_F21: "F21",
    DOM_VK_F22: "F22",
    DOM_VK_F23: "F23",
    DOM_VK_F24: "F24",
    DOM_VK_NUM_LOCK: "Num Lock",
    DOM_VK_SCROLL_LOCK: "Scroll Lock",
    DOM_VK_COMMA: ",",
    DOM_VK_PERIOD: ".",
    DOM_VK_SLASH: "/",
    DOM_VK_BACK_QUOTE: "`",
    DOM_VK_OPEN_BRACKET: "[",
    DOM_VK_BACK_SLASH: "\\",
    DOM_VK_CLOSE_BRACKET: "]",
    DOM_VK_QUOTE: "\"",
    DOM_VK_META: "Meta", // wtf?
  };

/**
 * Keys are "codenames" for mouse buttons, values are definition objects that
 * contain names of those buttons and explanations that will be displayed as
 * a tooltip.
 *
 * @typedef {Object.<string,{mouseButtonName: string, buttonExplanation: string}>} MouseButtonNamesDict
 */

/**
 * @type {MouseButtonNamesDict}
 */
const mouseButtonsToNamesDict =
  {
    LMB:
      {
        mouseButtonName: "LMB",
        buttonExplanation: "Left Mouse Button",
      },

    RMB:
      {
        mouseButtonName: "RMB",
        buttonExplanation: "Right Mouse Button",
      },

    MMB:
      {
        mouseButtonName: "MMB",
        buttonExplanation: "Middle Mouse Button (wheel)",
      },

    WHEEL:
      {
        mouseButtonName: "WHEEL",
        buttonExplanation: "Mouse Wheel (middle button)",
      },

    // TODO drag actions?
  };

/**
 * Generates key-value pairs into a given compilation dictionary for
 * mouse buttons.
 *
 * @param {Object.<string,string>}  dictionary                output dictionary where we will save generated pairs
 * @param {MouseButtonNamesDict}    mouseButtonsToNamesDict
 */
function generateMouseReplacements (dictionary, mouseButtonsToNamesDict)
{
  Object.entries (mouseButtonsToNamesDict).forEach (([mouseButtonSymbol, mouseButtonDef]) =>
  {
    const {mouseButtonName, buttonExplanation} = mouseButtonDef;

    Object.assign (dictionary,
      {
        [mouseButtonSymbol]: `<span class="help-control-glyph-mouse" title="${buttonExplanation}" data-mouse-button="${mouseButtonName.toLowerCase()}">${mouseButtonName}</span>`,
      });
  });
}

/**
 * Generates key-value pairs into a given compilation dictionary for
 * keyboard keys.
 *
 * @param {Object.<string,string>}  dictionary        output dictionary where we will save generated pairs
 * @param {KeyboardKeysToNamesDict} keysToNamesDict
 */
function generateKeysReplacements (dictionary, keysToNamesDict)
{
  Object.entries (keysToNamesDict).forEach (([keySymbol, keyName]) =>
  {
    Object.assign (dictionary,
      {
        [keySymbol]: `<span class="help-control-glyph-key">${keyName}</span>`,
      });
  });
}

////////////////////////////////////////////////////////////////////////////////

/**
 * The (default) compilation dictionary used in the application.
 *
 * @type {Object.<string,string>}
 */
const symbolsToReplacementsDictionary =
  {
  };

// fill the default compilation dictionary
generateMouseReplacements (symbolsToReplacementsDictionary, mouseButtonsToNamesDict);
generateKeysReplacements (symbolsToReplacementsDictionary, keysToNamesDict);

////////////////////////////////////////////////////////////////////////////////

export default symbolsToReplacementsDictionary;
