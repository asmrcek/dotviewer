
////////////////////////////////////////////////////////////////////////////////
// ENUMS DEFINITION
////////////////////////////////////////////////////////////////////////////////

/**
 * @typedef {number|string|boolean} PrimitiveType
 */

// Note: Unlike in store templates, we don't expected nested namespaces in
// enums.
/**
 * Keys are names of enums.
 *
 * @typedef {Object.<string,EnumDefinition>} EnumDefinitionsNamespace
 */

/**
 * Definition of an enum.
 * Keys are names of enum values, and are always strings.
 *
 * Example:
 *
 * const Colors =
 * {
   *   RED: 0,
   *   GREEN: 1,
   *   BLUE: 2,
   * }
 * @typedef {Object.<string,EnumValue>} EnumDefinition
 */

/**
 * @typedef {PrimitiveType} EnumValue
 */

/**
 * Definitions of enums appearing in the application.
 *
 * @enum
 */
const Enums =
  {
    // Test
    PointShape:
      {
        CIRCLE: "CIRCLE",
        SQUARE: "SQUARE",
      },

    ////////////////////////////////////////////////////////////////////////////
    // NON-SERIALIZABLE ENUMS
    ////////////////////////////////////////////////////////////////////////////

    // Enums that hold string values, more like constants. Won't ever be
    // serialized.

    NumberDisplay:
      {
        SUP_2: "²",
        SUP_3: "³",
      },

    ////////////////////////////////////////////////////////////////////////////
    // GLYPH
    ////////////////////////////////////////////////////////////////////////////

    Glyph:
      {
        /**
         * Type of scaling correction be used for a glyph.
         *
         * @typedef {EnumDefinition} GlyphScaleModes
         */

        /**
         * @typedef {EnumValue} GlyphScaleMode
         */

        /**
         * @type {GlyphScaleModes}
         */
        GlyphScaleModes:
          {
            KEEP_SAME_SIZE: "keep",
            ADAPT_TO_CAMERA_DISTANCE: "adapt",
            KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION: "keep_account_for_resolution",
          },
      },

    ////////////////////////////////////////////////////////////////////////////
    // GENERAL
    ////////////////////////////////////////////////////////////////////////////

    // /**
    //  * Types of world axes.
    //  *
    //  * @typedef {EnumDefinition} AxesQQQ
    //  */
    //
    // /**
    //  * @typedef {EnumValue} Axis
    //  */
    //
    // /**
    //  * @type {Axes}
    //  */

    Axes:
      {
        X: 0,
        Y: 1,
        Z: 2,
      },

    ////////////////////////////////////////////////////////////////////////////
    // MEASUREMENTS
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Types of measurement systems.
     *
     * @typedef {EnumDefinition} MeasurementSystems
     */

    /**
     * @typedef {EnumValue} MeasurementSystem
     */

    /**
     * @type {MeasurementSystems}
     */
    MeasurementSystem:
      {
        METRIC: 0,
        IMPERIAL: 1,
      },

    /**
     * Types of measurements unit for angle measuring.
     *
     * @typedef {EnumDefinition} AngleMeasurementsUnits
     */

    /**
     * @typedef {EnumValue} AngleMeasurementsUnit
     */

    /**
     * @type {AngleMeasurementsUnits}
     */
    AngleMeasurementsUnits:
      {
        DEGREE_DECIMAL: 0,
        DEGREE_MINUTE_SECOND: 1,
        RADIAN: 2,
        TURN: 3,
        GON: 4,
      },

    /**
     * Possible symbols that can represent measurement nodes (i.e. points in
     * distance graphs, angle graphs, points in point graphs etc.)
     *
     * @typedef {EnumDefinition} MeasurementsNodeSymbolTypes
     */

    /**
     * @typedef {EnumValue} MeasurementsNodeSymbolType
     */

    /**
     * @type {MeasurementsNodeSymbolTypes}
     */
    MeasurementsNodeSymbolTypes:
      {
        CROSS_SPRITE: 0,
        SPHERE_MESH: 1,
      },

    /**
     * Possible rendering modes of measurements objects (graphs etc.).
     *
     * @typedef {EnumDefinition} MeasurementsDisplayModes
     */

    /**
     * @typedef {EnumValue} MeasurementsDisplayMode
     */

    /**
     * @type {MeasurementsDisplayModes}
     */
    MeasurementsDisplayModes:
      {
        ALWAYS_ON_TOP: 0,
        ALONGSIDE_POINTCLOUD: 1,
      },

    /**
     * Types of measuremens units (meters, feets, ...)
     *
     * @typedef {EnumDefinition} MeasurementsUnits
     */

    /**
     * @typedef {EnumValue} MeasurementsUnit
     */

    /**
     * @type {MeasurementsUnits}
     */
    MeasurementsUnits:
      {
        // TODO divide into metric and imperial?

        // TODO change value to numerical value, enums should not hold string representation
        KILOMETER: "km",
        METER: "m",
        CENTIMETER: "cm",
        MILLIMETER: "mm",

        FEET: "ft",

        // TODO add others?
      },

    ////////////////////////////////////////////////////////////////////////////
    // CAMERA
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Types of camera projections.
     *
     * @typedef {EnumDefinition} CameraTypes
     */

    /**
     * @typedef {EnumValue} CameraType
     */

    /**
     * @type {CameraTypes}
     */
    CameraTypes:
      {
        PERSPECTIVE_CAMERA: 0,
        ORTHO_CAMERA: 1,
      },

    ////////////////////////////////////////////////////////////////////////////
    // DISPLAY SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Presets for display quality settings.
     *
     * @typedef {EnumDefinition} DisplayQualityPresets
     */

    /**
     * @typedef {EnumValue} DisplayQualityPreset
     */

    /**
     * @type {DisplayQualityPresets}
     */
    DisplayQualityPresets:
      {
        HIDEOUS_QUALITY: 0,
        VERY_LOW_QUALITY: 1,
        LOW_QUALITY: 2,
        MEDIUM_QUALITY: 3,
        HIGH_QUALITY: 4,
        VERY_HIGH_QUALITY: 5,
        BEAUTIFUL_QUALITY: 6,
        CUSTOM_QUALITY: 7,
      },

    ////////////////////////////////////////////////////////////////////////////
    // FILTERING SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Types of an attribute's filtering.
     *
     * @typedef {EnumDefinition} FilteringTypes
     */

    /**
     * @typedef {EnumValue} FilteringType
     */

    /**
     * @type {FilteringTypes}
     */
    FilteringTypes:
      {
        NONE: 0,
        RANGE: 1,
        RANGE_VALUES: 2,
      },

    ////////////////////////////////////////////////////////////////////////////
    // NAVIGATION SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    // TODO kill the NavigationSettings and just have NavigationTypes?
    NavigationSettings:
      {
        navigationType:
          {
            ORBIT_NAVIGATION: 0,
            FLY_NAVIGATION: 1,
            DRAG_NAVIGATION: 2,
          },
      },

    ////////////////////////////////////////////////////////////////////////////
    // [DEV] SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Possible types of coordinates formats display.
     *
     * @typedef {EnumDefinition} CoordinatesFormats
     */

    /**
     * @typedef {EnumValue} CoordinatesFormat
     */

    /**
     * @type {CoordinatesFormats}
     */
    CoordinatesFormats:
      {
        APPLICATION_COORDINATES: 0,
        REAL_COORDINATES: 1,
      },

    ////////////////////////////////////////////////////////////////////////////
    // MATERIAL SETTINGS
    ////////////////////////////////////////////////////////////////////////////

    // TODO kill this namespace and extract enums inside?
    MaterialSettings:
      {
        // TODO capitalize enums
        // TODO then add typedefs

        pointSizeType:
          {
            // this should be used as enum in equality checks in the code,
            // e.g. (settings.materialSettings.pointSizeType === Enums.MaterialSettings.pointSizeType.FIXED)
            FIXED: "FIXED",
            ADAPTIVE: "ADAPTIVE",
            ATTENUATED: "ATTENUATED",
          },

        clipMode:
          {
            OUTSIDE: "OUTSIDE",
            DISABLED: "DISABLED",
            HIGHLIGHT_INSIDE: "HIGHLIGHT_INSIDE",
            INSIDE: "INSIDE",
          },

        pointShape:
          {
            CIRCLE: "CIRCLE",
            SQUARE: "SQUARE",
            PARABOLOID: "PARABOLOID",
            SPLAT: "SPLAT",
          },

        pointColorType:
          {
            // COLOR FROM ATTRIBUTE
            // TODO rename to color?
            RGB: "RGB",
            CLASSIFICATION: "CLASSIFICATION",
            RETURN_NUMBER: "RETURN_NUMBER",
            SOURCE: "SOURCE",
            INTENSITY: "INTENSITY",

            // TODO create enums for edge of flight line etc.

            // COLOR BY "INFERRING" (COMPUTING)
            INTENSITY_GRADIENT: "INTENSITY_GRADIENT",
            TREE_DEPTH: "TREE_DEPTH",
            POINT_INDEX: "POINT_INDEX",
            NORMAL: "NORMAL",
            RGB_HEIGHT: "RGB_HEIGHT",
            HEIGHT: "HEIGHT",
            DEPTH: "DEPTH",
            DEPTH_CLASSIC: "DEPTH_CLASSIC",
            DEPTH_DUMMY_COLOR: "DEPTH_DUMMY_COLOR",

            COMPOSITE: "COMPOSITE",
          },

        // TODO use some kind of object booleanEnum = {true: true, false: false}, don't repeat it
        useEDL:
          {
            // when enum is boolean, we can compare directly to the boolean:
            // e.g. (settings.materialSettings.useEDL === true)
            true: true,
            false: false,
          },

        useLogarithmicDepthBuffer:
          {
            true: true,
            false: false,
          },
      },

  };

////////////////////////////////////////////////////////////////////////////////

export {Enums};
