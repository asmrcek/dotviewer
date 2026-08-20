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
   *
   * @param camera
   * @param eps   optional epsilon to use when checking numeric values for equality
   */
  isMatrixWorldSameAsObjects (camera: MasterCamera | Camera, eps?: number)
  {
    return this.isMatrixWorldSame (getThreeCamera(camera).matrixWorld, eps);
  }

  /////////////////////////////////////////////
  // PROJECTION MATRIX
  /////////////////////////////////////////////

  updateProjectionMatrix (projectionMatrix: Matrix4)
  {
    this._projectionMatrix.copy (projectionMatrix);
  }

  updateProjectionMatrixFromObject (camera: MasterCamera | Camera)
  {
    this.updateProjectionMatrix (getThreeCamera(camera).projectionMatrix);
  }

  isProjectionMatrixSame (projectionMatrix: Matrix4, eps?: number)
  {
    return areArraysEqual (this._projectionMatrix.elements, projectionMatrix.elements, eps);
  }

  isProjectionMatrixSameAsObjects (camera: MasterCamera | Camera, eps?: number)
  {
    return this.isProjectionMatrixSame (getThreeCamera(camera).projectionMatrix, eps);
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
   *
   * @param camera  supplied camera to check against
   * @param eps     optional epsilon to use when checking numeric values for equality (defaults to nothing, i.e. values will be checked exactly - sometimes this is okay, often not because of tiny differences due to how floats are stored; pass a small number like `1e-6` to be sure)
   */
  isMatrixWorldAndProjectionSameAsObjects (camera: MasterCamera | Camera, eps?: number)
  {
    return (this.isMatrixWorldSameAsObjects (camera, eps) && this.isProjectionMatrixSameAsObjects (camera, eps));
  }

  /////////////////////////////////////////////

  clone()
  {
    const cloned = new CameraViewState();

    cloned._matrixWorld = this._matrixWorld.clone();
    cloned._projectionMatrix = this._projectionMatrix.clone();

    return cloned;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CameraViewState};
