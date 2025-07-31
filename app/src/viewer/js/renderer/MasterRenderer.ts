import {
  Scene,
  WebGLRenderer,
  WebGLRenderTarget,
  Math as _Math, Color,
} from "three";
import {UniversalRenderer} from "./UniversalRenderer";
import {
  saveRenderTargetDataToBuffer
} from "../utils/RenderingUtils";

import {PointCloudMaterial} from "../materials/PointCloudMaterial";
import {
  convertColorMapRgbaArrayToCss,
  injectCss,
} from "../utils/MiscUtils";

import {DebugText} from "../other/DebugText";
import {
  displayBackgroundColorSelector,
  displayResolutionCoeffSelector,
  pointShapeSelector
} from "../../../store/selectors";
import {PointShape} from "../../../types/enums";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {PointCloud} from "../pointcloud/PointCloud";
import {PointCloudDummyColorMaterial} from "../materials/PointCloudDummyColorMaterial";
import {DepthPointCloudMaterial} from "../materials/DepthPointCloudMaterial";
import {MasterCamera} from "../view/MasterCamera";
import {Store} from "redux";
import {SColor} from "../../../types/types";
import {GeneralRenderer} from "./GeneralRenderer";
import {MainPointCloudMaterial} from "../materials/MainPointCloudMaterial";
import {BoxClipPlanes} from "../volume/types";
import {LimitboxManager} from "../other/objects_management/LimitboxManager";

////////////////////////////////////////////////////////////////////////////////

