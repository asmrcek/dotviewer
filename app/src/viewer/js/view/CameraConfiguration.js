import {
  Matrix4,
} from "three";
import {MiscUtils} from "../utils/MiscUtils";
import {MasterCamera} from "./MasterCamera";

////////////////////////////////////////////////////////////////////////////////

/**
 * Encompasses camera position, orientation and projection into a single object.
 */
class CameraConfiguration
{
  constructor()
  {
    /**
     * Camera pose (position, orientation).
     *
     * @type {Matrix4}
     */
    this.matrixWorld = new Matrix4();

    /**
     * Camera projection.
     *
     * @type {Matrix4}
     */
    this.projectionMatrix = new Matrix4();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Updates camera pose in the configuration with the pose from the supplied
   * camera.
   *
   * @param {Camera|MasterCamera} camera
   */
  updateMatrixWorld (camera)
  {
    if (camera.constructor === MasterCamera)
    {
      camera = camera.getCameraThree();
    }

    this.matrixWorld.copy (camera.matrixWorld);
  }

  /**
   * Updates camera projection in the configuration with the projection from
   * the supplied camera.
   *
   * @param {Camera|MasterCamera} camera
   */
  updateProjectionMatrix (camera)
  {
    if (camera.constructor === MasterCamera)
    {
      camera = camera.getCameraThree();
    }

    this.projectionMatrix.copy (camera.projectionMatrix);
  }

  /**
   * Updates both camera pose and projection in the configuration to match
   * pose and projection of supplied camera.
   *
   * @param {Camera|MasterCamera} camera
   */
  updateMatrixWorldAndProjection (camera)
  {
    if (camera.constructor === MasterCamera)
    {
      camera = camera.getCameraThree();
    }

    this.updateMatrixWorld(camera);
    this.updateProjectionMatrix(camera);
  }

  /**
   * Checks whether camera pose of the configuration is the same as pose of
   * the supplied camera.
   *
   * @param   {Camera|MasterCamera} camera
   * @returns {boolean}
   */
  isMatrixWorldSame (camera)
  {
    if (camera.constructor === MasterCamera)
    {
      camera = camera.getCameraThree();
    }

    return MiscUtils.areSameLengthArraysEqual (this.matrixWorld.elements, camera.matrixWorld.elements);
  }

  /**
   * Checks whether camera projection of the configuration is the same as
   * projection of the supplied camera.
   *
   * @param   {Camera|MasterCamera} camera
   * @returns {boolean}
   */
  isProjectionMatrixSame (camera)
  {
    if (camera.constructor === MasterCamera)
    {
      camera = camera.getCameraThree();
    }

    return MiscUtils.areSameLengthArraysEqual (this.projectionMatrix.elements, camera.projectionMatrix.elements);
  }

  /**
   * Checks whether camera pose and projection of the configuration is the same
   * as of the supplied camera.
   *
   * @param {Camera|MasterCamera} camera
   */
  isMatrixWorldAndProjectionSame (camera)
  {
    if (camera.constructor === MasterCamera)
    {
      camera = camera.getCameraThree();
    }

    return (this.isMatrixWorldSame (camera) && this.isProjectionMatrixSame (camera));
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CameraConfiguration};
