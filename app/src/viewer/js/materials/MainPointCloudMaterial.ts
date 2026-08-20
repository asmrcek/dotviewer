import {
  AdditiveBlending,
  Color,
  IUniform,
  Math as _Math,
  Matrix4,
  NoBlending,
  OrthographicCamera,
  RawShaderMaterial,
  ShaderMaterialParameters,
  Uniform,
  Vector3,
  VertexColors, WebGLRenderTarget,
} from "three";
import {ShaderPrograms} from "../../shaders/ShaderPrograms";
import {
  classificationFilterValuesDefSelector,
  classificationVisualizationPaletteSelector,
  clipModeSelector,
  heightFilterRangeDefSelector,
  heightVisualizationPaletteSelector,
  intensityFilterRangeDefSelector,
  maxSizeSelector,
  minSizeSelector,
  opacitySelector,
  pointColorBrightnessSelector,
  pointColorContrastSelector,
  pointColorGammaSelector,
  pointColorTypeSelector,
  pointShapeSelector,
  pointSizeSelector,
  pointSizeTypeSelector,
  renderWindowHeightSelector,
  renderWindowWidthSelector,
  singlePointColorSelector,
  StateSelector,
  useEDLSelector,
  useLogarithmicDepthBufferSelector,
  useSinglePointColorSelector,
  visualizationSettingsSelector,
} from "../../../store/selectors";
import {PointColorType, PointShape, PointSizeType} from "../../../types/enums";
import {
  createUniformUpdateCallbackFactory,
  SelectorsOverride,
  StoreWatcher,
  UniformUpdateCallbackFactory,
} from "../../../store/StoreWatcher";
import {Store} from "redux";
import {MasterCamera} from "../view/MasterCamera";
import {PointCloud} from "../pointcloud/PointCloud";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {
  ShaderInjectionDefinition,
  ShaderRecompilationMixin
} from "./ShaderRecompilationMixin";
import {
  AllPalettes, ClassificationPalettes,
  getTextureForPalette,
  ClassificationPaletteDefinition,
  GradientPaletteDefinition,
  VisualizationPalettes
} from "./palettes";
import {ThreeJsBufferNamesAndHeight} from "../../../store/state/types/visualization/visualizationTypes";
import {
  generateDataTextureForVisibleNodes,
  NO_UNIFORM_VALUE,
  NO_UNIFORM_VALUE_MATRIX4
} from "./materialUtils";
import {
  getDefinitionForPointAttributeName,
  PointAttribute
} from "../point/PointAttributesDefinitions";
import {
  threeJsBufferNamesToColoringWeightSelectorMap,
  threeJsBufferNamesToFilteringActiveSelectorMap,
  threeJsBufferNamesToFilterRangeOrValuesDefSelectorMap
} from "../point/PointAttributesInfo";
import {
  areArraysEqual,
  areArraysOfThreeObjectsEqual,
  flatten
} from "../utils/MiscUtils";
import {
  isPointAttributeFiltered,
  isPointAttributeVisualized
} from "../point/pointUtils";
import {
  classificationPaletteTextureUniformSelector,
  farUniformSelector,
  fovUniformSelector,
  visualizationPaletteTextureUniformSelector,
  maxPointSizeUniformSelector,
  minPointSizeUniformSelector,
  nearUniformSelector,
  opacityUniformSelector,
  pointSizeUniformSelector,
  screenHeightUniformSelector,
  screenWidthUniformSelector,
  singlePointColorUniformSelector,
  useSinglePointColorUniformSelector,
  colorCorrectionContrastUniformSelector,
  colorCorrectionGammaUniformSelector, colorCorrectionBrightnessUniformSelector
} from "./uniformSelectors";
import {ThreeJsBufferInfos} from "../point/ThreeJsBufferInfo";
import {PointCloudMaterial} from "./PointCloudMaterial";
import {AppState} from "../../../store/state/definition/AppState";
import {
  currentCameraNavigationCameraFarPerspectiveSelector,
  currentCameraNavigationCameraFovPerspectiveSelector,
  currentCameraNavigationCameraNearPerspectiveSelector
} from "../../../store/selectors/cameraSelectors";

////////////////////////////////////////////////////////////////////////////////

/**
 * Material used for rendering of the point cloud and managing things related
 * to that, such as updating clip boxes, changing point shape definition etc.
 * The point shape and other settings are actually propagated from the definition,
 * the class just makes the appropriate actions (e.g. shader
 * recompilation) which ensure that the application renders the correct shape.
 */
