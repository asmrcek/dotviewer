import {
  WebGLRenderer,
  WebGLRenderTarget,
  Camera,
  Scene,
} from "three";
import * as THREE from "three";
import {ScreenPassRenderer} from "./ScreenPassRenderer.js";
import {MasterCamera} from "../view/MasterCamera.js";
import {RenderingUtils} from "../utils/RenderingUtils.js";

////////////////////////////////////////////////////////////////////////////////



/**
 * Abstract class for our custom rendering of the point cloud that contains
 * methods for rendering into render targets, screen pass etc. Uses underlying
 * Three.js for the actual rendering.
 *
 * @abstract
 */
class GeneralRenderer
{
  /**
   * @param {PointCloudMaterial}      pointCloudMaterial  material used for the normal (standard) point cloud rendering
   * @param {DepthPointCloudMaterial} depthMaterial       material used for depth pass in some rendering modes (e.g. when splats are on).
   * @param {WebGLRenderer}           renderer            three.js renderer used for rendering
   * @param {WebGLRenderer}           rendererDrawnOver   three.js renderer used for rendering of drawn over scene (application objects - glyphs, measurements, ...)
   * @param {MasterCamera}            masterCamera
   * @param {Scene}                   scenePointCloud     scene where the point cloud, i.e. nodes of the octree, is stored
   * @param {Scene}                   sceneDrawnOver      scene where supporting application objects like glyphs etc. are stored
   */
  constructor (
    {
      pointCloudMaterial, depthMaterial, renderer, rendererDrawnOver, masterCamera, scenePointCloud,
      sceneDrawnOver,
    })
  {
    /////////////////////////////////////////////
    // MATERIALS
    /////////////////////////////////////////////

    /**
     * Material used for standard rendering.
     *
     * @type {PointCloudMaterial}
     */
    this.pointCloudMaterial = pointCloudMaterial;

    /**
     * Material used for depth pass.
     *
     * @type {DepthPointCloudMaterial}
     */
    this.depthMaterial = depthMaterial;

    /////////////////////////////////////////////
    // THREE.JS RENDERER AND CAMERA
    /////////////////////////////////////////////

    /**
     * Three.js renderer.
     *
     * @type {WebGLRenderer}
     */
    this.renderer = renderer;

    /**
     * Three.js renderer for application objects (glyphs etc.).
     *
     * @type {WebGLRenderer}
     */
    this.rendererDrawnOver = rendererDrawnOver;

    /**
     *
     * @type {MasterCamera}
     */
    this.masterCamera = masterCamera;

    // /**
    //  * Three.js camera.
    //  *
    //  * @type {Camera}
    //  */
    // this.camera = camera;

    /////////////////////////////////////////////
    // RENDERED SCENES
    /////////////////////////////////////////////

    /**
     * Contains nodes of the octree with point cloud points.
     *
     * @type {Scene}
     */
    this.scenePointCloud = scenePointCloud;

    /**
     * Contains application objects (glyphs, ...).
     *
     * @type {Scene}
     */
    this.sceneDrawnOver = sceneDrawnOver;

    /////////////////////////////////////////////
    // RENDER TARGETS
    /////////////////////////////////////////////

    /**
     * Collection of render targets used by a renderer. Initialized by
     * specialized renderers (UniversalRenderer etc.).
     *
     * @type {Object.<string,WebGLRenderTarget>}
     */
    this.renderTargets =
      {

      };

    // don't kill this
    this._debugRenderTarget = new THREE.WebGLRenderTarget();

    /////////////////////////////////////////////
    // MISC
    /////////////////////////////////////////////

    this._screenPassRenderer = new ScreenPassRenderer();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  get camera()
  {
    return this.masterCamera.getCameraThree();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Renders the point cloud and application objects (glyphs etc.).
   */
  render ()
  {
    this.renderStart ();
    this._render ();
    this.renderEnd ();
  }

  /**
   * Performs rendering tasks which need to be done before the actual,
   * specific rendering happens.
   *
   * @abstract
   */
  renderStart ()
  {
    throw new Error (`Error while rendering: calling renderStart(), 
    but the method should be overloaded (it isn't)!`);
  }

  /**
   * Specific rendering of a renderer. Must be overriden.
   *
   * @abstract
   */
  _render ()
  {
    throw new Error (`Error while rendering: calling render(), 
    but the method should be overloaded (it isn't)!`);
  };

  /**
   * Performs additional rendering.
   *
   * @abstract
   */
  renderEnd ()
  {
    throw new Error (`Error while rendering: calling renderEnd(), 
    but the method should be overloaded (it isn't)!`);
  }

  /**
   * Renders the point cloud using given material into the given render target.
   *
   * @param   {Material|PointCloudMaterial|null}    material                      material that will be used for rendering of all(!) visible(!) objects in the scene; if null, all visible objects in scene will be rendered using their normally assigned materials
   * @param   {WebGLRenderTarget}                   renderTarget                  destination for the rendered image
   * @param   {boolean}                             clearColorAndDepthAndStencil  if TRUE, then color, depth and stencil of render target will be cleared before rendering into it
   * @param   {boolean}                             [debugRenderTarget]           TRUE if we want to see the rendered contents of renderTarget; useful for debugging
   * @returns when debugRenderTarget = true, pixel array buffer of renderTarget is returned (and also an image is opened in a new tab)
   */
  renderIntoRenderTarget (material, renderTarget, clearColorAndDepthAndStencil, debugRenderTarget, scene = this.scenePointCloud)
  {
    scene.overrideMaterial = material;

    // even though we call .render() later with render target, it's necessary
    // to use this method as well, otherwise picking would be fucked up
    this.renderer.setRenderTarget (renderTarget);

    this.renderer.clearTarget (
      renderTarget,
      clearColorAndDepthAndStencil,
      clearColorAndDepthAndStencil,
      clearColorAndDepthAndStencil,
    );

    if (this.useShadowMap)
    {
      this.renderer.render (scene, MasterCamera._instance._cameraThreeOrtho, renderTarget);
    }
    else
    {
      this.renderer.render (scene, this.camera, renderTarget);
    }


    if (debugRenderTarget)
    {
      // IMPORTANT: render target for inspection shall have same dimensions
      //            and passed options as the original renderTarget!
      //            (usually, it suffices if we set same dimensions)

      // note: ... we cannot use .clone() or .copy(), since they don't
      //       produce deep copies, it just somehow doesn't work, we need to use
      //       a brand new render target (the render target can also be reused, i.e.
      //       it's not necessary to create a new one each time, but it's more convenient)

      const _debugRenderTarget = new THREE.WebGLRenderTarget (renderTarget.width, renderTarget.height);

      if (this.useShadowMap)
      {
        this.renderer.render (scene, MasterCamera._instance._cameraThreeOrtho, _debugRenderTarget);
      }
      else
      {
        this.renderer.render (scene, this.camera, _debugRenderTarget);
      }

      scene.overrideMaterial = null;

      return RenderingUtils.viewRenderTarget (_debugRenderTarget);
    }
    else
    {
      scene.overrideMaterial = null;
    }

    // important to unset the render target
    this.renderer.setRenderTarget (null);

    //this.scenePointCloud.overrideMaterial = null;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RESIZING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Resizes all initialized render targets of a renderer.
   *
   * @param {number}  width   new width of all render targets of a renderer
   * @param {number}  height  new height of all render targets of a renderer
   */
  resizeRenderTargets (width, height)
  {
    for (let renderTarget of Object.values (this.renderTargets))
    {
      renderTarget.setSize (width, height);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {GeneralRenderer};
