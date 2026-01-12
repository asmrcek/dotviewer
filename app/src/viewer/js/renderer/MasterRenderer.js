import {
  Scene,
  Camera,
  WebGLRenderer,
  WebGLRenderTarget,
  Math as _Math,
} from "three";
import {UniversalRenderer} from "./UniversalRenderer";
import {RenderingUtils} from "../utils/RenderingUtils";
import {Enums} from "../enums/Enums";
import {PointCloudMaterial} from "../materials/PointCloudMaterial";
import {MiscUtils} from "../utils/MiscUtils";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {DebugText} from "../other/DebugText";

////////////////////////////////////////////////////////////////////////////////

/**
 * Renders application using currently active application renderer.
 * The class itself is not in fact a renderer, but it handles all the grunt
 * work around it.
 */
class MasterRenderer
{
  /**
   * @param {Picking}                       picking                         reference to the Picking instance
   * @param {PointCloud}                    pointCloud                      reference to the point cloud octree
   * @param {PointCloudMaterial}            mainPointCloudMaterial          reference to the main material used for rendering of the point cloud
   * @param {PointCloudDummyColorMaterial}  mainPointCloudDummyMaterial
   * @param {DepthPointCloudMaterial}       depthMaterial                   reference to the material used for depth passes
   * @param {MasterCamera}                  masterCamera                    reference to the master camera
   * @param {Scene}                         scenePointCloud                 scene with the octree nodes with points
   * @param {Scene}                         sceneDrawnOver                  scene with supporting application objects (glyphs etc.)
   * @param {SettingsStore}                 store
   * @param {HTMLElement}                   parentElementForRenderingArea   element to which the element wrapping the WebGL canvas will be appended to
   */
  constructor (
    {
      pointCloud, mainPointCloudMaterial, mainPointCloudDummyMaterial, depthMaterial,
      masterCamera, scenePointCloud, sceneDrawnOver, store,
      parentElementForRenderingArea,
    })
  {
    ////////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////////

    // for [DEV] purposes
    MasterRenderer._instance = this;

    /**
     * Reference to the point cloud octree.
     *
     * @type {PointCloud}
     * @private
     */
    this._pointcloud = pointCloud;

    /**
     * Reference to the main material used for rendering of the point cloud.
     *
     * @type {PointCloudMaterial}
     * @private
     */
    this._mainPointCloudMaterial = mainPointCloudMaterial;

    /**
     * @type {PointCloudDummyColorMaterial}
     * @private
     */
    this._mainPointCloudDummyMaterial = mainPointCloudDummyMaterial;

    /**
     * Reference to the material used for depth passes.
     *
     * @type {DepthPointCloudMaterial}
     * @private
     */
    this._depthMaterial = depthMaterial;

    /**
     * Reference to the master camera.
     *
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    // TODO depr, we should always get current camera from master camera
    /**
     * Reference to the Three.js camera.
     * @type {Camera}
     * @private
     */
    this._camera = masterCamera.getCameraThree();

    /**
     * Scene with the octree nodes with points.
     *
     * @type {Scene}
     * @private
     */
    this._scenePointCloud = scenePointCloud;

    /**
     * Scene with supporting application objects (glyphs etc.).
     *
     * @type {Scene}
     * @private
     */
    this._sceneDrawnOver = sceneDrawnOver;

    ////////////////////////////////////////////////
    // INIT WEBGL CANVAS AND ADD TO DOCUMENT
    ////////////////////////////////////////////////

    /**
     * Element that wraps the WebGL canvas.
     *
     * @type {HTMLElement}
     * @private
     */
    this._wrapperElement = document.createElement ("div");
    this._wrapperElement.id = "rendering-area";

    parentElementForRenderingArea.appendChild (this._wrapperElement);

    const canvasGlElement = document.createElement ("canvas");
    this._wrapperElement.appendChild (canvasGlElement);

    const canvasDrawnOverGlElement = document.createElement ("canvas");
    // (important to add after regular canvas, or alternatively set
    // higher z-index)
    this._wrapperElement.appendChild (canvasDrawnOverGlElement);

    // Important so the drawn over canvas doesn't steal events from regular
    // canvas. It's ok, we absolutely don't need events on drawn over canvas.
    // We just need to render on it.
    canvasDrawnOverGlElement.style.pointerEvents = "none";

    ///////////////////////////////
    // INLINE CSS
    ///////////////////////////////

    // We have to set some additional CSS on wrapper element and document body.
    // I chose to inject this CSS inline via JS so our stylesheets will contain
    // only styles relevant for UI (so if we decide to change/delete/replace
    // stylesheets, we won't break the viewer application)

    MiscUtils.injectCss (`
    .no-overflow-for-rendering-area
    {
      overflow: hidden;
    }
    
    .rendering-area
    {
      position: absolute;
      left: 0;
      top: 0;
      
      width: 100%;
      height: 100%;
      
      overflow: hidden;
    }
    
    .rendering-area > canvas
    {
      width: inherit;
      height: inherit;
      
      position: absolute;
      left: 0;
      top: 0;
    }
    `);

    // class that sets width and height to full available space so the 3D view
    // covers the whole screen,
    // also sets overflow to hidden - this is necessary, otherwise scrollbars
    // would be visible (dunno why)
    this._wrapperElement.classList.add ("rendering-area");

    // sets overflow to hidden on whole document body, necessary for the cases
    // when wrapper element is shifted (i.e. it doesn't start at top-left corner
    // of the screen /0,0/, but e.g. at /10,0/) so scrollbar doesn't appear
    document.body.classList.add ("no-overflow-for-rendering-area");

    ////////////////////////////////////////////////
    // THREE.JS RENDERER INIT
    ////////////////////////////////////////////////

    /**
     * Three.js renderer.
     *
     * @type {WebGLRenderer}
     */
    this._rendererThree =
      new WebGLRenderer
               ({
                 canvas: canvasGlElement,
                 alpha: true,

                 // otherwise, sometimes we cannot retrieve the contents
                 // of the framebuffer (for picking)
                 preserveDrawingBuffer: true,
               });

    this._rendererThree.setPixelRatio (window.devicePixelRatio);

    // note: when the second argument is 0, the background color is being
    // influenced by CSS. When it is 1, it is influenced by WebGL's clear
    // color value.
    this._rendererThree.setClearColor (0x000000, 0);

    this._rendererThree.autoClear = false;



    // TODO clean
    // drawn over renderer

    /**
     * Three.js renderer.
     *
     * @type {WebGLRenderer}
     */
    this._rendererDrawnOverThree =
      new WebGLRenderer
      ({
        canvas: canvasDrawnOverGlElement,
        alpha: true,

        // can set to false in drawn over canvas?
        preserveDrawingBuffer: !true,
      });

    this._rendererDrawnOverThree.setPixelRatio (window.devicePixelRatio);
    this._rendererDrawnOverThree.setClearColor (0x000000, 0);
    this._rendererDrawnOverThree.autoClear = false;

    ////////////////////////////////////////////////
    // POINTCLOUD RENDERER INIT
    ////////////////////////////////////////////////

    /**
     * Renderer using special visualization technique, good for point clouds
     * without colors. Will be created in init().
     *
     * @type {UniversalRenderer}
     */
    this._universalRenderer = new UniversalRenderer ({
      pointCloudMaterial: this._mainPointCloudMaterial,
      pointCloudDummyColorMaterial: this._mainPointCloudDummyMaterial,
      pointCloud: pointCloud,
      depthMaterial: this._depthMaterial,
      renderer: this._rendererThree,
      rendererDrawnOver: this._rendererDrawnOverThree,
      masterCamera: this._masterCamera,
      scenePointCloud: this._scenePointCloud,
      sceneDrawnOver: this._sceneDrawnOver,
      store: store,
    });

    /**
     * Currently active renderer which is used for rendering the
     * whole cloud scene.
     *
     * @type {GeneralRenderer|UniversalRenderer}
     */
    this._currentRenderer = this._universalRenderer;

    ////////////////////////////////////////////////
    // FEATURE DETECTION
    ////////////////////////////////////////////////

    /**
     * List of supported rendering features such as EDL, Splat rendering etc.
     *
     * @type {Object.<string,boolean>}
     */
    this._supportedFeatures = RenderingUtils.collectSupportedFeatures (this._rendererThree);

    ////////////////////////////////////////////////
    // LINKING BACKGROUND SETTINGS
    ////////////////////////////////////////////////

    const _this = this;

    StoreObservation.subscribeProperties ({},
      {
        displayBackgroundColor:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayBackgroundColor,
            observedView: ValueVariantTypes.NORMAL,

            // TODO replace with .convertColorRgbaArrayToCss()
            /**
             * Converts new desired background color value to CSS.
             *
             * Example input:     [0.5, 0.5, 1.0, 0.25]
             * -> Example output: "rgba(128,128,255,0.25)"
             *
             * Input number array structure:
             *
             * [0] = red, range [0,1]
             * [1] = green, range [0,1]
             * [2] = blue, range [0,1]
             * [3] = alpha (opacity), range [0,1], 1 = no transparency, 0 = full transparency
             *
             * @param {number[]} value
             */
            changeCallback: (value, values) =>
            {
              /**
               * @type {number[]}
               */
              const newDisplayBackgroundColor = value;

              // safety clamping to allowed range and converting to [0,255]
              const rgb = newDisplayBackgroundColor.map (color01 =>
                Math.round (_Math.clamp(color01, 0,1) * 255)
              );

              const a = _Math.clamp (newDisplayBackgroundColor[3], 0, 1);

              const newDisplayBackgroundColorCss = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

              _this._setBackground (newDisplayBackgroundColorCss);
            },
          },
      }
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves the element that wraps the <canvas> with WebGL.
   *
   * @returns {HTMLElement}
   */
  getRendererWrapperElement()
  {
    return this._wrapperElement;
  }

  /**
   * Retrieves <canvas> element where WebGL is rendered.
   *
   * @returns {HTMLElement}
   */
  getRendererDomElement()
  {
    return this._rendererThree.domElement;
  }

  /**
   * Returns Three.js renderer reference.
   *
   * @returns {WebGLRenderer}
   */
  getRendererThree ()
  {
    return this._rendererThree;
  }

  /**
   * Returns renderer used to render the point cloud.
   *
   * @returns {GeneralRenderer|UniversalRenderer}
   */
  getRendererPointcloud()
  {
    return this._currentRenderer;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // BACKGROUND CHANGE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Used for changing background CSS property of the wrapper element around
   * the canvas. Can be used for changing "background color" of the point cloud.
   *
   * @param   {string} backgroundCss  CSS for background
   * @private
   */
  _setBackground (backgroundCss)
  {
    if (backgroundCss.constructor !== String)
    {
      console.error(`Cannot change background - received invalid CSS, the received CSS isn't a string. Received CSS: `, backgroundCss);
      throw new Error("Cannot change background - received invalid CSS (not a string).");
    }

    this._wrapperElement.style.background = backgroundCss;
  }

  //////////////////////////////////////////////////////////////////////////////
  // SWITCHING BETWEEN RENDERER TYPES
  //////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // RESIZING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Resizes the rendering area.
   *
   * @param {number} width    new width for WebGL content
   * @param {number} height   new height for WebGL content
   */
  resizeRenderer (width, height)
  {
    this._masterCamera.getCameraThree().aspect = width / height;
    this._masterCamera.getCameraThree().updateProjectionMatrix ();

    // resize the renderer to the given dimensions,
    // don't resize the <canvas> element to the size of the
    // browser window (they can differ!)
    this._rendererThree.setSize (width, height, false);

    // The drawn over scene is resized always to the CSS size (i.e. "display"),
    // NOT to render size. This way, the application objects are in full
    // resolution even if viewer resolution is decreased in Display Options.
    this._rendererDrawnOverThree.setSize (this._rendererThree.domElement.clientWidth, this._rendererThree.domElement.clientHeight, false);

    this._currentRenderer.resizeRenderTargets (width, height);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Main render function. Currently just delegates rendering to the renderer
   * used for rendering point cloud.
   */
  render (force)
  {
    // TODO it seems that my new style of checking wheter projection or view (pose)
    // changed works! Refactor stuff in MasterCamera.js, mainly rename view changed to pose changed, since view isn't just about position and orientation, but also about projection

    //DebugText.print(app.masterCamera._poseChanged);

    this._currentRenderer.render (force);
  }

  _renderPick (pickingRenderMapTexture, pickingColorBuffer)
  {
    // console.warn("picking off debug");
    // return;

    // note: we must render only point cloud nodes, i.e. scene without GUI
    //       overlays and stuff - that would mess up our picking image
    //       so we render the objects half-manually calling renderBufferDirect()
    //       (all visible point cloud nodes are stored in this.visibleNodes)

    // we have to change the blending settings to non-transparent before picking
    // if we use settings for weighted splats
    if (this._mainPointCloudMaterial.materialSettings.pointShape === Enums.MaterialSettings.pointShape.SPLAT)
    {
      this._mainPointCloudMaterial.setValues (PointCloudMaterial.blendingAndDepthSettings.normalNonTransparent);
      this._mainPointCloudMaterial.needsUpdate = true;
    }

    // remember the original picking pass flag value - usually 0, i.e. off,
    // but doesn't necessarily needs to be
    const uPickingPassOriginalValue = this._mainPointCloudMaterial.uniforms.uPickingPass.value;

    // turn shader picking pass on
    this._mainPointCloudMaterial.uniforms.uPickingPass.value = 1;

    // TODO ok, rendering of measurements etc. into separate scene works, clean up, also don't render pointcloud when the view doesnt move

    // TODO optimize
    const pickingScene = new Scene();

    // Add all visible nodes to a temporary scene. Previously, we have used
    // .renderBufferDirect() of three.js, gone through all visible nodes in a
    // for cycle and called the renderBufferDirect() on each visible node,
    // but since we cannot specify render target on it, we cannot use this now.
    // So we do it like this.
    // It's important NOT TO use standard three.js .add() method since it
    // detaches added objects from their parent, which we don't want.
    pickingScene.children = this._pointcloud.visibleNodes.map (visibleNode => visibleNode.sceneNode);

    this._currentRenderer.renderIntoRenderTarget(this._mainPointCloudMaterial, pickingRenderMapTexture, true, undefined, pickingScene);

    // restore original shader picking pass flag value
    this._mainPointCloudMaterial.uniforms.uPickingPass.value = uPickingPassOriginalValue;

    // switch blending settings back to weighted splats settings,
    // if we have needed to switch it before
    if (this._mainPointCloudMaterial.materialSettings.pointShape === "SPLAT")
    {
      this._mainPointCloudMaterial.setValues (PointCloudMaterial.blendingAndDepthSettings.splatsBlending);
      this._mainPointCloudMaterial.needsUpdate = true;
    }

    if (pickingRenderMapTexture && pickingColorBuffer)
    {
      RenderingUtils.saveRenderTargetDataToBuffer (pickingRenderMapTexture, pickingColorBuffer, this._rendererThree);
    }
  }


  // TODO depr, transfer docs
  /**
   * Renders the models in scene in their picking colors. Used for picking.
   *
   * IMPORTANT: When you examine the rendered image from this method, sometimes
   * you won't see anything with your eyes, because there will be colors
   * such (0,0,1) and (0,0,2) and so on. Use an image editor if that's the case.
   *
   * You can use Picking#_viewPickingImage() method to output the last image
   * rendered by this method.
   *
   * @param {WebGLRenderTarget}   [pickingRenderMapTexture]   if specified, the scene will be rendered into this texture (the usual case; otherwise, it is rendered to the main window - good for [DEV])
   * @param {Uint8Array}          [pickingColorBuffer]        pixels from render target will be saved there (if both render target and color buffer are specified)
   */
  _renderPickOLD (pickingRenderMapTexture, pickingColorBuffer)
  {
    // note: we must render only point cloud nodes, i.e. scene without GUI
    //       overlays and stuff - that would mess up our picking image
    //       so we render the objects half-manually calling renderBufferDirect()
    //       (all visible point cloud nodes are stored in this.visibleNodes)

    // we have to change the blending settings to non-transparent before picking
    // if we use settings for weighted splats
    if (this._mainPointCloudMaterial.materialSettings.pointShape === Enums.MaterialSettings.pointShape.SPLAT)
    {
      this._mainPointCloudMaterial.setValues (PointCloudMaterial.blendingAndDepthSettings.normalNonTransparent);
      this._mainPointCloudMaterial.needsUpdate = true;
    }

    // note: it is not necessary to return render target to original, since in
    // the normal rendering, the render target is being set automatically
    if (pickingRenderMapTexture)
    {
      this._rendererThree.setRenderTarget (pickingRenderMapTexture);
    }

    // we want to clear everything on each new picking pass
    this._rendererThree.clear (true, true, true);

    // remember the original picking pass flag value - usually 0, i.e. off,
    // but doesn't necessarily needs to be
    const uPickingPassOriginalValue = this._mainPointCloudMaterial.uniforms.uPickingPass.value;

    // turn shader picking pass on
    this._mainPointCloudMaterial.uniforms.uPickingPass.value = 1;

    // we want to render all visible nodes (to be more precise, all visible
    // in current viewpoint) so that for each pixel on the screen, we have
    // picking information available
    const nodes = this._pointcloud.visibleNodes;

    for (let i = 0; i < nodes.length; i++)
    {
      const object = nodes[i].sceneNode;
      const geometry = object.geometry;

      // (note: pick material is same as normal material, change to picking mode
      // was done by switching uPickingPass to 1)
      this._rendererThree.renderBufferDirect (this._masterCamera.getCameraThree(), null, geometry, this._mainPointCloudMaterial, object, null);
    }

    // well, just to be sure..
    this._rendererThree.setRenderTarget (null);

    // restore original shader picking pass flag value
    this._mainPointCloudMaterial.uniforms.uPickingPass.value = uPickingPassOriginalValue;

    // switch blending settings back to weighted splats settings,
    // if we have needed to switch it before
    if (this._mainPointCloudMaterial.materialSettings.pointShape === "SPLAT")
    {
      this._mainPointCloudMaterial.setValues (PointCloudMaterial.blendingAndDepthSettings.splatsBlending);
      this._mainPointCloudMaterial.needsUpdate = true;
    }

    if (pickingRenderMapTexture && pickingColorBuffer)
    {
      RenderingUtils.saveRenderTargetDataToBuffer (pickingRenderMapTexture, pickingColorBuffer, this._rendererThree);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // OTHER RENDERING RELATED STUFF
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes scale amount which when applied to object's scale will influence
   * object screen size (i.e. size in pixels). Often used so that the size
   * is uniform regardless of the camera zoom.
   *
   * @param   {number} distance           distance (of object for which we are computing the scale) to the camera
   * @param   {number} minScaleLimit      minimum allowed value of computed scale
   * @param   {number} maxScaleLimit      maximum allowed value of computed scale
   * @param   {number} [divisionFactor]   used for controlling size of the object (increase for bigger pixel coverage)
   * @returns {number}                    scale which influences number of pixels on the screen occupied by the rendered object
   */
  static computePixelCorrectionScaleFromDistance (distance, minScaleLimit, maxScaleLimit, divisionFactor)
  {
    let scale = distance;

    if (typeof divisionFactor !== "undefined")
    {
      scale /= divisionFactor;
    }

    scale = _Math.clamp (scale, minScaleLimit, maxScaleLimit);

    return scale;
  }

}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 *
 * @type {MasterRenderer}
 * @private
 */
MasterRenderer._instance = null;

////////////////////////////////////////////////////////////////////////////////

export {MasterRenderer};
