import {
  InputDevice,
  InputDeviceEventsToNativeMap,
  InputDeviceOpts
} from "./InputDevice";
import {EventfulEvents, EventTypes} from "./EventTypes";
import {EventInfo} from "./EventInfo";
import {KeyConstants} from "./KeyConstants";
import {CadRenderingModes} from "../../../../../tools/dotconverter/src/converter/cad/rendering/types";

////////////////////////////////////////////////////////////////////////////////

// [OBJ demo]

// TODO hacky notifications for [obj demo]:
import Notyf from 'notyf';
import {injectCss} from "../utils/MiscUtils";
import {NoColors, VertexColors} from "three";

// copied from notyf/dist/notyf.min.css (I'm lazy to setup css loader for webpack, so we inject dynamically)
const notyfCss = `@-webkit-keyframes a{0%{opacity:0;bottom:-15px;max-height:0;max-width:0;margin-top:0}30%{opacity:.8;bottom:-3px}to{opacity:1;bottom:0;max-height:200px;margin-top:12px;max-width:400px}}@keyframes a{0%{opacity:0;bottom:-15px;max-height:0;max-width:0;margin-top:0}30%{opacity:.8;bottom:-3px}to{opacity:1;bottom:0;max-height:200px;margin-top:12px;max-width:400px}}@-webkit-keyframes b{0%{opacity:1;bottom:0}30%{opacity:.2;bottom:-3px}to{opacity:0;bottom:-15px}}@keyframes b{0%{opacity:1;bottom:0}30%{opacity:.2;bottom:-3px}to{opacity:0;bottom:-15px}}@-webkit-keyframes c{0%{opacity:0}30%{opacity:.5}to{opacity:.6}}@keyframes c{0%{opacity:0}30%{opacity:.5}to{opacity:.6}}@-webkit-keyframes d{0%{opacity:.6}30%{opacity:.1}to{opacity:0}}@keyframes d{0%{opacity:.6}30%{opacity:.1}to{opacity:0}}.notyf__icon--alert,.notyf__icon--confirm{height:21px;width:21px;background:#fff;border-radius:50%;display:block;margin:0 auto;position:relative}.notyf__icon--alert:after,.notyf__icon--alert:before{content:"";background:#ed3d3d;display:block;position:absolute;width:3px;border-radius:3px;left:9px}.notyf__icon--alert:after{height:3px;top:14px}.notyf__icon--alert:before{height:8px;top:4px}.notyf__icon--confirm:after,.notyf__icon--confirm:before{content:"";background:#3dc763;display:block;position:absolute;width:3px;border-radius:3px}.notyf__icon--confirm:after{height:6px;-webkit-transform:rotate(-45deg);transform:rotate(-45deg);top:9px;left:6px}.notyf__icon--confirm:before{height:11px;-webkit-transform:rotate(45deg);transform:rotate(45deg);top:5px;left:10px}.notyf__toast{display:block;overflow:hidden;-webkit-animation:a .3s forwards;animation:a .3s forwards;box-shadow:0 1px 3px 0 rgba(0,0,0,.45);position:relative;padding-right:13px}.notyf__toast.notyf--alert{background:#ed3d3d}.notyf__toast.notyf--confirm{background:#3dc763}.notyf__toast.notyf--disappear{-webkit-animation:b .3s 1 forwards;animation:b .3s 1 forwards;-webkit-animation-delay:.25s;animation-delay:.25s}.notyf__toast.notyf--disappear .notyf__message{opacity:1;-webkit-animation:b .3s 1 forwards;animation:b .3s 1 forwards;-webkit-animation-delay:.1s;animation-delay:.1s}.notyf__toast.notyf--disappear .notyf__icon{opacity:1;-webkit-animation:d .3s 1 forwards;animation:d .3s 1 forwards}.notyf__wrapper{display:table;width:100%;padding-top:20px;padding-bottom:20px;padding-right:15px;border-radius:3px}.notyf__icon{width:20%;text-align:center;font-size:1.3em;-webkit-animation:c .5s forwards;animation:c .5s forwards;-webkit-animation-delay:.25s;animation-delay:.25s}.notyf__icon,.notyf__message{display:table-cell;vertical-align:middle;opacity:0}.notyf__message{width:80%;position:relative;-webkit-animation:a .3s forwards;animation:a .3s forwards;-webkit-animation-delay:.15s;animation-delay:.15s}.notyf{position:fixed;bottom:20px;right:30px;width:20%;color:#fff;z-index:1}@media only screen and (max-width:736px){.notyf__container{width:90%;margin:0 auto;display:block;right:0;left:0}}`;
injectCss (notyfCss);

