import {Enums} from "./Enums.js";

////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// ENUMS ADDITIONAL INFO
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////
// VARIANT TYPES
////////////////////////////////////////////////////

// TODO this enum typedef doesnt work
/**
 * Variants of values of a property in a store (i.e. variant of value suitable
 * for passing into shaders, variant suitable for serialization, normal variant,
 * etc.).
 *
 * The enum is used mainly in Store and Enum class, for keying values and
 * also transformation callbacks that produce them.
 *
 * @typedef {Object.<string,ValueVariantType>} ValueVariantTypesXXXX_This_typedef_doesntwork
 */

/**
 * @typedef {EnumValue} ValueVariantType
 */

/**
 *
 * @type {ValueVariantTypes}
 */

/**
 * Variants of values of a property in a store (i.e. variant of value suitable
 * for passing into shaders, variant suitable for serialization, normal variant,
 * etc.).
 *
 * The enum is used mainly in Store and Enum class, for keying values and
 * also transformation callbacks that produce them.
 *
 * @type {{NORMAL: number, SHADER: number, SERIALIZATION: number, DESERIALIZATION: number}} ValueVariantTypes
 */
const ValueVariantTypes =
  {
    // equals to the exact value that was assigned to a property, i.e. .rawValue
    NORMAL: 0,

    // variant suitable for passing into shader code
    SHADER: 1,

    // value suitable for persistent storage (e.g. on server)
    SERIALIZATION: 2,

    // never used for keying values, only used for keying transformations
    // that produce NORMAL variant from SERIALIZATION variant
    DESERIALIZATION: 3,
  };


/**
 * Map that holds objects with additional info for enums and their values.
 *
 * Keyed by enum themselves.
 *
 * @typedef {Map.<EnumDefinition,EnumInfo>}   EnumInfos
 */

/**
 * Object with additional info about a (particular) enum.
 *
 * Stored in EnumInfos map.
 *
 * @typedef   {Object}                            EnumInfo
 * @property  {Object.<EnumValue,EnumValueInfo>}  enumValueInfos
 * @property  {EnumDeserializationDictionary}     enumDeserializationDictionary
 *
 */

/**
 * @typedef {Object.<PrimitiveType,EnumValue>}   EnumDeserializationDictionary
 */

/**
 * Object that holds additional info for an enum value, such as transformations
 * to other forms (variants).
 *
 * @typedef   {Object}                    EnumValueInfo
 * @property  {EnumValueTransformations}  transformations
 *
 */

/**
 * Transformation VALUES associated with an enum value (for all variant types).
 *
 * @typedef {Object.<ValueVariantType,EnumValueTransformation>} EnumValueTransformations
 */

/**
 * Unlike StorePropertyTransformation, transformation for an enum value is NOT
 * a function. That's because value of EnumValue is always the same, it's fixed,
 * so there's no reason for it to be a function. However, it's still necessary
 * to specify to what will the enum value transform.
 *
 * Example:
 *
 * enum value of point shape "CIRCLE" will have these transformations:
 * SHADER -> "point_shape_circle"
 * SERIALIZATION -> "point_shape_circle" (same as for shader)
 *
 * @typedef {PrimitiveType}        EnumValueTransformation
 */

////////////////////////////////////////////////////
// DEFINITION OF ADDITIONAL ENUM INFO
////////////////////////////////////////////////////

/**
 *
 * @type {EnumInfos}
 */
