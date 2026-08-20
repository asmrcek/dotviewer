// This file contains selectors into the definition. Selectors are mainly used
// for StoreWatcher.watchChange() method.

import {Selector} from "reselect";
import {
  ColoringInfoForPointAttribute,
  FilteringInfoForPointAttribute,
  VisualizationSettings
} from "../state/types/visualization/visualizationTypes";
import {AppState} from "../state/definition/AppState";

export type StateSelector = Selector<AppState, any>;

////////////////////////////////////////////////////////////////////////////////
// --- AppState.options ---
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// GENERAL SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const glyphScaleModeSelector: StateSelector = (state) => state.options.generalSettings.glyphScaleMode;
export const showHelpBarSelector: StateSelector = (state) => state.options.generalSettings.showHelpBar;
export const showStatusIndicatorSelector: StateSelector = (state) => state.options.generalSettings.showStatusIndicator;

////////////////////////////////////////////////////////////////////////////////
// CAMERA SETTINGS
////////////////////////////////////////////////////////////////////////////////




























////////////////////////////////////////////////////////////////////////////////
// NAVIGATION SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const navigationTypeSelector: StateSelector = (state) => state.options.navigationSettings.general.navigationType;

export const orbitNavPanSpeedMouseSelector: StateSelector = (state) => state.options.navigationSettings.orbitNav.panSpeedMouse;
export const orbitNavPanSpeedKeyboardSelector: StateSelector = (state) => state.options.navigationSettings.orbitNav.panSpeedKeyboard;
export const orbitNavRotationSpeedSelector: StateSelector = (state) => state.options.navigationSettings.orbitNav.rotationSpeed;
export const orbitNavDollySpeedSelector: StateSelector = (state) => state.options.navigationSettings.orbitNav.dollySpeed;

export const flyNavPanSpeedMouseSelector: StateSelector = (state) => state.options.navigationSettings.flyNav.panSpeedMouse;
export const flyNavPanSpeedKeyboardSelector: StateSelector = (state) => state.options.navigationSettings.flyNav.panSpeedKeyboard;
export const flyNavRotationSpeedSelector: StateSelector = (state) => state.options.navigationSettings.flyNav.rotationSpeed;

export const dragNavPanSpeedKeyboardSelector: StateSelector = (state) => state.options.navigationSettings.dragNav.panSpeedKeyboard;
export const dragNavRotationSpeedSelector: StateSelector = (state) => state.options.navigationSettings.dragNav.rotationSpeed;
export const dragNavDollySpeedSelector: StateSelector = (state) => state.options.navigationSettings.dragNav.dollySpeed;

////////////////////////////////////////////////////////////////////////////////
// DISPLAY SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const renderWindowWidthSelector: StateSelector = (state) => state.options.displaySettings.renderWindowWidth;
export const renderWindowHeightSelector: StateSelector = (state) => state.options.displaySettings.renderWindowHeight;

export const displayQualitySelector: StateSelector = (state) => state.options.displaySettings.displayQuality;
export const displayResolutionCoeffSelector: StateSelector = (state) => state.options.displaySettings.displayResolutionCoeff;
export const displayBackgroundColorSelector: StateSelector = (state) => state.options.displaySettings.displayBackgroundColor;

export const displayMaxVisiblePointsSelector: StateSelector = (state) => state.options.displaySettings.displayMaxVisiblePoints;
export const displayMinNodePixelSizeSelector: StateSelector = (state) => state.options.displaySettings.displayMinNodePixelSize;

export const pointColorContrastSelector: Selector<AppState,AppState["options"]["displaySettings"]["pointColorContrast"]> = (state) => state.options.displaySettings.pointColorContrast;
export const pointColorGammaSelector: Selector<AppState,AppState["options"]["displaySettings"]["pointColorGamma"]> = (state) => state.options.displaySettings.pointColorGamma;
export const pointColorBrightnessSelector: Selector<AppState,AppState["options"]["displaySettings"]["pointColorBrightness"]> = (state) => state.options.displaySettings.pointColorBrightness;

////////////////////////////////////////////////////////////////////////////////
// DEV SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const devLockVisibleNodesSelector: StateSelector = (state) => state.options.devSettings.devLockVisibleNodes;
export const devShowOctreeBoundingBoxSelector: StateSelector = (state) => state.options.devSettings.devShowOctreeBoundingBox;

////////////////////////////////////////////////////////////////////////////////
// MATERIAL SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const pointShapeSelector: StateSelector = (state) => state.options.materialSettings.pointShape;
export const pointSizeTypeSelector: StateSelector = (state) => state.options.materialSettings.pointSizeType;
export const useLogarithmicDepthBufferSelector: StateSelector = (state) => state.options.materialSettings.useLogarithmicDepthBuffer;

