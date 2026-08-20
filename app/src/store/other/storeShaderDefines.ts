import {
  classificationColoringWeightSelector,
  classificationFilteringActiveSelector,
  clipModeSelector,
  colorColoringWeightSelector,
  edgeOfFlightLineColoringWeightSelector,
  edgeOfFlightLineFilteringActiveSelector,
  edlNeighborCountSelector, edlPassTypeSelector,
  heightColoringWeightSelector,
  heightFilteringActiveSelector,
  intensityColoringWeightSelector,
  intensityFilteringActiveSelector,
  normalColoringWeightSelector,
  normalFilteringActiveSelector,
  numberOfReturnsColoringWeightSelector,
  numberOfReturnsFilteringActiveSelector,
  pointColorTypeSelector,
  pointShapeSelector,
  pointSizeTypeSelector,
  pointSourceIdColoringWeightSelector,
  pointSourceIdFilteringActiveSelector,
  returnNumberColoringWeightSelector,
  returnNumberFilteringActiveSelector,
  scanAngleRankColoringWeightSelector,
  scanAngleRankFilteringActiveSelector,
  scanDirectionFlagColoringWeightSelector,
  scanDirectionFlagFilteringActiveSelector,
  StateSelector,
  useEDLSelector,
  useLogarithmicDepthBufferSelector,
  userDataColoringWeightSelector,
  userDataFilteringActiveSelector,
} from "../selectors";
import {
  ClipMode, EdlPassType,
  PointColorType,
  PointShape,
  PointSizeType
} from "../../types/enums";
import {AppState} from "../state/definition/AppState";
import {ThreeJsBufferInfos} from "../../viewer/js/point/ThreeJsBufferInfo";
import {isPointAttributeVisualized} from "../../viewer/js/point/pointUtils";

////////////////////////////////////////////////////////////////////////////////
// TYPES
////////////////////////////////////////////////////////////////////////////////

/**
 * Dictionary for mapping enum values to shader defines.
 */
interface EnumValuesToShaderDefinesDict
{
  [enumValue: string]: string,
  [enumValue: number]: string,
}

/**
 * Returns a default function for transforming shader define macro that
 * contains a value.
 *
 * Example:
 *
 * const transformer = shaderDefineWithValue ("perspective_value");
 *
 * transformer (true);
 *
 * ... produces "perspective_value true".
 *
 * transformer (0.456);
 *
 * ... produces "perspective_value 0.456".
 */
interface ShaderDefineTransformerFactory
{
  (defineKey?: string): ShaderDefineTransformer,
}

/**
 * Function which will produce a string that defines a GLSL define macro.
 * Note that only value is passed into the method! The name of the define
 * is (must be) usually captured by a closure, like this:
 *
 * const transparencyTransformer = shaderDefineWithValue ("transparency_value");
 *
 * The .shaderDefineWithValue() has define name (key) as its argument, and
 * dynamically creates an instance of ShaderDefineTransformer function:
 *
 * return (defineValue) =>
 * {
     *   return `${shaderDefineKey} ${defineValue}`;
     * };
 *
 * Then, when we call e.g.:
 *
 * transparencyTransformer (0.9)
 *
 * ... it will produce string "transparency_value 0.9".
 *
 * The body of ShaderDefineTransformer can be, of course, more complicated:
 *
 * return (defineValue) =>
 * {
 *   const res = Math.max (defineValue, 1);
 *
 *   return `${shaderDefineKey} ${res}`;
 * };
 *
 * transparencyTransformer (1.6) -> "transparency_value 1"
 * transparencyTransformer (0.9) -> "transparency_value 0.9"
 */
interface ShaderDefineTransformer
{
  (defineValue: string | number | boolean | number[]) : string,
}

////////////////////////////////////////////////////////////////////////////
// GLSL MACRO TRANSFORMERS
////////////////////////////////////////////////////////////////////////////

const createShaderDefineTransformer: ShaderDefineTransformerFactory = (shaderDefineKey = "") =>
{
  return function defaultTransformerForDefineWithValue (defineValue: any)
  {
    let usedDefineValue = defineValue;

    // If the value is true or false, we convert it to int number.
    // We do that because it's easier to work with ints in shader macros.
    if (defineValue.constructor === Boolean)
    {
      if (defineValue === true)
      {
        usedDefineValue = 1;
      }
      else
      {
        usedDefineValue = 0;
      }
    }
    else if (defineValue instanceof Function)
    {
      usedDefineValue = defineValue();
    }

    return `${shaderDefineKey} ${usedDefineValue}`;
  };
};

export const VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX = "visualize_";
export const COLORING_WEIGHT_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX = "coloringWeight_";
export const FILTERED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX = "filter_";
export const FILTERED_INVERT_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX = "filter_inverted_";

