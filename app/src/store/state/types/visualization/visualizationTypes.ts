import {ThreeJsBufferNames} from "../../../../viewer/js/point/ThreeJsBufferInfo";
import {AllPalettes} from "../../../../viewer/js/materials/palettes";

////////////////////////////////////////////////////////////////////////////////

export type VisualizationInfoForPointAttribute =
  {
    coloringInfo: ColoringInfoForPointAttribute,
    filteringInfo?: FilteringInfoForPointAttribute,
  };

export type ThreeJsBufferNamesAndHeight = ThreeJsBufferNames | "height";

export type VisualizationSettings =
  {
    [threeJsBufferName in ThreeJsBufferNamesAndHeight]?: VisualizationInfoForPointAttribute
  }

export type FilteringInfoForPointAttribute =
  {
    /**
     * TRUE if the filtering settings should be applied. Useful for switching
     * between filtering on/off - when filtering is turned on again, we still
     * have filtering info available (as opposed to an approach where we would
     * just wipe out the entire object).
     */
    filteringActive: boolean,

    /**
     * The idea is that if point attribute has a value listed in array of allowed
     * values, it will pass the filtering. HOWEVER, this object doesn't
     * necessarily contain those values - that's why we appended "Def" suffix
     * to its name. It's because this object (may be an array) serves as a base
     * from which such array is derived, i.e. often it must undergo additional
     * processing before it can be injected into shaders. For example,
     * .filterValuesDef for classification point attribute may look like this:
     *
     * filterValuesDef[0]: true,
     * filterValuesDef[1]: true,
     * filterValuesDef[2]: false,
     * filterValuesDef[3]: true,
     * filterValuesDef[4]: true,
     * filterValuesDef[5]: true,
     * filterValuesDef[6]: false,
     * filterValuesDef[7]: true,
     * filterValuesDef[8]: true,
     * filterValuesDef[9]: true,
     * filterValuesDef[10]: false,
     * filterValuesDef[11]: false,
     * filterValuesDef[12]: true,
     *
     * However, the arrays of filter values that will be actually injected into
     * shader source will look like this:
     *
     * filterValues[0] = 0.0;
     * filterValues[1] = 1.0;
     * filterValues[2] = 3.0;
     * filterValues[3] = 4.0;
     * filterValues[4] = 5.0;
     * filterValues[5] = 7.0;
     * filterValues[6] = 8.0;
     * filterValues[7] = 12.0;
     *
     * Note:
     * Either .filterValuesDef xor .filterRangeDef is present in the object, i.e.
     * never both, and never none of them.
     *
     * @see PointCloudMaterial#getShaderInjectionDefinitions
     */
    filterValuesDef?:
      {
        [filterValueId: number]: boolean,
      },

    /**
     * 2-number tuple which specifies interval of allowed values, i.e. the
     * interval is <[0],[1]>.
     *
     * Note:
     * Either .filterValuesDef xor .filterRangeDef is present in the object, i.e.
     * never both, and never none of them.
     */
    filterRangeDef?: [number, number],
  };

export type ColoringInfoForPointAttribute =
  {
    /**
     * Float number in [0,1] range.
     */
    coloringWeight: number,

    /**
     * Palette used for visualization of the attribute. NULL or not defined if
     * no such palette is used (e.g. case of color attribute).
     */
    visualizationPalette?: AllPalettes | null,
  };
