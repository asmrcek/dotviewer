import {
  Line,
  Material,
  Mesh,
  Object3D,
  Points,
  Scene,
  Sprite,
  WebGLRenderTarget
} from "three";
import {GeneralRenderer} from "./GeneralRenderer";
import {UniversalRenderer} from "./UniversalRenderer";
import {DepthPointCloudMaterial} from "../materials/DepthPointCloudMaterial";
import {PointCloudDummyColorMaterial} from "../materials/PointCloudDummyColorMaterial";
import {MainPointCloudMaterial} from "../materials/MainPointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////

export type GeneralRendererOpts =
  {
    renderer: GeneralRenderer["_renderer"],
    rendererDrawnOver: GeneralRenderer["_rendererDrawnOver"],
    masterCamera: GeneralRenderer["_masterCamera"],
  };

export type UniversalRendererOpts = GeneralRendererOpts &
  {
    pointCloudMaterial: UniversalRenderer["_pointCloudMaterial"],
    depthMaterial: UniversalRenderer["_depthMaterial"], // FIXME
    pointCloudDummyColorMaterial: UniversalRenderer["_pointCloudDummyColorMaterial"], // FIXME
    pointCloud: UniversalRenderer["_pointCloud"],
    scenePointCloud: UniversalRenderer["_scenePointCloud"],
    sceneDrawnOver: UniversalRenderer["_sceneDrawnOver"],
    sceneDrawnOverLimitbox: UniversalRenderer["_sceneDrawnOverLimitbox"],
    store: UniversalRenderer["_store"],
  };

////////////////////////////////////////////////////////////////////////////////

export type RenderIntoRenderTargetOpts =
  {
    /**
     * Material that will be used for rendering of all(!) visible(!) objects
     * in the scene; if null or not given, all visible objects in scene will
     * be rendered using their normally assigned materials.
     */
    materialOverride?: Material | MainPointCloudMaterial | DepthPointCloudMaterial | PointCloudDummyColorMaterial,

    renderTarget: WebGLRenderTarget,

    /**
     * Scene to be rendered.
     */
    scene: Scene,

    /**
     * If TRUE, then color, depth and stencil of render target will be cleared
     * before rendering into it.
     */
    clearColorAndDepthAndStencil?: boolean,

    /**
     * TRUE if we want to see the rendered contents of renderTarget; useful for
     * debugging.
     */
    useDebugRenderTarget?: boolean,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Three.js classes that are renderable, in other words, contain a .material
 * and thus a .geometry property.
 */
export type RenderableObject = Mesh | Sprite | Line | Points;

export function isRenderableObject (obj: Object3D): obj is RenderableObject
{
  // @ts-ignore
  return (typeof obj.material !== "undefined");
}
