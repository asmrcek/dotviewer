import {
  RawShaderMaterial,
  Uniform,
  Vector3,
  Vector4,
  Matrix4,
  Color,
  Math as _Math,
  VertexColors,
  Camera,
  WebGLRenderer,

  NoBlending,
  AdditiveBlending,
} from "three";
import {TextureUtils} from "../utils/TextureUtils";
import {GeometricUtils} from "../utils/GeometricUtils";
import {Enums} from "../enums/Enums";
import {ObjectUtils} from "../utils/ObjectUtils.js";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {StoreObservation, StoreObservationUtils} from "../store/StoreObservation";
import {ShadersDefinitions} from "../../shaders/ShadersDefinitions";
import {MiscUtils} from "../utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Material used for rendering of the point cloud and managing things related
 * to that, such as updating clip boxes, changing point shape types etc.
 *
 * The point shape and other settings are actually propagated from global
 * settings, the class just makes the appropriate actions (e.g. shader
 * recompilation) which ensure that the application renders the correct shape.
 */
class PointCloudMaterial extends RawShaderMaterial
{
  /**
   *
   * @param {PointCloud}                                pointCloud
   * @param {Object.<string,SubscriptionDefinitions>}   settingsOverride              specific material settings (used e.g. by depth material)
   * @param {Object}                                    [uniformsFromAnotherMaterial] (currently not used)
   * @param {MasterCamera}                              masterCamera
   * @param {ApplicationWindow}                         applicationWindow
   * @param {SettingsStore}                             store
   */
  constructor (
    {
      pointCloud, settingsOverride = {}, uniformsFromAnotherMaterial,
      masterCamera, applicationWindow, store,
    })
  {
    super();

    //////////////////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////////////////

    const _this = this;

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    //////////////////////////////////////////////////

    /**
     * TRUE if shaders shall be recompiled. We have this flag to prevent
     * multiple unnecessary re-compilations.
     *
     * @type {boolean}
     */
    this.shouldUpdateShaderSource = false;

    /**
     * Visualization palette (texture) used for displaying classification of
     * points. Only for LAS/LAZ.
     *
     * The variable is just a storage, we have getter and setter for it.
     * You SHOULD NEVER CHANGE THIS VARIABLE, since the texture won't be updated
     * if you do so. Use the setter.
     *
     * @type {ClassificationPalette}
     * @private
     */
    this._classification = null;

    /**
     * Visualization palette (texture) used for displaying various traits of
     * points (e.g. height).
     *
     * The variable is just a storage, we have getter and setter for it.
     * You SHOULD NEVER CHANGE THIS VARIABLE, since the texture won't be updated
     * if you do so. Use the setter.
     *
     * @type  {GradientPalette}
     * @private
     */
    this._gradient = null;

    //////////////////////////////////////////////////
    // UNIFORMS
    //////////////////////////////////////////////////

    const _NO_UNIFORM_VALUE = 0;

    // IMPORTANT: All uniforms must be written in the uniform object, regardless
    // of whether they subscribe or not.

    // You should make sure that uniforms that don't subscribe receive
    // correct initial values.
    // Uniforms that subscribe need not to receive any initial value,
    // since they will receive the correct initial values during the
    // subscription init which happens a few moments later.

    // TODO (update for the note below) sharing of uniforms can be ok,
    //      nevertheless, we must create own uniforms object.
    //      We'll copy shared uniform references here, and uniforms that
    //      aren't shared, are create new. Watch out for .visibleNodes, that
    //      uniform must be always shared.

    // Note: We shall NOT share uniforms between materials, because
    //       then our system of accessing of material settings can mess up.
    //       (example - material 1 and 2 share uniform "size". Material 1 sets it to 7.
    //        In that moment, Material 2 has it also set to 7.)
    const uniforms = //uniformsFromAnotherMaterial || // use supplied uniforms if available
      {
        // note: It's not necessary to define type of
        //       uniforms (like "i", "f", "v3", ...), because Three.js finds
        //       it out from the shader files automatically.

        // [shadowmap]
        //uDepthMVP: new Uniform(new Matrix4()),

        //////////////////////////////////////////////////
        // OCTREE
        //////////////////////////////////////////////////

        // TODO doesn't need to be a uniform, it has a constant value
        // note: don't know why *1.5, in the new version, it's Math.max (this.scale.x, this.scale.y, this.scale.z)
        spacing:                    new Uniform (pointCloud.octreeGeometryInfo.spacing * 1.5),

        // TODO this doesn't need to be a uniform
        octreeSize:                 new Uniform (pointCloud.octreeGeometryInfo.boundingBox.getSize (new Vector3()).x),

        ////////////////////////////////////
        // RENDER WINDOW DIMENSIONS
        ////////////////////////////////////

        screenWidth:                new Uniform (_NO_UNIFORM_VALUE),
        screenHeight:               new Uniform (_NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // CAMERA
        ////////////////////////////////////

        fov:                        new Uniform (_NO_UNIFORM_VALUE),
        near:                       new Uniform (_NO_UNIFORM_VALUE),
        far:                        new Uniform (_NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // MATERIAL SETTINGS
        ////////////////////////////////////

        // TODO can deprecate ... or not? maybe painting point cloud in single color is not that bad option
        // TODO also delete color_type_color define setting
        //uColor:                     new Uniform (new Color (0xffffff)),

        // TODO this may do problems when shader across all materials (e.g. depth material) - wtf?
        // TODO use initial from new store impl
        opacity:                    new Uniform (_NO_UNIFORM_VALUE),

        pointSize:                  new Uniform (_NO_UNIFORM_VALUE),

        minSize:                    new Uniform (_NO_UNIFORM_VALUE),
        maxSize:                    new Uniform (_NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // CLIP BOXES
        ////////////////////////////////////

        clipBoxCount:               new Uniform (0),

        // note: it's necessary to init dummy 4D matrix (as an 16-element array),
        // otherwise Three.js would throw error (it probably tries to pass the
        // data to the shader. It cannot know that we actually don't need the
        // data at all because the initial clip box count is 0)
        clipBoxes:                  new Uniform ([0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]),

        ////////////////////////////////////
        // PICKING
        ////////////////////////////////////

        // TODO this shall be deprecated because it isn't compatible with our not-render-on-static-view optimization
        uHoveredPointIndex:         new Uniform (_NO_UNIFORM_VALUE),

        uPickingPass:               new Uniform (_NO_UNIFORM_VALUE), // 0 = regular drawing pass, 1 = picking pass

        ////////////////////////////////////
        // RENDERING
        ////////////////////////////////////

        uSplatWithEdlPass:          new Uniform (0),

        depthMap:                   new Uniform(_NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // VISIBILITY
        ////////////////////////////////////

        // TODO rename to visibleNodesTexture or something
        visibleNodes:               new Uniform (TextureUtils.generateDataTextureForVisibleNodes (2048, 1, new Color (0xffffff))),

        // (new feature in new version, but gives weird results, currently off)
        //vnStart: new Uniform (0),
        //level: new Uniform (0),

        ////////////////////////////////////
        // COLOR PALETTES
        ////////////////////////////////////

        gradient:                   new Uniform (_NO_UNIFORM_VALUE),
        classificationLUT:          new Uniform (_NO_UNIFORM_VALUE),

        ////////////////////////////////////
        // VISUALIZATION - MIN/MAX VALUES
        ////////////////////////////////////

        // TODO is used?
        heightMin:                  new Uniform (GeometricUtils.getHeightCoordinate (pointCloud.boundingBoxWorld.min)),
        heightMax:                  new Uniform (GeometricUtils.getHeightCoordinate (pointCloud.boundingBoxWorld.max)),

        ////////////////////////////////////
        // VISUALIZATION
        ////////////////////////////////////

        uUseSinglePointColor: new Uniform (_NO_UNIFORM_VALUE),
        uSinglePointColor: new Uniform (_NO_UNIFORM_VALUE),

        transition: { type: 'f', value: 0.5 },

        intensityGamma: { type: 'f', value: 1 },
        intensityContrast: { type: 'f', value: 0 },
        intensityBrightness: { type: 'f', value: 0 },

        rgbGamma: { type: 'f', value: 1 },
        rgbContrast: { type: 'f', value: 0 },
        rgbBrightness: { type: 'f', value: 0 },

        ////////////////////////////////////
        // MISC
        ////////////////////////////////////

        // TODO currently not used I think
        useOrthographicCamera: { type: 'b', value: false },
        orthoRange: { type: 'f', value: 10.0 },

        uDummyColorPass: new Uniform(0),
      };

    this.uniforms = uniforms;

    /**
     * List of uniforms that cause view to be visually changed. We need to know
     * that uniform has changed so we can force render (otherwise, when view
     * is static and we changes some uniform value - typically from Display
     * Settings menu in UI - the image would stay the same until we have actually
     * moved the camera! But we want the change to take effect immediately).
     *
     * Note that some uniforms were omitted from this list, because their values
     * depend on variables we already track - that's the case of near, far, fov
     * (already tracked within camera projection matrix tracking in MasterCamera.js),
     * screenWidth and screenHeight (change in screen dimension triggers
     * projection matrix recomputation which will be detected by camera projection
     * matrix tracking), clipBox (tracked by MasterCamera.js).
     */
    executeCallbackOnUniformsChange (this.uniforms,
      [
        "spacing",
        "octreeSize",
        "opacity",
        "pointSize",
        "minSize",
        "maxSize",
        "gradient",
        "classificationLUT",
        "heightMin",
        "heightMax",
        "uSinglePointColor",
        "uUseSinglePointColor",
        "transition",
        "intensityGamma",
        "intensityContrast",
        "intensityBrightness",
        "rgbGamma",
        "rgbContrast",
        "rgbBrightness",
        "useOrthographicCamera",
        "orthoRange",
      ], () =>
      {
        console.log("flag change");
        this._masterCamera.flagVisualViewChange ();
      });

    //////////////////////////////////////////////////
    // VISUALIZATION PALETTES
    //////////////////////////////////////////////////

    // TODO don't create a texture if the point cloud isn't a LAS/LAZ?
    /**
     * Classification palette used for visualization of the points'
     * classification (only for LAS/LAZ).
     *
     * @type {GradientPalette}
     */
    this.classification = PointCloudMaterial.Palettes.Classification.DEFAULT_CLASSIFICATION;

    /**
     * Gradient palette used for visualization of the points' elevation and
     * other traits of the point cloud.
     *
     * @type {GradientPalette}
     */
    this.gradient = PointCloudMaterial.Palettes.Gradient.RAINBOW;

    //////////////////////////////////////////////////
    // INITIALIZING SOME NECESSARY MATERIAL VALUES
    //////////////////////////////////////////////////

    // (Explanation from Three.js, ShaderMaterial.js):
    // When rendered geometry doesn't include these attributes but the
    // material does, use these default values in WebGL.
    // This avoids errors when buffer data is missing.
    this.defaultAttributeValues.normal = [0, 0, 0];

    this.setValues(
      {
        vertexShader: ShadersDefinitions.POINTCLOUD_RENDER_SHADERS.vertexShader,
        fragmentShader: ShadersDefinitions.POINTCLOUD_RENDER_SHADERS.fragmentShader,

        vertexColors: VertexColors,

        alphaTest:    0.9, // standard Three.js
        extensions:
          {
            fragDepth: true,
          },

        lights: false,
      });

    ///////////////////////////////////////////////////////////////
    // PROPERTIES (SETTINGS) SUBSCRIPTIONS
    ///////////////////////////////////////////////////////////////

    // In the following sections, we list properties that should subscribe
    // to changes made in some other object, usually some kind of settings
    // object (that e.g. holds information about point shape etc.)
    // In addition to listing a property as a subscriber, we can also define
    // a callback which should be fired when a property changes. This is
    // important, because in some cases, we need to perform complex actions.

    //////////////////////////////////////////////////
    // (MISC HELPERS)
    //////////////////////////////////////////////////

    // we don't need any value, we just need to execute the flag function
    // we could have just assigned the flag function to change callbackss,
    // but this is safer, since we explicitly pass no arguments to flagging
    // function like it should be (if we have assigned the flag function, it
    // would receive value and values arguments as all change callbacks do)
    const flagUpdateShaderSource = (value, values) =>
    {
      this.flagUpdateShaderSource();
    };

    //////////////////////////////////////////////////
    // MATERIAL SETTINGS SUBSCRIPTION
    //////////////////////////////////////////////////

    // Subscribe to material settings object. The material settings object
    // is an object which encapsulates settings like point shape, point type,
    // what to visualize etc. The user can change the settings, so it's
    // necessary that we subscribe to that object, otherwise we wouldn't know
    // about the changes and that would be bad, wouldn't it?

    this._materialSettingsSubscriptions =
      {
        ////////////////////////////////////
        // SHADER RECOMPILATION
        ////////////////////////////////////

        // When the following properties change, the shader must be recompiled

        useEDL:
          {
            // TODO rename observedPropertyDefinition to observedPropertyDefinition?
            observedPropertyDefinition: store.getObservableStore ().materialSettings.useEDL,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        pointSizeType:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointSizeType,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        pointColorType:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointColorType,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        pointShape:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointShape,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        clipMode:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.clipMode,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        useLogarithmicDepthBuffer:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.useLogarithmicDepthBuffer,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        ////////////////////////////////////
        // UNIFORMS
        ////////////////////////////////////

        // These properties do not need shader recompilation when the change,
        // because they are uniforms.

        minSize:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.minSize,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.minSize),
          },

        maxSize:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.maxSize,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.maxSize),
          },

        opacity:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.opacity,
            observedView: ValueVariantTypes.NORMAL,

            // opacity is a uniform, but we need to call .flagUpdateShaderSource
            // because it contains calls to function that resolve blending stuff
            // depending on the current .opacity
            changeCallback: (() =>
            {
              const opacityUniformUpdateCallback = StoreObservationUtils.uniformUpdateCallback (this.uniforms.opacity);

              return function changeCallbackOpacity (value, values)
              {
                opacityUniformUpdateCallback (value, values);

                // TODO calling like this doesnt work, why? it should
                //this.flagUpdateShaderSource();

                flagUpdateShaderSource();
              };
            })(),
          },

        uUseSinglePointColor:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.useSinglePointColor,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.uUseSinglePointColor),
          },

