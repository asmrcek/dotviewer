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

  abstract updateMatrixWorldFromObject (obj: any);


  // FIXME docs
  /**
   * Checks whether object pose of the configuration is the same as pose of
   * the supplied camera.
   */
  isMatrixWorldSame (matrixWorld: Matrix4): boolean
  {
    return areArraysEqual (this._matrixWorld.elements, matrixWorld.elements);
  }

  abstract isMatrixWorldSameAsObjects (obj: any): boolean;
}

////////////////////////////////////////////////////////////////////////////////

export {ObjectViewState};