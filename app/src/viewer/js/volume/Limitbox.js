import {
  Matrix4,
} from "three";

import {BoxVolume} from "./BoxVolume";
import {VisualizationAppearance} from "../other/VisualizationAppearance";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents limitbox (aka clipbox) - box that is used to clip out parts of
 * the point cloud (either it clips /kills/ what is inside, or more usually,
 * what is outside).
 *
 * Currently we use only one limitbox, but the setup for multiple limitboxes
 * is here and it wouldn't require much work to make it work.
 */
class Limitbox extends BoxVolume
{
  constructor ({
                 scene, appControl, masterCamera, masterRenderer, picking,
                 uiInterfaceForViewer, applicationWindow, objectManager,
                 visible, store,
  })
  {
    super (
      {
        ...arguments[0],

        // we don't want to show caption of limitbox
        // (the caption contains the box volume... not needed in case of limitbox)
        displayCaption: false,

        boxMesh: Limitbox._Options.limitboxMesh,
      }
    );

    //////////////////////////////////////////
    // SAVE INTO INSTANCES LIST
    //////////////////////////////////////////

    // TODO depr?
    Limitbox._instances.push (this);

    //////////////////////////////////////////

    StoreObservation.subscribeProperties (this,
      {
        limitboxActive:
          {
            observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxActive,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: function limitboxActiveChangeCallback (value, values)
            {
              if (value)
              {
                console.log("will activate lmbox");
                this.activateLimitbox();
              }
              else
              {
                console.log("will DEactivate lmbox");
                this.deactivateLimitbox();
              }
            },
          },

        limitboxVisible:
          {
            observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxVisible,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: function limitboxActiveChangeCallback (value, values)
            {
              if (value)
              {
                this.showVisually();
              }
              else
              {
                this.hideVisually();
              }
            },
          },

        // TODO deprecate? Maybe we'll directly call methods from UI. We'll decide later.
        limitboxActionReset:
          {
            onlyObserve: true,
            observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxActionReset,
            observedView: ValueVariantTypes.NORMAL,

            // TODO watch out, this will probably reset our limitbox at the app init,
            //      which may not be desirable!
            changeCallback: function limitboxResetCallback (value, values)
            {
              // we're not interested in property value, we use it only
              // as a "messenger" that the action should happen
              this.resetLimitbox();
            },
          },
      }
    );

    // TODO tmp hack, see property in SettingsStoreTemplate.js
    if (!this.limitboxActive)
    {
      this.hideVisually();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Checks whether the limitbox influences point cloud clipping.
   *
   * @returns {boolean}
   */
  isLimitboxActive()
  {
    //return this.canReceiveEvents;

    return this.limitboxActive;
  }

  isBoxActive()
  {
    return this.isLimitboxActive();
  }

  /**
   * Checks whether the limitbox is visually visible.
   *
   * @returns {boolean}
   */
  isLimitboxVisible()
  {
    //return this.areGlyphsVisible();

    return this.limitboxVisible;
  }

  isBoxVisible()
  {
    return this.isLimitboxVisible();
  }

  /**
   * Checks whether the limitbox influences point cloud clipping and is also
   * visually visible.
   *
   * @returns {boolean}
   */
  isLimitboxActiveAndVisible()
  {
    return (this.isLimitboxActive() && this.isLimitboxVisible());
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Hides the limitbox, but only visually. The point cloud will be still
   * clipped by the limitbox. Useful if we want to keep limitbox functionality,
   * but we don't want the limitbox to occlude our view.
   */
  hideVisually ()
  {
    this.hide (false);
  }

  /**
   * Shows the previously hidden limitbox again (only visually).
   */
  showVisually ()
  {
    this.show (false);
  }

  /**
   * The limitbox will start to affect clipping of the point cloud.
   */
  activateLimitbox()
  {
    this.show();

    // we need to hide the limitbox if it's not visible
    if (!this.isLimitboxVisible())
    {
      this.hideVisually();
    }
  }

  /**
   * The limitbox will cease to affect clipping of the point cloud and will also
   * became hidden as well, since it wouldn't make sense to display a limitbox
   * which is deactivated.
   */
  deactivateLimitbox()
  {


    //this.canReceiveEvents = false;

    this.hide();
  }

  /**
   * Resets the limitbox to some sensible size.
   */
  resetLimitbox()
  {
    this.reset();
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves matrix representation of all active limitboxes (matrices will
   * be uploaded to shaders for clipping).
   *
   * @returns {Matrix4[]} array with inverse matrices that represent limitboxes' box
   */
  static getActiveLimitboxes()
  {
    return Limitbox._instances
                   .filter (limitbox => limitbox.canReceiveEvents)
                   .map (limitbox => limitbox.getMatrixForClipping());
  }

  /**
   * Retrieves the main limitbox - the one which can be currently controlled
   * from the UI.
   *
   * @returns {Limitbox}
   */
  static getMainLimitbox ()
  {
    // we consider the very first limitbox to be the main one
    return Limitbox._instances[0];
  }

  // TODO [dev]
  static reset()
  {
    Limitbox.getMainLimitbox().show();
    Limitbox.getMainLimitbox().reset();
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * All created instances of limitbox.
 *
 * @type {Limitbox[]}
 * @private
 */
Limitbox._instances = [];

/**
 * Some options for limitbox class.
 *
 * @type {Object}
 * @private
 */
Limitbox._Options =
  {
    limitboxMesh: VisualizationAppearance.Meshes.TRANSPARENT_UNIT_BOX.clone(),
  };

////////////////////////////////////////////////////////////////////////////////

export {Limitbox};
