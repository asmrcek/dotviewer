import {Vector2,} from "three";

import {
  ClipMode,
  DisplayQualityPresets, EdlPassType,
  PointShape,
  PointSizeType
} from "../../../../types/enums";

////////////////////////////////////////////////////////////////////////////////

/**
 * Namespace containing two methods for converting between values for UI and
 * viewer. Some values have different value in UI and different value in viewer,
 * for example Maximum Visible Points - in viewer, it's stored as exact number
 * of points (e.g. "2500000"), but in UI, it's stored as number of points in
 * millions (e.g. "2.5").
 *
 * @typedef   {Object}    ValueConversionMethods
 * @property  {function}  viewerToUi              function that converts value in form ("data type") used in viewer, to form used in UI
 * @property  {function}  uiToViewer              function that converts value in form ("data type") used in UI, to form used in viewer
 */

/**
 * Namespace containing method for conversion of viewer (enum) values to
 * UI names. For example, we have a "Point shape quality" field in Display
 * Settings Window, which correspond to Enums.MaterialSettings.pointShape enum,
 * where enums like SQUARE, CIRCLE, PARABOLOID and SPLAT are. We need to know
 * under which names we shall display these options (although the enum names
 * SQUARE, CIRCLE etc. are quite descriptive, we of course shouldn't display
 * them, since they're intented only for us - developers!).
 *
 * @typedef   {Object}                    NameConversionMethods
 * @property  {Object.<EnumValue,string>} [_enumToNameDict]       dictionary that maps enum values (of concrete enum) to names
 * @property  {function}                  viewerToUiName          function that converts (usually an enum) value from viewer to UI name; usually it's a function that just performs lookup into ._enumToNameDict, but doesn't necessarily need to be
 */

/**
 * @typedef   {Object}                  ValueAndNameConvertorsForProperty
 * @property  {ValueConversionMethods}  valueConversion
 * @property  {NameConversionMethods}   nameConversion
 */

/**
 * Groups convertors for related properties. For example, we may have a
 * "setting display window" namespace that will hold convertors for properties
 * like "point quality", "point size" etc.
 *
 * @typedef {Object.<string,ValueAndNameConvertorsForProperty>} ValueAndNameConvertorsNamespace
 *
 */

/**
 * Value and name converter methods (sometimes, value in viewer is represented.
 * differently than in UI; also we need to know under which names we shall
 * display enum values such as SQUARE point shape, ADAPTIVE point size type
 * etc.). Keyed by names of namespaces.
 *
 * @type {Object.<string,ValueAndNameConvertorsNamespace>}
 */
