import {
  WebGLRenderTarget,
  Scene,
  LinearFilter,
  NearestFilter,
  RGBAFormat,
  FloatType, Vector3, Sprite, WebGLRenderer, PerspectiveCamera, UnsignedByteType
} from "three";
import {GeneralRenderer} from "./GeneralRenderer";
import {EdlAndSplatPassMaterial} from "../materials/EdlAndSplatPassMaterial";
import {DebugText} from "../other/DebugText";
import {PointCloudDummyColorMaterial} from "../materials/PointCloudDummyColorMaterial";
import {
  clipModeSelector,
  pointShapeSelector,
  useEDLSelector
} from "../../../store/selectors";
import {ClipMode, PointShape} from "../../../types/enums";
import {PointCloud} from "../pointcloud/PointCloud";
import {Store} from "redux";
import {PointCloudMaterial} from "../materials/PointCloudMaterial";
import {DepthPointCloudMaterial} from "../materials/DepthPointCloudMaterial";
import {RenderableObject, UniversalRendererOpts} from "./types";
import {
  SceneVisibilityModes,
  VisibilityStateMainScene
} from "./VisibilityStateMainScene";
import {
  saveRenderTargetDataToBuffer,
  viewRenderTarget
} from "../utils/RenderingUtils";
import {MainPointCloudMaterial} from "../materials/MainPointCloudMaterial";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {BoxVolume} from "../volume/BoxVolume";
import {OctreeRenderingNode} from "../pointcloud/OctreeRenderingNode";
import {isRenderableObject} from "./types";
import {LimitboxManager} from "../other/objects_management/LimitboxManager";
import {BoxVolumePlain} from "../volume/BoxVolumePlain";

//////////////////////////////////////////////////////////////////////////////

/**
 * Implementation of point cloud and application objects rendering for our
 * application.
 *
 * Note: It's called universal renderer because it was created by merging
 * classic (no "effects"), high quality (splat) and EDL renderers.
 */
class UniversalRenderer extends GeneralRenderer
{
  /////////////////////////////////////////////
  // APP REFERENCES
  /////////////////////////////////////////////

  /**
   * The main point cloud material. Used for rendering of the point cloud.
   */
  private readonly _pointCloudMaterial: MainPointCloudMaterial;

  /**
   * Material used for depth pass for acquiring depth map of the point cloud
   * suitable for splats rendering.
   */
  private readonly _depthMaterialForSplats: DepthPointCloudMaterial;


  /**
   * Material used for depth pass for acquiring (standard) depth map of the
   * point cloud.
   */
  private readonly _fakeDepthMaterial: PointCloudDummyColorMaterial;

  private readonly _pointCloud: PointCloud;

  /**
   * Scene where the point cloud, i.e. nodes of the octree, is stored.
   */
  private readonly _scenePointCloud: Scene;

  /**
   * Scene where supporting application objects like glyphs etc. are stored.
   */
  private readonly _sceneDrawnOver: Scene;

  /**
   * Scene with (parts of) limitbox. We need it because three.js clipping
   * mechanism can fuck up rendering of limitbox.
   *
   * @see [documentation] scenes.md
   */
  private readonly _sceneDrawnOverLimitbox: Scene;

  private readonly _store: Store;

  private _limitboxManager: LimitboxManager;

  /////////////////////////////////////////////
  // MATERIALS INIT
  /////////////////////////////////////////////

  /**
   * When splats and/or EDL is on, we need an additional pass which will use
   * different shader than the regular one for point cloud rendering.
   */
  private readonly _edlAndSplatPassMaterial: EdlAndSplatPassMaterial;

  /////////////////////////////////////////////
  // MAIN SCENE OBJECTS VISIBILITY STATE
  /////////////////////////////////////////////

  /**
   * Class providing convenience methods for showing/hidinly only point cloud,
   * or only application objects.
   */
  private readonly _mainSceneVisibilityState: VisibilityStateMainScene;

  /////////////////////////////////////////////
  // [DEV]
  /////////////////////////////////////////////

  private _dev_targetSavedDepthMap = true;
  private _dev_targetSavedColorMapSplat = true;
  private _dev_targetSavedColorMap = true;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 renderer,
                 rendererDrawnOver,
                 masterCamera,