const EnumInfos = new Map (
  [
    ////////////////////////////////////////////////////////////////////////////
    // TEST
    ////////////////////////////////////////////////////////////////////////////

    // TODO just testing, but before deleting it, transfer the comment "annotations"

    // [
    //   Enums.PointShape,
    //   // @type {EnumInfo}
    //   {
    //     // @type {EnumValueInfos}
    //     enumValueInfos:
    //       {
    //         // @type {EnumValueInfo}
    //         [Enums.PointShape.CIRCLE]:
    //           {
    //             // @type {EnumValueTransformations}
    //             transformations:
    //               {
    //                 // we don't define NORMAL variant type, it's generated automatically
    //
    //                 // @type {EnumValueTransformation}
    //                 [ValueVariantTypes.SHADER]: "circle_point_shape",
    //
    //                 // @type {EnumValueTransformation}
    //                 [ValueVariantTypes.SERIALIZATION]: "circle_point_shape",
    //
    //                 // we don't define DESERIALIZATION variant type, it's generated automatically
    //               },
    //
    //           },
    //
    //
    //         [Enums.PointShape.SQUARE]:
    //           {
    //             transformations:
    //               {
    //                 [ValueVariantTypes.SHADER]: "square_point_shape",
    //                 [ValueVariantTypes.SERIALIZATION]: "square_point_shape",
    //               },
    //           },
    //       },
    //   }
    // ],

    ////////////////////////////////////////////////////////////////////////////
    // GLYPHS
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.Glyph.GlyphScaleModes,
      {
        enumValueInfos:
          {
            [Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "keep",
                  },
              },

            [Enums.Glyph.GlyphScaleModes.ADAPT_TO_CAMERA_DISTANCE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "adapt",
                  },
              },

            [Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "keep_account",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // GENERAL
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.Axes,
      {
        enumValueInfos:
          {
            [Enums.Axes.X]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "x",
                  },
              },

            [Enums.Axes.Y]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "y",
                  },
              },

            [Enums.Axes.Z]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "z",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // MEASUREMENTS
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.MeasurementSystem,
      {
        enumValueInfos:
          {
            [Enums.MeasurementSystem.METRIC]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "metric",
                  },
              },

            [Enums.MeasurementSystem.IMPERIAL]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "imperial",
                  },
              },
          },
      }
    ],

    [
      Enums.AngleMeasurementsUnits,
      {
        enumValueInfos:
          {
            [Enums.AngleMeasurementsUnits.DEGREE_DECIMAL]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "degree_decimal",
                  },
              },

            [Enums.AngleMeasurementsUnits.DEGREE_MINUTE_SECOND]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "degree_minsec",
                  },
              },

            [Enums.AngleMeasurementsUnits.RADIAN]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "rad",
                  },
              },

            [Enums.AngleMeasurementsUnits.TURN]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "turn",
                  },
              },

            [Enums.AngleMeasurementsUnits.GON]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "gon",
                  },
              },
          },
      }
    ],

    [
      Enums.MeasurementsNodeSymbolTypes,
      {
        enumValueInfos:
          {
            [Enums.MeasurementsNodeSymbolTypes.CROSS_SPRITE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "cross_sprite",
                  },
              },

            [Enums.MeasurementsNodeSymbolTypes.SPHERE_MESH]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "sphere_mesh",
                  },
              },
          },
      }
    ],

    [
      Enums.MeasurementsDisplayModes,
      {
        enumValueInfos:
          {
            [Enums.MeasurementsDisplayModes.ALWAYS_ON_TOP]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "always_on_top",
                  },
              },

            [Enums.MeasurementsDisplayModes.ALONGSIDE_POINTCLOUD]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "alongside_pointcloud",
                  },
              },
          },
      }
    ],

    [
      Enums.MeasurementsUnits,
      {
        enumValueInfos:
          {
            [Enums.MeasurementsUnits.KILOMETER]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "km",
                  },
              },

            [Enums.MeasurementsUnits.METER]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "m",
                  },
              },

            [Enums.MeasurementsUnits.CENTIMETER]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "cm",
                  },
              },

            [Enums.MeasurementsUnits.MILLIMETER]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "mm",
                  },
              },

            [Enums.MeasurementsUnits.FEET]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "ft",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // CAMERA
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.CameraTypes,
      {
        enumValueInfos:
          {
            [Enums.CameraTypes.PERSPECTIVE_CAMERA]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "perspective",
                  },
              },

            [Enums.CameraTypes.ORTHO_CAMERA]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "ortho",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // NAVIGATION SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.NavigationSettings.navigationType,
      {
        enumValueInfos:
          {
            [Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "orbit",
                  },
              },

            [Enums.NavigationSettings.navigationType.FLY_NAVIGATION]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "fly",
                  },
              },

            [Enums.NavigationSettings.navigationType.DRAG_NAVIGATION]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "drag",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // DISPLAY SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.DisplayQualityPresets,
      {
        enumValueInfos:
          {
            [Enums.DisplayQualityPresets.HIDEOUS_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "hideous",
                  },
              },

            [Enums.DisplayQualityPresets.VERY_LOW_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "very_low",
                  },
              },

            [Enums.DisplayQualityPresets.LOW_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "low",
                  },
              },

            [Enums.DisplayQualityPresets.MEDIUM_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "medium",
                  },
              },

            [Enums.DisplayQualityPresets.HIGH_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "high",
                  },
              },

            [Enums.DisplayQualityPresets.VERY_HIGH_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "very_high",
                  },
              },

            [Enums.DisplayQualityPresets.BEAUTIFUL_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "beautiful",
                  },
              },

            [Enums.DisplayQualityPresets.CUSTOM_QUALITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "custom",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // [DEV] SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.CoordinatesFormats,
      {
        enumValueInfos:
          {
            [Enums.CoordinatesFormats.REAL_COORDINATES]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "real_coords",
                  },
              },

            [Enums.CoordinatesFormats.APPLICATION_COORDINATES]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "app_coords",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////
    // MATERIAL SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    [
      Enums.MaterialSettings.pointSizeType,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.pointSizeType.FIXED]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "fixed_point_size",
                    [ValueVariantTypes.SHADER]: "fixed_point_size",
                  },
              },

            [Enums.MaterialSettings.pointSizeType.ADAPTIVE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "adaptive_point_size",
                    [ValueVariantTypes.SHADER]: "adaptive_point_size",
                  },
              },

            [Enums.MaterialSettings.pointSizeType.ATTENUATED]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "attenuated_point_size",
                    [ValueVariantTypes.SHADER]: "attenuated_point_size",
                  },
              },
          },
      }
    ],

    [
      Enums.MaterialSettings.clipMode,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.clipMode.OUTSIDE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "clip_outside",
                    [ValueVariantTypes.SHADER]: "clip_outside",
                  },
              },

            [Enums.MaterialSettings.clipMode.DISABLED]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "clip_disabled",
                    [ValueVariantTypes.SHADER]: "clip_disabled",
                  },
              },

            [Enums.MaterialSettings.clipMode.HIGHLIGHT_INSIDE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "clip_highlight_inside",
                    [ValueVariantTypes.SHADER]: "clip_highlight_inside",
                  },
              },

            [Enums.MaterialSettings.clipMode.INSIDE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "clip_inside",
                    [ValueVariantTypes.SHADER]: "clip_inside",
                  },
              },
          },
      }
    ],

    [
      Enums.MaterialSettings.pointShape,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.pointShape.CIRCLE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "circle_point_shape",
                    [ValueVariantTypes.SHADER]: "circle_point_shape",
                  },
              },

            [Enums.MaterialSettings.pointShape.SQUARE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "square_point_shape",
                    [ValueVariantTypes.SHADER]: "square_point_shape",
                  },
              },

            [Enums.MaterialSettings.pointShape.PARABOLOID]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "paraboloid_point_shape",
                    [ValueVariantTypes.SHADER]: "paraboloid_point_shape",
                  },
              },

            [Enums.MaterialSettings.pointShape.SPLAT]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "splat_point_shape",
                    [ValueVariantTypes.SHADER]: "splat_point_shape",
                  },
              },
          },
      }
    ],

    [
      Enums.MaterialSettings.pointColorType,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.pointColorType.RGB]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_rgb",
                    [ValueVariantTypes.SHADER]: "color_type_rgb",
                  },
              },

            [Enums.MaterialSettings.pointColorType.DEPTH]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_depth",
                    [ValueVariantTypes.SHADER]: "color_type_depth",
                  },
              },

            [Enums.MaterialSettings.pointColorType.DEPTH_CLASSIC]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_depth_classic",
                    [ValueVariantTypes.SHADER]: "color_type_depth_classic",
                  },
              },

            [Enums.MaterialSettings.pointColorType.DEPTH_DUMMY_COLOR]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_depth_dummy_color",
                    [ValueVariantTypes.SHADER]: "color_type_depth_dummy_color",
                  },
              },

            [Enums.MaterialSettings.pointColorType.HEIGHT]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_height",
                    [ValueVariantTypes.SHADER]: "color_type_height",
                  },
              },

            [Enums.MaterialSettings.pointColorType.RGB_HEIGHT]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_color_height",
                    [ValueVariantTypes.SHADER]: "color_type_color_height",
                  },
              },

            [Enums.MaterialSettings.pointColorType.INTENSITY]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_intensity",
                    [ValueVariantTypes.SHADER]: "color_type_intensity",
                  },
              },

            [Enums.MaterialSettings.pointColorType.INTENSITY_GRADIENT]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_intensity_gradient",
                    [ValueVariantTypes.SHADER]: "color_type_intensity_gradient",
                  },
              },

            [Enums.MaterialSettings.pointColorType.TREE_DEPTH]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_tree_depth",
                    [ValueVariantTypes.SHADER]: "color_type_tree_depth",
                  },
              },

            [Enums.MaterialSettings.pointColorType.POINT_INDEX]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_point_index",
                    [ValueVariantTypes.SHADER]: "color_type_point_index",
                  },
              },

            [Enums.MaterialSettings.pointColorType.CLASSIFICATION]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_classification",
                    [ValueVariantTypes.SHADER]: "color_type_classification",
                  },
              },

            [Enums.MaterialSettings.pointColorType.RETURN_NUMBER]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_return_number",
                    [ValueVariantTypes.SHADER]: "color_type_return_number",
                  },
              },

            [Enums.MaterialSettings.pointColorType.SOURCE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_source",
                    [ValueVariantTypes.SHADER]: "color_type_source",
                  },
              },

            [Enums.MaterialSettings.pointColorType.NORMAL]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_normal",
                    [ValueVariantTypes.SHADER]: "color_type_normal",
                  },
              },

            [Enums.MaterialSettings.pointColorType.COMPOSITE]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: "color_type_composite",
                    [ValueVariantTypes.SHADER]: "color_type_composite",
                  },
              },
          },
      }
    ],

    [
      Enums.MaterialSettings.useEDL,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.useEDL.true]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: true,
                    [ValueVariantTypes.SHADER]: "use_edl",
                  },
              },

            [Enums.MaterialSettings.useEDL.false]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: false,
                    [ValueVariantTypes.SHADER]: "",
                  },
              },
          },
      }
    ],

    [
      Enums.MaterialSettings.useLogarithmicDepthBuffer,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.useLogarithmicDepthBuffer.true]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: true,
                    [ValueVariantTypes.SHADER]: "use_logarithmic_depth_buffer",
                  },
              },

            [Enums.MaterialSettings.useLogarithmicDepthBuffer.false]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: false,
                    [ValueVariantTypes.SHADER]: "",
                  },
              },
          },
      }
    ],

    [
      Enums.MaterialSettings.edlNeighborCount,
      {
        enumValueInfos:
          {
            [Enums.MaterialSettings.useLogarithmicDepthBuffer.true]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: true,
                    [ValueVariantTypes.SHADER]: "use_logarithmic_depth_buffer",
                  },
              },

            [Enums.MaterialSettings.useLogarithmicDepthBuffer.false]:
              {
                transformations:
                  {
                    [ValueVariantTypes.SERIALIZATION]: false,
                    [ValueVariantTypes.SHADER]: "",
                  },
              },
          },
      }
    ],

    ////////////////////////////////////////////////////////////////////////////

  ]
);

/////////////////////////////////
// DESERIALIZATION DICTIONARIES
/////////////////////////////////

// Generation of deserialization dictionaries for enums.
for (let [enumDefinition, enumInfo] of EnumInfos.entries())
{
  /**
   * @type {EnumDeserializationDictionary}
   */
  const enumDeserializationDictionary = {};

  const enumValueInfos = enumInfo.enumValueInfos;

  // fill the deserialization dictionary with values
  for (let [enumValue, enumValueInfo] of Object.entries(enumValueInfos))
  {
    const enumValueTransformations = enumValueInfo.transformations;

    // look to which value does the enum value transforms to
    // during serialization
    /**
     * @type {PrimitiveType}
     */
    const enumValueSerializationTransformation = enumValueTransformations[ValueVariantTypes.SERIALIZATION];

    // ... and create an appropriate record which will allow us to transform
    // serialized value to normal (deserialized value)
    enumDeserializationDictionary[enumValueSerializationTransformation] = enumValue;
  }

  // save serialization dictionary of the current enum
  enumInfo.enumDeserializationDictionary = enumDeserializationDictionary;
}

//window.EnumInfos = EnumInfos;

////////////////////////////////////////////////////////////////////////////////

export {EnumInfos, ValueVariantTypes};