class MainPointCloudMaterial extends PointCloudMaterial
{
  private readonly __name = "MainPointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      pointCloud, masterCamera, applicationWindow, store, selectorsOverride,
    }:
      {
        pointCloud: PointCloud,
        masterCamera: MasterCamera,
        applicationWindow: ApplicationWindow,
        store: Store,
        selectorsOverride?: SelectorsOverride,
      })
  {
    super ({pointCloud, masterCamera, applicationWindow, store, selectorsOverride});
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isMainMaterial()
  {
    return true;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Tries to update the visibility texture based on the nodes that shall be
   * visible in the current frame. The texture is updated only when adaptive
   * point size is chosen (or when we want to see tree depth - only used in
   * development), otherwise the texture isn't needed.
   */
  tryUpdateVisibilityTexture ()
  {
    if (this._storeWatcher.getValueForSelector (pointSizeTypeSelector, this._store.getState()) === PointSizeType.ADAPTIVE
      || this._storeWatcher.getValueForSelector (pointColorTypeSelector, this._store.getState()) === PointColorType.OCTREE_DEPTH)
    {
      this._pointCloud.updateVisibilityTexture (this.uniforms.uVisibleNodesTexture.value);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // SPLAT AND EDL PASSES
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Configures material properties to prepare it for EDL color pass, and
   * executes the given function that should perform the pass.
   */
  configureForEdlColorPassAndPerformIt (edlColorPassRenderFunction: Function)
  {
    const areSplatsActive = (pointShapeSelector (this._store.getState()) === PointShape.SPLAT);

    // When both splats and EDL are on, it's a problem, since we need a different
    // blending settings for splats and different for EDL..
    if (areSplatsActive)
    {
      // switch blending to no-blending setting so the EDL can run normally
      this.setNormalBlendingSettings ();

      this.uniforms.uSplatColorPass.value = false;
    }

    edlColorPassRenderFunction();

    if (areSplatsActive)
    {
      // The initial definition at the start of each .render() is that blending
      // is set to settings for splats. Restore that initial definition.
      this.setSplatsBlendingSettings ();
    }
  }

  /**
   * Configures material properties to prepare it for splat color pass, and
   * executes the given function that should perform the pass.
   */
  configureForSplatColorPassAndPerformIt (splatColorPassRenderFunction: Function)
  {
    // it's important to turn this flag on because when both splats and EDL
    // are on, the material needs to know whether the current shader execution
    // is geared towards obtaining splat color image, or towards edl color image
    this.uniforms.uSplatColorPass.value = true;

    splatColorPassRenderFunction();

    this.uniforms.uSplatColorPass.value = false;
  }

  /**
   * Configures material properties to prepare it for picking pass, and executes
   * the given function that should perform the pass.
   */
  configureForPickingPassAndPerformIt (pickingPassRenderFunction: Function)
  {
    /////////////////////////////////////////////
    // PICKING PASS PREPARATION
    /////////////////////////////////////////////

    const areSplatsActive = (pointShapeSelector (this._store.getState()) === PointShape.SPLAT);

    if (areSplatsActive)
    {
      this.setNormalBlendingSettings ();
    }

    // remember the original picking pass flag value - usually false, i.e. off,
    // but doesn't necessarily needs to be
    const uPickingPassOriginalValue = this.uniforms.uPickingPass.value;

    // turn shader picking pass on
    this.uniforms.uPickingPass.value = true;

    pickingPassRenderFunction();

    // restore original shader picking pass flag value
    this.uniforms.uPickingPass.value = uPickingPassOriginalValue;

    if (areSplatsActive)
    {
      this.setSplatsBlendingSettings ();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // CLIPPING BOXES UPDATE
  //////////////////////////////////////////////////////////////////////////////

  // FIXME later revive? connect others to main mat
  // /**
  //  * Updates uniforms that handle clip boxes.
  //  *
  //  * Note: Although the method is written with several clip boxes in mind,
  //  * we currently use only one clip box in the application.
  //  *
  //  * @param clipBoxes   matrices that define clipping boxes (limit boxes)
  //  */
  // updateClipBoxes (clipBoxes?: Matrix4[])
  // {
  //   const cntClipBoxesNew = clipBoxes ? clipBoxes.length : 0;
  //   const cntClipBoxesOld = this.uniforms.uLimitboxCount.value;
  //
  //   this.uniforms.uLimitboxCount.value = cntClipBoxesNew;
  //
  //   ////////////////////////////////////////
  //   // UPDATE CLIPBOXES DATA
  //   ////////////////////////////////////////
  //
  //   // update clipboxes only if there actually are some clipboxes
  //   // (if there are newly 0 clipboxes, we don't need to update - shaders can
  //   // still have the old values, and since they know that there are 0 clipboxes,
  //   // they won't use them)
  //   if (cntClipBoxesNew !== 0)
  //   {
  //     let changed = false;
  //
  //     // if the number of clip boxes has changed, we need to allocate a new array
  //     // (when the number is same, we can reuse the old array)
  //     if (cntClipBoxesNew !== cntClipBoxesOld)
  //     {
  //       // (one 4D matrix has 16 elements)
  //       this.uniforms.uLimitboxMatrices.value = new Float32Array (cntClipBoxesNew * 16);
  //
  //       changed = true;
  //     }
  //     // number is same, check if they're same or not
  //     else
  //     {
  //       changed = !areArraysOfThreeObjectsEqual<Matrix4>(this._clipBoxesMatrices, clipBoxes);
  //     }
  //
  //     // clip boxes aren't same, update them
  //     if (changed)
  //     {
  //       this._clipBoxesMatrices = clipBoxes;
  //
  //       for (let clipBoxId = 0; clipBoxId < cntClipBoxesNew; clipBoxId++)
  //       {
  //         const clipBox = clipBoxes[clipBoxId];
  //
  //         this.uniforms.uLimitboxMatrices.value.set (clipBox.elements, 16 * clipBoxId);
  //       }
  //     }
  //   }
  // }
}

////////////////////////////////////////////////////////////////////////////////

export {MainPointCloudMaterial};
