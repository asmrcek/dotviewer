import {
  Vector3,
  Raycaster,
} from "three";

import {GlyphManager} from "../glyphs/GlyphManager.js";
import {EventsForMovableObject} from "../other/EventsForMovableObject.js";
import {EventReceiver} from "../control/EventReceiver.js";
import {MasterNavigation} from "../navigation/MasterNavigation.js";
import {ObjectManipulation} from "../other/ObjectManipulation.js";
import {TextGlyph} from "../glyphs/TextGlyph.js";
import {SpriteGlyph} from "../glyphs/SpriteGlyph.js";

////////////////////////////////////////////////////////////////////////////////

// TODO sprite glyph used to visualize the camera target becomes a little hard to see in smaller resolutions and weird aspect ratios
//    don't know what to do with that, that's just how sprites work, maybe make the whole sprite mesh bigger when in those resolutions?

// TODO for some reason, we cannot drag the camera target to change its position unless we haven't called .changeCameraTargetPosition() once. Not a big deal.

////////////////////////////////////////////////////////////////////////////////

/**
 * Implements camera target behavior - i.e. changing it.
 *
 * @mixes {GlyphManager}
 * @mixes {EventsForMovableObject}
 * @mixes {EventReceiver}
 */
class CameraTarget
{
  /**
   *
   * @param {Control}               appControl
   * @param {Picking}               picking
   * @param {MasterCamera}          masterCamera
   * @param {MasterNavigation}      masterNavigation
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer
   * @param {ApplicationWindow}     applicationWindow
   * @param {SettingsStore}         store
   * @param {SceneGraphNode}        scene
   */
  constructor ({
                appControl, picking, masterCamera, masterNavigation,
                uiInterfaceForViewer, applicationWindow, store, scene,
  })
  {
    ///////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Control}
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {Picking}
     * @private
     */
    this._picking = picking;

    /**
     * @type {MasterNavigation}
     * @private
     */
    this._masterNavigation = masterNavigation;

    /**
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    ///////////////////////////////////////////////
    // CAMERA TARGET VARIABLES
    ///////////////////////////////////////////////

    /**
     * Interface object for manipulation with the camera target position.
     *
     * @type {ObjectManipulation}
     * @private
     */
    this._objectManipulation = new ObjectManipulation (
      {
        masterCamera: masterCamera,
        picking: picking,
        appControl: appControl,
        scene: scene,
      });

    /**
     * The current position of camera target visual representation.
     *
     * Note:
     * We cannot link this to the actual camera target position because then,
     * if we are moving the camera target glyph, the actual camera target
     * would be immediately changed; we don't want this. We want to be able
     * to confirm the camera target position change and THEN we want to change
     * the camera target.
     *
     * @type {Vector3}
     */
    this.position = new Vector3().copy (masterNavigation.target);

    ///////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////

    EventReceiver.call (this, appControl,
      {
        // TODO really?
        alwaysTestForPickableEvents: true,

        // we want camera target to receive events from input devices, since
        // it's a "high-level" object like graphs, box volumes etc.
        addToReceiversList: true,
      });

    EventsForMovableObject.call (this,
      {
        appControl: appControl,
        picking: picking,

        objectManipulation: new ObjectManipulation (
          {
            masterCamera: masterCamera,
            picking: picking,
            appControl: appControl,
            scene: scene,
          }
        ),
      });

    // TODO do we need the caption glyph on cam target? maybe yes..
    /**
     *
     * @type {TextGlyph}
     */
    const captionGlyph =
      new TextGlyph (
        {
          ownerObject: this,
          placement: this,
          masterCamera: masterCamera,
          appControl: appControl,
          uiInterfaceForViewer: uiInterfaceForViewer,
          applicationWindow: applicationWindow,
          store: store,
          options: TextGlyph.Options.DefaultTextGlyphOptions,
          textOptions: TextGlyph.Options.AreaMeasurementCaptionFontOptions,
          caption: "CAM TARGET",
        });

    const material = SpriteGlyph.Options.CameraTargetOptions;

    // mixin
    GlyphManager.call (this,
      {
        sceneNodeForGlyphs: scene,

        caption: "|cam target|",
        displayCaption: false,
        captionGlyph: captionGlyph,

        visualizationGlyph: new material.glyphType (
          {
            ownerObject: this,
            placement: this,
            masterCamera: masterCamera,
            appControl: appControl,
            uiInterfaceForViewer: uiInterfaceForViewer,
            applicationWindow: applicationWindow,
            store: store,
            options: SpriteGlyph.Options.CameraTargetOptions,
          }),
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Checks whether we're currently manipulating with the camera target, i.e.
   * whether we're currently changing its position.
   *
   * @returns {boolean}
   */
  isObjectBeingManipulated()
  {
    if (this.objectManipulation.canReceiveEvents && 
      (this.objectManipulation._activeObject === this)
    )
    {
      return true;
    }

    return false;
  }

  /**
   * If some glyphs sticks to this object, it will be positioned at the
   * coordinates returned by this method.
   *
   * @param   {Glyph}   glyph
   * @returns {Vector3}
   */
  getStickedPositionForGlyph (glyph)
  {
    return this.position;
  }

  // TODO is this needed?
  getCamGlyph()
  {
    return this.visualizationGlyph;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // CAMERA TARGET MANIPULATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Starts the manipulation with the camera target, i.e. changing its position.
   */
  changeCameraTargetPosition ()
  {
    this._objectManipulation.onManipulationStart ({}, {
      activeObject: this,
      manipulationType: ObjectManipulation.ManipulationTypes.POSITION_CHANGE,
    });
  }

  /**
   * Called after manipulation with the camera target, i.e. changing its
   * position, is finished.
   */
  onAfterManipulationEnd ()
  {
    // sync position of Camera Target mode with the actual camera target
    this._masterNavigation.target.copy (this.position);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Set new position for the node and updates all connected edges to reflect
   * this change.
   *
   * @param {!Vector3} newPosition   new position of the camera target
   */
  updatePosition (newPosition)
  {
    ///////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////

    // no new position given
    if (!newPosition)
    {
      return;
    }

    ///////////////////////////////

    this.position.copy (newPosition);

    // necessary to update also camera target glyph's position
    this.visualizationGlyph.updatePosition (newPosition);
  }

  /**
   * Update method called each frame.
   */
  update()
  {
    // it can happen that cam target position is changed by panning from
    // navigation, so we have to sync the positions each frame;
    // but only if we're not currently manipulating with the camera target
    if (!this.isObjectBeingManipulated() && !this.position.equals (this._masterNavigation.target))
    {
      this.updatePosition (this._masterNavigation.target);
    }

    // necessary so the cam sprite keeps the correct size
    this.visualizationGlyph.update();

    // (testing)
    //this.updateCaptionGlyph (this.captionGlyph, "Cannot zoom further - you are almost at the camera target position.", true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @param {Raycaster} raycaster
   * @param {*[]}       intersects
   */
  raycast (raycaster, intersects)
  {
    this.raycastGlyphs (raycaster, intersects);
  }
}

Object.assign (CameraTarget.prototype,
  GlyphManager.prototype,
  EventsForMovableObject.prototype,
  EventReceiver.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {CameraTarget};
