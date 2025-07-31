import {
  ColoringInfoForPointAttribute,
  FilteringInfoForPointAttribute,
  VisualizationSettings
} from "../../state/types/visualization/visualizationTypes";

export const ENTIRE_VISUALIZATION_SETTINGS_CHANGE = "ENTIRE_VISUALIZATION_SETTINGS_CHANGE";
export const POSITION_COLORING_WEIGHT_CHANGE = "POSITION_COLORING_WEIGHT_CHANGE";
export const COLOR_COLORING_WEIGHT_CHANGE = "COLOR_COLORING_WEIGHT_CHANGE";
export const POINT_INDEX_COLORING_WEIGHT_CHANGE = "POINT_INDEX_COLORING_WEIGHT_CHANGE";
export const NORMAL_COLORING_WEIGHT_CHANGE = "NORMAL_COLORING_WEIGHT_CHANGE";
export const INTENSITY_COLORING_WEIGHT_CHANGE = "INTENSITY_COLORING_WEIGHT_CHANGE";
export const RETURN_NUMBER_COLORING_WEIGHT_CHANGE = "RETURN_NUMBER_COLORING_WEIGHT_CHANGE";
export const NUMBER_OF_RETURNS_COLORING_WEIGHT_CHANGE = "NUMBER_OF_RETURNS_COLORING_WEIGHT_CHANGE";
export const SCAN_DIRECTION_FLAG_COLORING_WEIGHT_CHANGE = "SCAN_DIRECTION_FLAG_COLORING_WEIGHT_CHANGE";
export const EDGE_OF_FLIGHT_LINE_COLORING_WEIGHT_CHANGE = "EDGE_OF_FLIGHT_LINE_COLORING_WEIGHT_CHANGE";
export const CLASSIFICATION_COLORING_WEIGHT_CHANGE = "CLASSIFICATION_COLORING_WEIGHT_CHANGE";
export const SCAN_ANGLE_RANK_COLORING_WEIGHT_CHANGE = "SCAN_ANGLE_RANK_COLORING_WEIGHT_CHANGE";
export const USER_DATA_COLORING_WEIGHT_CHANGE = "USER_DATA_COLORING_WEIGHT_CHANGE";
export const POINT_SOURCE_ID_COLORING_WEIGHT_CHANGE = "POINT_SOURCE_ID_COLORING_WEIGHT_CHANGE";
export const HEIGHT_COLORING_WEIGHT_CHANGE = "HEIGHT_COLORING_WEIGHT_CHANGE";
export const CLASSIFICATION_VISUALIZATION_PALETTE_CHANGE = "CLASSIFICATION_VISUALIZATION_PALETTE_CHANGE";
export const HEIGHT_VISUALIZATION_PALETTE_CHANGE = "HEIGHT_VISUALIZATION_PALETTE_CHANGE";
export const POSITION_FILTERING_ACTIVE_CHANGE = "POSITION_FILTERING_ACTIVE_CHANGE";
export const COLOR_FILTERING_ACTIVE_CHANGE = "COLOR_FILTERING_ACTIVE_CHANGE";
export const POINT_INDEX_FILTERING_ACTIVE_CHANGE = "POINT_INDEX_FILTERING_ACTIVE_CHANGE";
export const NORMAL_FILTERING_ACTIVE_CHANGE = "NORMAL_FILTERING_ACTIVE_CHANGE";
export const INTENSITY_FILTERING_ACTIVE_CHANGE = "INTENSITY_FILTERING_ACTIVE_CHANGE";
export const RETURN_NUMBER_FILTERING_ACTIVE_CHANGE = "RETURN_NUMBER_FILTERING_ACTIVE_CHANGE";
export const NUMBER_OF_RETURNS_FILTERING_ACTIVE_CHANGE = "NUMBER_OF_RETURNS_FILTERING_ACTIVE_CHANGE";
export const SCAN_DIRECTION_FLAG_FILTERING_ACTIVE_CHANGE = "SCAN_DIRECTION_FLAG_FILTERING_ACTIVE_CHANGE";
export const EDGE_OF_FLIGHT_LINE_FILTERING_ACTIVE_CHANGE = "EDGE_OF_FLIGHT_LINE_FILTERING_ACTIVE_CHANGE";
export const CLASSIFICATION_FILTERING_ACTIVE_CHANGE = "CLASSIFICATION_FILTERING_ACTIVE_CHANGE";
export const SCAN_ANGLE_RANK_FILTERING_ACTIVE_CHANGE = "SCAN_ANGLE_RANK_FILTERING_ACTIVE_CHANGE";
export const USER_DATA_FILTERING_ACTIVE_CHANGE = "USER_DATA_FILTERING_ACTIVE_CHANGE";
export const POINT_SOURCE_ID_FILTERING_ACTIVE_CHANGE = "POINT_SOURCE_ID_FILTERING_ACTIVE_CHANGE";
export const HEIGHT_FILTERING_ACTIVE_CHANGE = "HEIGHT_FILTERING_ACTIVE_CHANGE";
export const CLASSIFICATION_FILTER_VALUES_DEF_CHANGE = "CLASSIFICATION_FILTER_VALUES_DEF_CHANGE";
export const INTENSITY_FILTER_RANGE_DEF_CHANGE = "INTENSITY_FILTER_RANGE_DEF_CHANGE";
export const HEIGHT_FILTER_RANGE_DEF_CHANGE = "HEIGHT_FILTER_RANGE_DEF_CHANGE";

