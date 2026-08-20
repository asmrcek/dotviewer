import {PointCloudMaterial} from "./PointCloudMaterial";
import {IAuxilliaryPointCloudMaterialOpts} from "./DepthPointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////

/**
 * Almost the same as the main point cloud material. Sometimes, we need to render
 * the point cloud with different setup/uniforms than normally, but using
 * the main point cloud material for it doesn't work very well (i.e. changing
 * uniform values while rendering into multiple render targets/rendering via
 * multiple renderers, can get fucked up), so that's why we instantiate a
 * whole new material which is almost the same.
 *
 * This concrete material is used for obtaining depth of the point cloud
 * to be used by application objects that shall be rendered in the same scene
 * with point cloud, see UniversalRenderer._renderApplicationObjectsInMainScene().
 *
 * @see UniversalRenderer#_renderApplicationObjectsInMainScene
 */
class PointCloudDummyColorMaterial extends PointCloudMaterial
{
  private readonly __name = "PointCloudDummyColorMaterial";

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      pointCloud, mainPointCloudMaterial, masterCamera, applicationWindow, store
    } : IAuxilliaryPointCloudMaterialOpts)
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
        pointCloud,
        masterCamera,
        applicationWindow,
        store,
      }
    );

    // Don't forget to correctly set uniforms from the main point cloud material
    // if you need them in the shader invocation of this material!

    /////////////////////////////////////
    // SHARE VISIBLE NODES INFO
    /////////////////////////////////////

    // it's a special case, the uVisibleNodesTexture shall be shared with the
    // main point cloud every time
    this.uniforms.uVisibleNodesTexture = mainPointCloudMaterial.uniforms.uVisibleNodesTexture;

    /////////////////////////////////////
    // MISC
    /////////////////////////////////////

    this.uniforms.uUseOrthoCamera = mainPointCloudMaterial.uniforms.uUseOrthoCamera;

    // will make the material render dummy colors (i.e. no colors)
    this.uniforms.uDummyColorPass.value = true;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isMainMaterial()
  {
    return false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////
}

////////////////////////////////////////////////////////////////////////////////

export {PointCloudDummyColorMaterial};
