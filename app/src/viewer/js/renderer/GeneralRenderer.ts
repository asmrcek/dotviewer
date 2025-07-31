import {WebGLRenderer, WebGLRenderTarget,} from "three";
import {ScreenPassRenderer} from "./ScreenPassRenderer";
import {MasterCamera} from "../view/MasterCamera";
import {viewRenderTarget} from "../utils/RenderingUtils";
import {GeneralRendererOpts, RenderIntoRenderTargetOpts} from "./types";

////////////////////////////////////////////////////////////////////////////////

export type RendererRenderTargetNames = "rtDepthMapSplat" | "rtColorMapSplat" | "rtColorMapEdl";

////////////////////////////////////////////////////////////////////////////////

/**
 * Abstract class for our custom rendering of the point cloud that contains
 * methods for rendering into render targets, screen pass etc. Uses underlying
 * Three.js for the actual rendering.
 */
abstract class GeneralRenderer
{
  /////////////////////////////////////////////
  // APP REFERENCES
  /////////////////////////////////////////////

  protected readonly _masterCamera: MasterCamera;

  /////////////////////////////////////////////
  // RAW RENDERERS
  /////////////////////////////////////////////

  /**
   * Three.js renderer.
   */
  protected readonly _renderer: WebGLRenderer;

  /**
   * Three.js renderer for application objects (glyphs etc.).
   */
  protected readonly _rendererDrawnOver: WebGLRenderer;

  /**
   * "Renderer" that makes screen passes, i.e. combines textures to produce
   * final image.
   */
  protected readonly _screenPassRenderer = new ScreenPassRenderer();

  /////////////////////////////////////////////
  // RENDER TARGETS
  /////////////////////////////////////////////

  /**
   * Collection of render targets used by a renderer.
   */
  protected _renderTargets: {[renderTargetName in RendererRenderTargetNames]?: WebGLRenderTarget} = {};

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor (
    {
      renderer,
      rendererDrawnOver,
      masterCamera,
    } : GeneralRendererOpts)
  {
    this._masterCamera = masterCamera;
    this._renderer = renderer;
    this._rendererDrawnOver = rendererDrawnOver;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Renders the main scene (usually the point cloud) and drawn over
   * scene (usually application objects like glyphs etc.).
   *
   * @param force   when TRUE, we always render (normally, an optimization checks are made, e.g. rendering doesn't happen when view isn't changing)
   */
  render (force: boolean)
  {
    this._renderMainScene (force);
    this._renderDrawnOverScenes (force);
  }

  /**
   * Checks whether we should render the main scene. This is an important
   * performance optimization, since rendering the main scene with point cloud
   * is very performance demanding. Thus, we render only if master camera
   * says that view has changed (otherwise, it's not necessary to re-render
   * the main scene). By doing this optimization, we achieve that when the user
   * isn't moving the camera navigation around the point cloud, and is e.g.
   * just performing measurements or changing some menu settings, the application
   * is fast (since measurements are in drawn over scene that is cheap to render).
   * If we were not doing this optimization and we were rendering in each frame,
   * the app performance will may be sluggish during measurements and even
   * during opening menus and such, which is very uncomfortable.
   */
  shouldRenderMainScene()
  {
    return (GeneralRenderer.RENDER_EVEN_WHEN_VIEW_IS_NOT_CHANGING || this._masterCamera.isViewChanged());
  }

  /**
   * Specific rendering of a renderer.
   */
  protected abstract _renderMainScene (force: boolean);

  /**
   * Performs additional rendering.
   */
  protected abstract _renderDrawnOverScenes (force: boolean);

  /**
   * Renders the points in scene in their picking colors. Used for picking.
   *
   * IMPORTANT: When you examine the rendered image from this method, sometimes
   * you won't see anything with your eyes, because there will be colors
   * such (0,0,1) and (0,0,2) and so on. Use an image editor if that's the case.
   *
   * You can use Picking._dev_viewPickingImage() method to output the last image
   * rendered by this method.
   *
   * @see Picking#_dev_viewPickingImage
   *
   * @param [pickingRenderMapTexture]   the scene will be rendered into this texture
   * @param [pickingColorBuffer]        pixels from render target will be saved there
   */
  abstract renderPick (pickingRenderMapTexture: WebGLRenderTarget, pickingColorBuffer: Uint8Array);

  /**
   * Renders the scene using the given material override into the render target.
   * If no material is given, scene will render in its (standard) assigned
   * material.
   *
   * @returns   when useDebugRenderTarget is TRUE, pixel array buffer of renderTarget is returned (and also an image is opened in a new tab)
   */
  renderIntoRenderTarget ({
                            materialOverride,
                            renderTarget,
                            scene,
                            clearColorAndDepthAndStencil = false,
                            useDebugRenderTarget = false,
                          } : RenderIntoRenderTargetOpts)
  {
    const origSceneOverrideMaterial = scene.overrideMaterial;

    scene.overrideMaterial = materialOverride;

    // even though we call .render() later with render target, it's necessary
    // to use this method as well, otherwise picking would be fucked up
    this._renderer.setRenderTarget (renderTarget);

    // FIXME as of three r97, call .clear() instead, see https://github.com/mrdoob/three.js/pull/14842
    this._renderer.clearTarget (
      renderTarget,
      // IMPORTANT: The three.js implementation of .clearTarget is such that
      // when undefined is passed, it considers it as true. It's a little
      // surprising to me, but that's how things are, so beware! That's
      // the reason we set .clearColorAndDepthAndStencil explicitly to false
      // using a default argument value. If we don't do that and we don't pass
      // clearColorAndDepthAndStencil value, clearColorAndDepthAndStencil will
      // be undefined and the stuff would get cleared.
      clearColorAndDepthAndStencil,
      clearColorAndDepthAndStencil,
      clearColorAndDepthAndStencil,
    );

    this._renderer.render (scene, this._masterCamera.getCameraThree(), renderTarget);

    if (useDebugRenderTarget)
    {
      // IMPORTANT: render target for inspection shall have same dimensions
      //            and passed options as the original renderTarget!
      //            (usually, it suffices if we set same dimensions)

      // note: ... we cannot use .clone() or .copy(), since they don't
      //       produce deep copies, it just somehow doesn't work, we need to use
      //       a brand new render target (the render target can also be reused, i.e.
      //       it's not necessary to create a new one each time, but it's more convenient)

      const _debugRenderTarget = new WebGLRenderTarget (renderTarget.width, renderTarget.height);

      this._renderer.render (scene, this._masterCamera.getCameraThree(), _debugRenderTarget);

      return viewRenderTarget (_debugRenderTarget);
    }

    // important to unset the render target
    this._renderer.setRenderTarget (null);

    scene.overrideMaterial = origSceneOverrideMaterial;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RESIZING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Resizes all initialized render targets of a renderer.
   *
   * @param width   new width of all render targets of a renderer
   * @param height  new height of all render targets of a renderer
   */
  resizeRenderTargets (width: number, height: number)
  {
    Object.values (this._renderTargets)
          .forEach (renderTarget => renderTarget.setSize (width, height));
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * When flag is off, point cloud won't be rendered if the view isn't
   * changing. Improves performance during actions like measuring etc.
   */
  static RENDER_EVEN_WHEN_VIEW_IS_NOT_CHANGING = true;
}

////////////////////////////////////////////////////////////////////////////////

export {GeneralRenderer};
