import {
  Vector2,
  Vector3,
  Vector4,
  Matrix3,
  Matrix4,
} from "three";
import {Enums} from "../enums/Enums";
import {EnumInfos, ValueVariantTypes} from "../enums/EnumInfos";
import {StoreObservationUtils} from "./StoreObservation";

////////////////////////////////////////////////////////////////////////////////

/**
 * Template for store that is used for sharing settings across the application.
 */
class SettingsStoreTemplate
{
  /**
   * @returns {StoreDefinitionTemplate}
   */
  constructor ()
  {
    ///////////////////////////////

    // definition of store, i.e. how properties will be transformed
    const storeDefinition =
      {
        generalSettings:
          {
            ////////////////////////////////////////////////

            glyphScaleMode:
              {
                info:
                  {
                    defaultValue: Enums.Glyph.GlyphScaleModes.ADAPT_TO_CAMERA_DISTANCE,
                  },

                transformations: Enums.Glyph.GlyphScaleModes,
              },

            /////////////////////////////////////

            showHelpBar:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },

            showStatusIndicator:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },
          },

        measurementsSettings:
          {
            //////////////////////////////////////////
            // GENERAL
            //////////////////////////////////////////

            // [not implemented]
            // meters vs feets
            measurementsSystem:
              {
                info:
                  {
                    defaultValue: Enums.MeasurementSystem.METRIC,
                  },

                transformations: Enums.MeasurementSystem,
              },

            // [not implemented]
            // [not linked]
            // decimal places (e.g. 7.46 for 2 decimal places)
            measurementsDecimalPlaces:
              {
                info:
                  {
                    defaultValue: 2,
                  },

                transformations: Number,
              },

            // [not implemented]
            // [not linked]
            // decimal vs hours' minutes"" shit
            measurementsAngleUnits:
              {
                info:
                  {
                    defaultValue: Enums.AngleMeasurementsUnits.DEGREE_DECIMAL,
                  },

                transformations: Enums.AngleMeasurementsUnits,
              },

            // [not implemented]
            // cross sprite VS sphere?
            measurementsNodeSymbolType:
              {
                info:
                  {
                    defaultValue: Enums.MeasurementsNodeSymbolTypes.CROSS_SPRITE,
                  },

                transformations: Enums.MeasurementsNodeSymbolTypes,
              },

            // [not implemented]
            // always on top VS "part of pointcloud"
            measurementsDisplayMode:
              {
                info:
                  {
                    defaultValue: Enums.MeasurementsDisplayModes.ALWAYS_ON_TOP,
                  },

                transformations: Enums.MeasurementsDisplayModes,
              },

            //////////////////////////////////////////
            // ADVANCED
            //////////////////////////////////////////

            /////////////////////
            // DISTANCE
            /////////////////////

            // [not implemented]
            measurementsDistanceUnits:
              {
                info:
                  {
                    defaultValue: Enums.MeasurementsUnits.METER,
                  },

                transformations: Enums.MeasurementsUnits,
              },

            /////////////////////
            // AREA
            /////////////////////

            // [not implemented]
            measurementsAreaUnits:
              {
                info:
                  {
                    defaultValue: Enums.MeasurementsUnits.METER,
                  },

                transformations: Enums.MeasurementsUnits,
              },

            // [not implemented]
            // whether we shall display wireframe structure, i.e. triangles in the triangulated area shape
            measurementsAreaShowStructure:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },

            // [not implemented]
            // with what color we shall fill the (triangulated) area
            // TODO use appropriate data type
            // (note: for no color, we'll use any color with alpha set to 0)
            measurementsAreaColor:
              {
                info:
                  {
                    defaultValue: new Vector4 (1.0, 0.0, 0.0, 1.0),
                  },

                transformations: Vector4,
              },

            /////////////////////
            // VOLUME
            /////////////////////

            // [not implemented]
            measurementsVolumeUnits:
              {
                info:
                  {
                    defaultValue: Enums.MeasurementsUnits.METER,
                  },

                transformations: Enums.MeasurementsUnits,
              },