const ValueAndNameConvertors =
  {
    settingsDisplayWindow:
      {
        // actually a point shape, but we refer to it as quality
        pointQuality:
          {
            nameConversion:
              {
                _enumToNameDict:
                  {
                    [PointShape.SQUARE]: "Low",
                    [PointShape.CIRCLE]: "Medium",
                    [PointShape.PARABOLOID]: "High",
                    [PointShape.SPLAT]: "Very High",
                  },

                viewerToUiName: convertEnumValueToName,
              },
          },

        pointSizeType:
          {
            nameConversion:
              {
                _enumToNameDict:
                  {
                    [PointSizeType.FIXED]: "Constant",
                    [PointSizeType.ADAPTIVE]: "Adaptive",
                  },

                viewerToUiName: convertEnumValueToName,
              },
          },

        edlPassType:
          {
            nameConversion:
              {
                _enumToNameDict:
                  {
                    [EdlPassType.ORIGINAL]: "Original",
                    [EdlPassType.STANDARD]: "Standard",
                    [EdlPassType.BALANCED]: "Balanced",
                  },

                viewerToUiName: convertEnumValueToName,
              },
          },

        // actually a min node pixel size
        levelOfDetail:
          {
            valueConversion:
              {
                /**
                 * Conversion methods from store values to UI values.
                 *
                 * Level of detail is "user-friendly" name for minimum node pixel size.
                 * It's tricky to handle it, because its values generally should range between
                 * 50 to 150 or 200 (pixels), and smaller value means better quality VS larger value
                 * means worse quality. We need some way to convert from storage value to
                 * UI value.
                 *
                 * The principle is following - we have decided (and tested) to set low and
                 * high limit for min node pixel size, these are reasonable minimum and
                 * maximum values that the variable should ever have. The UI slider has range
                 * between 0 to 1 (aka float). 0 should map to 200 pixels, 1 should map to
                 * 50 pixels - this is the tricky part; remember that 0 in UI is on the left
                 * and generally means "low", that's why we map it to 200 pixels. Similarly
                 * 1 in UI is on the right and generally means "high", and that's why we map
                 * it to 50 pixels, since 50 pixels of node min pixel size means high quality.
                 */

                viewerToUi: generateConverterAbsoluteRangeValueToNormalized (50, 150, true),
                uiToViewer: generateConverterNormalizedRangeValueToAbsolute (50, 150, true),
              },
          },

        maxVisiblePoints:
          {
            valueConversion:
              {
                viewerToUi (value)
                {
                  // we display point count in millions in UI
                  return value / 1000000;
                },

                uiToViewer (value)
                {
                  // we store exact point count in viewer
                  return Math.round (value * 1000000);
                }
              },
          },

        resolution:
          {
            valueConversion:
              {
                // TODO no conversion since we switched to redux store, just pass through

                viewerToUi (value)
                {
                  // const resolutionCoeffVector = value;
                  //
                  // // take e.g. x field (both x and y should be same if we assume uniform
                  // // "scaling")
                  // return resolutionCoeffVector.x;

                  return value[0];
                },

                uiToViewer (value)
                {
                  return [value,value];

                  // we want uniform coefficient
                  //return new Vector2 (value, value);
                },
              },
          },

        qualityPreset:
          {
            nameConversion:
              {
                _enumToNameDict:
                  {
                    [DisplayQualityPresets.HIDEOUS_QUALITY]: "Hideous",
                    [DisplayQualityPresets.VERY_LOW_QUALITY]: "Very Low",
                    [DisplayQualityPresets.LOW_QUALITY]: "Low",
                    [DisplayQualityPresets.MEDIUM_QUALITY]: "Medium",
                    // (deliberately use the same name for both HIGH_QUALITY* presets,
                    // since only one will be present at runtime)
                    [DisplayQualityPresets.HIGH_QUALITY]: "High",
                    [DisplayQualityPresets.HIGH_QUALITY_EDL_ON_IN_CONVERTER]: "High",
                    [DisplayQualityPresets.VERY_HIGH_QUALITY]: "Very High",
                    [DisplayQualityPresets.BEAUTIFUL_QUALITY]: "Beautiful",
                    [DisplayQualityPresets.CUSTOM_QUALITY]: "Custom",
                  },

                viewerToUiName: convertEnumValueToName,
              },
          },
      },

    settingsNavigationWindow:
      {
        orbitNav:
          {
            dollySpeed:
              {
                valueConversion:
                  {
                    // 0.5 = low limit (fast speed)
                    // 0.99 = high limit (low speed)
                    // notice that we're generating inverted range!
                    viewerToUi: generateConverterAbsoluteRangeValueToNormalized (0.5, 0.99, true),
                    uiToViewer: generateConverterNormalizedRangeValueToAbsolute (0.5, 0.99, true),
                  },
              },

          },
      },

    settingsLimitboxWindow:
      {
        clipMode:
          {
            nameConversion:
              {
                _enumToNameDict:
                  {
                    [ClipMode.OUTSIDE]: "Outside",
                    [ClipMode.INSIDE]: "Inside",
                    [ClipMode.HIGHLIGHT_INSIDE]: "Highlight Inside",
                  },

                viewerToUiName: convertEnumValueToName,
              },
          },
      },
  };

////////////////////////////////////////////////////////////////////////////////
// HELPERS
////////////////////////////////////////////////////////////////////////////////