                 pointCloudMaterial,
                 depthMaterial,
                 pointCloudDummyColorMaterial,
                 pointCloud,
                 scenePointCloud, 
                 sceneDrawnOver,
                 sceneDrawnOverLimitbox,
                 store,
  }: UniversalRendererOpts)
  {
    super ({
      renderer,
      rendererDrawnOver,
      masterCamera,
    });

    /////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////

    this._pointCloudMaterial = pointCloudMaterial;
    this._depthMaterialForSplats = depthMaterial;
    this._fakeDepthMaterial = pointCloudDummyColorMaterial;
    this._pointCloud = pointCloud;
    this._scenePointCloud = scenePointCloud;
    this._sceneDrawnOver = sceneDrawnOver;
    this._sceneDrawnOverLimitbox = sceneDrawnOverLimitbox;
    this._store = store;

    /////////////////////////////////////////////
    // MAIN SCENE OBJECTS VISIBILITY STATE
    /////////////////////////////////////////////

    this._mainSceneVisibilityState = new VisibilityStateMainScene ({
      pointCloud: pointCloud,
      scenePointCloud: scenePointCloud,
    });

    /////////////////////////////////////////////
    // RENDER TARGETS INIT
    /////////////////////////////////////////////

    // Note: Regardless of what the Three.js documentation says - that the
    // .type must correspond to the .format, so for RGBA format we should
    // have UnsignedByteType, it's not the case! We HAVE to use the FloatType,
    // otherwise it wouldn't work.

    // width and height of render targets will be initialized/updated later
    // when we actually know the dimensions of the screen
    // (the .resizeRenderTargets() takes care of that and is called every
    // time a window dimension changes)
    const WILL_BE_INITIALIZED_LATER = 0;

    this._renderTargets =
      {
        // our custom depth encoding
        rtDepthMapSplat:
          new WebGLRenderTarget
          (
            WILL_BE_INITIALIZED_LATER,
            WILL_BE_INITIALIZED_LATER,

            {
              minFilter: NearestFilter,
              magFilter: NearestFilter,

              format: RGBAFormat,
              type: FloatType,
            }),

        rtColorMapSplat:
          new WebGLRenderTarget
          (
            WILL_BE_INITIALIZED_LATER,
            WILL_BE_INITIALIZED_LATER,

            {
              minFilter: LinearFilter,
              magFilter: NearestFilter,

              format: RGBAFormat,
              type: FloatType,
            }),

        rtColorAndDepthMapEdl:
          new WebGLRenderTarget
          (
            WILL_BE_INITIALIZED_LATER,
            WILL_BE_INITIALIZED_LATER,

            {
              // even though sometimes I have read that for anything depth related,
              // nearest filter should be used (and `.texture.generateMipmaps` set
              // to false), it didn't proved out to be true in this case
              minFilter: LinearFilter,
              magFilter: NearestFilter,

              format: RGBAFormat,
              type: FloatType,
            }),

        rtDebugPointcloudOnly:
          new WebGLRenderTarget
          (
            WILL_BE_INITIALIZED_LATER,
            WILL_BE_INITIALIZED_LATER,

            {
              minFilter: LinearFilter,
              magFilter: NearestFilter,

              format: RGBAFormat,
              type: UnsignedByteType,
            }),
      };

    /////////////////////////////////////////////
    // MATERIALS INIT
    /////////////////////////////////////////////

    this._edlAndSplatPassMaterial = new EdlAndSplatPassMaterial (
      {
        store: store,
        masterCamera: masterCamera,
        colorAndDepthMapEdlRenderTarget: this._renderTargets.rtColorAndDepthMapEdl,
        colorMapSplatRenderTarget: this._renderTargets.rtColorMapSplat,
        mainPointCloudMaterial: this._pointCloudMaterial,
      }
    );

    // make the depth information available for the main point cloud material
    // (and for its variant that produces depth map)
    this._pointCloudMaterial.setDepthMapSplatUniform (this._renderTargets.rtDepthMapSplat);
    this._fakeDepthMaterial.setDepthMapSplatUniform (this._renderTargets.rtDepthMapSplat);
  }

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZATION ---
////////////////////////////////////////////////////////////////////////////////

  setReferenceToLimitboxManager (limitboxManager: UniversalRenderer["_limitboxManager"])
  {
    this._limitboxManager = limitboxManager;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // CLIPPING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Temporarily turns off the three.js clipping mechanism and executes the
   * provided (render) callback. After the callback is executed, the clipping
   * mechanism is turned on again.
   */
  private _turnOffClippingPlanesAndRender (renderer: WebGLRenderer, renderCallback: Function)
  {
    // remember clipping planes and temporarily remove them
    const clipingPlanes = renderer.clippingPlanes;
    renderer.clippingPlanes = [];

    renderCallback();

    // restore clipping planes
    renderer.clippingPlanes = clipingPlanes;
  }

  /**
   * Performs manual clipping of objects against the limitbox in the given
   * scene and performs rendering. We need to do manual clipping because
   * three.js clipping mechanism doesn't support clipping of some objects, e.g.
   * sprites, so we have to do this manually.
   *
   * @param scene           scene whose objects will be subject to manual clipping
   * @param renderCallback  callback that should render the scene
   */
  private _manuallyClipObjectsInSceneAndRender (scene: Scene, renderCallback: Function)
  {
    const clippedObjects: RenderableObject[] = [];

    const clipMode = clipModeSelector (this._store.getState());

    // Gather objects that should be manually clipped and detect if they should
    // be clipped out. Traverse only visible objects - if the object is hidden,
    // we don't need to clip it, right?
    scene.traverseVisible(obj =>
    {
      // currently, we perform manual clipping only on sprites
      if (obj instanceof Sprite)
      {
        if (this._limitboxManager.getMainLimitbox ().isPointClippedOutByLimitbox (obj.getWorldPosition (new Vector3 ()), clipMode))
        {
          clippedObjects.push (obj);
        }
      }
    });

    // clip out by simply hiding the objects
    clippedObjects.forEach (obj => obj.visible = false);

    // render the scene (will be rendered without clipped objects, obviously)
    renderCallback();

    // restore initial visibilities (which were always true, since we traversed
    // only visible objects)
    clippedObjects.forEach (obj => obj.visible = true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING - MAIN SCENE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Shortcut method for VisibilityStateMainScene.setVisibilityMode().
   *
   * @see VisibilityStateMainScene#setVisibilityMode
   */
  private _ensureMainSceneVisibilityState (newVisibilityState: SceneVisibilityModes, renderCallback: Function)
  {
    return this._mainSceneVisibilityState.setVisibilityMode (newVisibilityState, renderCallback);
  }

  _renderMainScene (force)
  {
    if (!force && !this.shouldRenderMainScene())
    {
      //DebugText.print("NOT rendering");

      return;
    }

    this._renderer.clear ();

    //DebugText.print("rendering");

    if (this._limitboxManager.getMainLimitbox().isLimitboxActive())
    {
      this._renderMainSceneWithOrWithoutEffects();
    }
    else
    {
      // turn off three.js clipping
      this._turnOffClippingPlanesAndRender (this._renderer, () =>
      {
        this._renderMainSceneWithOrWithoutEffects();
      });

      // Note: We assume that there are not objects in the main scene that needs
      // to be manually clipped (e.g. sprites). If that's the case, it will be
      // necessary to call ._manuallyClipObjectsInSceneAndRender() as well.
    }
  }

  /**
   * Actually renders the main scene.
   */
  _renderMainSceneWithOrWithoutEffects()
  {
    const splats = (pointShapeSelector (this._store.getState()) === PointShape.SPLAT);
    const EDL = useEDLSelector (this._store.getState());

    if (splats || EDL)
    {
      this._renderMainSceneWithEffects (splats, EDL);
    }
    else
    {
      this._renderMainSceneWithoutEffects();
    }
  }

  //////////////////////////////////////////////////////////////////
  // STANDARD WITHOUT "EFFECTS" (NO SPLATS, NO EDL)
  //////////////////////////////////////////////////////////////////

  /**
   * Simple rendering, without splat point shape and without EDL shading.
   */
  private _renderMainSceneWithoutEffects()
  {
    this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_ALL, () =>
    {
      this._renderer.render (this._scenePointCloud, this._masterCamera.getCameraThree());
    });
  }

  //////////////////////////////////////////////////////////////////
  // RENDERING WITH "EFFECTS" (SPLATS/EDL)
  //////////////////////////////////////////////////////////////////

  /**
   * Rendering when splat point shape and/or EDL shading is on.
   */
  private _renderMainSceneWithEffects (splatsActive: boolean, edlActive: boolean)
  {
    //////////////////////////////////////////////////////
    // PREPARATION
    //////////////////////////////////////////////////////

    this._edlAndSplatPassMaterial.updateMaterial();

    if (splatsActive)
    {
      this._renderSplatDepthPass();
      this._renderSplatColorPass();
    }

    if (edlActive)
    {
      this._renderEdlColorPass ();
    }

    //////////////////////////////////////////////////////
    // ACTUAL RENDERING
    //////////////////////////////////////////////////////

    // When we were rendering into render targets earlier /in _renderSplatDepthPass(),
    // _renderSplatColorPass(), _renderEdlColorPass()/, we didn't render
    // application objects (it wouldn't work nicely with splat/edl rendering).
    // This means that now we have to somehow get them rendered and combine
    // them with the splat/edl image. The only problem we have is that in order
    // for application objects to be rendered correctly, we need a depth map of
    // point cloud.

    // Since an orthographic camera has been added now, we had to adjust
    // the rendering with special cases (a strange thing is that if ortho camera's
    // near is set to perspective's -far, these cases are not needed, but
    // regretfully, for UX reasons, we need ortho camera's near to be the same
    // as perspective's near).
    //
    // Unfortunately, splat rendering currently suffers from the following problems:
    // 1) Rendering artifacts
    //   - black (or more like background) pixels showing up on pointcloud,
    //     often near bottom edge of the screen, but generally anywhere (depends
    //     on a pointcloud used)
    // 2) Limitbox artifacts
    //   - edges behind the pointcloud don't "touch" the pointcloud directly
    //
    // Both issues are almost surely related to how we produce depth map using
    // `_renderPointCloudDepthIntoCanvas` (uses special material for producing
    // depth map; the special material invokes the same shader as when we
    // render normally, but thanks to some uniforms, it does depth-only pass).
    // Seems like the depths for ortho camera are wrong, and maybe something
    // other is additionally at play.

    // If only EDL is used (no splats), rendering is without artifacts.
    // Unlike splat rendering, where we must use `_renderPointCloudDepthIntoCanvas`
    // to produce depth map (otherwise limitbox would be always drawn over
    // the pointcloud, not respecting its depth), in EDL-only case, we can also
    // use regular render of the scene which only writes depth (i.e. no color write).
    // The possible two ways of producing depth produce the following results:
    // - `_renderPointCloudDepthIntoCanvas`: limitbox artifacts (like in splats case)
    // - regular render (depth-only): entirely OK
    //
    // It's surprising to me that regular render seems to have
    // better performance than using `_renderPointCloudDepthIntoCanvas`.
    // (Probably because it's faster to render directly to canvas than to
    // render to a render target which then must be rendered to canvas? I wonder
    // if we should do regular render like this in perspective case to improve
    // performance if this is true...).
    // So, we use the regular render (depth-only).

    const isPerspective =
      this._masterCamera.getCameraThree() instanceof PerspectiveCamera;

    // TODO: btw, even when not rendering anything, limitbox handles and gizmo are being rendered :o) where???

    ///////////////////////////////////
    // OBTAIN DEPTH OF POINT CLOUD
    ///////////////////////////////////

    if (isPerspective)
    {
      this._renderPointCloudDepthIntoCanvas();
    }
    else
    {
      if (splatsActive)
      {
        // works, but limitbox artifacts
        this._renderPointCloudDepthIntoCanvas();

        // note: we can render normally (depth only) like in the `else` branch
        // below, but then limitbox is drawn over the pointcloud (not respecting
        // the scene depth)
      }
      else
      {
        // works too, but limitbox artifacts (and seems to be slower!)
        // this._renderPointCloudDepthIntoCanvas();

        // regular render (depth only)
        this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY, () =>
        {
          const origColorWrite = this._pointCloudMaterial.colorWrite;

          this._pointCloudMaterial.colorWrite = false;
          this._renderer.render (this._scenePointCloud, this._masterCamera.getCameraThree());
          this._pointCloudMaterial.colorWrite = origColorWrite;
        });
      }
    }

    ///////////////////////////////////
    // RENDER SCREEN-PASS WITH EDL/SPLATS
    ///////////////////////////////////

    // We have depth map now, but we won't render application object yet.
    // We first need to render the screen pass that produces image with splats
    // and/or EDL (since screen pass writes to every pixel of the screen).
    // The image will be rendered to canvas as well.

    if (isPerspective)
    {
      this._renderScreenPassWithPointCloudImage();
    }
    else
    {
      // Render without depth testing - we want everything from the pass to
      // be rendered onto the canvas. The depth is needed for application objects rendering
      // which happens a while later.
      this._renderScreenPassWithPointCloudImage({depthTest: false});
    }

    ///////////////////////////////////
    // RENDER APP OBJECTS OVER
    ///////////////////////////////////

    // Now, the grand finale! We'll render app objects, to canvas, OVER the
    // splat/EDL image from screen pass. The trick is that the renderer still
    // has depth filled with values from (dummy) rendered point cloud, so
    // the application objects will respect it and draw correctly!
    this._renderApplicationObjectsInMainScene();
  }

  private _renderSplatDepthPass()
  {
    // In this step, we want to obtain depth information of points. This depth
    // information will be then used by main point cloud shader (main point
    // cloud shader is also called "regular pass").

    // We need to hide everything from the main point cloud scene which isn't
    // point cloud (i.e. hide application objects like limitbox etc.), because
    // we don't want such objects to affect the depth map produced by our
    // custom depth material, since it should only contain points from point
    // cloud. The application objects will be rendered separately later.

    // render only the point cloud (i.e. ensure application objects are hidden)
    this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY, () =>
    {
      this.renderIntoRenderTarget ({
        materialOverride            : this._depthMaterialForSplats,
        renderTarget                : this._renderTargets.rtDepthMapSplat,
        scene                       : this._scenePointCloud,
        clearColorAndDepthAndStencil: true,
      });
    });

    // [DEV]
    //if (!this._dev_targetSavedDepthMap) this._dev_displayDepthMapTarget();
  }

  private _renderSplatColorPass()
  {
    this._pointCloudMaterial.configureForSplatColorPassAndPerformIt (() =>
    {
      // render only the point cloud (i.e. ensure application objects are hidden)
      this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY, () =>
      {
        this.renderIntoRenderTarget ({
          materialOverride            : this._pointCloudMaterial,
          renderTarget                : this._renderTargets.rtColorMapSplat,
          scene                       : this._scenePointCloud,
          clearColorAndDepthAndStencil: true,
        });
      });
    });

    // [DEV]
    //if (!this._dev_targetSavedColorMapSplat) this._dev_displayNormalizeTarget();
  }

  private _renderEdlColorPass ()
  {
    this._pointCloudMaterial.configureForEdlColorPassAndPerformIt(() =>
    {
      // render only the point cloud (i.e. ensure application objects are hidden)
      this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY, () =>
      {
        this.renderIntoRenderTarget ({
          materialOverride            : this._pointCloudMaterial,
          renderTarget                : this._renderTargets.rtColorAndDepthMapEdl,
          scene                       : this._scenePointCloud,
          clearColorAndDepthAndStencil: true,
        });
      });
    });

    // Similarly as with splats before, don't render application objects,
    // they will be rendered separately later. We cannot render them into
    // the rtColorAndDepthMapEdl where point cloud is rendered because then
    // application objects would be affected by EDL as well, which would be
    // a problem - we don't want that.

    // [DEV]
    //if (!this._dev_targetSavedColorMap) this._dev_displayColorMapTarget();
  }

  /**
   * Renders point cloud in "transparent" colors (so it won't affect color
   * buffer) in order to fill depth map (buffer) in renderer/canvas.
   */
  private _renderPointCloudDepthIntoCanvas()
  {
    // To obtain depth map of the point cloud, we will "dummy render" it
    // (on canvas). We don't need and we don't want this render to produce
    // colors - we need it to produce depth, so the renderer will have depth
    // values filled with points from point cloud. The color result of
    // the dummy render is a transparent image - instead of regular colors,
    // pixels are colored with (0.0, 0.0, 0.0, 0.0). The depth result of
    // the dummy render is standard, i.e. we obtain depth of the scene.

    // render only the point cloud (i.e. ensure application objects are hidden)
    this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY, () =>
    {
      this._scenePointCloud.overrideMaterial = this._fakeDepthMaterial;
      this._renderer.render (this._scenePointCloud, this._masterCamera.getCameraThree ());
      this._scenePointCloud.overrideMaterial = null;
    });
  }

  /**
   * Makes a screen pass that renders image with point cloud on
   * the screen (canvas). The image contains splat and/or EDL effect.
   *
   * @param opts  optional options object where you can specify whether the pass should use depth test or not; if omitted, rendering will of course honor whatever is currently set on "edl and splat material" (in practice, material has likely depth test enabled)
   */
  private _renderScreenPassWithPointCloudImage(opts: {depthTest?: boolean} = {})
  {
    const {depthTest} = opts;

    // The important thing is to turn depth write off before we make the screen
    // pass, otherwise it would fuck up depth saved in the renderer (obtained
    // in the ._renderPointCloudDepthIntoCanvas()), which we will need a while
    // later (in ._renderApplicationObjectsInMainScene()).
    this._renderer.context.depthMask (false);

    const origDepthTest = this._edlAndSplatPassMaterial.depthTest;

    if (depthTest != null)
    {
      this._edlAndSplatPassMaterial.depthTest = depthTest;
      this._edlAndSplatPassMaterial.needsUpdate = true;
    }

    this._screenPassRenderer.render (this._renderer, this._edlAndSplatPassMaterial);

    if (depthTest != null)
    {
      this._edlAndSplatPassMaterial.depthTest = origDepthTest;
      this._edlAndSplatPassMaterial.needsUpdate = true;
    }

    this._renderer.context.depthMask (true);
  }

  /**
   * Renders application objects in the main scene.
   *
   * IMPORTANT: It's assumed that renderer/canvas has depth map (buffer)
   * correctly filled with point cloud depth (using ._renderPointCloudDepthIntoCanvas()).
   *
   * @see UniversalRenderer#_renderPointCloudDepthIntoCanvas
   */
  private _renderApplicationObjectsInMainScene()
  {
    // render only the application objects (i.e. ensure point cloud is hidden)
    this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_APPLICATION_OBJECTS_ONLY, () =>
    {
      this._renderer.render (this._scenePointCloud, this._masterCamera.getCameraThree ());
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING - DRAWN OVER SCENE
  //////////////////////////////////////////////////////////////////////////////

  _renderDrawnOverScenes (force)
  {
    this._rendererDrawnOver.clear();

    // TODO cur off
    if (this._limitboxManager.getMainLimitbox().isLimitboxActive())
    {
      // three.js clipping is implicitly turned on, no need to turn it off, we
      // just need to perform manual clipping of some objects

      this._manuallyClipObjectsInSceneAndRender (this._sceneDrawnOver, () =>
      {
        this._renderDrawnOverScene ();
      });
    }
    else
    {
      // turn off three.js clipping, and don't perform manual clipping
      this._turnOffClippingPlanesAndRender (this._rendererDrawnOver, () =>
      {
        this._renderDrawnOverScene ();
      });
    }

    // we don't want three.js clipping in limitbox drawn over scene, since it
    // could (and will) fuck up rendering of limitbox parts like handles etc.
    this._turnOffClippingPlanesAndRender (this._rendererDrawnOver, () =>
    {
      this._renderDrawnOverLimitboxScene();
    });

    // Note: currently we manually clip objects in drawn over scene, since we
    // assume that application objects that cannot be clipped by three.js
    // clipping mechanism (sprites etc.) appear only in that scene.
  }

  /**
   * Renders the drawn over scene with application objects etc.
   */
  private _renderDrawnOverScene ()
  {
    this._rendererDrawnOver.render (this._sceneDrawnOver, this._masterCamera.getCameraThree());
  }

  /**
   * Renders the drawn over scene with (parts of) limitbox.
   */
  private _renderDrawnOverLimitboxScene()
  {
    this._rendererDrawnOver.render (this._sceneDrawnOverLimitbox, this._masterCamera.getCameraThree());
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING - PICKING PASS
  //////////////////////////////////////////////////////////////////////////////

  renderPick (pickingRenderMapTexture: WebGLRenderTarget, pickingColorBuffer: Uint8Array)
  {
    // Add all visible nodes to a temporary scene. Previously, we have used
    // .renderBufferDirect() of three.js, gone through all visible nodes in a
    // for cycle and called the renderBufferDirect() on each visible node,
    // but since we cannot specify render target on it, we cannot use this now.
    // (We have since found out that not using render target, i.e. rendering
    // to normal buffer, sometimes fucks things up a little bit)
    // It's important NOT TO use standard three.js .add() method since it
    // detaches added objects from their parent, which we don't want.

    const pickingScene = new Scene();

    // I'm surprised there are no problems with correct placement, since visible
    // nodes may come from all over the point cloud, having different parent etc.
    // However, it seems (I'm not sure and am lazy to check) that point cloud
    // octree scene nodes have no transformations applied, i.e. their transformations
    // are identity matrices, so it's ok if we pull them out like this and place
    // directly under our temporary picking scene.
    pickingScene.children = this._pointCloud
                                .getVisibleNodes()
                                .map (visibleNode => visibleNode.getSceneNode());

    this._pointCloudMaterial.configureForPickingPassAndPerformIt (() =>
    {
      this.renderIntoRenderTarget ({
        materialOverride: this._pointCloudMaterial, // probably not necessary since only point cloud nodes are in the picking scene
        renderTarget: pickingRenderMapTexture,
        scene: pickingScene,
        clearColorAndDepthAndStencil: true,
      });
    });

    // save picking map
    if (pickingRenderMapTexture && pickingColorBuffer)
    {
      saveRenderTargetDataToBuffer (pickingRenderMapTexture, pickingColorBuffer, this._renderer);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  _dev_displayDepthMapTarget()
  {
    this._dev_targetSavedDepthMap = true;

    viewRenderTarget(this.renderIntoRenderTarget ({
      materialOverride            : this._depthMaterialForSplats,
      renderTarget                : this._renderTargets.rtDepthMapSplat,
      scene                       : this._scenePointCloud,
      clearColorAndDepthAndStencil: true, // not sure about this
    }));
  }

  _dev_displayColorMapSplatTarget()
  {
    this._dev_targetSavedColorMapSplat = true;

    viewRenderTarget(this.renderIntoRenderTarget ({
      materialOverride            : this._pointCloudMaterial,
      renderTarget                : this._renderTargets.rtColorMapSplat,
      scene                       : this._scenePointCloud,
      clearColorAndDepthAndStencil: true, // not sure about this
    }));
  }

  _dev_displayColorAndDepthMapEdlTarget()
  {
    this._dev_targetSavedColorMap = true;

    viewRenderTarget(this.renderIntoRenderTarget ({
      materialOverride            : this._pointCloudMaterial,
      renderTarget                : this._renderTargets.rtColorAndDepthMapEdl,
      scene                       : this._scenePointCloud,
      clearColorAndDepthAndStencil: true, // not sure about this
    }));
  }

  /**
   * [DEV] Render the point cloud scene (only pointcloud, nothing else) into
   * a debug render target. May be useful for debugging or such.
   */
  _dev_displayDebugPointcloudOnlyTarget()
  {
    this._ensureMainSceneVisibilityState (SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY, () =>
    {
      viewRenderTarget(this.renderIntoRenderTarget ({
        materialOverride            : this._pointCloudMaterial,
        renderTarget                : this._renderTargets.rtDebugPointcloudOnly,
        scene                       : this._scenePointCloud,
        clearColorAndDepthAndStencil: true, // not sure about this
      }));
    });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {UniversalRenderer};