export const minSizeSelector: StateSelector = (state) => state.options.materialSettings.minSize;
export const maxSizeSelector: StateSelector = (state) => state.options.materialSettings.maxSize;
export const pointSizeSelector: StateSelector = (state) => state.options.materialSettings.pointSize;
export const opacitySelector: StateSelector = (state) => state.options.materialSettings.opacity;
export const pointColorTypeSelector: StateSelector = (state) => state.options.materialSettings.pointColorType;
export const useSinglePointColorSelector: StateSelector = (state) => state.options.materialSettings.useSinglePointColor;
export const singlePointColorSelector: StateSelector = (state) => state.options.materialSettings.singlePointColor;

export const clipModeSelector: Selector<AppState, AppState["options"]["materialSettings"]["clipMode"]> = (state) => state.options.materialSettings.clipMode;

export const useEDLSelector: StateSelector = (state) => state.options.materialSettings.useEDL;
export const edlPassTypeSelector: StateSelector = (state) => state.options.materialSettings.edlPassType;
export const edlStrengthSelector: StateSelector = (state) => state.options.materialSettings.edlStrength;
export const edlStrengthAmplifiedSelector: StateSelector = (state) => state.options.materialSettings.edlStrengthAmplified;
export const edlRadiusSelector: StateSelector = (state) => state.options.materialSettings.edlRadius;
export const edlNeighborCountSelector: StateSelector = (state) => state.options.materialSettings.edlNeighborCount;

////////////////////////////////////////////////////////////////////////////////
// VISUALIZATION SETTINGS
////////////////////////////////////////////////////////////////////////////////

export const visualizationSettingsSelector: Selector<AppState, VisualizationSettings> = (state) => state.options.visualizationSettings;


export type ColoringWeightSelector = Selector<AppState, ColoringInfoForPointAttribute["coloringWeight"]>;

export const positionColoringWeightSelector: ColoringWeightSelector = (state) =>
{
    try {
    return state.options.visualizationSettings.position.coloringInfo.coloringWeight;
    }
    catch (err)
    {
        console.log ("positionColoringWeightSelector state: ", state);
        throw new Error(err);
    }
};
export const colorColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.color.coloringInfo.coloringWeight;
export const pointIndexColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.pointIndex.coloringInfo.coloringWeight;
export const normalColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.normal.coloringInfo.coloringWeight;
export const intensityColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.intensity.coloringInfo.coloringWeight;
export const returnNumberColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.returnNumber.coloringInfo.coloringWeight;
export const numberOfReturnsColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.numberOfReturns.coloringInfo.coloringWeight;
export const scanDirectionFlagColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.scanDirectionFlag.coloringInfo.coloringWeight;
export const edgeOfFlightLineColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.edgeOfFlightLine.coloringInfo.coloringWeight;
export const classificationColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.classification.coloringInfo.coloringWeight;
export const scanAngleRankColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.scanAngleRank.coloringInfo.coloringWeight;
export const userDataColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.userData.coloringInfo.coloringWeight;
export const pointSourceIdColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.pointSourceId.coloringInfo.coloringWeight;
export const heightColoringWeightSelector: ColoringWeightSelector = (state) => state.options.visualizationSettings.height.coloringInfo.coloringWeight;

export const allPointAttributesColoringWeightSelectors =
  [
    positionColoringWeightSelector, // not used
    colorColoringWeightSelector,
    pointIndexColoringWeightSelector, // not used
    normalColoringWeightSelector,
    intensityColoringWeightSelector,
    returnNumberColoringWeightSelector,
    numberOfReturnsColoringWeightSelector,
    scanDirectionFlagColoringWeightSelector,
    edgeOfFlightLineColoringWeightSelector,
    classificationColoringWeightSelector,
    scanAngleRankColoringWeightSelector,
    userDataColoringWeightSelector,
    pointSourceIdColoringWeightSelector,
    heightColoringWeightSelector,
  ];


export type VisualizationPaletteSelector = Selector<AppState, ColoringInfoForPointAttribute["visualizationPalette"]>;

export const classificationVisualizationPaletteSelector: VisualizationPaletteSelector = (state) => state.options.visualizationSettings.classification.coloringInfo.visualizationPalette;
export const heightVisualizationPaletteSelector: VisualizationPaletteSelector = (state) => state.options.visualizationSettings.height.coloringInfo.visualizationPalette;



export type FilteringActiveSelector = Selector<AppState, FilteringInfoForPointAttribute["filteringActive"]>;

