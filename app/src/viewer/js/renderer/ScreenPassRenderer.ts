import {
  Scene,
  Mesh,
  Camera,
  PlaneBufferGeometry,
  WebGLRenderer,
  WebGLRenderTarget, Material, MeshBasicMaterial,
} from "three";
import {MeshMaterialType} from "three/three-core";

////////////////////////////////////////////////////////////////////////////////

/**
 * Renderer used for the combining of different renderer passes into the single
 * one that is actually shown on the screen. Used when EDL, or splat point
 * shapes are on etc.
 *
 * It probably goes without saying, but it's always used as a support, it's
 * never used as the stand-alone renderer.
 */
class ScreenPassRenderer
{
  /**
   * Scene where _screenQuad plane is added. Nothing special about it, we just
   * need it for the plane to be rendered.
   *
   * @see ScreenPassRenderer#_screenQuad
   */
  private readonly _screenScene = new Scene ();

  /**
   * The rendering will happen on a 2x2 plane (that's the area of NDC space)
   * with zero "depth". The plane acts as a screen.
   */
  private readonly _screenQuad = new Mesh (new PlaneBufferGeometry (2, 2, 0));

  /**
   * Camera for screen pass. Nothing special about it, we don't even need to
   * configure it.
   */
  private readonly _camera = new Camera ();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////
  
  constructor ()
  {
    (this._screenQuad.material as MeshBasicMaterial).setValues(
      {
        depthTest: true,
        depthWrite: true,
        transparent: true,
      }
    );

    this._screenScene.add (this._screenQuad);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Performs the screen pass.
   *
   * @param renderer      three.js renderer
   * @param material      material with our shader code that performs the screen pass (writes the pixels to the appropriate positions on the plane)
   * @param renderTarget  if specified, the screen pass will be rendered into the render target
   */
  render (renderer: WebGLRenderer, material: MeshMaterialType, renderTarget?: WebGLRenderTarget)
  {
    this._screenQuad.material = material;

    if (typeof renderTarget === "undefined")
    {
      renderer.render (this._screenScene, this._camera);
    }
    else
    {
      renderer.render (this._screenScene, this._camera, renderTarget);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ScreenPassRenderer};
