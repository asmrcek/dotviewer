
import {BoxVolume} from "./BoxVolume";
import {EventfulMixin} from "../control/EventfulMixin";
import {EventInfo} from "../control/EventInfo";
import {KeyConstants} from "../control/KeyConstants";
import {BoxManipulationTypes} from "./types";

////////////////////////////////////////////////////////////////////////////////

// TODO Highlight that this class only manipulates with size and position, not with rotation

/**
 * Class which implements manipulation with box volumes. Toned-down copy of
 * the GraphManipulation.ts
 *
 * @mixes {EventReceiver}
 */
class BoxVolumeManipulation extends EventfulMixin()
{
  /**
   * @param   {MasterCamera}          masterCamera    reference to the master camera
   * @param   {Controller}               appControl      reference to the control module
   * @returns {BoxVolumeManipulation}
   */
  constructor ({masterCamera, appControl})
  {
    super();

    //////////////////////////////////////////////////
    // SINGLETON BEHAVIOR
    //////////////////////////////////////////////////

    if (BoxVolumeManipulation._instance)
    {
      return BoxVolumeManipulation._instance;
    }

    BoxVolumeManipulation._instance = this;

    //////////////////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Controller}
     * @private
     */
    this._appControl = appControl;

    //////////////////////////////////////////////////
    // MANIPULATION STATE
    //////////////////////////////////////////////////

    /**
     * The box volume that is currently being manipulated with.
     *
     * @type {BoxVolume}
     * @private
     */
    this._activeVolume = null;

    /**
     * The box volume handle that is currently being manipulated with.
     * Must be from ._activeVolume
     *
     * @type {ManipulationHandle}
     * @private
     */
    this._activeHandle = null;

    /**
     * @type {?ManipulationType}
     */
    this._currentManipulationType = null;

    //////////////////////////////////////////////////
    // MIXINS
    //////////////////////////////////////////////////

    //EventReceiver.call (this, appControl);

    this.initEventfulMixin(appControl);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getActiveVolume()
  {
    return this._activeVolume;
  }

  getActiveHandle()
  {
    return this._activeHandle;
  }

  getCurrentManipulationType()
  {
    return this._currentManipulationType;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Finds out which type of manipulation shall be performed with the box.
   *
   * @returns {ManipulationType}
   */
  findOutManipulationType()
  {
    // if Shift or RMB is pressed, the box will be moved;
    // otherwise, it will be resized
    const shouldMove = this._appControl.keyboard.isKeyPressed (KeyConstants.Shift)
      || this._appControl.mouse.isRightButtonDown();

    const transformationChangeType = shouldMove
      ? BoxManipulationTypes.MOVE
      : BoxManipulationTypes.RESIZE;

    return transformationChangeType;
  }

  //////////////////////////////////////////////////////////////////////////////
  // CUSTOM EVENTS
  //////////////////////////////////////////////////////////////////////////////

  onBoxManipulationStartMaybe (event: EventInfo, {activeHandle, boxVolume})
  {
    boxVolume.handleThatMayWillBeManipulatingWithBoxVolume = activeHandle;
    console.log("this.handleThatMayWillBeManipulatingWithBoxVolume = activeHandle", activeHandle);
  }

  onBoxManipulationEndMaybe (event: EventInfo, {boxVolume})
  {
    boxVolume.handleThatMayWillBeManipulatingWithBoxVolume = null;
    console.log("this.handleThatMayWillBeManipulatingWithBoxVolume = null");
  }

  /**
   * Fired when we start to manipulate with a box handle.
   *
   * @param {AppEvent}            event
   * @param {BoxVolume}           boxVolume     box volume that is being affected by the manipulation
   * @param {ManipulationHandle}  activeHandle  handle that initiated the manipulation
   */
  onBoxManipulationStart (event: EventInfo, {boxVolume, activeHandle})
  {
    this._activeVolume = boxVolume;
    this._activeHandle = activeHandle;

    this._activeHandle.initMoveOrResizeBox();

    this._appControl.lockCameraNavigation();
  }

  /**
   * Fired during a manipulation with a box handle.
   *
   * @param {AppEvent} event
   */
  onBoxManipulation (event: EventInfo, {})
  {
    this._currentManipulationType = this.findOutManipulationType();

    this._activeHandle.moveOrResizeBox (this._currentManipulationType);
  }

  /**
   * Fired at the end of the manipulation with a box handle.
   *
   * @param {AppEvent} event
   */
  onBoxManipulationEnd (event: EventInfo, {})
  {
    this._activeVolume.handleThatMayWillBeManipulatingWithBoxVolume = null;

    this._activeVolume = null;
    this._activeHandle = null;

    this._currentManipulationType = null;

    this._appControl.unlockCameraNavigation();
  }
}

// Object.assign (BoxVolumeManipulation.prototype,
//   EventReceiver.prototype,
// );

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Holds a reference to the instance of the singleton.
 *
 * @type    {?BoxVolumeManipulation}
 * @private
 */
BoxVolumeManipulation._instance = null;

////////////////////////////////////////////////////////////////////////////////

export {BoxVolumeManipulation};