export type MasterRendererOpts =
  {
    pointCloud: MasterRenderer["_pointCloud"],
    mainPointCloudMaterial: MasterRenderer["_mainPointCloudMaterial"],
    mainPointCloudDummyMaterial: MasterRenderer["_mainPointCloudDummyMaterial"],
    depthMaterial: MasterRenderer["_depthMaterial"],
    masterCamera: MasterRenderer["_masterCamera"],
    scenePointCloud: MasterRenderer["_scenePointCloud"],
    sceneDrawnOver: MasterRenderer["_sceneDrawnOver"],
    sceneDrawnOverLimitbox: Scene,
    store: MasterRenderer["_store"],

    /**
     * Element to which the element wrapping the WebGL canvas will
     * be appended to.
     */
    parentElementForRenderingArea: HTMLElement,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Renders application using currently active application renderer.
 * The class itself is not in fact a renderer, but handles all the grunt
 * work around it. Also provides a way to request a capturing of a new picking
 * map.
 */
class MasterRenderer
{
  ////////////////////////////////////////////////
  // APP REFERENCES
  ////////////////////////////////////////////////

  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;
  private readonly _pointCloud: PointCloud;

  private readonly _mainPointCloudMaterial: MainPointCloudMaterial;
  private readonly _mainPointCloudDummyMaterial: PointCloudDummyColorMaterial;
  private readonly _depthMaterial: DepthPointCloudMaterial;

  private readonly _masterCamera: MasterCamera;

  /**
   * Scene with the octree nodes with points.
   */
  private readonly _scenePointCloud: Scene;

  /**
   * Scene with supporting application objects (glyphs etc.).
   */
  private readonly _sceneDrawnOver: Scene;

  ////////////////////////////////////////////////
  // WEBGL CANVAS WRAPPER
  ////////////////////////////////////////////////

  /**
   * Element that wraps the WebGL canvas.
   */
  private readonly _wrapperElement: HTMLDivElement;

  ////////////////////////////////////////////////
  // THREE.JS RENDERERS
  ////////////////////////////////////////////////

  /**
   * Renders octree nodes, i.e. points from point cloud.
   */
  private readonly _rendererThree: WebGLRenderer;

  /**
   * Renders application objects like glyphs etc.
   */
  private readonly _rendererDrawnOverThree: WebGLRenderer;

  ////////////////////////////////////////////////
  // POINTCLOUD RENDERERS
  ////////////////////////////////////////////////

  /**
   * Currently active renderer which is used for rendering the
   * whole cloud scene.
   */
  private _currentRenderer: GeneralRenderer;

  /**
   * Renderer that handles rendering of point cloud.
   */
  private readonly _universalRenderer: UniversalRenderer;

  private _limitboxManager: LimitboxManager;

  ////////////////////////////////////////////////
  // FEATURES
  ////////////////////////////////////////////////

  /**
   * List of supported rendering features such as EDL, Splat rendering etc.
   */
  private readonly _featuresSupportInfo: ReturnType<MasterRenderer["_obtainFeaturesSupportInfo"]>;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      pointCloud,
      mainPointCloudMaterial,
      mainPointCloudDummyMaterial,
      depthMaterial,
      masterCamera,
      scenePointCloud,
      sceneDrawnOver,
      sceneDrawnOverLimitbox,
      store,
      parentElementForRenderingArea,
    }: MasterRendererOpts)
  {
    pointCloud.setReferenceToMasterRenderer (this);

    ////////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////////

    // [DEV]
    MasterRenderer._instance = this;

    this._store = store;
    this._storeWatcher = new StoreWatcher (store);
    this._pointCloud = pointCloud;

    this._mainPointCloudMaterial = mainPointCloudMaterial;
    this._mainPointCloudDummyMaterial = mainPointCloudDummyMaterial;
    this._depthMaterial = depthMaterial;

    this._masterCamera = masterCamera;

    this._scenePointCloud = scenePointCloud;
    this._sceneDrawnOver = sceneDrawnOver;

    ////////////////////////////////////////////////
    // INIT WEBGL CANVAS AND ADD TO DOCUMENT
    ////////////////////////////////////////////////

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

    injectCss (`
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
    // THREE.JS RENDERERS INIT
    ////////////////////////////////////////////////

    this._rendererThree =
      new WebGLRenderer
      ({
        canvas: canvasGlElement,
        alpha : true,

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

    this._rendererDrawnOverThree =
      new WebGLRenderer
      ({
        canvas: canvasDrawnOverGlElement,
        alpha : true,
        preserveDrawingBuffer: false,
      });

    this._rendererDrawnOverThree.setPixelRatio (window.devicePixelRatio);

    this._rendererDrawnOverThree.setClearColor (0x000000, 0);
    this._rendererDrawnOverThree.autoClear = false;

    ////////////////////////////////////////////////
    // POINTCLOUD RENDERER INIT
    ////////////////////////////////////////////////

    this._universalRenderer = new UniversalRenderer ({
      pointCloudMaterial          : this._mainPointCloudMaterial,
      pointCloudDummyColorMaterial: this._mainPointCloudDummyMaterial,
      pointCloud                  : pointCloud,
      depthMaterial               : this._depthMaterial,
      renderer                    : this._rendererThree,
      rendererDrawnOver           : this._rendererDrawnOverThree,
      masterCamera                : this._masterCamera,
      scenePointCloud             : this._scenePointCloud,
      sceneDrawnOver              : this._sceneDrawnOver,
      sceneDrawnOverLimitbox      : sceneDrawnOverLimitbox,
      store                       : store,
    });

    this._currentRenderer = this._universalRenderer;

    ////////////////////////////////////////////////
    // FEATURE DETECTION
    ////////////////////////////////////////////////

    /**
     * List of supported rendering features such as EDL, Splat rendering etc.
     */
    this._featuresSupportInfo = this._obtainFeaturesSupportInfo();

    ////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////

    const displayBackgroundColorChangeCallback = (value: SColor) =>
    {
      const cssColor = convertColorMapRgbaArrayToCss (value);

      this._setBackground (cssColor);

      // This makes it so that even when in splat rendering, we have correct
      // background.
      if (pointShapeSelector (store.getState ()) === PointShape.SPLAT)
      {
        // We use near-zero value as alpha, since both 0 and 1 alphas fuck
        // things up.
        this._rendererThree.setClearColor (new Color (value[0], value[1], value[2]), 0.001);

        // we need to re-render, since background when splats are active is
        // colored using WebGL renderer (see above)
        this._masterCamera.flagVisualViewChange();
      }
      // Otherwise, set to "zero" color. We could set it to something like
      // (new Color (value[0], value[1], value[2]), 1.0), which may be useful
      // for one-time tasks such as taking screenshot of the point cloud with
      // the correct background color (CSS background isn't captured in canvas
      // screenshooting), however it does make EDL shading a little bit fucked
      // up, so normally we use the zero color.
      else
      {
        this._rendererThree.setClearColor (new Color (0x000000), 0);
      }
    };

    this._storeWatcher.watchChange (
      {
        selector      : displayBackgroundColorSelector,
        changeCallback: displayBackgroundColorChangeCallback,
        fireOnInit    : true,
        propertyName  : "displayBackgroundColor",
      });

    // we need to watch for changes in point shape, since callback for setting
    // display background color sets different alphas depending on the shape,
    this._storeWatcher.watchChange (
      {
        selector      : pointShapeSelector,
        changeCallback: () =>
        {
          // execute the display color callback artificially with the current
          // color value
          displayBackgroundColorChangeCallback (displayBackgroundColorSelector (store.getState ()));
        },
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZATION ---
////////////////////////////////////////////////////////////////////////////////

  setReferenceToLimitboxManager (limitboxManager: MasterRenderer["_limitboxManager"])
  {
    this._limitboxManager = limitboxManager;

    this._universalRenderer.setReferenceToLimitboxManager (limitboxManager);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isEdlSupported()
  {
    return this._featuresSupportInfo.EDL;
  }

  isSplatPointShapeSupported()
  {
    return this._featuresSupportInfo.SPLAT_POINT_SHAPE;
  }

  isParaboloidPointShapeSupported()
  {
    return this._featuresSupportInfo.PARABOLOID_POINT_SHAPE;
  }

  /**
   * Retrieves the element that wraps the <canvas> with WebGL.
   */
  getRendererWrapperElement()
  {
    return this._wrapperElement;
  }

  /**
   * Retrieves <canvas> element where WebGL is rendered.
   */
  getRendererDomElement()
  {
    return this._rendererThree.domElement;
  }

  getRendererThree ()
  {
    return this._rendererThree;
  }

  /**
   * Returns renderer used to render the point cloud.
   */
  getRendererPointcloud()
  {
    return this._currentRenderer;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // THREE.JS CLIPPING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates clipping planes for three.js clipping mechanism from provided
   * object that contains definition of 6 box planes. Typically, this method is
   * used by limitbox so the limitbox is able to clip application objects.
   * Note that clipping of point cloud is NOT achieved by using three.js clipping,
   * it's done in point cloud vertex shader.
   */
  updateClippingPlanesFromBoxPlanes (boxClipPlanes: BoxClipPlanes)
  {
    const boxClipPlanesAsArray = Object.values (boxClipPlanes);

    this._rendererThree.clippingPlanes = boxClipPlanesAsArray;
    this._rendererDrawnOverThree.clippingPlanes = boxClipPlanesAsArray;

    //this._rendererThree.localClippingEnabled = true;
    //this._rendererDrawnOverThree.localClippingEnabled = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Collects support info of "dangerous" rendering features, i.e. those that
   * may be unsupported on some HW (e.g. EDL) due to unsupported WebGL extensions
   * etc.
   */
  private _obtainFeaturesSupportInfo ()
  {
    const gl = this._rendererThree.getContext ();

    if (!gl)
    {
      throw new Error ("Cannot collect supported features - no context available.");
    }

    // (note: usually unsupported on mobile phones, as of 2020)
    const EXT_frag_depth = Boolean (gl.getExtension ("EXT_frag_depth"));

    // OES_texture_float extension
    const floatFragmentTextures = Boolean (this._rendererThree.capabilities.floatFragmentTextures);

    const features =
      {
        EDL                   : floatFragmentTextures,
        SPLAT_POINT_SHAPE     : floatFragmentTextures,
        PARABOLOID_POINT_SHAPE: EXT_frag_depth,
      };

    return features;
  }

  /**
   * Used for changing background CSS property of the wrapper element around
   * the canvas. Used internally by store watcher callback.
   *
   * @param backgroundCss  CSS for background
   */
  private _setBackground (backgroundCss: string)
  {
    this._wrapperElement.style.background = backgroundCss;
  }

  /**
   * Resizes the rendering area.
   *
   * @param renderWindowWidth    new width for WebGL content
   * @param renderWindowHeight   new height for WebGL content
   */
  resizeRenderer (renderWindowWidth: number, renderWindowHeight: number)
  {
    this._masterCamera.resizeCameras (renderWindowWidth, renderWindowHeight);
    // this._masterCamera.getPerspectiveCameraThree().aspect = width / height;
    // this._masterCamera.getCameraThree().updateProjectionMatrix ();

    // resize the renderer to the given dimensions,
    // don't resize the <canvas> element to the size of the
    // browser window (they can differ!)
    this._rendererThree.setSize (renderWindowWidth, renderWindowHeight, false);

    // FIXME use appWindow.displayWindowWidth instead of .domElement.clientWidth?
    // The drawn over scene is resized always to the CSS size (i.e. "display"),
    // NOT to render size. This way, the application objects are in full
    // resolution even if viewer resolution is decreased in Display Options.
    this._rendererDrawnOverThree.setSize (this._rendererThree.domElement.clientWidth, this._rendererThree.domElement.clientHeight, false);

    this._currentRenderer.resizeRenderTargets (renderWindowWidth, renderWindowHeight);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Main render function. Delegates rendering to the current point cloud
   * renderer.
   */
  render (force: boolean = false)
  {
    this._currentRenderer.render (force);
  }

  /**
   * Renders the points in scene in their picking colors. Used for picking.
   * Delegates to the current point cloud renderer.
   *
   * @see GeneralRenderer#renderPick
   * @see UniversalRenderer#renderPick
   * @param [pickingRenderMapTexture]   the scene will be rendered into this texture
   * @param [pickingColorBuffer]        pixels from render target will be saved there
   */
  renderPick (pickingRenderMapTexture: WebGLRenderTarget, pickingColorBuffer: Uint8Array)
  {
    this._currentRenderer.renderPick (pickingRenderMapTexture, pickingColorBuffer);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // OTHER RENDERING RELATED STUFF
  //////////////////////////////////////////////////////////////////////////////

  // TODO not used, delete?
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

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  static _instance: MasterRenderer;
}

////////////////////////////////////////////////////////////////////////////////

export {MasterRenderer};