export const positionFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.position.filteringInfo.filteringActive;
export const colorFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.color.filteringInfo.filteringActive;
export const pointIndexFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.pointIndex.filteringInfo.filteringActive;
export const normalFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.normal.filteringInfo.filteringActive;
export const intensityFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.intensity.filteringInfo.filteringActive;
export const returnNumberFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.returnNumber.filteringInfo.filteringActive;
export const numberOfReturnsFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.numberOfReturns.filteringInfo.filteringActive;
export const scanDirectionFlagFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.scanDirectionFlag.filteringInfo.filteringActive;
export const edgeOfFlightLineFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.edgeOfFlightLine.filteringInfo.filteringActive;
export const classificationFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.classification.filteringInfo.filteringActive;
export const scanAngleRankFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.scanAngleRank.filteringInfo.filteringActive;
export const userDataFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.userData.filteringInfo.filteringActive;
export const pointSourceIdFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.pointSourceId.filteringInfo.filteringActive;
export const heightFilteringActiveSelector: FilteringActiveSelector = (state) => state.options.visualizationSettings.height.filteringInfo.filteringActive;

export const allPointAttributesFilteringActiveSelectors =
  [
    positionFilteringActiveSelector, // not used
    colorFilteringActiveSelector, // not used
    pointIndexFilteringActiveSelector, // not used
    normalFilteringActiveSelector,
    intensityFilteringActiveSelector,
    returnNumberFilteringActiveSelector,
    numberOfReturnsFilteringActiveSelector,
    scanDirectionFlagFilteringActiveSelector,
    edgeOfFlightLineFilteringActiveSelector,
    classificationFilteringActiveSelector,
    scanAngleRankFilteringActiveSelector,
    userDataFilteringActiveSelector,
    pointSourceIdFilteringActiveSelector,
    heightFilteringActiveSelector,
  ];


export type FilterRangeDefSelector = Selector<AppState, FilteringInfoForPointAttribute["filterRangeDef"]>;
export type FilterValuesDefSelector = Selector<AppState, FilteringInfoForPointAttribute["filterValuesDef"]>;

export const positionFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.position.filteringInfo.filterRangeDef;
export const colorFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.color.filteringInfo.filterRangeDef;
export const pointIndexFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.pointIndex.filteringInfo.filterRangeDef;
export const normalFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.normal.filteringInfo.filterRangeDef;
export const intensityFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.intensity.filteringInfo.filterRangeDef;
export const returnNumberFilterValuesDefSelector: FilterValuesDefSelector = (state) => state.options.visualizationSettings.returnNumber.filteringInfo.filterValuesDef;
export const numberOfReturnsFilterValuesDefSelector: FilterValuesDefSelector = (state) => state.options.visualizationSettings.numberOfReturns.filteringInfo.filterValuesDef;
export const scanDirectionFlagFilterValuesDefSelector: FilterValuesDefSelector = (state) => state.options.visualizationSettings.scanDirectionFlag.filteringInfo.filterValuesDef;
export const edgeOfFlightLineFilterValuesDefSelector: FilterValuesDefSelector = (state) => state.options.visualizationSettings.edgeOfFlightLine.filteringInfo.filterValuesDef;
export const classificationFilterValuesDefSelector: FilterValuesDefSelector = (state) => state.options.visualizationSettings.classification.filteringInfo.filterValuesDef;
export const scanAngleRankFilterValuesDefSelector: FilterValuesDefSelector = (state) => state.options.visualizationSettings.scanAngleRank.filteringInfo.filterValuesDef;
export const userDataFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.userData.filteringInfo.filterRangeDef;
export const pointSourceIdFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.pointSourceId.filteringInfo.filterRangeDef;
export const heightFilterRangeDefSelector: FilterRangeDefSelector = (state) => state.options.visualizationSettings.height.filteringInfo.filterRangeDef;

export const allPointAttributesFilterRangeOrValuesDefSelectors =
  [
    positionFilterRangeDefSelector, // not used
    colorFilterRangeDefSelector, // not used
    pointIndexFilterRangeDefSelector, // not used
    normalFilterRangeDefSelector, // not used
    intensityFilterRangeDefSelector,
    returnNumberFilterValuesDefSelector,
    numberOfReturnsFilterValuesDefSelector,
    scanDirectionFlagFilterValuesDefSelector,
    edgeOfFlightLineFilterValuesDefSelector,
    classificationFilterValuesDefSelector,
    scanAngleRankFilterValuesDefSelector,
    userDataFilterRangeDefSelector,
    pointSourceIdFilterRangeDefSelector,
    heightFilterRangeDefSelector,
  ];

////////////////////////////////////////////////////////////////////////////////

// TODO each property that wants to use .watchChange() must have its selector defined here

// TODO what about dynamically created selectors, e.g. those for graphs? What if associated graph is deleted, will such selector fuck up redux-watch?