/**
 * Just performs lookup into enum -> name dictionary. 'this' will be
 * automatically bound to correct object.
 *
 * @param   {EnumValue} enumValue   (enum) value used in viewer
 * @returns {string}                name to display in UI
 */
function convertEnumValueToName (enumValue)
{
  return this._enumToNameDict[enumValue];
}

////////////////////////////////////////////////////////////////////////////////
// RANGE CONVERTORS GENERATOR
////////////////////////////////////////////////////////////////////////////////

/**
 * Generates converter function that converts value from range interval
 * [minValueAbsoluteRange, maxValueAbsoluteRange] to normalized value
 * in [0,1] interval.
 *
 * @param   {number}    minValueAbsoluteRange   min limit of absolute value interval
 * @param   {number}    maxValueAbsoluteRange   max limit of absolute value interval
 * @param   {boolean}   [inverted]              if TRUE, then the value is inverted, i.e. 0.1 becomes 0.9, 0.4 becomes 0.6 etc.
 * @param   {function}  [formatterFunc]         normally, the converter function returns number (e.g. 0.6), but if formatter function is given, then it can return number in arbitrary formatted form (e.g. "60%")
 * @returns {function}
 */
function generateConverterAbsoluteRangeValueToNormalized (minValueAbsoluteRange, maxValueAbsoluteRange, inverted, formatterFunc)
{
  const range = maxValueAbsoluteRange - minValueAbsoluteRange;

  return function converterAbsoluteRangeValueToNormalized (absoluteValue)
  {
    let normalized = ((absoluteValue - minValueAbsoluteRange) / range);

    if (inverted)
    {
      normalized = 1 - normalized;
    }

    if (formatterFunc)
    {
      return formatterFunc (normalized);
    }
    else
    {
      return normalized;
    }
  };
}

/**
 * Opposite of .generateConverterAbsoluteRangeValueToNormalized().
 *
 * @param   {number}    minValueAbsoluteRange   min limit of absolute value interval
 * @param   {number}    maxValueAbsoluteRange   max limit of absolute value interval
 * @param   {boolean}   [inverted]
 * @param   {function}  [formatterFunc]
 * @returns {function}
 */
function generateConverterNormalizedRangeValueToAbsolute (minValueAbsoluteRange, maxValueAbsoluteRange, inverted, formatterFunc)
{
  const range = maxValueAbsoluteRange - minValueAbsoluteRange;

  return function converterRelativeRangeValueToAbsolute (normalizedValue)
  {
    let usedValue = inverted ? (1 - normalizedValue) : normalizedValue;

    const absolute = (minValueAbsoluteRange + usedValue * range);

    if (formatterFunc)
    {
      return formatterFunc (absolute);
    }
    else
    {
      return absolute;
    }
  };
}

////////////////////////////////////////////////////////////////////////////////
// FORMATTERS
////////////////////////////////////////////////////////////////////////////////

/**
 * Produces a percentage string for a given number in [0,1].
 *
 * @param   {number}  normalizedValue   number between 0 and 1, e.g. 0.67
 * @returns {string}                    percentage string corresponding to input number, e.g. "67%"
 */
function formatNormalizedValueToPercentString (normalizedValue)
{
  return `${(normalizedValue * 100).toFixed(0)}%`;
}

/**
 * Produces an angle-in-degrees string for a given angle value (given
 * in degrees).
 *
 * @param   {number}  angleInDegrees   angle in degrees, e.g. 87
 * @returns {string}                   e.g. "87°"
 */
function formatValueToAngleInDegreesString (angleInDegrees)
{
  return `${angleInDegrees}°`;
}

////////////////////////////////////////////////////////////////////////////////

export {
  ValueAndNameConvertors,
  generateConverterAbsoluteRangeValueToNormalized,
  generateConverterNormalizedRangeValueToAbsolute,
  formatNormalizedValueToPercentString,
  formatValueToAngleInDegreesString,
};