const createShaderDefineVisualizedAndColoringTransformer: ShaderDefineTransformerFactory = (shaderDefineKey = "") =>
{
  /**
   * Produces multi-line string which contains information necessary for
   * displaying the point attribute, like:
   *
   * "visualize_color
   * coloringWeight_color 0.8"
   *
   */
  return function visualizedAndColoringTransformerForDefineWithValue (coloringWeight: number)
  {
    if (coloringWeight > 0)
    {
      const visualizedDefine = `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${shaderDefineKey}`;
      const coloringWeightDefine = `${COLORING_WEIGHT_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${shaderDefineKey} ${coloringWeight}`;

      return (visualizedDefine + "\n" + coloringWeightDefine);
    }
    else
    {
      return "";
    }
  };
};

const createShaderDefineFilteringTransformer: ShaderDefineTransformerFactory = (threeJsBufferName = "") =>
{
  /**
   * The output is a multi-line string which contains information necessary for
   * filtering of point attribute (that is currently visualized), like:
   *
   * "filter_intensity
   * filter_inverted_intensity true"
   *
   * Note:
   * Other info necessary for filtering (range for filtering or values for
   * filtering are injected into the shader code directly, not through defines,
   * see the ShaderRecompilationMixin._injectCodeIntoShaderSource())
   *
   * @see ShaderRecompilationMixin#_injectCodeIntoShaderSource
   */
  return function filteringTransformerForDefineWithValue (filteringActive: boolean)
  {
    if (filteringActive)
    {
      const filteredDefine = `${FILTERED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${threeJsBufferName}`;

      // TODO currently, we allow only filtering of classification, and we don't allow inversion filtering
      // of it, so now we can just hardcode false every time
      const filterInversionDefine = `${FILTERED_INVERT_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${threeJsBufferName} false`;

      return (filteredDefine + "\n" + filterInversionDefine);
    }
    else
    {
      return "";
    }
  };
};

////////////////////////////////////////////////////////////////////////////
// SHADER DEFINES MAP
////////////////////////////////////////////////////////////////////////////

/**
 * Contains shader defines for store properties.
 *
 * @type {Map<StateSelector, EnumValuesToShaderDefinesDict | ShaderDefineTransformer>}
 */