            // [not implemented]
            measurementsVolumeShowStructure:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },

            // [not implemented]
            // TODO use appropriate data type
            measurementsVolumeColor:
              {
                info:
                  {
                    defaultValue: new Vector4 (1.0, 0.0, 0.0, 1.0),
                  },

                transformations: Vector4,
              },
          },

        cameraSettings:
          {
            //////////////////////////////////////////
            // GENERAL
            //////////////////////////////////////////

            // [not implemented]
            cameraType:
              {
                info:
                  {
                    defaultValue: Enums.CameraTypes.PERSPECTIVE_CAMERA,
                  },

                transformations: Enums.CameraTypes,
              },

            cameraFovPerspective:
              {
                info:
                  {
                    defaultValue: 75,
                  },

                transformations: Number,
              },

            // [not implemented]
            cameraZoomOrtho:
              {
                info:
                  {
                    defaultValue: 1.0,
                  },

                transformations: Number,
              },

            //////////////////////////////////////////
            // INFO
            //////////////////////////////////////////

            // TODO but watch out, it actually "doesn't have" effect, since we focus on point cloud immediately
            // TODO this will be in settings, but won't be displayed?
            cameraPosition:
              {
                info:
                  {
                    defaultValue: new Vector3 (2,2,2),
                  },

                transformations: Vector3,
              },

            // Note: doesn't have effect on Orbit Navigation, since that navigation
            // always looks at the target, and the target is at the center, so
            // the rotation depends on the camera position and target position
            // [LINKED]
            // TODO but watch out, it actually "doesn't have" effect, since we focus on point cloud immediately
            // TODO this will be in settings, but won't be displayed?
            cameraRotation:
              {
                info:
                  {
                    defaultValue: new Vector3 (0,0,0),
                  },

                transformations: Vector3,
              },

            // TODO but watch out, it actually "doesn't have" effect, since we focus on point cloud immediately
            cameraTarget:
              {
                info:
                  {
                    defaultValue: new Vector3 (0,0,0),
                  },

                transformations: Vector3,
              },

            // [not implemented]
            cameraWarnAboutTargetNear:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },

            //////////////////////////////////////////
            // ADVANCED
            //////////////////////////////////////////

            cameraNear:
              {
                info:
                  {
                    defaultValue: 0.1,
                  },

                transformations: Number,
              },

            cameraFar:
              {
                info:
                  {
                    defaultValue: 1000000,
                  },

                transformations: Number,
              },

            isFlipYZ:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },

            // TODO to decide
            // (but doesn't this also depends on width/height ratio :( ?)
            // left: null,
            // top: null,
            // right: null,
            // bottom: null,
          },

        limitboxSettings:
          {
            //////////////////////////////////////////
            // GENERAL
            //////////////////////////////////////////

            // TODO bug: when limitbox has active = false but visible = true, it's visible

            // [not linked]
            limitboxActive:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations: Boolean,
              },

            limitboxVisible:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations: Boolean,
              },

            // TODO hack, we'll use this dummy property so we can fire
            //      change callbacks in app on property change
            limitboxActionReset:
              {
                info:
                  {
                    defaultValue: true,
                    preventSerialization: true,
                  },

                transformations: Boolean,
              },

            // actually set in material settings
            // // [not linked]
            // // TODO watch out, this shall be linked to material settings!!!
            // // TODO assign correct enum val, init enum in serializer
            // limitboxClipType: null,

            //////////////////////////////////////////
            // ADVANCED
            //////////////////////////////////////////

            // TODO set some sensible values

            // [not linked]
            limitboxPosition:
              {
                info:
                  {
                    defaultValue: new Vector3(0,0,0),
                  },

                transformations: Vector3,
              },

            // TODO do these even make sense? Kill them?

            // [not linked]
            limitboxWidth:
              {
                info:
                  {
                    defaultValue: 20,
                  },

                transformations: Number,
              },

            // [not linked]
            limitboxHeight:
              {
                info:
                  {
                    defaultValue: 10,
                  },

                transformations: Number,
              },

            // [not linked]
            limitboxDepth:
              {
                info:
                  {
                    defaultValue: 5,
                  },

                transformations: Number,
              },
          },

        navigationSettings:
        {
          navigationType:
            {
              info:
                {
                  defaultValue: Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION,
                },

              transformations: Enums.NavigationSettings.navigationType,
            },

          // TODO probably would be better to save settings under their serialized names, but it's cumbersome, so for now do it like this
          orbitNav:
            {
              panSpeedMouse:
                {
                  info:
                    {
                      defaultValue: 1.0,
                    },

                  transformations: Number,
                },

              panSpeedKeyboard:
                {
                  info:
                    {
                      defaultValue: 2.61,
                    },

                  transformations: Number,
                },

              rotationSpeed:
                {
                  info:
                    {
                      defaultValue: 1.0,
                    },

                  transformations: Number,
                },

              dollySpeed:
                {
                  info:
                    {
                      defaultValue: 0.95,
                    },

                  transformations: Number,
                },
            },

          flyNav:
            {
              panSpeedMouse:
                {
                  info:
                    {
                      defaultValue: 1.0,
                    },

                  transformations: Number,
                },

              panSpeedKeyboard:
                {
                  info:
                    {
                      // very slow
                      defaultValue: 0.1,
                    },

                  transformations: Number,
                },

              rotationSpeed:
                {
                  info:
                    {
                      defaultValue: 1.0,
                    },

                  transformations: Number,
                },

              // (no dollying in fly navigation)
            },

          dragNav:
            {
              // (no mouse pan speed in drag navigation)

              panSpeedKeyboard:
                {
                  info:
                    {
                      defaultValue: 2.61,
                    },

                  transformations: Number,
                },

              rotationSpeed:
                {
                  info:
                    {
                      defaultValue: 1.0,
                    },

                  transformations: Number,
                },

              dollySpeed:
                {
                  info:
                    {
                      defaultValue: 0.1,
                    },

                  transformations: Number,
                },
            },
        },


        displaySettings:
          {
            //////////////////////////////////////////
            // GENERAL
            //////////////////////////////////////////

            renderWindowWidth:
              {
                info:
                  {
                    defaultValue: 1024,

                    preventSerialization: true,
                  },

                transformations: Number,
              },

            renderWindowHeight:
              {
                info:
                  {
                    defaultValue: 768,

                    preventSerialization: true,
                  },

                transformations: Number,
              },

            displayQuality:
              {
                info:
                  {
                    // watch out, if not set to custom quality, then values
                    // of properties defined in template won't be "respected",
                    // and will be overwritten with that quality preset values
                    // instead

                    defaultValue: Enums.DisplayQualityPresets.HIGH_QUALITY,
                    //defaultValue: Enums.DisplayQualityPresets.CUSTOM_QUALITY,
                  },

                transformations: Enums.DisplayQualityPresets,
              },

            displayResolutionCoeff:
              {
                info:
                  {
                    // both values should be same if we want no distortion..
                    defaultValue: new Vector2(1,1),
                  },

                transformations: Vector2,
              },

            // edl properties are actually stored in material settings
            // // [not linked]
            // displayShadingEdl: false,
            // // [not linked]
            // displayShadingEdlStrength: 1.0,
            // // [not linked]
            // displayShadingEdlThickness: 1.0,

            // color of the background (currently always black or near-black);
            displayBackgroundColor:
              {
                info:
                  {
                    defaultValue: [0.039, 0.039, 0.039, 1.0],
                  },

                transformations: Array,
              },

            //////////////////////////////////////////
            // ADVANCED
            //////////////////////////////////////////

            /////////////////////
            // QUALITY
            /////////////////////

            // max number of points which are rendered on the screen at once;
            // affects performance, higher = less performance (and better
            // quality), lower = more performance (and worse quality)
            displayMaxVisiblePoints:
              {
                info:
                  {
                    defaultValue: 3000000,
                  },

                transformations: Number,
              },

            // point shape stored in material settings

            // point size type stored in material settings

            // if the radius of node's bounding sphere projected on screen is
            // less, the node won't be displayed (this removes from
            // rendering such nodes that are not that important for
            // the final image feeling); affects performance,
            // higher = more performance (since more nodes are rejected),
            // lower = less performance (more nodes are displayed,
            // but quality is better);
            // this influences mainly the moment where an area of the point
            // cloud becomes "high-res"
            displayMinNodePixelSize:
              {
                info:
                  {
                    defaultValue: 100,
                  },

                transformations: Number,
              },
          },

        devSettings:
          {
            devShowOctree:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations: Boolean,
              },

            devShowStats:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations: Boolean,
              },

            devCoordinatesFormat:
              {
                info:
                  {
                    defaultValue: Enums.CoordinatesFormats.REAL_COORDINATES,
                  },

                transformations: Enums.CoordinatesFormats,
              },

            // if TRUE, then visible nodes will not be recomputed each frame,
            // but will stay as they're now
            devLockVisibleNodes:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations: Boolean,
              },
          },


        materialSettings:
          {
            pointShape:
              {
                info:
                  {
                    defaultValue: Enums.MaterialSettings.pointShape.PARABOLOID,
                    //defaultValue: Enums.MaterialSettings.pointShape.SQUARE,
                  },

                transformations: Enums.MaterialSettings.pointShape,
              },

            pointSizeType:
              {
                info:
                  {
                    defaultValue: Enums.MaterialSettings.pointSizeType.ADAPTIVE,
                  },

                transformations: Enums.MaterialSettings.pointSizeType,
              },

            // [not implemented - will we even do that?]
            useLogarithmicDepthBuffer:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations:
                  {
                    dataType: Boolean,

                    transformations:
                      {
                        [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerIncludeDefineOnlyIfTrue ("use_logarithmic_depth_buffer"),
                      },
                  },
              },

            minSize:
              {
                info:
                  {
                    defaultValue: 1.0,
                  },

                transformations: Number,
              },

            maxSize:
              {
                info:
                  {
                    defaultValue: 50.0,
                  },

                transformations: Number,
              },

            pointSize:
              {
                info:
                  {
                    defaultValue: 1.0,
                  },

                transformations: Number,
              },

            // TODO but looks weird! However, original potree app does it same. So decide what to do with this, maybe hide for now...
            opacity:
              {
                info:
                  {
                    defaultValue: 1.0,
                  },

                transformations: Number,
              },

            pointColorType:
              {
                info:
                  {
                    // TODO watch out! For production, it should be always COMPOSITE!
                    //defaultValue: Enums.MaterialSettings.pointColorType.RGB,
                    defaultValue: Enums.MaterialSettings.pointColorType.COMPOSITE,
                    //defaultValue: Enums.MaterialSettings.pointColorType.SINGLE_COLOR,
                  },

                transformations: Enums.MaterialSettings.pointColorType,
              },

            useSinglePointColor:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations: Boolean,
              },

            singlePointColor:
              {
                info:
                  {
                    // yellow
                    defaultValue: [1.0,1.0,0.0],
                  },

                transformations: Array,
              },

            clipMode:
              {
                info:
                  {
                    defaultValue: Enums.MaterialSettings.clipMode.OUTSIDE,
                  },

                transformations: Enums.MaterialSettings.clipMode,
              },

            useEDL:
              {
                info:
                  {
                    defaultValue: true,
                  },

                transformations:
                  {
                    dataType: Boolean,

                    transformations:
                      {
                        [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerIncludeDefineOnlyIfTrue ("use_edl"),
                      },
                  },
              },

            // 0-3 range seems reasonable; 2 is nice
            edlStrength:
              {
                info:
                  {
                    defaultValue: 1.7,
                  },

                transformations: Number,
              },

            // 1-5 range seems reasonable; 2 is nice
            edlRadius:
              {
                info:
                  {
                    defaultValue: 3,
                  },

                transformations: Number,
              },

            edlNeighborCount:
              {
                info:
                  {
                    defaultValue: 4,
                  },

                transformations:
                  {
                    dataType: Number,

                    transformations:
                      {
                        // Note: It may seem weird that we didn't need to use
                        // generateShaderTransformerForDefineWithValue function when generating
                        // transformations for enums, but it's perfectly ok. The enums have fixed
                        // values, so we know to which exact shader form they transform. But properties
                        // like .pointSize are never enums and they may be present in shaders, so that's
                        // why we need this helper method here in store template definition.
                        [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue ("edlNeighborCount"),
                      },
                  },
              },
          },

        filteringSettings:
          {
            // will be initialized a while later
          },
      };

    /**
     * Template object for filtering settings. Used for generating object of
     * StorePropertiesNamespaceInTemplate type.
     *
     * @typedef {Object.<string,FilteringDefinitionInTemplate>} FilteringSettingsTemplate
     */

    /**
     * Each filtering is associated with some pointColorType (e.g.
     * CLASSIFICATION, INTENSITY, ...), although this association isn't
     * defined in the object. The definition specifies how the color type can
     * be filtered and which string identificator does it use in our shaders.
     *
     * This definition is processed and converted into the object of
     * StorePropertyDefinitionInTemplate type.
     *
     * Example:
     *
     * classificationFiltering:
     * {
     *   filteringType: Enums.FilteringTypes.RANGE_VALUES,
     *   colorTypeShaderName: "classification",
     * },
     *
     * Will be converted into ->
     *
     * classificationFiltering:
     * {
     *   weight:
     *   {
     *     dataType: Number,
     *     transformations:
     *     {
     *       [ValueVariantTypes.SHADER]: (some function),
     *     }
     *   },
     *
     *   inverted:
     *   {
     *     dataType: Boolean,
     *     transformations:
     *     {
     *       [ValueVariantTypes.SHADER]: (some function),
     *     }
     *   },
     *
     *   interpolateVisualizationToFilterRange:
     *   {
     *     dataType: Boolean,
     *     transformations:
     *     {
     *       [ValueVariantTypes.SHADER]: (some function),
     *     }
     *   },
     *
     *   rangeValues:
     *   {
     *     dataType: Array,
     *     transformations:
     *     {
     *       [ValueVariantTypes.SHADER]: (some function),
     *     }
     *   },
     * },
     *
     * @typedef   {Object}        FilteringDefinitionInTemplate
     * @property  {FilteringType} filteringType                   type of filtering used
     * @property  {string}        colorTypeShaderName
     */

    /**
     *
     * @type {FilteringSettingsTemplate}
     */
    const filteringSettings =
    {
      colorFiltering:
        {
          filteringType: Enums.FilteringTypes.NONE,
          colorTypeShaderName: "color",
        },

      depthFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "depth",
        },

      depthClassicFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "depthClassic",
        },

      heightFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "height",
        },

      rgbHeightFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "colorHeight",
        },

      intensityFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "intensity",
        },

      intensityGradientFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "intensityGradient",
        },

      treeDepthFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,
          colorTypeShaderName: "treeDepth",
        },

      pointIndexFiltering:
        {
          filteringType: Enums.FilteringTypes.NONE,
          colorTypeShaderName: "pointIndex",
        },

      classificationFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE_VALUES,
          colorTypeShaderName: "classification",
        },

      returnNumberFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE_VALUES,
          colorTypeShaderName: "returnNumber",
        },

      sourceFiltering:
        {
          filteringType: Enums.FilteringTypes.RANGE,

          // TODO watch out for name
          colorTypeShaderName: "pointSourceId",
        },

      normalFiltering:
        {
          filteringType: Enums.FilteringTypes.NONE,
          colorTypeShaderName: "normal",
        },

      compositeFiltering:
        {
          filteringType: Enums.FilteringTypes.NONE,
          colorTypeShaderName: "composite",
        },
    };

    ////////////////////////////////////////////////////////////////////////////
    // FILTERING SETTINGS PROCESSING
    ////////////////////////////////////////////////////////////////////////////

    // convert filtering settings to format of a store definition template
    Object.assign (
      storeDefinition.filteringSettings,
      this._convertFilteringSettingsTemplateToStoreTemplate (filteringSettings)
    );

    ////////////////////////////////////////////////////////////////////////////

    return storeDefinition;
  }

  /**
   * See FilteringDefinitionInTemplate documentation for example of input
   * and output.
   *
   * Shall be called once in the constructor.
   *
   * @param   {FilteringSettingsTemplate}           filteringSettingsTemplate
   * @returns {StorePropertiesNamespaceInTemplate}
   * @private
   */
  _convertFilteringSettingsTemplateToStoreTemplate (filteringSettingsTemplate)
  {
    // Filtering settings contain a lot of settings objects. They can be
    // generated automatically though, so we take advantage of it. We also need
    // to provide some additional logic because of the way how filtering
    // settings are being passed to the shaders.
    // Well, what this part of code does is that it produces a filtering settings
    // namespace, filled with filtering settings objects, where properties have
    // .transformations defined in the store template definition format.
    // In this case, it's the hybrid between data type and explicit transformation
    // definition (we explicitly define shader transformations).

    //////////////////////////////////////////////////////////////
    // HELPER FUNCTIONS
    //////////////////////////////////////////////////////////////

    // TODO we pass settingName as strings which could cause problems with mangling.
    //      However, since those settings names probably wouldn't be allowed to mangle anyway
    //     (because they appear in store, which is serialized and sent to server,
    //     where we don't want to have mangle names), we leave it that way for now.

    /**
     *
     * Examples of an output:
     *
     * filter_intensity_weight
     * filter_classification_inverted
     * filter_classification_rangeValue0
     *
     * @param   {string}  colorTypeShaderName
     * @param   {string}  settingName
     * @returns {string}
     */
    function generateTransformedKeyForShader (colorTypeShaderName, settingName)
    {
      return (`filter_${colorTypeShaderName}_${settingName}`);
    }

    /**
     * Helper function used when a filtering setting is filtered by specific
     * values (FilteringTypes.RANGE_VALUES). The result of this function is
     * used by .generateRangeValueDefine().
     *
     * Examples of an output:
     *
     * filter_classification_rangeValue
     * filter_returnNumber_rangeValue
     *
     * @param   {string} colorTypeShaderName
     * @returns {string}
     */
    function generateRangeValueDefineBaseKey (colorTypeShaderName)
    {
      return `filter_${colorTypeShaderName}_rangeValue`;
    }

    /**
     * Helper function used when a filtering setting is filtered by specific
     * values (FilteringTypes.RANGE_VALUES).
     *
     * Examples of an output:
     *
     * ... usually something like this:
     *
     * filter_classification_rangeValue0 0
     * filter_classification_rangeValue1 1
     * filter_classification_rangeValue2 2
     * filter_classification_rangeValue3 3
     * filter_classification_rangeValue4 4
     * filter_classification_rangeValue5 5
     * filter_classification_rangeValue6 6
     * filter_classification_rangeValue7 7
     * filter_classification_rangeValue8 8
     * filter_classification_rangeValue9 9
     * filter_classification_rangeValue10 10
     * filter_classification_rangeValue11 11
     * filter_classification_rangeValue12 12
     * filter_classification_rangeValue13 13
     * filter_classification_rangeValue14 14
     * filter_classification_rangeValue15 15
     *
     * ... but also can be more like this:
     *
     * filter_classification_rangeValue0 3
     * filter_classification_rangeValue1 5
     *
     * ---
     * rangeValueIdx:
     * Explanation by example.
     * Suppose we want to filter only by 2 values, e.g. [3,5].
     *
     * This is what will be passed into the generateRangeValueDefine:
     *
     * generateRangeValueDefine ("filter_classification_rangeValue", 0, 3)
     * generateRangeValueDefine ("filter_classification_rangeValue", 1, 5)
     *
     * In other words, it's an index of the specific value in the array of
     * values that we want to filter.
     *
     * @param   {string} rangeValueDefineBaseKey    e.g. "filter_classification_rangeValue"
     * @param   {number} rangeValueIdx              index of the specific value in the array of values that we want to filter
     * @param   {number} rangeValue                 specific value that shall be filtered
     * @returns {string}
     */
    function generateRangeValueDefine (rangeValueDefineBaseKey, rangeValueIdx, rangeValue)
    {
      return `${rangeValueDefineBaseKey}${rangeValueIdx} ${rangeValue}` + "\n";
    }

    /**
     * Generates transformation function for .weight filtering property.
     *
     * @param   {string}                    colorTypeShaderName
     * @returns {ShaderDefineTransformer}
     */
    function generateWeightShaderTransformer (colorTypeShaderName)
    {
      const weightDefineKey = generateTransformedKeyForShader (colorTypeShaderName, "weight");

      return (weightDefineValue) =>
      {
        let defineString = `${weightDefineKey} ${weightDefineValue}`;

        // When weight of an attribute is > 0, we shall include macro define
        // which looks like "filter_intensity" into the shader, so the shader
        // knows that it should filter that attribute.
        // Instead of somehow detecting in the app that weight is > 0, creating
        // another setting and such stuff, we'll instead
        // use a little trick: we'll return multi-line string with
        // define for weight AND the "filter_intensity"-like macro.
        // We can do this, because multi-line define strings are splitted into
        // individual defines in PointCloudMaterial.js by the .getShaderDefines()
        if (weightDefineValue > 0)
        {
          defineString += "\n";
          defineString += `filter_${colorTypeShaderName}`;
        }

        return defineString;
      };
    }

    /**
     *
     * @param   {string}                  colorTypeShaderName
     * @returns {ShaderDefineTransformer}
     */
    function generateRangeValuesShaderTransformer (colorTypeShaderName)
    {
      // (we have defines in shader like intensity_rangeValue0, intensity_rangeValue1, ...)
      // this will create basis like "intensity_rangeValue"
      const rangeValueDefineBaseKey = generateRangeValueDefineBaseKey (colorTypeShaderName);

      return function transformerForRangeValuesShader (rangeValuesArray)
      {
        let rangeValuesMultilineShaderDefine = "";

        for (let i = 0; i < rangeValuesArray.length; i++)
        {
          // e.g. if the value of rangeValuesArray[0] is 23, for the first
          // iteration (i = 0), it would generate something
          // like "intensity_rangeValue0 23"
          rangeValuesMultilineShaderDefine += generateRangeValueDefine (rangeValueDefineBaseKey, i, rangeValuesArray[i]);
        }

        return rangeValuesMultilineShaderDefine;
      };
    }

    //////////////////////////////////////////////////////////////
    // GENERATING FILTERING SETTINGS
    //////////////////////////////////////////////////////////////

    // Now we convert filtering settings template definitions (FilteringDefinitionInTemplate)
    // to the StorePropertyDefinitionInTemplate type.

    for (let [curFilteringSettingsName, curFilteringSettingsTemplate] of Object.entries(filteringSettingsTemplate))
    {
      const colorTypeShaderName = curFilteringSettingsTemplate.colorTypeShaderName;
      const filteringType = curFilteringSettingsTemplate.filteringType;

      // check if the attribute is allowed to be (.filteringType not none) visualized
      if (filteringType === Enums.FilteringTypes.NONE)
      {
        continue;
      }

      ////////////////////////////////////////////////////
      // COMMON FILTERING SETTINGS PROPERTIES
      ////////////////////////////////////////////////////

      // Filtering settings properties present regardless of a filtering type.

      Object.assign (curFilteringSettingsTemplate,
        {
          weight:
            {
              transformations:
                {
                  dataType: Number,

                  transformations:
                    {
                      [ValueVariantTypes.SHADER]: generateWeightShaderTransformer (colorTypeShaderName),
                    },
                },
            },

          inverted:
            {
              transformations:
                {
                  dataType: Boolean,

                  transformations:
                    {
                      [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue (
                        generateTransformedKeyForShader (colorTypeShaderName, "inverted")
                      ),
                    },
                },
            },

          interpolateVisualizationToFilterRange:
            {
              transformations:
                {
                  dataType: Boolean,

                  transformations:
                    {
                      [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue (
                        generateTransformedKeyForShader (colorTypeShaderName, "interpolateVisualizationToFilterRange")
                      ),
                    },
                },
            },
        });

      ////////////////////////////////////////////////////
      // FILTERING-SPECIFIC FILTERING SETTINGS PROPERTIES
      ////////////////////////////////////////////////////

      // Filtering settings properties that depend on a filtering type.

      switch (filteringType)
      {
        case Enums.FilteringTypes.RANGE:
        {
          Object.assign (curFilteringSettingsTemplate,
            {
              rangeMin:
                {
                  transformations:
                    {
                      dataType: Number,

                      transformations:
                        {
                          [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue (
                            generateTransformedKeyForShader (colorTypeShaderName, "rangeMin")
                          ),
                        },
                    },
                },

              rangeMax:
                {
                  transformations:
                    {
                      dataType: Number,

                      transformations:
                        {
                          [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue (
                            generateTransformedKeyForShader (colorTypeShaderName, "rangeMax")
                          ),
                        },
                    },
                },

              rangeMinDataType:
                {
                  transformations:
                    {
                      dataType: Number,

                      transformations:
                        {
                          [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue (
                            generateTransformedKeyForShader (colorTypeShaderName, "rangeMinDataType")
                          ),
                        },
                    },
                },

              rangeMaxDataType:
                {
                  transformations:
                    {
                      dataType: Number,

                      transformations:
                        {
                          [ValueVariantTypes.SHADER]: StoreObservationUtils.generateShaderTransformerForDefineWithValue (
                            generateTransformedKeyForShader (colorTypeShaderName, "rangeMaxDataType")
                          ),
                        },
                    },
                },
            });
        }
          break;

        case Enums.FilteringTypes.RANGE_VALUES:
        {
          Object.assign (curFilteringSettingsTemplate,
            {
              rangeValues:
                {
                  transformations:
                    {
                      dataType: Array,

                      transformations:
                        {
                          [ValueVariantTypes.SHADER]: generateRangeValuesShaderTransformer (colorTypeShaderName),
                        },
                    },
                },
            });
        }
          break;

        default:
        {
          //console.error(`Unknown filtering type '${colorTypeEnumProperties.filteringType}'. Enum properties: `, colorTypeEnumProperties);
          throw new Error ("Unknown filtering type.");
        }
          break;
      }
    }

    ///////////////////////////////////////////////////////
    // ADDING COLOR ATTRIBUTE SETTINGS
    ///////////////////////////////////////////////////////

    // Special handling for color type.

    const colorFilteringSettings = filteringSettingsTemplate.colorFiltering;

    Object.assign (colorFilteringSettings,
      {
        weight:
          {
            transformations:
              {
                dataType: Number,

                transformations:
                  {
                    [ValueVariantTypes.SHADER]: generateWeightShaderTransformer (colorFilteringSettings.colorTypeShaderName),
                  },
              },
          },
      });

    //////////////////////////////////////////////////////////////
    // CLEANUP
    //////////////////////////////////////////////////////////////

    for (let [curFilteringSettingsName, curFilteringSettingsTemplate] of Object.entries(filteringSettingsTemplate))
    {
      // TODO document
      Object.assign (curFilteringSettingsTemplate,
        {
          info:
            {
              colorTypeShaderName: curFilteringSettingsTemplate.colorTypeShaderName,
              filteringType: curFilteringSettingsTemplate.filteringType,
            },
        });

      Object.defineProperties (curFilteringSettingsTemplate,
        {
          info:
            {
              enumerable: false,
            }
        });

      // We don't need this info anymore, and also it would break stuff since
      // it doesn't belong to the StorePropertieDefinitionInTemplate that
      // we're producing
      delete curFilteringSettingsTemplate.colorTypeShaderName;
      delete curFilteringSettingsTemplate.filteringType;

      // the filtering settings are empty -> it means we cannot filter it,
      // throw it out from filtering namespace
      if (Object.keys (curFilteringSettingsTemplate).length === 0)
      {
        delete filteringSettingsTemplate[curFilteringSettingsName];
      }
    }

    //////////////////////////////////////////////////////////////

    // The filtering settings template is now in the format of store definition
    // template.
    const filteringSettingsInStoreTemplateFormat = filteringSettingsTemplate;

    return filteringSettingsInStoreTemplateFormat;
  }
}

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/////////////////////////////////////////////////////////////////
// EXAMPLE OF SHADER DEFINES (FILTERING SETTINGS)
/////////////////////////////////////////////////////////////////

// It can be quite challenging to visualize what actually ends up in the
// shader code as defines from filtering settings transformation functions.
// Here's a snippet from GLSL shader code what may end up in the shader.
// (Note that the "#define" is prepended automatically when our defines are
// passed into shaders, we don't have to generate it, so we don't.)

// TODO no example of interpolateVisualizationToFilterRange define
// TODO explain that if filter_intensity is present, attribute is filtered, otherwise not... or is it like this?

//#define filter_intensity
//#define filter_intensity_weight 0.5
//#define filter_intensity_inverted false
//#define filter_intensity_rangeMin 0
//#define filter_intensity_rangeMax 255

//#define filter_returnNumber_weight 0
//#define filter_returnNumber_inverted false
//#define filter_returnNumber_rangeValue0 0
//#define filter_returnNumber_rangeValue1 1
//#define filter_returnNumber_rangeValue2 2
//#define filter_returnNumber_rangeValue3 3
//#define filter_returnNumber_rangeValue4 4
//#define filter_returnNumber_rangeValue5 5
//#define filter_returnNumber_rangeValue6 6
//#define filter_returnNumber_rangeValue7 7

//#define filter_classification_weight 0
//#define filter_classification_inverted false
//#define filter_classification_rangeValue0 0
//#define filter_classification_rangeValue1 1
//#define filter_classification_rangeValue2 2
//#define filter_classification_rangeValue3 3
//#define filter_classification_rangeValue4 4
//#define filter_classification_rangeValue5 5
//#define filter_classification_rangeValue6 6
//#define filter_classification_rangeValue7 7
//#define filter_classification_rangeValue8 8
//#define filter_classification_rangeValue9 9
//#define filter_classification_rangeValue10 10
//#define filter_classification_rangeValue11 11
//#define filter_classification_rangeValue12 12
//#define filter_classification_rangeValue13 13
//#define filter_classification_rangeValue14 14
//#define filter_classification_rangeValue15 15

//#define filter_pointSourceId_weight 0
//#define filter_pointSourceId_inverted false
//#define filter_pointSourceId_rangeMin 0
//#define filter_pointSourceId_rangeMax 65535

//#define filter_color_weight 1

////////////////////////////////////////////////////////////////////////////////

// [DEV] for testing
// const rawInitialValuesSettings =
//   {
//     materialSettings:
//       {
//         edlNeighborCount: null,
//         pointSize: 1.6,
//         pointShape: Enums.PointShape.SQUARE,
//         boxMatrix: new Vector3(1,2,3),
//       },
//   };

const rawInitialValuesSettingsSerialized =
  {
    materialSettings:
      {
        edlNeighborCount: null,
        pointSize: 1.6,
        pointShape: "square_point_shape",
        boxMatrix: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
      },
  };

/**
 * Settings which define how a material will behave, and mainly how it will
 * look. Heavily affects performance.
 *
 * @typedef   {Object}  MaterialSettings
 *
 * @property  {SettingsEnumValue}   pointSizeType               whether the points will retain same size regardless of the camera or not; FIXED and ATTENUATED are not demanding at all, ADAPTIVE is demanding a lot more, however the point cloud is not usable without it - ADAPTIVE is the only reasonable choice
 * @property  {SettingsEnumValue}   clipMode                    how the points are clipped by the limitbox (i.e. if points outside are clipped, or if points inside are clipped, etc.)
 * @property  {SettingsEnumValue}   pointShape                  what geometric shape will the points have; SQUARE is the least demanding, CIRCLE is little more (but not that much), PARABOLOID "polishes" shapes of displayed points so they look nice together /shall not be used with ATTENUATED point size type (bad performance)/, SPLAT is the best looking and the most expensive
 * @property  {SettingsEnumValue}   pointColorType              how the points will be colored, i.e. the currently active visualization mode (we can display point cloud normally in its colors, but also we can color points based on their intensity, height, classification etc.)
 * @property  {SettingsEnumValue}   useEDL                      whether the EDL (Eye-Dome Lighting) rendering pass is turned on
 * @property  {Number}              edlStrength                 for EDL rendering pass, how much the EDL will affect the entire image (larger = more EDL lines, but also more "rough" look)
 * @property  {SettingsEnumValue}   useLogarithmicDepthBuffer
 * @property  {Number}              pointSize                   base size of a point, affects points in all pointSizeType modes, but the most affected mode is FIXED (obviously..)
 * @property  {Number}              opacity                     number between [0,1] that determines how much opaque will points be, 1 is fully opaque, 0 is fully transparent
 * @property  {Number}              minSize                     minimum allowed size for points (rendering)
 * @property  {Number}              maxSize                     maximum allowed size for points (rendering)
 * @property  {Number}              minIntensity
 * @property  {Number}              maxIntensity
 * @property  {Number}              edlNeighborCount            number of "neighbors" into the EDL rendering pass
 * @property  {Number}              edlRadius                   size of the radius in the EDL rendering pass (how thick the EDL lines will be)
 * @property  {Number}              baseMinIntensity
 * @property  {Number}              baseMaxIntensity
 */

////////////////////////////////////////////////////////////////////////////////

export {SettingsStoreTemplate, rawInitialValuesSettingsSerialized};
