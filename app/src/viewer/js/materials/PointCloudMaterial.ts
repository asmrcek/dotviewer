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
  clipModeSelector, edlPassTypeSelector,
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
abstract class PointCloudMaterial extends ShaderRecompilationMixin (RawShaderMaterial)
{
  protected readonly _store: Store;
  protected readonly _masterCamera: MasterCamera;
  protected readonly _storeWatcher: StoreWatcher;
  protected readonly _pointCloud: PointCloud;

  protected readonly _selectorsWithShaderDefines: StateSelector[];

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor (
    {
      pointCloud, masterCamera, applicationWindow, store, selectorsOverride,
      uniformsFromAnotherMaterial,
    }:
      {
        pointCloud: PointCloud,
        masterCamera: MasterCamera,
        applicationWindow: ApplicationWindow,
        store: Store,
        selectorsOverride?: SelectorsOverride,
        uniformsFromAnotherMaterial?: {[uniformName: string]: IUniform}, // currently not used
      })
  {
    super();

    //////////////////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////////////////

    this._store = store;
    this._masterCamera = masterCamera;
    this._storeWatcher = new StoreWatcher (store, selectorsOverride);
    this._pointCloud = pointCloud;

    //////////////////////////////////////////////////
    // MISC
    //////////////////////////////////////////////////

    //////////////////////////////////////////////////
    // UNIFORMS
    //////////////////////////////////////////////////

    // You should make sure that uniforms that don't subscribe receive
    // correct initial values.
    // Uniforms that subscribe with .fireOnInit = true set need not to receive
    // any initial value, since they will receive the correct initial values
    // during the subscription init which happens a few moments later.

    // UPDATE for the note below about sharing of uniforms:
    //      can be ok,
    //      nevertheless, we must create own uniforms object.
    //      We'll copy shared uniform references here, and uniforms that
    //      aren't shared, are created new. Watch out for .visibleNodes, that
    //      uniform must be always shared.

    // Note: We shall NOT share uniforms between materials, because
    //       then our system of accessing of material settings can mess up.
    //       (example - material 1 and 2 share uniform "size". Material 1 sets it to 7.
    //        In that moment, Material 2 has it also set to 7.)
    const uniforms = //uniformsFromAnotherMaterial || // use supplied uniforms if available
      {
        //////////////////////////////////////////////////
        // OCTREE
        //////////////////////////////////////////////////

        // TODO the following octree values don't change, so they don't need to be uniforms, can be passed as defines
        // note: don't know why *1.5, in the new version, it's Math.max (this.scale.x, this.scale.y, this.scale.z)
        uSpacing: new Uniform (pointCloud.getOctreeInfo ().getSpacing () * 1.5),

        uOctreeSize: new Uniform (pointCloud.getOctreeInfo ().getBoundingBox ().getSize (new Vector3 ()).x),

        ////////////////////////////////////
        // RENDER WINDOW DIMENSIONS
        ////////////////////////////////////

        uScreenWidth : new Uniform (NO_UNIFORM_VALUE),
        uScreenHeight: new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // CAMERA
        ////////////////////////////////////

        uFov : new Uniform (NO_UNIFORM_VALUE),
        uNear: new Uniform (NO_UNIFORM_VALUE),
        uNearOrthoCameraNotClipped: new Uniform (NO_UNIFORM_VALUE),
        uFar : new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // MATERIAL SETTINGS
        ////////////////////////////////////

        uOpacity: new Uniform (NO_UNIFORM_VALUE),

        uPointSize: new Uniform (NO_UNIFORM_VALUE),

        uMinPointSize: new Uniform (NO_UNIFORM_VALUE),
        uMaxPointSize: new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // CLIP BOXES
        ////////////////////////////////////

        uLimitboxCount: new Uniform (0),

        // note: it's necessary to init dummy 4D matrix (as an 16-element array),
        // otherwise Three.js would throw error (it probably tries to pass the
        // data to the shader. It cannot know that we actually don't need the
        // data at all because the initial clip box count is 0)
        uLimitboxMatrices: new Uniform ([...NO_UNIFORM_VALUE_MATRIX4]),

        ////////////////////////////////////
        // PICKING
        ////////////////////////////////////

        uPickingPass: new Uniform (false),

        ////////////////////////////////////
        // RENDERING
        ////////////////////////////////////

        uSplatColorPass: new Uniform (false),

        uDepthMapSplat: new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // VISIBILITY
        ////////////////////////////////////

        uVisibleNodesTexture: new Uniform (
          generateDataTextureForVisibleNodes (2048, 1, new Color (0xffffff))
        ),

        ////////////////////////////////////
        // COLOR PALETTES
        ////////////////////////////////////

        uVisualizationPaletteTexture: new Uniform (NO_UNIFORM_VALUE),
        uClassificationPaletteTexture: new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // VISUALIZATION
        ////////////////////////////////////

        uUseSinglePointColor: new Uniform (NO_UNIFORM_VALUE),
        uSinglePointColor   : new Uniform (NO_UNIFORM_VALUE),

        uColorCorrectionGamma     : new Uniform (NO_UNIFORM_VALUE),
        uColorCorrectionContrast  : new Uniform (NO_UNIFORM_VALUE),
        uColorCorrectionBrightness: new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // DYNAMIC UNIFORMS
        ////////////////////////////////////

        uUseOrthoCamera  : new Uniform (false),
        uWidthOrthoCamera: new Uniform (NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // MISC
        ////////////////////////////////////

        uDummyColorPass: new Uniform (false),
      };

    this.uniforms = uniforms;

    //////////////////////////////////////////////////
    // INITIALIZING SOME NECESSARY MATERIAL VALUES
    //////////////////////////////////////////////////

    this._vertexShaderOriginal = ShaderPrograms.POINTCLOUD_RENDER_SHADERS.vertexShader;
    this._fragmentShaderOriginal = ShaderPrograms.POINTCLOUD_RENDER_SHADERS.fragmentShader;

    this.setValues (
      {
        vertexShader: ShaderPrograms.POINTCLOUD_RENDER_SHADERS.vertexShader,
        fragmentShader: ShaderPrograms.POINTCLOUD_RENDER_SHADERS.fragmentShader,

        vertexColors: VertexColors,
        extensions:
          {
            // TODO Wouldn't this cause problem when EXT_frag_depth isn't supported? Shouldn't we check against renderer capabilities? (can get this info from master renderer)
            fragDepth: true,
          },

        lights: false,
      } as ShaderMaterialParameters);

    this.initShaderRecompilationMixin ({
        vertexShader: this.vertexShader,
        fragmentShader: this.fragmentShader,
      });

    //////////////////////////////////////////////////
    // SUBSCRIPTIONS
    //////////////////////////////////////////////////

    const coloringWeightSelectorsAndDescription = Object
      .values (this._pointCloud.getOctreeInfo ().getPointCloudAttributesInfo ().attributes)
      .map ((pointAttribute: PointAttribute): ThreeJsBufferNamesAndHeight => pointAttribute.attributeDefinition.bufferToUse.threeJsBufferName)
      // add "height", it's not an attribute, but we support its visualization
      .concat (["height"])
      .map (bufferName =>
      {
        //const bufferName = pointAttribute.attributeDefinition.bufferToUse.threeJsBufferName;

        if (threeJsBufferNamesToColoringWeightSelectorMap.has (bufferName))
        {
          return {
            selector   : threeJsBufferNamesToColoringWeightSelectorMap.get (bufferName),
            description: `coloringWeightSelector for point attribute with buffer name "${bufferName}", flag shader in point cloud material`,
          };
        }
        else
        {
          console.error (`Cannot find mapping between point attribute with buffer name "${bufferName}" and its coloring weight selector.`);
          return null;
        }
      })
      .filter (selectorAndDescription => selectorAndDescription);

    const filteringActiveAndRangeOrValuesDef_SelectorsAndDescription = flatten (Object
      .values (this._pointCloud.getOctreeInfo ().getPointCloudAttributesInfo ().attributes)
      .map ((pointAttribute: PointAttribute): ThreeJsBufferNamesAndHeight => pointAttribute.attributeDefinition.bufferToUse.threeJsBufferName)
      .concat (["height"])
      .map (bufferName =>
      {
        //const bufferName = pointAttribute.attributeDefinition.bufferToUse.threeJsBufferName;

        let filteringActiveRecord;
        if (threeJsBufferNamesToFilteringActiveSelectorMap.has (bufferName))
        {
          filteringActiveRecord = {
            selector   : threeJsBufferNamesToFilteringActiveSelectorMap.get (bufferName),
            description: `filteringActiveSelector for point attribute with buffer name "${bufferName}", flag shader in point cloud material`,
          };
        }
        else
        {
          console.error (`Cannot find mapping between point attribute with buffer name "${bufferName}" and its filtering active selector.`);
        }

        // we want to monitor also changes in filter range (or filter values),
        // not just whether the filtering is active
        let filterRangeOrValuesDefRecord;
        if (threeJsBufferNamesToFilteringActiveSelectorMap.has (bufferName))
        {
          filterRangeOrValuesDefRecord = {
            selector   : threeJsBufferNamesToFilterRangeOrValuesDefSelectorMap.get (bufferName),
            description: `filterRangeDef or filterRangeValuesDef for point attribute with buffer name "${bufferName}", flag shader in point cloud material`,
          };
        }
        else
        {
          console.error (`Cannot find mapping between point attribute with buffer name "${bufferName}" and its filtering range/values selector.`);
        }

        return [
          filteringActiveRecord,
          filterRangeOrValuesDefRecord,
        ];
      }))
      .filter (selectorAndDescription => selectorAndDescription);


    this._selectorsWithShaderDefines =
      [
        useEDLSelector,
        edlPassTypeSelector,
        pointSizeTypeSelector,
        pointColorTypeSelector,
        pointShapeSelector,
        clipModeSelector,
        useLogarithmicDepthBufferSelector,

        ...coloringWeightSelectorsAndDescription.map (selectorAndDescription => selectorAndDescription.selector),
        ...filteringActiveAndRangeOrValuesDef_SelectorsAndDescription.map (selectorAndDescription => selectorAndDescription.selector),
      ];

    this._storeWatcher.watchChange(
      {
        selector: pointShapeSelector,
        changeCallback: (newPointShape) =>
        {
          // if splat point shape is used, we need to use a specific
          // blending settings (only applies for main material)
          if (this.isMainMaterial () && (newPointShape === PointShape.SPLAT))
          {
            this.setSplatsBlendingSettings ();
          }
          else
          {
            this.setNormalBlendingSettings ();
          }
        },
        fireOnInit: true,
        propertyName: "pointShapeSelector",
      });

    ///////////////////////////////////////////////////////
    // UPDATE (THREE.JS) MATERIAL PROPERTIES
    ///////////////////////////////////////////////////////

    this._storeWatcher.watchChanges ({
      selectors     : this._selectorsWithShaderDefines,
      changeCallback: (value) =>
      {
        // we don't need any value, we just need to execute the flag function
        // we could have just assigned the flag function to change callbackss,
        // but this is safer, since we explicitly pass no arguments to flagging
        // function like it should be (if we have assigned the flag function, it
        // would receive value and values arguments as all change callbacks do)
        this.flagUpdateShaderSource();
      },
      fireOnInit    : false,
      propertyNames :
        [
          "useEDL flag shader in point cloud material",
          "edlPassType flag shader in point cloud material",
          "pointSizeType flag shader in point cloud material",
          "pointColorType flag shader in point cloud material",
          "pointShape flag shader in point cloud material",
          "clipMode flag shader in point cloud material",
          "useLogarithmicDepthBuffer flag shader in point cloud material",

          ...coloringWeightSelectorsAndDescription.map (selectorAndDescription => selectorAndDescription.description),
          ...filteringActiveAndRangeOrValuesDef_SelectorsAndDescription.map (selectorAndDescription => selectorAndDescription.description),
        ],
    });


    // We want to flag that view has changed whenever a watched uniform is
    // updated.
    // CAUTION: Change of values of uniforms that aren't watched won't flag
    // view change! As a rule of thumb, if you expect uniform to change its
    // value runtime, it's better to put it in definition (store) and watch it.
    const uniformUpdateCallbackFactory: UniformUpdateCallbackFactory = createUniformUpdateCallbackFactory (() =>
    {
      masterCamera.flagVisualViewChange ();
    });

    this._storeWatcher.watchChange(
      {
        selector: minSizeSelector,
        changeCallback: uniformUpdateCallbackFactory (minPointSizeUniformSelector(this)),
        fireOnInit: true,
        propertyName: "minSize Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: maxSizeSelector,
        changeCallback: uniformUpdateCallbackFactory (maxPointSizeUniformSelector(this)),
        fireOnInit: true,
        propertyName: "maxSize Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: opacitySelector,
        changeCallback: uniformUpdateCallbackFactory (opacityUniformSelector (this)),
        fireOnInit: true,
        propertyName: "opacity Uniform",
      });


    this._storeWatcher.watchChange(
      {
        selector: useSinglePointColorSelector,
        changeCallback: uniformUpdateCallbackFactory (useSinglePointColorUniformSelector(this)),
        fireOnInit: true,
        propertyName: "useSinglePointColor Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: singlePointColorSelector,
        changeCallback: uniformUpdateCallbackFactory (singlePointColorUniformSelector(this)),
        fireOnInit: true,
        propertyName: "singlePointColor Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: pointSizeSelector,
        changeCallback: uniformUpdateCallbackFactory (pointSizeUniformSelector(this)),
        fireOnInit: true,
        propertyName: "pointSize Uniform",
      });

    // Note: We don't have store watcher for cameras' near and far. It's easier
    // to update near and far each frame by grabbing the near and far from the
    // current three camera. If we were to do that using watcher callbacks, we
    // would need to test which kind of camera is currently active (perspective
    // or ortho) and such, which would be pain in the ass.

    // FIXME del
    // this._storeWatcher.watchChange(
    //   {
    //     selector: currentCameraNavigationCameraNearPerspectiveSelector,
    //     changeCallback: uniformUpdateCallbackFactory (nearUniformSelector(this)),
    //     fireOnInit: true,
    //     propertyName: "cameraNear Uniform",
    //   });
    //
    // this._storeWatcher.watchChange(
    //   {
    //     selector: currentCameraNavigationCameraFarPerspectiveSelector,
    //     changeCallback: uniformUpdateCallbackFactory (farUniformSelector(this)),
    //     fireOnInit: true,
    //     propertyName: "cameraFar Uniform",
    //   });

    this._storeWatcher.watchChange(
      {
        selector: currentCameraNavigationCameraFovPerspectiveSelector,
        changeCallback: (() =>
        {
          const fovUniformUpdateCallback = uniformUpdateCallbackFactory (fovUniformSelector (this));

          return (value) =>
          {
            // every time the fov changes, convert it from degrees to radians
            // before saving to the uniforms
            const fovInRadians = _Math.degToRad (value);

            // don't forget to pass forward also reference to
            // all values object (which remain in radians though!)
            fovUniformUpdateCallback (fovInRadians);
          };
        })(),
        fireOnInit: true,
        propertyName: "cameraFovPerspective Uniform",
      });


    this._storeWatcher.watchChange(
      {
        selector: renderWindowWidthSelector,
        changeCallback: uniformUpdateCallbackFactory (screenWidthUniformSelector(this)),
        fireOnInit: true,
        propertyName: "renderWindowWidth (screenWidth) Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: renderWindowHeightSelector,
        changeCallback: uniformUpdateCallbackFactory (screenHeightUniformSelector(this)),
        fireOnInit: true,
        propertyName: "renderWindowHeight (screenHeight) Uniform",
      });


    this._storeWatcher.watchChange(
      {
        selector: pointColorContrastSelector,
        changeCallback: uniformUpdateCallbackFactory (colorCorrectionContrastUniformSelector(this)),
        fireOnInit: true,
        propertyName: "pointColorContrastSelector (uColorCorrectionContrast) Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: pointColorGammaSelector,
        changeCallback: uniformUpdateCallbackFactory (colorCorrectionGammaUniformSelector(this)),
        fireOnInit: true,
        propertyName: "pointColorGammaSelector (uColorCorrectionGamma) Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: pointColorBrightnessSelector,
        changeCallback: uniformUpdateCallbackFactory (colorCorrectionBrightnessUniformSelector(this)),
        fireOnInit: true,
        propertyName: "pointColorBrightnessSelector (uColorCorrectionBrightness) Uniform",
      });

    if (this._pointCloud.getPointCloudInfo().pointCloudAttributesInfo.isAttributePresent(ThreeJsBufferInfos.classification.threeJsBufferName))
    {
      this._storeWatcher.watchChange(
        {
          selector: classificationVisualizationPaletteSelector,
          changeCallback: (() =>
          {
            const classificationPaletteUniformUpdateCallback = uniformUpdateCallbackFactory (classificationPaletteTextureUniformSelector(this));

            return (value: ClassificationPalettes) =>
            {
              const classificationPaletteTexture = getTextureForPalette (value);

              classificationPaletteUniformUpdateCallback (classificationPaletteTexture);
            };
          })(),
          fireOnInit: true,
          propertyName: "classification palette Uniform",
        });
    }

    this._storeWatcher.watchChange(
      {
        selector: heightVisualizationPaletteSelector,
        changeCallback: (() =>
        {
          const visualizationPaletteUniformUpdateCallback = uniformUpdateCallbackFactory (visualizationPaletteTextureUniformSelector(this));

          return (value: VisualizationPalettes) =>
          {
            const visualizationPaletteTexture = getTextureForPalette (value);

            visualizationPaletteUniformUpdateCallback (visualizationPaletteTexture);
          };
        })(),
        fireOnInit: true,
        propertyName: "visualization palette Uniform",
      });

    //////////////////////////////////////////////////

    // we use this watcher for case when a whole visualization settings are
    // initialized at startup, so when it's fired one time, we unsub (kill the watcher)
    // (don't worry, the individual visualization settings are watched, so
    // everything will work)
    const visualizationSettingsUnsub = this._storeWatcher.watchChange(
      {
        selector: visualizationSettingsSelector,
        changeCallback: (value) =>
        {
          this.flagUpdateShaderSource();

          // unsubscribe right away
          visualizationSettingsUnsub();
        },
        fireOnInit: false,
        propertyName: "visualization settings change in point cloud material",
      });

    //////////////////////////////////////////////////
    // GENERATING SHADERS
    //////////////////////////////////////////////////

    // at this point, all values, uniforms etc. are properly initialized from
    // store, so we force recompilation of shaders to generate the initial
    // shader program source
    this.flagUpdateShaderSource (true);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  abstract isMainMaterial(): boolean;
  // {
  //   return true;
  // }

  // we need to access selector value outside of the material class, but we
  // don't want to expose the whole watcher instance, so we'll expose just
  // the method like this
  getValueForSelector(selector: StateSelector, state?: AppState): any
  {
    return this._storeWatcher.getValueForSelector (selector, state);
  }

  /**
   * Must be called in order for splat point shape rendering to work.
   * Called from within UniversalRenderer's constructor.
   *
   * @see UniversalRenderer
   */
  setDepthMapSplatUniform (depthMapSplatRenderTarget: WebGLRenderTarget)
  {
    this.uniforms.uDepthMapSplat.value = depthMapSplatRenderTarget;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // SHADERS
  //////////////////////////////////////////////////////////////////////////////

  _getNonStoreShaderDefines()
  {
    // For now, nothing, but in the future, we may add some defines here that do
    // not depend on store.
    return null;
  }

  getShaderInjectionDefinitions()
  {
    let shaderInjectionDefinitions: ShaderInjectionDefinition[] = [];

    const pointAttributes = this._pointCloud.getOctreeInfo().getPointCloudAttributesInfo().attributes;

    ////////////////////////////////////////

    // Currently, only injections that can happen is filtering values for
    // classification, and intensity and height range, so we drop then here like this.
    // Normally, some more sophisticated solution would be appropriate.

    if (isPointAttributeVisualized (getDefinitionForPointAttributeName("CLASSIFICATION").bufferToUse.threeJsBufferName, this._store) &&
      isPointAttributeFiltered(getDefinitionForPointAttributeName("CLASSIFICATION").bufferToUse.threeJsBufferName, this._store)
    )
    {
      const classificationFilterValuesInjection: ShaderInjectionDefinition =
        {
          tokenToReplace: /#INJECT_filterValues_classification/g,

          /**
           * Creates a shader injection code for classification filtering (by
           * values). An example:
           *
           * The user sets that all classification classes are visible, except
           * the class 2 (ground), class 6 (building), class 9 (water) and
           * classes 10 and 11 (reserved).
           * The resulting output which will be injected into shaders will look
           * like this (the // comments won't be included):
           *
           * const output = `
           * filterValues[0] = 0.0;  // never classified
           * filterValues[1] = 1.0;  // unclassified
           * filterValues[2] = 3.0;  // low vegetation
           * filterValues[3] = 4.0;  // medium vegetation
           * filterValues[4] = 5.0;  // high vegetation
           * filterValues[5] = 7.0;  // low point noise
           * filterValues[6] = 8.0;  // mass point
           * filterValues[7] = 12.0; // overlap points
           *
           * int filterValuesLength = 8;
           * `;
           *
           * To sum it up, we just create a block of GLSL code which creates an
           * array that contains only those classification classes that should
           * be visible.
           */
          injectionContent: (() =>
          {
            const classificationFilteringValuesDef = classificationFilterValuesDefSelector (this._store.getState());
            const classificationClassValues = Object.keys (classificationFilteringValuesDef);

            let filterValStr = "";

            let cntAssignedValues = 0;
            classificationClassValues.forEach (classificationClassValue =>
            {
              const classificationClassNumber = parseInt (classificationClassValue, 10);

              if (isNaN(classificationClassNumber))
              {
                console.error(`Expected classification class number, but got something else instead (got "${classificationClassValue}").`);
                return "";
              }

              const classificationClassVisibility = classificationFilteringValuesDef[classificationClassNumber];

              if (classificationClassVisibility)
              {
                filterValStr += `filterValues[${cntAssignedValues++}] = float(${classificationClassNumber})` + ";\n";
              }
            });

            filterValStr += "\n" + `int filterValuesLength = ${cntAssignedValues}` + ";\n";

            return filterValStr;
          })(),
        };

      shaderInjectionDefinitions.push (classificationFilterValuesInjection);
    }

    // (we're using buffer name to check whether an intensity is visualized or
    // not - that's important, because if we use INTENSITY and the point cloud
    // is LAS/LAZ, then INTENSITY wouldn't be present among point attributes,
    // instead INTENSITY_LASZ would be. But we passed INTENSITY which resolve
    // to null, fucking up our check - i.e. marking the intensity always as
    // not visualized)
    // Note that we're not checking if intensity is filtered - that's because
    // we need its range even just for visualization.
    if (isPointAttributeVisualized (getDefinitionForPointAttributeName("INTENSITY").bufferToUse.threeJsBufferName, this._store))
    {
      const intensityFilterRangeInjection: ShaderInjectionDefinition =
        {
          tokenToReplace: /#INJECT_filterRange_intensity/g,

          injectionContent: (() =>
          {
            const intensityFilterRange = intensityFilterRangeDefSelector (this._store.getState());

            const intensityRangeMin = intensityFilterRange[0];
            const intensityRangeMax = intensityFilterRange[1];

            const filterRangeStr = `float rangeMin = float(${intensityRangeMin});` + "\n" + `float rangeMax = float(${intensityRangeMax});` + "\n";

            return filterRangeStr;
          })(),
        };

      shaderInjectionDefinitions.push (intensityFilterRangeInjection);
    }

    // height coloring available in all point clouds regardless of formats
    const heightFilterRangeInjection: ShaderInjectionDefinition =
      {
        tokenToReplace: /#INJECT_filterRange_height/g,

        injectionContent: (() =>
        {
          const heightFilterRange = heightFilterRangeDefSelector (this._store.getState());

          const heightRangeMin = heightFilterRange[0];
          const heightRangeMax = heightFilterRange[1];

          const filterRangeStr = `float rangeMin = float(${heightRangeMin});` + "\n" + `float rangeMax = float(${heightRangeMax});` + "\n";

          return filterRangeStr;
        })(),
      };

    shaderInjectionDefinitions.push (heightFilterRangeInjection);

    ////////////////////////////////////////

    return shaderInjectionDefinitions;
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates material characteristics needed for correct visualization.
   * Called each frame.
   */
  updateMaterial ()
  {
    this._updateDependentAndDynamicUniforms();

    this.tryUpdateShaderSource ();
  }

  /**
   * Updates values of uniforms that can be derived from other values (i.e.
   * values of these uniforms need not be present in the store) and values of
   * uniforms that are "dynamic". By dynamic, we mean that:
   *
   * 1) they're changing often, or
   * 2) it's easier and more convenient to update them here than through
   * store watcher callbacks
   */
  protected _updateDependentAndDynamicUniforms()
  {
    const isOrthoCamActive = (this._masterCamera.getCameraThree() instanceof OrthographicCamera);

    /////////////////////////
    // DEPENDENT UNIFORMS
    /////////////////////////

    // The division by zoom is extremely important, otherwise we would get wrong
    // ortho width than the real one (which is encoded in the projection matrix)!
    // The thing is that three.js OrthographicCamera doesn't modify values
    // of .left, .right, .top, .bottom member properties when a zoom is applied.
    // However, when it constructs projection matrix, the values are accordingly
    // modified (a plane value should be divided by zoom), so everything works
    // as it should.
    // Btw - alternatively, we could extract the ortho width as:
    // 2 / this._masterCamera.getOrthoCameraThree().projectionMatrix.elements[0]
    this.uniforms.uWidthOrthoCamera.value = (this._masterCamera.getOrthoCameraThree().right - this._masterCamera.getOrthoCameraThree().left) / this._masterCamera.getOrthoCameraThree().zoom;

    this.uniforms.uUseOrthoCamera.value = isOrthoCamActive;

    /////////////////////////
    // "DYNAMIC" UNIFORMS
    /////////////////////////

    this.uniforms.uNear.value = this._masterCamera.getCameraThree().near;
    this.uniforms.uNearOrthoCameraNotClipped.value = this._masterCamera.getOrthoCameraNearWhenNotClipped();
    this.uniforms.uFar.value = this._masterCamera.getCameraThree().far;
  }

  // /**
  //  * Tries to update the visibility texture based on the nodes that shall be
  //  * visible in the current frame. The texture is updated only when adaptive
  //  * point size is chosen (or when we want to see tree depth - only used in
  //  * development), otherwise the texture isn't needed.
  //  */
  // tryUpdateVisibilityTexture ()
  // {
  //   if (this._storeWatcher.getValueForSelector (pointSizeTypeSelector, this._store.getState()) === PointSizeType.ADAPTIVE
  //     || this._storeWatcher.getValueForSelector (pointColorTypeSelector, this._store.getState()) === PointColorType.OCTREE_DEPTH)
  //   {
  //     this._pointCloud.updateVisibilityTexture (this.uniforms.uVisibleNodesTexture.value);
  //   }
  // }

  //////////////////////////////////////////////////////////////////////////////
  // SPLAT AND EDL PASSES
  //////////////////////////////////////////////////////////////////////////////

  // /**
  //  * Configures material properties to prepare it for EDL color pass, and
  //  * executes the given function that should perform the pass.
  //  */
  // configureForEdlColorPassAndPerformIt (edlColorPassRenderFunction: Function)
  // {
  //   const areSplatsActive = (pointShapeSelector (this._store.getState()) === PointShape.SPLAT);
  //
  //   // When both splats and EDL are on, it's a problem, since we need a different
  //   // blending settings for splats and different for EDL..
  //   if (areSplatsActive)
  //   {
  //     // switch blending to no-blending setting so the EDL can run normally
  //     this.setNormalBlendingSettings ();
  //
  //     this.uniforms.uSplatColorPass.value = false;
  //   }
  //
  //   edlColorPassRenderFunction();
  //
  //   if (areSplatsActive)
  //   {
  //     // The initial definition at the start of each .render() is that blending
  //     // is set to settings for splats. Restore that initial definition.
  //     this.setSplatsBlendingSettings ();
  //   }
  // }
  //
  // /**
  //  * Configures material properties to prepare it for splat color pass, and
  //  * executes the given function that should perform the pass.
  //  */
  // configureForSplatColorPassAndPerformIt (splatColorPassRenderFunction: Function)
  // {
  //   // it's important to turn this flag on because when both splats and EDL
  //   // are on, the material needs to know whether the current shader execution
  //   // is geared towards obtaining splat color image, or towards edl color image
  //   this.uniforms.uSplatColorPass.value = true;
  //
  //   splatColorPassRenderFunction();
  //
  //   this.uniforms.uSplatColorPass.value = false;
  // }
  //
  // /**
  //  * Configures material properties to prepare it for picking pass, and executes
  //  * the given function that should perform the pass.
  //  */
  // configureForPickingPassAndPerformIt (pickingPassRenderFunction: Function)
  // {
  //   /////////////////////////////////////////////
  //   // PICKING PASS PREPARATION
  //   /////////////////////////////////////////////
  //
  //   const areSplatsActive = (pointShapeSelector (this._store.getState()) === PointShape.SPLAT);
  //
  //   if (areSplatsActive)
  //   {
  //     this.setNormalBlendingSettings ();
  //   }
  //
  //   // remember the original picking pass flag value - usually false, i.e. off,
  //   // but doesn't necessarily needs to be
  //   const uPickingPassOriginalValue = this.uniforms.uPickingPass.value;
  //
  //   // turn shader picking pass on
  //   this.uniforms.uPickingPass.value = true;
  //
  //   pickingPassRenderFunction();
  //
  //   // restore original shader picking pass flag value
  //   this.uniforms.uPickingPass.value = uPickingPassOriginalValue;
  //
  //   if (areSplatsActive)
  //   {
  //     this.setSplatsBlendingSettings ();
  //   }
  // }

  //////////////////////////////////////////////////////////////////////////////
  // BLENDING SETTINGS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets additive blending for the material. This setting is used for splat
   * point shape.
   *
   * Only used in the main point cloud material and dummy color material
   * (i.e. not used in depth or edl/splat material).
   */
  setSplatsBlendingSettings()
  {
    this.setValues ({
      blending: AdditiveBlending,

      transparent: true,
      depthTest: true,
      depthWrite: false,
    });

    this.needsUpdate = true;
  }

  /**
   * Sets no blending (i.e. normal, standard blending) for the material.
   * Used for all situations except for splat point shape.
   *
   * Only used in the main point cloud material and dummy color material
   * (i.e. not used in depth or edl/splat material).
   */
  setNormalBlendingSettings()
  {
    this.setValues ({
      blending: NoBlending,

      transparent: false,
      depthTest: true,
      depthWrite: true,
    });

    this.needsUpdate = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // CLIPPING BOXES UPDATE
  //////////////////////////////////////////////////////////////////////////////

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

export {PointCloudMaterial};