        uSinglePointColor:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.singlePointColor,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.uSinglePointColor),
          },

        pointSize:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointSize,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.pointSize),
          },

        // IMPORTANT:
        // If you want some uniforms to subscribe, it's perfectly ok;
        // however, don't forget to initialize them in the .uniforms before!!!
      };

    // override material subscriptions if override object has been provided
    if (settingsOverride.materialSettingsOverride)
    {
      ObjectUtils.updateObjectProperties (this._materialSettingsSubscriptions, settingsOverride.materialSettingsOverride, true);
    }

    this.materialSettings = StoreObservation.subscribeProperties ({},
      this._materialSettingsSubscriptions
    );

    //////////////////////////////////////////////////
    // FILTERING SETTINGS SUBSCRIPTION
    //////////////////////////////////////////////////

    // const {filteringSettings, _filteringSettingSubscriptions} = PointCloudMaterial.subscribeToFilteringSettings({
    //   store: store,
    //   changeCallback: flagUpdateShaderSource,
    // });
    //
    // this.filteringSettings = filteringSettings;
    // this._filteringSettingSubscriptions = _filteringSettingSubscriptions;

    // create filtering subscription definitions, namespace by namespace
    this._filteringSettingSubscriptions = {};

    // for each namespace
    for (let [curFilteringSettingsName, curFilteringSettings] of Object.entries(store.getObservableStore().filteringSettings))
    {
      const curFilteringSettingsSubscription = {};
      this._filteringSettingSubscriptions[curFilteringSettingsName] = curFilteringSettingsSubscription;

      // for each property in namespace
      for (let [observablePropertyName, observablePropertyDefinition] of Object.entries (curFilteringSettings))
      {
        curFilteringSettingsSubscription[observablePropertyName] =
          {
            observedPropertyDefinition: observablePropertyDefinition,
            observedView: ValueVariantTypes.NORMAL, // or shader right away?

            changeCallback: flagUpdateShaderSource,
          }
      }
    }

    this.filteringSettings = {};

    // subscribe all filtering properties, namespace by namespace
    for (let [curFilteringSettingsName, curFilteringSettingsSubscriptions] of Object.entries(this._filteringSettingSubscriptions))
    {
      //console.log("Will subscribe: ", curFilteringSettingsSubscriptions);

      this.filteringSettings[curFilteringSettingsName] = StoreObservation.subscribeProperties ({},
        curFilteringSettingsSubscriptions
      );
    }

    //////////////////////////////////////////////////
    // CAMERA PARAMETERS SUBSCRIPTION
    //////////////////////////////////////////////////

    // Notice that unlike with material or filtering settings, we don't assign
    // the return value of .subscribeProperties(). That's because we don't
    // need it, these settings are uniforms and we will change them in store
    // if necessary.

    StoreObservation.subscribeProperties ({},
      {
        near:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraNear,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.near),
          },

        far:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraFar,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.far),
          },

        fov:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraFovPerspective,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (() =>
            {
              const fovUniformUpdateCallback = StoreObservationUtils.uniformUpdateCallback (this.uniforms.fov);

              return function changeCallbackFov (value, values)
              {
                // every time the fov changes, convert it from degrees to radians
                // before saving to the uniforms

                const fovInRadians = _Math.degToRad (value);

                // don't forget to pass forward also reference to
                // all values object (which remain in radians though!)
                fovUniformUpdateCallback (fovInRadians, values);
              };
            })(),
          },
      }
    );

    // TODO debug
    if (masterCamera.getCameraThree().isOrthographicCamera)
    {
      uniforms.fov.value = 3.14/3;
    }

    //////////////////////////////////////////////////
    // DISPLAY WINDOW DIMENSIONS SUBSCRIPTION
    //////////////////////////////////////////////////

    StoreObservation.subscribeProperties ({},
      {
        screenWidth:
          {
            onlyObserve: true,
            observedPropertyDefinition: store.getObservableStore ().displaySettings.renderWindowWidth,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.screenWidth),
          },

        screenHeight:
          {
            onlyObserve: true,
            observedPropertyDefinition: store.getObservableStore ().displaySettings.renderWindowHeight,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.screenHeight),
          },
      }
    );

    //////////////////////////////////////////////////
    // GENERATING SHADERS
    //////////////////////////////////////////////////

    // Note: We shall generate shaders at the end, after all getters/setters are
    // bound, so we get correct defines

    // forces recompilation of shaders (well, this time, it's the
    // 1st compilation, but that doesn't matter)
    this.flagUpdateShaderSource (true);
  }

  // workaround for ES6 cyclic dependency problem
  isDepthMaterial()
  {
    return false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  get classification ()
  {
    return this._classification;
  }

  set classification (value)
  {
    if (this._classification !== value)
    {
      this._classification = value;

      this.uniforms.classificationLUT.value = TextureUtils.createClassificationTexture (value);
    }
  }

  get gradient ()
  {
    return this._gradient;
  }

  set gradient (value)
  {
    if (this._gradient !== value)
    {
      this._gradient = value;

      this.uniforms.gradient.value = TextureUtils.createGradientTexture (value);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // FILTERING SETTINGS SUBSCRIBING
  //////////////////////////////////////////////////////////////////////////////

  // TODO delete
  // static subscribeToFilteringSettings ({store, changeCallback})
  // {
  //   // create filtering subscription definitions, namespace by namespace
  //   const _filteringSettingSubscriptions = {};
  //
  //   // for each namespace
  //   for (let [curFilteringSettingsName, curFilteringSettings] of Object.entries(store.getObservableStore().filteringSettings))
  //   {
  //     const curFilteringSettingsSubscription = {};
  //     _filteringSettingSubscriptions[curFilteringSettingsName] = curFilteringSettingsSubscription;
  //
  //     // for each property in namespace
  //     for (let [observablePropertyName, observablePropertyDefinition] of Object.entries (curFilteringSettings))
  //     {
  //       curFilteringSettingsSubscription[observablePropertyName] =
  //         {
  //           observedPropertyDefinition: observablePropertyDefinition,
  //           observedView: ValueVariantTypes.NORMAL, // or shader right away?
  //
  //           changeCallback: changeCallback,
  //         }
  //     }
  //   }
  //
  //   const filteringSettings = {};
  //
  //   // subscribe all filtering properties, namespace by namespace
  //   for (let [curFilteringSettingsName, curFilteringSettingsSubscriptions] of Object.entries(_filteringSettingSubscriptions))
  //   {
  //     //console.log("Will subscribe: ", curFilteringSettingsSubscriptions);
  //
  //     filteringSettings[curFilteringSettingsName] = StoreObservation.subscribeProperties ({},
  //       curFilteringSettingsSubscriptions
  //     );
  //   }
  //
  //   return {
  //     filteringSettings,
  //     _filteringSettingSubscriptions,
  //   };
  // }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates material characteristics needed for correct visualization.
   * Called each frame.
   *
   * @param {PointCloud}            pointCloud          reference to the octree data structure
   * @param {OctreeRenderingNode[]} visibleNodes        list of nodes that shall be rendered in the current frame
   * @param {Camera}                camera              three.js camera
   * @param {WebGLRenderer}         renderer            three.js renderer
   */
  updateMaterial (pointCloud, visibleNodes, camera, renderer)
  {
    this.tryUpdateVisibilityTexture (pointCloud, visibleNodes);

    this.tryUpdateShaderSource ();
  }

  /**
   * Tries to update the visibility texture based on the nodes that shall be
   * visible in the current frame. The texture is updated only when adaptive
   * point size is chosen (or when we want to see tree depth - only used in
   * development), otherwise the texture isn't needed.
   *
   * @param {PointCloud}            pointCloud        reference to the octree data structure
   * @param {OctreeRenderingNode[]} visibleNodes      list of nodes that shall be rendered in the current frame
   */
  tryUpdateVisibilityTexture (pointCloud, visibleNodes)
  {
    if (this.materialSettings.pointSizeType === Enums.MaterialSettings.pointSizeType.ADAPTIVE
      || this.materialSettings.pointColorType === Enums.MaterialSettings.pointColorType.TREE_DEPTH)
    {

      pointCloud.updateVisibilityTexture (this, visibleNodes);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // SHADER RECOMPILATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets the flag which tells us to recompile the shader in the
   * next .update() method call.
   *
   * @param {boolean} [forceUpdate]   if TRUE, the shader will be recompiled right away
   */
  flagUpdateShaderSource (forceUpdate)
  {
    this.shouldUpdateShaderSource = true;

    if (forceUpdate)
    {
      this.tryUpdateShaderSource ();
    }
  }

  /**
   * Recompiles shaders used by the material if the flag was set.
   *
   */
  tryUpdateShaderSource ()
  {
    if (!this.shouldUpdateShaderSource)
    {
      return;
    }

    console.log ("updating shader source");

    this.shouldUpdateShaderSource = false;

    this._masterCamera.flagVisualViewChange ();

    ///////////////////////////////////////////////////////
    // UPDATE SHADER DEFINES
    ///////////////////////////////////////////////////////

    // TODO refactor updateIntensityRangeInFilteringSettings

    this.defines = this.getShaderDefines (
      [
        // list all subscriptions which may generate shader defines
        this._materialSettingsSubscriptions,
        this._filteringSettingSubscriptions,
      ]);

    ///////////////////////////////////////////////////////
    // UPDATE (THREE.JS) MATERIAL PROPERTIES
    ///////////////////////////////////////////////////////

    // if splat point shape is used, we need to use a specific
    // blending settings (but only if it's not a depth material)
    if ((!this.isDepthMaterial()) &&
        (this.materialSettings.pointShape === Enums.MaterialSettings.pointShape.SPLAT))
    {
      this.setAdditiveBlendingSettings();
    }
    // otherwise, use either settings for non-transparent or partly transparent
    // materials (based on the current .opacity value)
    else
    {
      this.setNoBlendingSettings();
    }

    ///////////////////////////////////////////////////////

    this.needsUpdate = true;
  }

  /**
   * Creates a dictionary of defines and their values for the shaders
   * of the material. This is necessary, we plug the resulting object
   * to the Three.js.
   *
   * @param   {SubscriptionDefinitions[]}   subscriptionDefinitionsList     array that contains all SubscriptionDefinitions objects used for subscription by the material
   * @returns {Object.<string,*>}                                           dictionary specifying defines and their values for shader program of the material
   */
  getShaderDefines (subscriptionDefinitionsList)
  {
    //////////////////////////////////////////////////
    // GATHERING DEFINES FROM SUBSCRIPTION DEFINITIONS
    //////////////////////////////////////////////////

    /**
     * Array with defines, without the "#define" keyword.
     *
     * Example:
     *
     * ["fixed_point_size", "size_threshold 4.16"]
     *
     * @type {string[]}
     */
    const defines = [];

    /**
     * Gathers shader defines from passed subscription definitions object.
     * Recursive, supports also namespaces, i.e. the subscriptionDefinitions
     * doesn't necessarily need to be SubscriptionDefinitions, but it can be
     * also an object which holds SubscriptionDefinitions, e.g.:
     *
     * // not a SubscriptionDefinitions type, but it will still work if
     * // we pass it into the function
     * filteringSettings =
     * {
     *   // SubscriptionDefinitions type
     *   colorFiltering:
     *   {
     *     // SubscriptionDefinition type
     *     weight: {...}
     *
     *     // SubscriptionDefinition type
     *     interpolate: {...}
     *   }
     * }
     *
     * @param   {SubscriptionDefinitions|Object}  subscriptionDefinitions
     * @param   {string[]}                        defines                   input/output array with gathered GLSL macro defines
     * @returns {string[]}                        (returns .defines)
     */
    function getDefines (subscriptionDefinitions, defines = [])
    {
      for (let subscriptionDefinition of Object.values(subscriptionDefinitions))
      {
        // it's a subscription definition, extract shader value
        // from observed property
        if (subscriptionDefinition.observedPropertyDefinition)
        {
          // Instead of creating view on shader values for subscribed properties
          // in constructor, we look into subscription settings where we can get
          // hold of reference to observed property and through it reference
          // to .values where shader value is stored
          // Then we filter out undefined values and values that aren't strings, and
          // voila, we have our defines!
          const shaderValue = subscriptionDefinition.observedPropertyDefinition.values[ValueVariantTypes.SHADER];

          if ((typeof shaderValue !== "undefined") && (shaderValue.constructor === String))
          {
            defines.push (shaderValue);
          }
        }
        // it's not a subscription definition - it's probably just a namespace,
        // go deeper
        else
        {
          getDefines (subscriptionDefinition, defines);
        }
      }

      return defines;
    }

    // gather defines from all passed subscription definitions
    subscriptionDefinitionsList.forEach (definitions => getDefines (definitions, defines));

    ////////////////////////////////////////////////
    // SPLIT MULTI-LINE DEFINES
    ////////////////////////////////////////////////

    // It can happen that define pulled from some setting is multiline.
    // In that case, we have to detect it and split it into multiple defines.

    for (let i = 0; i < defines.length; i++)
    {
      const defineValue = defines[i];

      if (defineValue.includes ("\n"))
      {
        // delete the element with multiline defines,
        // split it into individual one-line defines and insert them instead
        defines.splice (i, 1, ...defineValue.split("\n"));
      }
    }

    ////////////////////////////////////////////////
    // KILL EMPTY DEFINES, TRANSFORM INTO OBJECT
    ////////////////////////////////////////////////

    // Some defines may resolve to an empty string - meaning they shouldn't be
    // included, so we delete those.
    // Also we need to transform our array of defines into an object, since
    // Three.js actually expects dictionary object where keys are define names
    // and values are define values, like this:
    //
    // definesForThreeExample =
    //   {
    //     size_threshold: 4.16,
    //     transparency: true,
    //   };
    //
    // As you know, we got defines as strings, i.e. a define name and its
    // value are not separated. That isn't a problem though, because
    // the Three.js generates defines from such dictionary simply by
    // concatenating the key and value, i.e. it will do something
    // like `#define ${key} ${value}` for each record.
    // It's not necessary for us to separate define name and value from
    // our define strings! Knowing how the Three.js generates defines, we just
    // save each of our define as a key into the dictionary, with an
    // empty value, and we're done.

    const definesForThree = {};

    defines.filter (define => define.length !== 0)
           .forEach (define =>
           {
             definesForThree[define] = "";
           });

    ////////////////////////////////////////////////

    return definesForThree;
  }

  //////////////////////////////////////////////////////////////////////////////
  // BLENDING SETTINGS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets additive blending for the material.
   * This setting is used for splat point shape.
   */
  setAdditiveBlendingSettings()
  {
    this.setValues (PointCloudMaterial.blendingAndDepthSettings.splatsBlending);

    this.needsUpdate = true;
  }

  /**
   * Sets no blending for the material. However, based on the current .opacity
   * value, settings for transparent or partly-transparent are used. Used for
   * all situations except for splat point shape.
   */
  setNoBlendingSettings()
  {
    if (this.materialSettings.opacity === 1.0)
    {
      this.setValues (PointCloudMaterial.blendingAndDepthSettings.normalNonTransparent);
    }
    // semi-transparency
    else
    {
      this.setValues (PointCloudMaterial.blendingAndDepthSettings.normalWithTransparency);
    }

    this.needsUpdate = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // CLIPPING BOXES UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates uniforms that handle clip boxes.
   *
   * @param {?Matrix4[]} clipBoxes   matrices that define clipping boxes (limit boxes); can pass empty array or nothing at all
   */
  updateClipBoxes (clipBoxes)
  {
    const cntClipBoxesNew = clipBoxes ? clipBoxes.length : 0;
    const cntClipBoxesOld = this.uniforms.clipBoxCount.value;

    this.uniforms.clipBoxCount.value = cntClipBoxesNew;

    ////////////////////////////////////////
    // UPDATE CLIPBOXES DATA
    ////////////////////////////////////////

    // update clipboxes only if there actually are some clipboxes
    if (cntClipBoxesNew !== 0)
    {
      // if the number of clip boxes has changed, we need to allocate a new array
      // (when the number is same, we can reuse the old array)
      if (cntClipBoxesNew !== cntClipBoxesOld)
      {
        // (one 4D matrix has 16 elements)
        this.uniforms.clipBoxes.value = new Float32Array (cntClipBoxesNew * 16);
      }

      // update clip boxes
      for (let i = 0; i < cntClipBoxesNew; i++)
      {
        const clipBox = clipBoxes[i];

        this.uniforms.clipBoxes.value.set (clipBox.elements, 16 * i);
      }
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////
  
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Settings which are set on the point cloud material, based on the value of
 * the current material opacity and the fact whether the rendering with weighted
 * splats is on or not.
 */
PointCloudMaterial.blendingAndDepthSettings =
  {
    normalNonTransparent:
      {
        blending: NoBlending,

        transparent: false,
        depthTest: true,
        depthWrite: true,
      },

    normalWithTransparency:
      {
        blending: AdditiveBlending,

        transparent: true,
        depthTest: false,
        depthWrite: true,
      },

    splatsBlending:
      {
        blending: AdditiveBlending,

        transparent: true,
        depthTest: true,
        depthWrite: false,
      },
  };

PointCloudMaterial.Palettes =
  {
    /**
     * Defines RGBA colors (as 4D vector) that will be used for visualization of
     * specified classification (number) values.
     *
     * The numbers should be in the 0 to 255 range, since classification (in LAS/LAZ)
     * is UINT8 type. In practice, colors are defined only for a few values, not for
     * all in the 0-255 range.
     *
     * Additionally, each palette contains .defaultColor property which is used
     * when a point has classification number for which is not any color specified
     * in the palette.
     *
     * @typedef {Object.<number, Vector4>} ClassificationPalette
     */

    /**
     * @enum {ClassificationPalette}
     */
    Classification:
      {
        DEFAULT_CLASSIFICATION:
          {
            // TODO convert to MiscUtils.ColorRGBA

            // note: we could have just defined the colors as Vector4 without the
            //       use of the spread operator (...) magic:
            //
            //       new Color (0.5, 0.5, 0.5, 1)
            //
            //       .. but then we wouldn't be
            //       able to take advantage of the clever constructor of Color
            //       (we can e.g. pass "orange" and it will produce correct numbers...
            //        we're not using it now though)
            0: 			new Vector4 (...[...new Color(0.5 , 0.5 , 0.5 ).toArray(), 1]),
            1: 			new Vector4 (...[...new Color(0.5 , 0.5 , 0.5 ).toArray(), 1]),
            2: 			new Vector4 (...[...new Color(0.63, 0.32, 0.18).toArray(), 1]),
            3: 			new Vector4 (...[...new Color(0.0 , 1.0 , 0.0 ).toArray(), 1]),
            4: 			new Vector4 (...[...new Color(0.0 , 0.8 , 0.0 ).toArray(), 1]),
            5: 			new Vector4 (...[...new Color(0.0 , 0.6 , 0.0 ).toArray(), 1]),
            6: 			new Vector4 (...[...new Color(1.0 , 0.66, 0.0 ).toArray(), 1]),
            7:			new Vector4 (...[...new Color(1.0 , 0.0 , 1.0 ).toArray(), 1]),
            8: 			new Vector4 (...[...new Color(1.0 , 0.0 , 0.0 ).toArray(), 1]),
            9: 			new Vector4 (...[...new Color(0.0 , 0.0 , 1.0 ).toArray(), 1]),
            12:			new Vector4 (...[...new Color(1.0 , 1.0 , 0.0 ).toArray(), 1]),
            defaultColor: new Vector4 (...[...new Color(0.3 , 0.6 , 0.6 ).toArray(), 1]),
          },
      },

    /**
     * Defines a stop in the gradient. It's a 2-element array where:
     * [0] = offset where the stop starts (number between 0 to 1)
     * [1] = color of the stop (Color)
     *
     * See the following link for why we have chosen this format:
     * @link https://developer.mozilla.org/en-US/docs/Web/API/CanvasGradient/addColorStop
     *
     * @typedef {*} GradientStop
     */

    /**
     * Defines how a gradient should look by listing its stops.
     *
     * @typedef {GradientStop[]} GradientPalette
     */

    /**
     * @enum {GradientPalette}
     */
    Gradient:
      {
        RAINBOW:
          [
            [0.0, new Color (0.278, 0, 0.714)],
            [1/6, new Color (0, 0, 1)],
            [2/6, new Color (0, 1, 1)],
            [3/6, new Color (0, 1, 0)],
            [4/6, new Color (1, 1, 0)],
            [5/6, new Color (1, 0.64, 0)],
            [1.0, new Color (1, 0, 0)],
          ],

        // From chroma spectral http://gka.github.io/chroma.js/
        SPECTRAL:
          [
            [0.0, new Color (0.3686, 0.3098, 0.6353)],
            [0.1, new Color (0.1961, 0.5333, 0.7412)],
            [0.2, new Color (0.4000, 0.7608, 0.6471)],
            [0.3, new Color (0.6706, 0.8667, 0.6431)],
            [0.4, new Color (0.9020, 0.9608, 0.5961)],
            [0.5, new Color (1.0000, 1.0000, 0.7490)],
            [0.6, new Color (0.9961, 0.8784, 0.5451)],
            [0.7, new Color (0.9922, 0.6824, 0.3804)],
            [0.8, new Color (0.9569, 0.4275, 0.2627)],
            [0.9, new Color (0.8353, 0.2431, 0.3098)],
            [1.0, new Color (0.6196, 0.0039, 0.2588)],
          ],

        PLASMA:
          [
            [0.0, new Color (0.241, 0.015, 0.610)],
            [0.1, new Color (0.387, 0.001, 0.654)],
            [0.2, new Color (0.524, 0.025, 0.653)],
            [0.3, new Color (0.651, 0.125, 0.596)],
            [0.4, new Color (0.752, 0.227, 0.513)],
            [0.5, new Color (0.837, 0.329, 0.431)],
            [0.6, new Color (0.907, 0.435, 0.353)],
            [0.7, new Color (0.963, 0.554, 0.272)],
            [0.8, new Color (0.992, 0.681, 0.195)],
            [0.9, new Color (0.987, 0.822, 0.144)],
            [1.0, new Color (0.940, 0.975, 0.131)],
          ],

        YELLOW_GREEN:
          [
            [0.0, new Color (0.1647, 0.2824, 0.3451)],
            [0.1, new Color (0.1338, 0.3555, 0.4227)],
            [0.2, new Color (0.0610, 0.4319, 0.4864)],
            [0.3, new Color (0.0000, 0.5099, 0.5319)],
            [0.4, new Color (0.0000, 0.5881, 0.5569)],
            [0.5, new Color (0.1370, 0.6650, 0.5614)],
            [0.6, new Color (0.2906, 0.7395, 0.5477)],
            [0.7, new Color (0.4453, 0.8099, 0.5201)],
            [0.8, new Color (0.6102, 0.8748, 0.4850)],
            [0.9, new Color (0.7883, 0.9323, 0.4514)],
            [1.0, new Color (0.9804, 0.9804, 0.4314)],
          ],

        VIRIDIS:
          [
            [0.0, new Color (0.267, 0.005, 0.329)],
            [0.1, new Color (0.283, 0.141, 0.458)],
            [0.2, new Color (0.254, 0.265, 0.530)],
            [0.3, new Color (0.207, 0.372, 0.553)],
            [0.4, new Color (0.164, 0.471, 0.558)],
            [0.5, new Color (0.128, 0.567, 0.551)],
            [0.6, new Color (0.135, 0.659, 0.518)],
            [0.7, new Color (0.267, 0.749, 0.441)],
            [0.8, new Color (0.478, 0.821, 0.318)],
            [0.9, new Color (0.741, 0.873, 0.150)],
            [1.0, new Color (0.993, 0.906, 0.144)],
          ],

        INFERNO:
          [
            [0.0, new Color (0.077, 0.042, 0.206)],
            [0.1, new Color (0.225, 0.036, 0.388)],
            [0.2, new Color (0.373, 0.074, 0.432)],
            [0.3, new Color (0.522, 0.128, 0.420)],
            [0.4, new Color (0.665, 0.182, 0.370)],
            [0.5, new Color (0.797, 0.255, 0.287)],
            [0.6, new Color (0.902, 0.364, 0.184)],
            [0.7, new Color (0.969, 0.516, 0.063)],
            [0.8, new Color (0.988, 0.683, 0.072)],
            [0.9, new Color (0.961, 0.859, 0.298)],
            [1.0, new Color (0.988, 0.998, 0.645)],
          ],

        GRAYSCALE:
          [
            [0, new Color (0, 0, 0)],
            [1, new Color (1, 1, 1)],
          ],
      },
  };

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * List of uniforms that cause view to be visually changed. We need to know
 * that uniform has changed so we can force render (otherwise, when view
 * is static and we changes some uniform value - typically from Display
 * Settings menu in UI - the image would stay the same until we have actually
 * moved the camera! But we want the change to take effect immediately).
 *
 * Note that some uniforms were omitted from this list, because their values
 * depend on variables we already track - that's the case of near, far, fov
 * (already tracked within camera projection matrix tracking in MasterCamera.js),
 * screenWidth and screenHeight (change in screen dimension triggers
 * projection matrix recomputation which will be detected by camera projection
 * matrix tracking), clipBox (tracked by MasterCamera.js).
 *
 * @type {string[]}
 */

/**
 * Makes it so that a specified callback is fired each time a uniform from
 * the list changes its value.
 *
 * @param {Object.<string,Uniform>} uniforms                        object holding uniforms, usually coming from some material instance
 * @param {string[]}                uniformsCausingViewChangeList   list of names of uniforms that will be affected
 * @param {function}                callback
 */
function executeCallbackOnUniformsChange (uniforms, uniformsCausingViewChangeList, callback)
{
  console.assert(Boolean(callback), "no callback passed");

  uniformsCausingViewChangeList.map (uniformName =>
  {
    uniforms[uniformName] = new Proxy (uniforms[uniformName],
      {
        set (target, key, val)
        {
          if (key === "value")
          {
            const uVal = uniforms[uniformName].value;

            // if the value is an object, we consider it always as changed
            // (this isn't correct, but somehow when the .value is an object,
            // it already contains new value, so we cannot even do deep equal
            // check)
            const valueChanged = (uVal instanceof Object) || (uVal !== val);

            if (valueChanged)
            {
              callback();
            }
          }

          return Reflect.set (...arguments);
        },
      });
  });
}

export {PointCloudMaterial, executeCallbackOnUniformsChange};
