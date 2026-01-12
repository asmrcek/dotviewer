//import {Enums} from "../enums/Enums.js";
import {PointCloudMaterial} from "./PointCloudMaterial.js";
//import {Store} from "../store/Store";

////////////////////////////////////////////////////////////////////////////////

/**
 * Almost same as the main point cloud material. Sometimes, we need to render
 * the point cloud with different setup/uniforms than normally, but using
 * the main point cloud material for it doesn't work very well (i.e. changing
 * uniform values while rendering into multiple render targets/rendering via
 * multiple renderers, can get fucked up), so that's why we instantiate a
 * whole new material which is almost the same.
 *
 * This concrete material is used for obtaining depth of the point cloud
 * for the drawn over scene.
 */
class PointCloudDummyColorMaterial extends PointCloudMaterial
{
  /**
   *
   * @param {PointCloud}          pointCloud
   * @param {PointCloudMaterial}  mainPointCloudMaterial
   * @param {MasterCamera}        masterCamera
   * @param {ApplicationWindow}   applicationWindow
   * @param {SettingsStore}       store
   */
  constructor ({pointCloud, mainPointCloudMaterial, masterCamera, applicationWindow, store})
  {
    /////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////

    if (!mainPointCloudMaterial)
    {
      throw new Error ("Main point cloud material must be defined before the material.");
    }

    super (
      {
        pointCloud: pointCloud,
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      }
    );

    /////////////////////////////////////
    // SHARE VISIBLE NODES INFO
    /////////////////////////////////////

    // it's a special case, the visibleNodes shall be shared with the
    // main point cloud every time
    this.uniforms.visibleNodes = mainPointCloudMaterial.uniforms.visibleNodes;

    /////////////////////////////////////
    // MISC
    /////////////////////////////////////

    // will make the material render dummy colors (i.e. no colors)
    this.uniforms.uDummyColorPass.value = 1;
  }

  updateMaterial (pointCloud, visibleNodes, camera, renderer)
  {
    // unlike the method in superclass, we don't update visibility, because we
    // reuse the visibleNodes from the main point cloud material

    this.tryUpdateShaderSource();
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointCloudDummyColorMaterial};
