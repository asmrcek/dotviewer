import {
  WebGLRenderer,
  WebGLRenderTarget,
  Camera,
  Scene,
  Object3D,
  Group,

  LinearFilter,
  NearestFilter,
  RGBAFormat,
  FloatType,
} from "three";
import {GeneralRenderer} from "./GeneralRenderer.js";
import {EdlAndSplatPassMaterial} from "../materials/EdlAndSplatPassMaterial.js";
import {Enums} from "../enums/Enums.js";
import {DevUtils} from "../utils/DevUtils.js";
import {RenderingUtils} from "../utils/RenderingUtils";
import {MiscUtils} from "../utils/MiscUtils";
import {DebugText} from "../other/DebugText";
import {PointCloudDummyColorMaterial} from "../materials/PointCloudDummyColorMaterial";

//////////////////////////////////////////////////////////////////////////////

// TODO pass MasterCamera instread of three.js camera?

/**
 * Universal renderer which was created by merging classic, high quality and
 * EDL renderers.
 */
class UniversalRenderer extends GeneralRenderer
{
  /**
   * @param {PointCloudMaterial}            pointCloudMaterial            material used for the normal (standard) point cloud rendering
   * @param {PointCloudDummyColorMaterial}  pointCloudDummyColorMaterial
   * @param {PointCloud}                    pointCloud                    reference to the point cloud octree
   * @param {DepthPointCloudMaterial}       depthMaterial                 material used for depth pass in some rendering modes (e.g. when splats are on).
   * @param {WebGLRenderer}                 renderer                      three.js renderer used for rendering
   * @param {WebGLRenderer}                 rendererDrawnOver             three.js renderer used for rendering of drawn over scene (application objects - glyphs, measurements, ...)
   * @param {MasterCamera}                  masterCamera
   * @param {Scene}                         scenePointCloud               scene where the point cloud, i.e. nodes of the octree, is stored
   * @param {Scene}                         sceneDrawnOver                scene where supporting application objects like glyphs etc. are stored
   * @param {SettingsStore}                 store
   */
  constructor ({
                 pointCloudMaterial, pointCloudDummyColorMaterial, pointCloud, depthMaterial, renderer,
                 rendererDrawnOver, masterCamera, scenePointCloud, sceneDrawnOver,
                 store,
  })
  {
    super ({
      pointCloudMaterial,
      depthMaterial,
      renderer,
      rendererDrawnOver,
      masterCamera,
      scenePointCloud,
      sceneDrawnOver
    });

    /////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////

    /**
     * @type {Scene}
     * @private
     */
    this._scenePointCloud = scenePointCloud;

    /**
     * @type {PointCloud}
     * @private
     */
    this._pointCloud = pointCloud;

    /**
     * @type {PointCloudDummyColorMaterial}
     * @private
     */
    this._pointCloudDummyColorMaterial = pointCloudDummyColorMaterial;

    /////////////////////////////////////////////
    // MATERIALS INIT
    /////////////////////////////////////////////

    /**
     * When splats and/or EDL is on, we need an additional pass which will use
     * different shader than the regular one for point cloud rendering.
     *
     * @type {EdlAndSplatPassMaterial}
     */
    this.edlAndSplatPassMaterial = new EdlAndSplatPassMaterial(
      {
        store: store,
        masterCamera: masterCamera,
      }
    );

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

    this.renderTargets.rtColor =
      new WebGLRenderTarget
               (
                 WILL_BE_INITIALIZED_LATER,
                 WILL_BE_INITIALIZED_LATER,

                 {
                   minFilter: LinearFilter, // Nearest?
                   magFilter: NearestFilter,

                   format: RGBAFormat,
                   type: FloatType,
                 });

    // Commented out - seems it's not needed? We don't use it anyhow.
    // Besides, this makes Chrome to crash on devices that doesn't
    // support WEBGL_depth_texture
    // this.renderTargets.rtColor.depthTexture = new THREE.DepthTexture();
    // this.renderTargets.rtColor.depthTexture.type = THREE.UnsignedIntType;

    /////////////////////////////////////////////
    // RENDER TARGETS INIT
    /////////////////////////////////////////////

    // our custom depth encoding
    this.renderTargets.rtDepth =
      new WebGLRenderTarget
               (
                 WILL_BE_INITIALIZED_LATER,
                 WILL_BE_INITIALIZED_LATER,

                 {
                   minFilter: NearestFilter,
                   magFilter: NearestFilter,

                   format: RGBAFormat,
                   type: FloatType,
                 },
               );

    this.renderTargets.rtNormalize =
      new WebGLRenderTarget
               (
                 WILL_BE_INITIALIZED_LATER,
                 WILL_BE_INITIALIZED_LATER,

                 {
                   minFilter: LinearFilter,
                   magFilter: NearestFilter,

                   format: RGBAFormat,
                   type: FloatType,
                 },
               );

    // [shadowmap]
    // this.renderTargets.rtShadowmap =
    //   new WebGLRenderTarget
    //            (
    //              WILL_BE_INITIALIZED_LATER,
    //              WILL_BE_INITIALIZED_LATER,
    //
    //              {
    //                minFilter: NearestFilter,
    //                magFilter: NearestFilter,
    //
    //                format: RGBAFormat,
    //                type: FloatType,
    //              },
    //            );

    /////////////////////////////////////////////
    // VISIBILITIES INFO
    /////////////////////////////////////////////

    /**
     * Ancestor of the point cloud scene node which is the direct child of
     * the main point cloud scene.
     *
     * Value is set each at the beginning of each .render() invocation,
     * by .gatherHighestSceneNodesVisibilityInfo().
     *
     * @type  {Object3D|Group}
     * @private
     */
    this._pointCloudAncestorThatIsImmediateChildOfSceneNode = null; // will be set

    /**
     * Array which holds info about visibilities of immediate (direct) children
     * of the main point cloud scene. We need this info because in .render(),
     * we force visibilities on/off and after we do that, we need to turn them
     * to their initial values.
     *
     * Value is set each at the beginning of each .render() invocation,
     * by .gatherHighestSceneNodesVisibilityInfo().
     *
     * @type {boolean[]}
     * @private
     */
    this._pointCloudSceneImmediateChildrenVisibility = null; // will be set

    /**
     * Visibility of point cloud scene node.
     * Same purpose as ._pointCloudSceneImmediateChildrenVisibility.
     *
     * Value is set each at the beginning of each .render() invocation,
     * by .gatherHighestSceneNodesVisibilityInfo().
     *
     * @type {boolean}
     */
    this._pointCloudVisibility = null; // will be set

    /////////////////////////////////////////////
    // [DEV]
    /////////////////////////////////////////////

    this._dev_targetSavedDepth = true;
    this._dev_targetSavedNormalize = true;
    this._dev_targetSavedColor = true;

    // [shadowmap]
    //this._dev_targetSavedShadowMap = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

  // [shadowmap]
  // /**
  //  * Hacky function for rendering when trying shadowmaps.
  //  *
  //  * @private
  //  */
  // _dev_shadowmap()
  // {
  //   this.useShadowMap = true;
  //
  //
  //   if (this.useShadowMap)
  //   {
  //     if (!this.shadowMapCaptured)
  //     {
  //       // make shadow map
  //       this.renderIntoRenderTarget (this.depthMaterial, this.renderTargets.rtShadowmap);
  //
  //       this.shadowMapCaptured = true;
  //
  //       // see http://www.opengl-tutorial.org/intermediate-tutorials/tutorial-16-shadow-mapping/#setting-up-the-rendertarget-and-the-mvp-matrix
  //       const biasMatrix = new THREE.Matrix4().set(
  //         0.5, 0.0, 0.0, 0.0,
  //         0.0, 0.5, 0.0, 0.0,
  //         0.0, 0.0, 0.5, 0.0,
  //         0.5, 0.5, 0.5, 1.0
  //       );
  //
  //       biasMatrix.transpose();
  //
  //       const biasDepthMVP = new THREE.Matrix4().multiplyMatrices (biasMatrix, MasterCamera._instance.depthMVP);
  //
  //       this.pointCloudMaterial.uniforms.uDepthMVP.value = biasDepthMVP;
  //
  //       // make the depth information available for the main point cloud shader
  //       this.pointCloudMaterial.uniforms.depthMap.value = this.renderTargets.rtShadowmap;
  //     }
  //   }
  // }

  shouldRenderPointCloud()
  {
    return (UniversalRenderer.RENDER_EVEN_WHEN_VIEW_IS_NOT_CHANGING || this.masterCamera.isViewChanged());
  }

  // TODO make private as well?
  renderStart (force)
  {
    if (!force && !this.shouldRenderPointCloud())
    {
      return;
    }

    this.renderer.clear ();
  }

  // TODO app objects must be rendered into separate scene
  _render (force)
  {
    // TODO somehow its fucked, but the idea is good
    // maybe the EDL rendering changes blending settings and that fucks it up?


    // TODO seems like .colorMask() doesnt work
    // maybe: https://stackoverflow.com/questions/29267919/draw-2-scenes-in-the-same-canvas-three-js
    // render pointcloud in renderer drawn over resolution (i.e. full) and only depth

    // this fucking doesnt work
     //this.rendererDrawnOver.context.colorMask( false, false, false, false ); // don't update color buffer

    //this.scenePointCloud.overrideMaterial


     // but this fucking ALSO doesnt work! Why the fuuuck!
    //this.rendererDrawnOver.clearColor();
    //this.rendererDrawnOver.context.clear( this.rendererDrawnOver.context.COLOR_BUFFER_BIT );

    if (!force && !this.shouldRenderPointCloud())
    {
      //DebugText.print("NOT rendering");

      return;
    }

    //DebugText.print("rendering");
    //this.pointCloudMaterial.uniforms.uDummyColorPass.value = 0;

    const splats = (this.pointCloudMaterial.materialSettings.pointShape === Enums.MaterialSettings.pointShape.SPLAT);
    const EDL = this.pointCloudMaterial.materialSettings.useEDL;

    if (splats || EDL)
    {
      this.edlAndSplatPassMaterial.updateMaterial();

      // necessary for ._setPointCloudSceneNodeVisibility() and
      // ._restoreInitialSceneNodesVisibilities()
      this._gatherHighestSceneNodesVisibilityInfo();
    }

    // [shadowmap]
    //this._dev_shadowmap();



    if (splats)
    {
      /////////////////////////////////////////////
      // SPLATS - DEPTH PASS
      /////////////////////////////////////////////

      // We need the depth information for the main point cloud shader
      // (main point cloud shader is also called "regular pass"),
      // i.e. we need to have it BEFORE it runs.

      // We need to hide everything from the main point cloud scene which isn't
      // point cloud (there are not many things like that, currently it's only
      // limitbox, but still), because .renderIntoRenderTarget() overrides
      // the whole scene material, i.e. all objects in scene are rendered
      // using the given material (in this case, depth material). This is
      // a problem because shader used by depth material doesn't work for
      // application objects like limitbox etc., it was written to handle points.
      this._setPointCloudSceneNodeVisibility(true);
      this.renderIntoRenderTarget (this.depthMaterial, this.renderTargets.rtDepth, true);
      this._restoreInitialSceneNodesVisibilities();

      // TODO:
      // Because the shader of .depthMaterial doesn't handle application objects,
      // only points, we cannot render application objects into the rtDepth
      // target using the .depthMaterial. This means that application objects
      // cannot share depth map with point cloud. In practice, this causes the
      // limitbox to appear as if it were in a drawn-over scene, even though
      // it's in the same scene. We don't have this problem when we render
      // EDL only because EDL doesn't use custom depth map/render target.
      // To fix this issue, we can e.g. write custom depth shader that will be
      // able to hold application objects, and use material with such shader
      // applied to render application objects into the rtDepth render target.

      // make the depth information available for the main point cloud shader
      this.pointCloudMaterial.uniforms.depthMap.value = this.renderTargets.rtDepth;

      // [DEV]
      //if (!this._dev_targetSavedDepth) this._dev_displayDepthTarget();

      /////////////////////////////////////////////
      // SPLATS - COLOR PASS
      /////////////////////////////////////////////

      // SPLATS && EDL
      if (EDL)
      {
        // The EDL is on as well, which is a problem, since we need a different
        // blending settings for splat regular pass

        // The initial state at the start of each .render() is that blending
        // is set to settings for splats, so now we can safely do splat pass,
        // however after the splat pass, we need to switch the blending settings

        // splat regular pass
        this.pointCloudMaterial.uniforms.uSplatWithEdlPass.value = 1;

        // hide point cloud, show application objects and render into target
        this._setPointCloudSceneNodeVisibility (false);
        this.renderIntoRenderTarget (null, this.renderTargets.rtNormalize, true);
        this._restoreInitialSceneNodesVisibilities();

        // show point cloud, hide application objects and render into
        // the SAME target! It's important NOT TO clear color, depth and stencil,
        // i.e. that's why we pass false as the third argument
        // into .renderIntoRenderTarget()
        this._setPointCloudSceneNodeVisibility (true);
        this.renderIntoRenderTarget (this.pointCloudMaterial, this.renderTargets.rtNormalize, false);
        this._restoreInitialSceneNodesVisibilities ();

        // [DEV]
        //if (!this._dev_targetSavedNormalize) this._dev_displayNormalizeTarget();

        // switch blending to no-blending setting so the EDL can run normally
        this.pointCloudMaterial.setNoBlendingSettings();
        this.pointCloudMaterial.uniforms.uSplatWithEdlPass.value = 0;
      }
      // SPLATS && !EDL
      else
      {
        // No EDL, so we don't need to change blending, just render splat
        // regular pass.

        // similarly as with if branch above, first we render application objects...
        this._setPointCloudSceneNodeVisibility (false);
        this.renderIntoRenderTarget (null, this.renderTargets.rtNormalize, true);
        this._restoreInitialSceneNodesVisibilities();

        // ... then we render the point cloud into the same render target
        this._setPointCloudSceneNodeVisibility (true);
        this.renderIntoRenderTarget (this.pointCloudMaterial, this.renderTargets.rtNormalize, false);
        this._restoreInitialSceneNodesVisibilities();

        // [DEV]
        //if (!this._dev_targetSavedNormalize) this._dev_displayNormalizeTarget();
      }
    }

    if (EDL)
    {
      /////////////////////////////////////////////
      // EDL - COLOR PASS
      /////////////////////////////////////////////

      // just like in code above, but this time we render not the application
      // objects first, but the point cloud first (it just works this way...)
      this._setPointCloudSceneNodeVisibility(true);
      this.renderIntoRenderTarget (this.pointCloudMaterial, this.renderTargets.rtColor, true);
      this._restoreInitialSceneNodesVisibilities ();

      // TODO:
      // We assume that point cloud scene node is visible. BUT!!!
      // If the point cloud is actually hidden (e.g. because
      // we set it in some settings or whatever, doesn't matter, the important
      // thing is that the point cloud is not actually visible), then the
      // setup we do in this entire render function won't probably work as
      // expected. We should wrap rendering into render targets in ifs that
      // are executed only when point cloud is visible.
      // Hacky fast solution would be to replace 'true' in _setPointCloudSceneNodeVisibility()
      // calls with 'true && this._pointCloudVisibility', but it would cause
      // unnecessary render. Well, as I'm thinking about that, application objects
      // may be hidden as well, so the if branches should be also around their
      // render target calls. Note that this applies to the whole function,
      // not just to this EDL section.

      // TODO this will can be removed if we fix the rendering for app objects reusing depth
      // render application objects into the same target
      // this._setPointCloudSceneNodeVisibility(false);
      // this.renderIntoRenderTarget (null, this.renderTargets.rtColor, false);
      // this._restoreInitialSceneNodesVisibilities ();

      // [DEV]
      //if (!this._dev_targetSavedColor) this._dev_displayColorTarget();

      if (splats)
      {
        // if splats are on as well, we need to change the blending settings
        // on main point cloud material back to its initial state (i.e. ready
        // for the next splat regular pass)
        this.pointCloudMaterial.setAdditiveBlendingSettings();
      }

      /////////////////////////////////////////////
      // EDL PASS
      /////////////////////////////////////////////

      // needed for EDL effect (and colors if HQ is not on)
      this.edlAndSplatPassMaterial.uniforms.colorMap.value = this.renderTargets.rtColor;

      // SPLATS && EDL
      if (splats)
      {
        // needed for HQ effect
        this.edlAndSplatPassMaterial.uniforms.texture.value = this.renderTargets.rtNormalize;
      }
    }
    // SPLATS, not EDL
    else
    {
      // SPLATS && !EDL
      if (splats)
      {
        // needed for HQ effect
        this.edlAndSplatPassMaterial.uniforms.texture.value = this.renderTargets.rtNormalize;
      }
    }

    // in any case, render something
    if (splats || EDL)
    {
      // TODO maybe it would be cleaner if we subscribe to appropriate properties
      //      from store? Anyway, this is also possible.
      this.edlAndSplatPassMaterial.uniforms.screenWidth.value = this.renderer.domElement.width;
      this.edlAndSplatPassMaterial.uniforms.screenHeight.value = this.renderer.domElement.height;

      this._screenPassRenderer.render (this.renderer, this.edlAndSplatPassMaterial);
    }
    // standard - no EDL and no splat rendering
    else
    {
      this.renderer.render (this.scenePointCloud, this.camera);
    }
  }

  // TODO make private as well?
  renderEnd (force)
  {
    this.rendererDrawnOver.clear();

    // TODO problem: it's slow with big point clouds... uncomment to make it faster (however, no app objects then could be in same scene as point cloud)
    // render point cloud using dummy color pass - we'll get point cloud
    // depth into our drawn over scene this way
    // this.scenePointCloud.overrideMaterial = this._pointCloudDummyColorMaterial;
    // this.rendererDrawnOver.render (this.scenePointCloud, this.camera);
    // this.scenePointCloud.overrideMaterial = null;

    // now render the drawn over scene, objects that should be affected by
    // point cloud depth will be affected
    this.rendererDrawnOver.render (this.sceneDrawnOver, this.camera);
  }

  //////////////////////////////////////////////////////////////////////////////
  // VISIBILITIES INFO GATHERING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Saves visibility of highest scene nodes of the main point cloud scene,
   * i.e. of the immediate children of the main point cloud scene, and also
   * of the scene node with the point cloud.
   *
   * @private
   */
  _gatherHighestSceneNodesVisibilityInfo ()
  {
    // find which child of the scene contains scene node with the point cloud
    // in its branch
    this._pointCloudAncestorThatIsImmediateChildOfSceneNode = MiscUtils.findHighestAncestorOfObjectAttachedToScene (app.pointCloud);

    // save visibility of immediate children
    this._pointCloudSceneImmediateChildrenVisibility = [];
    for (let i = 0; i < this._scenePointCloud.children.length; i++)
    {
      const child = this._scenePointCloud.children[i];

      this._pointCloudSceneImmediateChildrenVisibility[i] = child.visible;
    }

    // save visibility of the point cloud scene node
    this._pointCloudVisibility = this._pointCloud.visible;
  }

  /**
   * Because we cannot render both application objects (i.e. regular three.js
   * shapes) and point cloud nodes with the same material, we sometimes need
   * to make either application objects or point cloud nodes hidden so the other
   * one can be rendered with its appropriate material. This method does that.
   *
   * IMPORTANT:
   * We assume that in a scene graph path where a point cloud scene node exists,
   * there are NO application objects to render. Examples:
   *
   * Example 1 - this is FORBIDDEN:
   *
   * main point cloud scene
   * |
   * |
   * Group
   * |  |
   * |  |
   * |  three.js box
   * |
   * Reference Frame
   * |
   * |
   * point cloud
   *
   * Example 2 - this is ok:
   *
   * main point cloud scene
   * |          |
   * |          |
   * |          |
   * |          Reference Frame
   * |          |
   * |          |
   * |          point cloud
   * Group
   * |
   * |
   * three.js box
   *
   * ---
   *
   * The method is used in conjunction with ._restoreInitialSceneNodesVisibilities(),
   * and rendering into render target, usually like this:
   *
   * setPointCloudSceneNodeVisibility (false);
   * ... render into render target using material2 ...
   * _restoreInitialSceneNodesVisibilities();
   *
   * _setPointCloudSceneNodeVisibility (true);
   * ... render into render target using material1 ...
   * _restoreInitialSceneNodesVisibilities();
   *
   * ---
   *
   * @param   {boolean} pointCloudNodeVisibility    if TRUE, point cloud is shown and application objects are hidden and vice versa
   * @private
   */
  _setPointCloudSceneNodeVisibility (pointCloudNodeVisibility)
  {
    for (let i = 0; i < this._scenePointCloud.children.length; i++)
    {
      const child = this._scenePointCloud.children[i];

      if (child !== this._pointCloudAncestorThatIsImmediateChildOfSceneNode)
      {
        child.visible = !pointCloudNodeVisibility;
      }

      this._pointCloud.visible = pointCloudNodeVisibility;
    }
  }

  /**
   * Restores saved visibilities of highest scene nodes (plus point cloud scene
   * node).
   *
   * @private
   */
  _restoreInitialSceneNodesVisibilities ()
  {
    for (let i = 0; i < this._scenePointCloud.children.length; i++)
    {
      const child = this._scenePointCloud.children[i];

      child.visible = this._pointCloudSceneImmediateChildrenVisibility[i];
    }

    this._pointCloud.visible = this._pointCloudVisibility;
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  _dev_displayDepthTarget()
  {
    this._dev_targetSavedDepth = true;

    // not sure about clearing depth, color and stencil
    this.renderIntoRenderTarget (this.depthMaterial, this.renderTargets.rtDepth, true, true);
  }

  _dev_displayNormalizeTarget()
  {
    this._dev_targetSavedNormalize = true;

    // not sure about clearing depth, color and stencil
    this.renderIntoRenderTarget (this.pointCloudMaterial, this.renderTargets.rtNormalize, true, true);
  }

  _dev_displayColorTarget()
  {
    this._dev_targetSavedColor = true;

    // not sure about clearing depth, color and stencil
    this.renderIntoRenderTarget (this.pointCloudMaterial, this.renderTargets.rtColor, true, true);
  }

  // [shadowmap]
  // _dev_displayShadowMapTarget()
  // {
  //   this.renderIntoRenderTarget (this.depthMaterial, this.renderTargets.rtShadowmap, true);
  //   this._dev_targetSavedShadowMap = true;
  // }


////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * When flag is off, point cloud won't be rendered if the view isn't
   * changing. Improves performance during actions like measuring etc.
   *
   * @type {boolean}
   */
  static RENDER_EVEN_WHEN_VIEW_IS_NOT_CHANGING = false;
}

////////////////////////////////////////////////////////////////////////////////

export {UniversalRenderer};
