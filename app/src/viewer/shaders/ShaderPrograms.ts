import pointcloud_vs from "./pointcloud.vs";
import pointcloud_fs from "./pointcloud.fs";

import edlAndSplat_vs from "./edl_and_splat.vs";
import edlAndSplat_fs from "./edl_and_splat.fs";

////////////////////////////////////////////////////////////////////////////////

/**
 * Container for vertex and fragment shader source code of a program.
 */
type ShaderProgramSource =
  {
    vertexShader: string,
    fragmentShader: string,
  };

/**
 * Dictionary of shader programs available for our application.
 */
const ShaderPrograms: {[shaderProgramName: string]: ShaderProgramSource} =
  {
    /**
     * Program used for rendering the point cloud (standard rendering, pick pass
     * rendering, depth rendering, etc.).
     */
    POINTCLOUD_RENDER_SHADERS:
      {
        vertexShader: pointcloud_vs,
        fragmentShader: pointcloud_fs,
      },

    /**
     * Program used as an additional screen-pass. Can enhance rendered image
     * with Eye-Dome Lighting and/or Splat point type rendering.
     */
    EDL_AND_SPLAT_SHADERS:
      {
        vertexShader: edlAndSplat_vs,
        fragmentShader: edlAndSplat_fs,
      },
  };

////////////////////////////////////////////////////////////////////////////////

export {ShaderPrograms};