enum ObjDemoRenderingModes
{
  VERTEX_COLORING = "VERTEX_COLORING",
  VERTEX_AND_TEXTURE_COLORING = "VERTEX_AND_TEXTURE_COLORING",
  TEXTURE_COLORING = "TEXTURE_COLORING",
}

let objModelMapBackup;

function changeObjDemoRenderingMode (objRenderingMode: ObjDemoRenderingModes)
{
  objDemoRenderingMode = objRenderingMode;

  switch (objDemoRenderingMode)
  {
    case ObjDemoRenderingModes.VERTEX_COLORING:
    {
      window.objModel.material.vertexColors = VertexColors;

      objModelMapBackup = window.objModel.material.map;
      window.objModel.material.map = null;

      window.objModel.material.needsUpdate = true;
    }
    break;

    case ObjDemoRenderingModes.VERTEX_AND_TEXTURE_COLORING:
    {
      window.objModel.material.vertexColors = VertexColors;

      if (!window.objModel.material.map)
      {
        window.objModel.material.map = objModelMapBackup;
      }

      window.objModel.material.needsUpdate = true;
    }
      break;

    case ObjDemoRenderingModes.TEXTURE_COLORING:
    {
      window.objModel.material.vertexColors = NoColors;

      if (!window.objModel.material.map)
      {
        window.objModel.material.map = objModelMapBackup;
      }

      window.objModel.material.needsUpdate = true;
    }
      break;

    default:
    {
      throw new Error("Unknown OBJ rendering mode.");
    }
    break;
  }
}

// the OBJ model material settings are set up from OBJ loader such that it
// corresponds to vertex and texture coloring rendering mode
let objDemoRenderingMode: ObjDemoRenderingModes = ObjDemoRenderingModes.VERTEX_AND_TEXTURE_COLORING;

function switchToNextObjRenderingMode()
{
  switchObjRenderingModeOnKeyPress (1);
}

function switchToPrevObjRenderingMode()
{
  switchObjRenderingModeOnKeyPress (-1);
}

