import {
  Matrix4,
} from "three";
import {MiscUtils} from "../utils/MiscUtils";
import {Limitbox} from "../volume/Limitbox";
import {BoxVolume} from "../volume/BoxVolume";

////////////////////////////////////////////////////////////////////////////////

/**
 * Encompasses box matrix, active and visibility info into a single object.
 * Similar to CameraConfiguration.js.
 */
class LimitboxConfiguration
{
  // TODO rename the class

  constructor()
  {
    /**
     * Box world matrix.
     *
     * @type {Matrix4}
     */
    this.matrixWorld = new Matrix4();

    /**
     * Tracks if box is active.
     *
     * @type {boolean}
     */
    this.active = false;

    /**
     * Tracks if box is visible.
     *
     * @type {boolean}
     */
    this.visible = false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Updates box world matrix.
   *
   * @param {Limitbox|Matrix4} boxVolumeOrMatrix
   */
  updateMatrixWorld (boxVolumeOrMatrix)
  {
    if (boxVolumeOrMatrix instanceof BoxVolume)
    {
      boxVolumeOrMatrix = boxVolumeOrMatrix.getMatrixWorld ();
    }

    this.matrixWorld.copy (boxVolumeOrMatrix);
  }

  /**
   * Updates whether box is active.
   *
   * @param {BoxVolume|boolean} boxVolumeOrBoolean
   */
  updateActiveState (boxVolumeOrBoolean)
  {
    if (boxVolumeOrBoolean instanceof BoxVolume)
    {
      boxVolumeOrBoolean = boxVolumeOrBoolean.isBoxActive();
    }

    this.active = boxVolumeOrBoolean;
  }

  updateVisibleState (boxVolumeOrBoolean)
  {
    if (boxVolumeOrBoolean instanceof BoxVolume)
    {
      boxVolumeOrBoolean = boxVolumeOrBoolean.isBoxVisible();
    }

    this.visible = boxVolumeOrBoolean;
  }

  /**
   * Checks if world matrix of supplied box is same as the matrix
   * of the configuration.
   *
   * @param   {BoxVolume|Matrix4} boxVolumeOrMatrix
   * @returns {boolean}
   */
  isMatrixWorldSame (boxVolumeOrMatrix)
  {
    if (boxVolumeOrMatrix instanceof BoxVolume)
    {
      boxVolumeOrMatrix = boxVolumeOrMatrix.getMatrixWorld ();
    }

    // TODO maybe we can use .wasJustTransformed property of box volumes to see
    //      if volume matrix changed instead of comparing matrices

    return MiscUtils.areSameLengthArraysEqual (this.matrixWorld.elements, boxVolumeOrMatrix.elements);
  }

  /**
   * Checks if supplied boxVolume active state is same as the active state of the
   * configuration.
   *
   * @param   {BoxVolume} boxVolume
   * @returns {boolean}
   */
  isActiveStateSame (boxVolume)
  {
    return (this.active === boxVolume.isBoxActive());
  }

  isVisibleStateSame (boxVolume)
  {
    return (this.visible === boxVolume.isBoxVisible());
  }

  /**
   * TODO edit
   * Checks whether boxVolume world matrix of the configuration is the same
   * as of the supplied boxVolume.
   *
   * @param   {BoxVolume} boxVolume
   * @returns {boolean}
   */
  isStateSame (boxVolume)
  {
    return (this.isActiveStateSame (boxVolume) && this.isVisibleStateSame(boxVolume) && this.isMatrixWorldSame (boxVolume));
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LimitboxConfiguration};