export const changeEntireVisualizationSettings = (value: VisualizationSettings) => ({
  type   : ENTIRE_VISUALIZATION_SETTINGS_CHANGE,
  payload:
    {
      value,
    },
});
export const changePositionColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : POSITION_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeColorColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : COLOR_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changePointIndexColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : POINT_INDEX_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeNormalColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : NORMAL_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeIntensityColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : INTENSITY_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeReturnNumberColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : RETURN_NUMBER_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeNumberOfReturnsColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : NUMBER_OF_RETURNS_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeScanDirectionFlagColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : SCAN_DIRECTION_FLAG_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeEdgeOfFlightLineColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : EDGE_OF_FLIGHT_LINE_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeClassificationColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : CLASSIFICATION_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeScanAngleRankColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : SCAN_ANGLE_RANK_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeUserDataColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : USER_DATA_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changePointSourceIdColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : POINT_SOURCE_ID_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeHeightColoringWeight = (value: ColoringInfoForPointAttribute["coloringWeight"]) => ({
  type   : HEIGHT_COLORING_WEIGHT_CHANGE,
  payload:
    {
      value,
    },
});
export const changeClassificationVisualizationPalette = (value: ColoringInfoForPointAttribute["visualizationPalette"]) => ({
  type   : CLASSIFICATION_VISUALIZATION_PALETTE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeHeightVisualizationPalette = (value: ColoringInfoForPointAttribute["visualizationPalette"]) => ({
  type   : HEIGHT_VISUALIZATION_PALETTE_CHANGE,
  payload:
    {
      value,
    },
});
export const changePositionFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : POSITION_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeColorFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : COLOR_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changePointIndexFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : POINT_INDEX_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeNormalFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : NORMAL_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeIntensityFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : INTENSITY_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeReturnNumberFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : RETURN_NUMBER_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeNumberOfReturnsFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : NUMBER_OF_RETURNS_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeScanDirectionFlagFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : SCAN_DIRECTION_FLAG_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeEdgeOfFlightLineFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : EDGE_OF_FLIGHT_LINE_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeClassificationFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : CLASSIFICATION_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeScanAngleRankFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : SCAN_ANGLE_RANK_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeUserDataFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : USER_DATA_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changePointSourceIdFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : POINT_SOURCE_ID_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeHeightFilteringActive = (value: FilteringInfoForPointAttribute["filteringActive"]) => ({
  type   : HEIGHT_FILTERING_ACTIVE_CHANGE,
  payload:
    {
      value,
    },
});
export const changeClassificationFilterValuesDef = (value: FilteringInfoForPointAttribute["filterValuesDef"]) => ({
  type   : CLASSIFICATION_FILTER_VALUES_DEF_CHANGE,
  payload:
    {
      value,
    },
});
export const changeIntensityFilterRangeDef = (value: FilteringInfoForPointAttribute["filterRangeDef"]) => ({
  type   : INTENSITY_FILTER_RANGE_DEF_CHANGE,
  payload:
    {
      value,
    },
});
export const changeHeightFilterRangeDef = (value: FilteringInfoForPointAttribute["filterRangeDef"]) => ({
  type   : HEIGHT_FILTER_RANGE_DEF_CHANGE,
  payload:
    {
      value,
    },
});