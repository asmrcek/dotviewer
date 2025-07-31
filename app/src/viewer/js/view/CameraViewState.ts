import {
  Camera,
  Matrix4,
} from "three";
import {
  areArraysEqual,
} from "../utils/MiscUtils";
import {MasterCamera} from "./MasterCamera";
import {ObjectViewState} from "./ObjectViewState";

////////////////////////////////////////////////////////////////////////////////

function getThreeCamera (camera: MasterCamera | Camera)
{
  const cameraThree = (camera instanceof MasterCamera)
    ? camera.getCameraThree ()
    : camera;

  return cameraThree;
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Encompasses camera position, orientation and projection into a single object.
 */
class CameraViewState extends ObjectViewState
{
  /**
   * Camera projection.
   */
  protected _projectionMatrix = new Matrix4();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor()
  {
    super();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /////////////////////////////////////////////
  // WORLD MATRIX
  /////////////////////////////////////////////

  /**
   * Updates camera pose in the view definition with the pose from the supplied
   * camera.
   */
  updateMatrixWorldFromObject (camera: MasterCamera | Camera)
  {
    super.updateMatrixWorld (getThreeCamera(camera).matrixWorld);
  }

  /**
   * Checks whether camera pose of the configuration is the same as pose of
   * the supplied camera.
   */
  isMatrixWorldSameAsObjects (camera: MasterCamera | Camera)
  {
    return this.isMatrixWorldSame (getThreeCamera(camera).matrixWorld);
  }

  /////////////////////////////////////////////
  // PROJECTION MATRIX
  /////////////////////////////////////////////

  /**
   *
   */
  updateProjectionMatrix (projectionMatrix: Matrix4)
  {
    this._projectionMatrix.copy (projectionMatrix);
  }

  updateProjectionMatrixFromObject (camera: MasterCamera | Camera)
  {
    this.updateProjectionMatrix (getThreeCamera(camera).projectionMatrix);
  }

  isProjectionMatrixSame (projectionMatrix: Matrix4)
  {
    return areArraysEqual (this._projectionMatrix.elements, projectionMatrix.elements);
  }

  /**
   *
   */
  isProjectionMatrixSameAsObjects (camera: MasterCamera | Camera)
  {
    return this.isProjectionMatrixSame (getThreeCamera(camera).projectionMatrix);
  }

  /////////////////////////////////////////////
  // WORLD + PROJECTION MATRIX
  /////////////////////////////////////////////

  /**
   * Updates both camera pose and projection in the configuration to match
   * pose and projection of supplied camera.
   */
  updateMatrixWorldAndProjectionFromObject (camera: MasterCamera | Camera)
  {
    this.updateMatrixWorldFromObject(camera);
    this.updateProjectionMatrixFromObject(camera);
  }

  /**
   * Checks whether camera pose and projection of the configuration is the same
   * as of the supplied camera.
   */
  isMatrixWorldAndProjectionSameAsObjects (camera: MasterCamera | Camera)
  {
    return (this.isMatrixWorldSameAsObjects (camera) && this.isProjectionMatrixSameAsObjects (camera));
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CameraViewState};
