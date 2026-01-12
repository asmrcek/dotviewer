import {
  Scene,
  Mesh,
  Camera,
  PlaneBufferGeometry,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";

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
  constructor ()
  {
    /**
     * @type {Scene}
     * @private
     */
    this._screenScene = new Scene ();

    /**
     * The rendering will happen on a 2x2 plane (that's the area of NDC space)
     * with zero "depth". The plane acts as a screen.
     *
     * @type {Mesh}
     * @private
     */
    this._screenQuad = new Mesh (new PlaneBufferGeometry (2, 2, 0));

    this._screenQuad.material.setValues(
      {
        depthTest: true,
        depthWrite: true,
        transparent: true,
      }
    );

    this._screenScene.add (this._screenQuad);

    /**
     * @type {Camera}
     * @private
     */
    this._camera = new Camera ();
  }

  /**
   * Performs the screen pass.
   *
   * @param {WebGLRenderer}     renderer  three.js renderer
   * @param {Material}          material  material with our shader code that performs the screen pass (writes the pixels to the appropriate positions on the plane)
   * @param {WebGLRenderTarget} [target]  if specified, the screen pass will be rendered into the render target
   */
  render (renderer, material, target)
  {
    this._screenQuad.material = material;

    if (typeof target === "undefined")
    {
      renderer.render (this._screenScene, this._camera);
    }
    else
    {
      renderer.render (this._screenScene, this._camera, target);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ScreenPassRenderer};
