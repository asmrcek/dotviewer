import {
  Vector3,
} from "three";

import {EventReceiver} from "../control/EventReceiver.js";
import {PointUnderMouse} from "../picking/PointUnderMouse.js";
import {MasterCamera} from "../view/MasterCamera.js";
import {Picking} from "../picking/Picking.js";
import {Control} from "../control/Control.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Toned-down version of GraphManipulation.js for manipulating position of
 * application objects like camera target, annotations, etc.
 *
 * @mixes {EventReceiver}
 * @mixes {PointUnderMouse}
 */
class ObjectManipulation
{
  /**
   * @param   {MasterCamera}        masterCamera
   * @param   {Picking}             picking
   * @param   {Control}             appControl
   * @param   {SceneGraphNode}      scene
   * @returns {ObjectManipulation}
   */
  constructor ({masterCamera, picking, appControl, scene})
  {
    //////////////////////////////////////////////////
    // SINGLETON BEHAVIOR
    //////////////////////////////////////////////////

    if (ObjectManipulation._instance)
    {
      return ObjectManipulation._instance;
    }

    ObjectManipulation._instance = this;

    //////////////////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Picking}
     * @private
     */
    this._picking = picking;

    /**
     * @type {Control}
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {SceneGraphNode}
     * @private
     */
    this._scene = scene;

    //////////////////////////////////////////////////
    // MANIPULATION STATE
    //////////////////////////////////////////////////

    /**
     * The object that is currently being manipulated with.
     *
     * @type {Object}
     * @private
     */
    this._activeObject = null;

    /**
     * The position of the active object when the manipulation starts. Useful
     * for when we abort the manipulation (then the object shall return to its
     * original location, which we have saved in here).
     *
     * @type {Vector3}
     * @private
     */
    this._activeObjectOriginalPosition = new Vector3();

    // TODO seems that it's not used, can probably delete
    /**
     * The last position of the active object, i.e. the .onActiveObjectPositionChange
     * was lastly called with this as a newPosition argument.
     *
     * @type {Vector3}
     * @private
     */
    this._lastActiveObjectPosition = new Vector3();

    /**
     * Type of object manipulation that is currently being performed.
     *
     * @type  {ObjectManipulationType}
     * @private
     */
    this._manipulationType = ObjectManipulation.ManipulationTypes.NONE;

    //////////////////////////////////////////////////
    // MIXINS
    //////////////////////////////////////////////////

    EventReceiver.call (this, appControl);
    PointUnderMouse.call (this, {appControl, picking});
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  get _manipulationType()
  {
    return this.__manipulationType;
  }

  set _manipulationType (value)
  {
    this.__manipulationType = value;

    if (value === ObjectManipulation.ManipulationTypes.NONE)
    {
      this._appControl.unlockCamera();
    }
    // we don't want to fire camera events when we're manipulating with the
    // object (the view is typically stationary... what sane person would
    // e.g. be orbiting and moving some object at the SAME time?
    else
    {
      this._appControl.lockCamera();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // CUSTOM EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * This is how we start the manipulation with the given graph.
   *
   * @param {AppEvent}                [event]             (currently not used)
   * @param {Object}                  [activeObject]      object that will became active
   * @param {ObjectManipulationType}  manipulationType    type of manipulation which will be activated
   */
  onManipulationStart (event, {activeObject, manipulationType})
  {
    /////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////

    if (!activeObject)
    {
      throw new Error("No object given. Cannot start manipulation.");
    }

    /////////////////////////////////////////////
    // INITIALIZING MANIPULATION
    /////////////////////////////////////////////

    this._activeObject = activeObject;

    this._manipulationType = manipulationType;

    this.canReceiveEvents = true;

    /////////////////////////////////////////////

    switch (this._manipulationType)
    {
      case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
      {
        this._activeObjectOriginalPosition.copy (this._activeObject.position);
      }
        break;
    }

    /////////////////////////////////////////////

    // emulate mouse move so the active node have updated position
    this.onActiveObjectPositionChange();
  }

  /**
   * Updates position of the active object with the new position.
   *
   * @param {AppEvent}  [event]         (currently not used)
   * @param {Vector3}   [newPosition]   new position of the object; if omitted, then the object will receive position of the point from the point cloud that is currently under the mouse coordinates
   */
  onActiveObjectPositionChange (event, newPosition)
  {
    // pick point under mouse if no position was given
    if (!newPosition)
    {
      const pointUnderMouseInfo = this._pickPointUnderMouse();

      if (pointUnderMouseInfo)
      {
        newPosition = pointUnderMouseInfo.position;
      }
    }

    // do we have some point position available?
    if (newPosition)
    {
      this._lastActiveObjectPosition = newPosition;

      this._activeObject.updatePosition (newPosition);
    }
  }

  /**
   * Confirms the new object position.
   *
   * @param {AppEvent}  [event]   (currently not used)
   */
  onActiveObjectPositionConfirm (event)
  {
    switch (this._manipulationType)
    {
      case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
      {
        this.onConfirmManipulation (event);
      }
        break;
    }
  }

  /**
   * Rejects the new position for the object, and restores the initial one.
   *
   * @param {AppEvent}  [event]   (currently not used)
   */
  onActiveObjectPositionReject (event)
  {
    switch (this._manipulationType)
    {
      case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
      {
        // restore the original position of the active object (before dragging)
        this.onActiveObjectPositionChange (event, this._activeObjectOriginalPosition);
      }
        break;
    }
  }

  /**
   * Aborts the whole manipulation. In practice, it restores the initial
   * position of the object.
   *
   * @@param {AppEvent}  [event]   (currently not used)
   */
  onAbortManipulation (event)
  {
    switch (this._manipulationType)
    {
      case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
      {
        this.onActiveObjectPositionReject (event);
      }
        break;
    }

    this.onManipulationEnd();
  }

  /**
   * Confirms the whole manipulation. In practice, it just ends it.
   *
   * @param {AppEvent}  [event]   (currently not used)
   */
  onConfirmManipulation (event, {} = {})
  {
    // (ends the whole movable process, normally)

    switch (this._manipulationType)
    {
      case ObjectManipulation.ManipulationTypes.POSITION_CHANGE:
      {
        // nothing?
      }
        break;
    }

    this.onManipulationEnd();
  }

  /**
   * Ends the manipulation. Fires .onAfterManipulationEnd() callback on the
   * active object if it has one, and turns the manipulating off.
   *
   * @param {AppEvent}  [event]   (currently not used)
   */
  onManipulationEnd (event)
  {
    // if the active object has this method defined, fire it (useful e.g. for
    // camera target which has to synchronize target position with its internal
    // position)
    if (this._activeObject.onAfterManipulationEnd)
    {
      this._activeObject.onAfterManipulationEnd();
    }

    // (terminates the manipulation)
    this.canReceiveEvents = false;

    this._activeObject = null;

    this._manipulationType = ObjectManipulation.ManipulationTypes.NONE;
  }
}

Object.assign (ObjectManipulation.prototype,
  EventReceiver.prototype,
  PointUnderMouse.prototype,
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Holds a reference to the instance of the singleton.
 *
 * @type    {?ObjectManipulation}
 * @private
 */
ObjectManipulation._instance = null;

/**
 * @typedef {Object.<string,number>} ObjectManipulationTypes
 */

/**
 * @typedef {number} ObjectManipulationType
 */

/**
 * Enum for the types of manipulation that is being performed by the class.
 *
 * @enum {ObjectManipulationTypes}
 */
ObjectManipulation.ManipulationTypes =
  {
    NONE: 0,
    POSITION_CHANGE: 1,

    // Notice that unlike in GraphManipulation, we don't have INSERTION type
    // of manipulation. That's because we expect not to create new objects
    // in a sequence (like happens when creating nodes in graphs), but just
    // manipulate with their positions.
    // If you want to insert an object, first create it, assign it some initial
    // position (e.g. camera target position, or position of the point that
    // is currently under the mouse), and then execute manipulation on it
    // with POSITION_CHANGE.
  };

////////////////////////////////////////////////////////////////////////////////

export {ObjectManipulation};
