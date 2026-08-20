import {Matrix4} from "three";
import {areArraysEqual} from "../utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

abstract class ObjectViewState
{
  /**
   * Object pose (position, orientation).
   */
  protected _matrixWorld = new Matrix4();

  protected constructor()
  {
    // empty
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Updates object pose in the configuration with the pose from the supplied
   * object.
   */
  updateMatrixWorld (matrixWorld: Matrix4)
  {
    this._matrixWorld.copy (matrixWorld);
  }

  abstract updateMatrixWorldFromObject (obj: any): void;

  /**
   * Checks whether the world matrix of the configuration (i.e. pose) is
   * the same as the given world matrix.
   *
   * @param matrixWorld world matrix
   * @param eps         optional epsilon threshold for considering values in pose matrices to be equal
   */
  isMatrixWorldSame (matrixWorld: Matrix4, eps?: number): boolean
  {
    return areArraysEqual (this._matrixWorld.elements, matrixWorld.elements, eps);
  }

  abstract isMatrixWorldSameAsObjects (obj: any): boolean;

  abstract clone(): ObjectViewState;
}

////////////////////////////////////////////////////////////////////////////////

export {ObjectViewState};