function switchObjRenderingModeOnKeyPress (direction: number)
{
  if (window.objModel)
  {
    const map =
      [
        ObjDemoRenderingModes.VERTEX_COLORING,
        ObjDemoRenderingModes.VERTEX_AND_TEXTURE_COLORING,
        ObjDemoRenderingModes.TEXTURE_COLORING,
      ];

    // that +map.length is a math trick so we don't end up in negative numbers, would fuck up modulo op
    const nextMode: number = (map.indexOf (objDemoRenderingMode) + direction + map.length) % map.length;

    changeObjDemoRenderingMode(map[nextMode]);

    const notyf = new Notyf();
    notyf.confirm(`Switched rendering mode to: '${map[nextMode]}'`);
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents keyboard. It contains no special functionality, just maintains
 * definition of keys (pressed / not pressed) and methods for querying it.
 */
class KeyboardControl extends InputDevice implements EventfulEvents
{
  /**
   * Dictionary where keys are key names (from KeyConstants.ts) and
   * values hold definition of that keys (pressed = TRUE, not pressed = FALSE).
   *
   * For example, _keyState["Backspace"] holds press definition of backspace key.
   */
  private _keyState: {[key: string]: boolean} = {};

  constructor (inputDeviceOpts: InputDeviceOpts)
  {
    super (inputDeviceOpts,
      new Map
      ([
          [EventTypes.onKeyDown, "keydown"],
          [EventTypes.onKeyUp, "keyup"],
        ],
      ) as InputDeviceEventsToNativeMap
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  private _setKeyState (key: string, pressedState: boolean)
  {
    this._keyState[key] = pressedState;
  }

  markKeyAsPressed (key: string)
  {
    this._setKeyState (key, true);
  }

  markKeyAsNotPressed (key)
  {
    this._setKeyState (key, false);
  }

  ////////////////////////////////////////////////////////////////////////////////
  // KEY STATE GETTERS
  ////////////////////////////////////////////////////////////////////////////////

  isKeyPressed (key: string)
  {
    return this._keyState[key];
  }

  isUpArrowPressed()
  {
    return this._keyState[KeyConstants.ArrowUp];
  }

  isDownArrowPressed()
  {
    return this._keyState[KeyConstants.ArrowDown];
  }

  isLeftArrowPressed()
  {
    return this._keyState[KeyConstants.ArrowLeft];
  }

  isRightArrowPressed()
  {
    return this._keyState[KeyConstants.ArrowRight];
  }

  isPageDownPressed()
  {
    return this._keyState[KeyConstants.PageDown];
  }

  isPageUpPressed()
  {
    return this._keyState[KeyConstants.PageUp];
  }

  isPressedW()
  {
    return this._keyState[KeyConstants.w];
  }

  isPressedS()
  {
    return this._keyState[KeyConstants.s];
  }

  isPressedA()
  {
    return this._keyState[KeyConstants.a];
  }

  isPressedD()
  {
    return this._keyState[KeyConstants.d];
  }

  isPressedQ()
  {
    return this._keyState[KeyConstants.q];
  }

  isPressedE()
  {
    return this._keyState[KeyConstants.e];
  }

  isBackspacePressed()
  {
    return this._keyState[KeyConstants.Backspace];
  }

  ////////////////////////////////////////////////////////////////////
  // KEYBOARD EVENTS
  ////////////////////////////////////////////////////////////////////

  /**
   * Method called when key is pressed down. Note that if the event comes
   * from a physical keyboard, it's fired repeatedly, e.g. each 300ms or so,
   * when the key is being pressed.
   */
  onKeyDown (event: EventInfo)
  {
    const keyboardEvent = event.nativeEvent as any as KeyboardEvent;

    ///////////////////////////////////////////////////////////
    // PREVENT DEFAULTS
    ///////////////////////////////////////////////////////////

    if (keyboardEvent.target !== document.body)
    {
      console.log("eating key event, not on body");
      return;
    }

    switch (keyboardEvent.key)
    {
      case KeyConstants.Backspace:
      {
        keyboardEvent.preventDefault ();
      }
        break;

      // note: it seems that .preventDefault() isn't working on ALT key
      // (at least on Firefox)
    }

    ////////////////////////////////////////////////////////////
    // PRESSED KEY HANDLING
    ////////////////////////////////////////////////////////////

    const key = keyboardEvent.key;

    // if the flag for the key which was just pressed down is false,
    // it means this is the first keyDown event with this key pressed
    if (!this.isKeyPressed(key))
    {
      //this.onKeyDownOnce (event);
      this.fireEvent (this, EventTypes.onKeyDownOnce, event, this);
    }

    this.markKeyAsPressed (key);

    // Note: in these event handlers, just query which keys are pressed
    // using keyboard.isKeyPressed()

    //////////////////////////////////////////////////////////////////////
    // CALL CAMERA EVENT HANDLER
    //////////////////////////////////////////////////////////////////////

    if (!this._appControl.cameraNavigationLocked)
    {
      this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onKeyDown, event, this);
    }

    //////////////////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF SELECTED OBJECT (= DRAGGED/LAST CLICKED)
    //////////////////////////////////////////////////////////////////////

    // (currently not implemented)
    this.fireEvent (this._appControl.selectedObject, EventTypes.onKeyDown, event, this);

    ////////////////////////////////////////////////////////
    // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
    ////////////////////////////////////////////////////////

    this.fireEvent (
      this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
      EventTypes.onKeyDown, event, this
    );
  }

  /**
   * Method called when key on the physical or virtual keyboard is pressed down.
   * The reason why this event exists is that onKeyDown event fires each 300ms
   * or so, repeatedly, and in some cases, we cannot implement the behavior
   * we want using the onKeyDown and onKeyUp combination. The prime example of
   * this is forcing camera to orbit (camera forced to orbit when CTRL is
   * pressed, force orbit stops when CTRL is released).
   */
  onKeyDownOnce (event: EventInfo)
  {
    const keyboardEvent = event.nativeEvent as any as KeyboardEvent;

    ///////////////////////////////////////////////////////////
    // PRESSED KEY HANDLING
    ///////////////////////////////////////////////////////////

    const key = keyboardEvent.key;

    switch (key)
    {
      // note: currently assuming that pressing CTRL will suppress events to
      // everything
      case KeyConstants.Control:
      {
        this._appControl.forceCameraNavigationControl();
      }
        break;
    }
  }

  /**
   * Method called when key on the physical or virtual keyboard is released.
   */
  onKeyUp (event: EventInfo)
  {
    const keyboardEvent = event.nativeEvent as any as KeyboardEvent;

    //////////////////////////////////////////////////////////////////////
    // GLOBAL KEY EVENT HANDLER
    //////////////////////////////////////////////////////////////////////

    const releasedKey = keyboardEvent.key;

    this.markKeyAsNotPressed (releasedKey);

    // Note: in these event handlers, query releasedKey, NOT .isKeyPressed()
    // since that won't tell you which key was just released (pressed) now

    let allowKeyPropagation = true;

    switch (releasedKey)
    {
      case KeyConstants.Control:
      {
        this._appControl.stopForcingCameraNavigationControl();

        allowKeyPropagation = false;
      }
        break;

      case KeyConstants.Escape:
      {
        // abort dragging on ESC
        if (this._appControl.mouse.dragging)
        {
          this.fireEvent (this._appControl.mouse, EventTypes.onMouseDragAbort, event, this);

          allowKeyPropagation = false;
        }
      }
        break;

      // FIXME just for CAD demo
      case KeyConstants.r:
      {
        if (window.cadRendering)
        {
          const map =
            [
              CadRenderingModes.WIREFRAME,
              CadRenderingModes.WIREFRAME_HIDDEN_LINES,
              CadRenderingModes.SHADED,
              CadRenderingModes.SHADED_AND_WIREFRAME,
              CadRenderingModes.FLAT_SHADED,
              CadRenderingModes.FLAT_SHADED_AND_WIREFRAME,
            ];

          const nextMode: number = (map.indexOf (window.cadRendering._currentRenderingMode) + 1) % map.length;

          window.cadRendering.setCadRenderingMode(map[nextMode]);
        }

        if (window.objModel)
        {
          switchToNextObjRenderingMode();
        }
      }
      break;

      case KeyConstants.f:
      {
        if (window.objModel)
        {
          switchToPrevObjRenderingMode();
        }
      }
      break;

      // FIXME just for CAD demo
      case KeyConstants.c:
      {
        app.masterCamera._dev_switchCams();
      }
      break;
    }

    if (allowKeyPropagation)
    {
      //////////////////////////////////////////////////////////////////////
      // CALL CAMERA EVENT HANDLER
      //////////////////////////////////////////////////////////////////////

      if (this._appControl.canCameraNavigationReceiveEvents())
      {
        this.fireEvent (this._appControl.masterNavigation.curNavigation, EventTypes.onKeyUp, event, this);
      }

      if (!this._appControl.cameraNavigationForcedControl)
      {
        //////////////////////////////////////////////////////////////////////
        // CALLING EVENT HANDLER OF SELECTED OBJECT (= DRAGGED/LAST CLICKED)
        //////////////////////////////////////////////////////////////////////

        // TODO What does this mean ???
        // (currently not implemented)
        this.fireEvent (this._appControl.selectedObject, EventTypes.onKeyUp, event, this);

        ////////////////////////////////////////////////////////
        // CALLING EVENT HANDLER OF ALL NON-PICKABLE OBJECTS
        ////////////////////////////////////////////////////////

        this.fireEvent (
          this._appControl.getNonPickableAndAlwaysTestedPickableReceivers(),
          EventTypes.onKeyUp, event, this
        );
      }
    }
  }

  /////////////////////////////////////////////////////////////////
  // NON-EVENT "EVENTS"
  /////////////////////////////////////////////////////////////////

  /**
   * Checks key states and perform actions. Called in each iteration
   * of the application main loop.
   *
   * The body of this method will probably be empty, since if we need this
   * behavior, we implement it rather in the concrete classes/tools using
   * keyup/keydown, or querying key definition in the .update() function of the
   * class/tool. Could be useful for [DEV], though.
   */
  keyboardContinuous ()
  {
    ///////////////////////////////////////////////////////////
    // DEVICE ACTIVE CHECK
    ///////////////////////////////////////////////////////////

    // we must do safety check manually, since this method isn't actually an
    // event
    if (!this.canReceiveEvents)
    {
      return;
    }

    // Example:

    // if (this.keyboard.isKeyPressed (KeyEvent.DOM_VK_G))
    // {
    //   // do something
    // }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {KeyboardControl};
