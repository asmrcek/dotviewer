import {VisualizationSettings} from "../../../types/visualization/visualizationTypes";
import {getDefinitionForPointAttributeName} from "../../../../../viewer/js/point/PointAttributesDefinitions";
import {
  ClassificationPalettes,
  VisualizationPalettes
} from "../../../../../viewer/js/materials/palettes";
import {ClassificationClasses} from "../../../../../viewer/js/point/PointCloudFileFormats";

////////////////////////////////////////////////////////////////////////////////
// DEFAULT VISUALIZATION SETTINGS OF POINT ATTRIBUTES
////////////////////////////////////////////////////////////////////////////////

// Note: Not sure if we should use .typeInput or .type in .filterRangeDef,
// but since filtering by range isn't yet implemented anyway, it doesn't matter
// now. The range for filtering is in default defined to such values that all
// values pass the filtering, which in practice means that it's initialized
// to a range of data type of that attribute. Similarly for attribute that are
// filtered by values, but since for those we know exactly which values they
// may have, we allow explicitly all of them.

// Some attributes are never filtered, but we try to correctly define
// filter range/values for them anyway so the type system doesn't complain and,
// well, maybe we'll decide one day to actually filter them.
// Same goes for attributes which aren't implemented yet, or for which
// visualization isn't implemented yet. We try to define their visualization
// settings anyway.

export const HEIGHT_RANGE_VALUE_NOT_DEFINED = -1;

/**
 * Object that contains default visualization settings for point attributes.
 */
export const defaultVisualizationSettings: VisualizationSettings =
  {
    // not used (always "visualized", always not filtered)
    position:
      {
        // never used
        coloringInfo:
          {
            coloringWeight: 1.0,
          },

        // never filtered
        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef:
              [
                // .type is same for POSITION_CARTESIAN and POSITION_CARTESIAN_LASZ - it's FLOAT,
                // so we take e.g. POSITION_CARTESIAN
                getDefinitionForPointAttributeName ("POSITION_CARTESIAN").type.range.min,
                getDefinitionForPointAttributeName ("POSITION_CARTESIAN").type.range.max,
              ],
          },
      },

    color:
      {
        coloringInfo:
          {
            coloringWeight: 1.0,
          },

        // never filtered
        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef:
              [
                // similar as with position, .type is same for COLOR_PACKED
                // and COLOR_LASZ, it's UINT8, so we take e.g. COLOR_PACKED
                getDefinitionForPointAttributeName ("COLOR_PACKED").type.range.min,
                getDefinitionForPointAttributeName ("COLOR_PACKED").type.range.max,
              ],
          },
      },

    // not used (never "visualized" in composite color mode that uses
    // coloringWeight, never filtered)
    pointIndex:
      {
        // never used
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        // never filtered
        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef:
              [
                getDefinitionForPointAttributeName ("POINT_INDEX").typeInput.range.min,
                getDefinitionForPointAttributeName ("POINT_INDEX").typeInput.range.max,
              ],
          },
      },

    normal:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        // never filtered
        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef:
              [
                getDefinitionForPointAttributeName ("NORMAL").typeInput.range.min,
                getDefinitionForPointAttributeName ("NORMAL").typeInput.range.max,
              ],
          },
      },

    intensity:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            // shall be detected dynamically, but init to reasonable values
            filterRangeDef:
              [
                getDefinitionForPointAttributeName ("INTENSITY").typeInput.range.min,
                getDefinitionForPointAttributeName ("INTENSITY").typeInput.range.max,
              ],
          },
      },

    returnNumber:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterValuesDef:
              {
                0: true,
                1: true,
                2: true,
                3: true,
                4: true,
                5: true,
                6: true,
                7: true,
              },
          },
      },

    // (visualization not implemented yet)
    numberOfReturns:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterValuesDef:
              {
                0: true,
                1: true,
                2: true,
                3: true,
                4: true,
                5: true,
                6: true,
                7: true,
              },
          },
      },

    // (entirely not implemented yet)
    scanDirectionFlag:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterValuesDef:
              {
                0: true,
                1: true,
              },
          },
      },

    // (entirely not implemented yet)
    edgeOfFlightLine:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterValuesDef:
              {
                0: true,
                1: true,
              },
          },
      },

    classification:
      {
        coloringInfo:
          {
            coloringWeight      : 0.0,
            visualizationPalette: ClassificationPalettes.DEFAULT_CLASSIFICATION_PALETTE,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterValuesDef:
              {
                [ClassificationClasses.CREATED_NEVER_CLASSIFIED]  : true,
                [ClassificationClasses.UNCLASSIFIED]              : true,
                [ClassificationClasses.GROUND]                    : true,
                [ClassificationClasses.LOW_VEGETATION]            : true,
                [ClassificationClasses.MEDIUM_VEGETATION]         : true,
                [ClassificationClasses.HIGH_VEGETATION]           : true,
                [ClassificationClasses.BUILDING]                  : true,
                [ClassificationClasses.LOW_POINT_NOISE]           : true,
                [ClassificationClasses.MODEL_KEY_POINT_MASS_POINT]: true,
                [ClassificationClasses.WATER]                     : true,
                [ClassificationClasses.OVERLAP_POINTS]            : true,
              },
          },
      },

    // (entirely not implemented yet)
    scanAngleRank:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef: [-90, 90],
          },
      },

    // (entirely not implemented yet.. or maybe just visualization isn't implemented?)
    userData:
      {
        coloringInfo:
          {
            coloringWeight: 0.0,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef:
              [
                getDefinitionForPointAttributeName ("USER_DATA").typeInput.range.min,
                getDefinitionForPointAttributeName ("USER_DATA").typeInput.range.max,
              ],
          },
      },

    pointSourceId:
      {
        coloringInfo:
          {
            coloringWeight      : 0.0,
            visualizationPalette: VisualizationPalettes.RAINBOW_PALETTE,
          },

        filteringInfo:
          {
            filteringActive: false,

            filterRangeDef:
              [
                getDefinitionForPointAttributeName ("POINT_SOURCE_ID").typeInput.range.min,
                getDefinitionForPointAttributeName ("POINT_SOURCE_ID").typeInput.range.max,
              ],
          },
      },

    height:
      {
        coloringInfo:
          {
            coloringWeight      : 0.0,
            visualizationPalette: VisualizationPalettes.RAINBOW_PALETTE,
          },

        filteringInfo:
          {
            filteringActive: false,

            // will be detected dynamically, depends on point cloud bounding box
            filterRangeDef: [HEIGHT_RANGE_VALUE_NOT_DEFINED, HEIGHT_RANGE_VALUE_NOT_DEFINED],
          },
      },
  };