const shaderDefinesMap = new Map<StateSelector, EnumValuesToShaderDefinesDict | ShaderDefineTransformer>(
  [
    [pointSizeTypeSelector,
      {
        [PointSizeType.FIXED]: "point_size_fixed",
        [PointSizeType.ADAPTIVE]: "point_size_adaptive",
        [PointSizeType.ATTENUATED]: "point_size_attenuated",
      }],

    [clipModeSelector,
      {
        [ClipMode.OUTSIDE]: "clip_outside",
        [ClipMode.DISABLED]: "clip_disabled",
        [ClipMode.HIGHLIGHT_INSIDE]: "clip_highlight_inside",
        [ClipMode.INSIDE]: "clip_inside",
      }],

    [pointShapeSelector,
      {
        [PointShape.CIRCLE]: "point_shape_circle",
        [PointShape.SQUARE]: "point_shape_square",
        [PointShape.PARABOLOID]: "point_shape_paraboloid",
        [PointShape.SPLAT]: "point_shape_splat",
      }],

    [pointColorTypeSelector,
      {
        // Note: We have to append also define like "visualize_color" to a lot of non-composite color definition since some color functions are wrapped in those defines.
        // Composite color type which is always active in production "produces" those defines automatically (happens from elsewhere, though).
        [PointColorType.COLOR]: "color_type_color" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.color.threeJsBufferName}`,
        [PointColorType.DEPTH]: "color_type_depth",
        [PointColorType.DEPTH_CLASSIC]: "color_type_depthClassic",
        [PointColorType.DEPTH_DUMMY_COLOR]: "color_type_depthDummyColor",
        [PointColorType.HEIGHT]: "color_type_height" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}height`,

        [PointColorType.INTENSITY]: "color_type_intensity" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.intensity.threeJsBufferName}`,

        [PointColorType.OCTREE_DEPTH]: "color_type_octreeDepth",
        [PointColorType.POINT_INDEX]: "color_type_pointIndex" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.pointIndex.threeJsBufferName}`,
        [PointColorType.CLASSIFICATION]: "color_type_classification" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.classification.threeJsBufferName}`,
        [PointColorType.RETURN_NUMBER]: "color_type_returnNumber" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.returnNumber.threeJsBufferName}`,
        [PointColorType.POINT_SOURCE_ID]: "color_type_pointSourceId" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.pointSourceId.threeJsBufferName}`,
        [PointColorType.NORMAL]: "color_type_normal" + "\n" + `${VISUALIZED_POINT_ATTRIBUTES_SHADER_DEFINE_PREFIX}${ThreeJsBufferInfos.normal.threeJsBufferName}`,

        [PointColorType.COMPOSITE]: "color_type_composite",
      }],

    [useEDLSelector,
      {
        false: "",
        true: "use_edl",
      }],

    [edlPassTypeSelector,
      {
        [EdlPassType.ORIGINAL]: "edl_pass_type_original",
        [EdlPassType.STANDARD]: "edl_pass_type_standard",
        [EdlPassType.BALANCED]: "edl_pass_type_balanced",
      }],

    [useLogarithmicDepthBufferSelector,
      {
        false: "",
        true: "use_logarithmic_depth_buffer",
      }],

    [edlNeighborCountSelector,
      createShaderDefineTransformer("edlNeighborCount")
    ],


    // -- VISUALIZATION SETTINGS --

    // VISUALIZATION AND COLORING WEIGHT

    // [positionColoringWeightSelector,
    //   createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.position.threeJsBufferName)
    // ],

    [colorColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.color.threeJsBufferName)
    ],

    // [pointIndexColoringWeightSelector,
    //   createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.pointIndex.threeJsBufferName)
    // ],

    [normalColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.normal.threeJsBufferName)
    ],

    [intensityColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.intensity.threeJsBufferName)
    ],

    [returnNumberColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.returnNumber.threeJsBufferName)
    ],

    [numberOfReturnsColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.numberOfReturns.threeJsBufferName)
    ],

    [scanDirectionFlagColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.scanDirectionFlag.threeJsBufferName)
    ],

    [edgeOfFlightLineColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.edgeOfFlightLine.threeJsBufferName)
    ],

    [classificationColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.classification.threeJsBufferName)
    ],

    [scanAngleRankColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.scanAngleRank.threeJsBufferName)
    ],

    [userDataColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.userData.threeJsBufferName)
    ],
    
    [pointSourceIdColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer (ThreeJsBufferInfos.pointSourceId.threeJsBufferName)
    ],

    [heightColoringWeightSelector,
      createShaderDefineVisualizedAndColoringTransformer ("height")
    ],

    
    // FILTERING

    // [positionFilteringActiveSelector,
    //   createShaderDefineFilteringTransformer (ThreeJsBufferInfos.position.threeJsBufferName)
    // ],

    // [colorFilteringActiveSelector,
    //   createShaderDefineFilteringTransformer (ThreeJsBufferInfos.color.threeJsBufferName)
    // ],

    // [pointIndexFilteringActiveSelector,
    //   createShaderDefineFilteringTransformer (ThreeJsBufferInfos.pointIndex.threeJsBufferName)
    // ],

    [normalFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.normal.threeJsBufferName)
    ],

    [intensityFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.intensity.threeJsBufferName)
    ],

    [returnNumberFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.returnNumber.threeJsBufferName)
    ],

    [numberOfReturnsFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.numberOfReturns.threeJsBufferName)
    ],

    [scanDirectionFlagFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.scanDirectionFlag.threeJsBufferName)
    ],

    [edgeOfFlightLineFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.edgeOfFlightLine.threeJsBufferName)
    ],

    [classificationFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.classification.threeJsBufferName)
    ],

    [scanAngleRankFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.scanAngleRank.threeJsBufferName)
    ],

    [userDataFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.userData.threeJsBufferName)
    ],

    [pointSourceIdFilteringActiveSelector,
      createShaderDefineFilteringTransformer (ThreeJsBufferInfos.pointSourceId.threeJsBufferName)
    ],

    [heightFilteringActiveSelector,
      createShaderDefineFilteringTransformer ("height")
    ],


    //createShaderDefineFilteringTransformer
  ]
);

/**
 * Predicate for finding out if record from map is ShaderDefineTransformer.
 *
 * @returns {boolean}
 */
function isShaderDefineTransformer (shaderDefineRecord: EnumValuesToShaderDefinesDict | ShaderDefineTransformer): shaderDefineRecord is ShaderDefineTransformer
{
  return (typeof shaderDefineRecord === "function");
}

/**
 * Retrieves GLSL shader define string corresponding to definition property given
 * by the selector.
 *
 * @param   {AppState}        state
 * @param   {StateSelector} selector
 * @param   {any}           [selectorPropertyValue] if omitted, a current value of property from definition will be fetched and shader define for it will be returned; otherwise, shader define for the given value will be returned
 * @returns {string}
 */
const getShaderDefineForSelector = (state: AppState, selector: StateSelector, selectorPropertyValue?: any): string =>
{
  if (shaderDefinesMap.has (selector))
  {
    const shaderDefineRecord = shaderDefinesMap.get (selector);
    const storePropertyValue = selectorPropertyValue || selector (state);

    // dynamic shader define, generated depending on an actual property value,
    // used e.g. by edl neighbor count
    if (isShaderDefineTransformer(shaderDefineRecord))
    {
      return shaderDefineRecord (storePropertyValue);
    }
    // non-dynamic shader define, just lookup the dictionary
    else
    {
      return shaderDefineRecord[storePropertyValue];
    }
  }
  else
  {
    //console.warn ("No shader define for selector found.", selector);

    return "";
  }
};

////////////////////////////////////////////////////////////////////////////////

export {getShaderDefineForSelector};
