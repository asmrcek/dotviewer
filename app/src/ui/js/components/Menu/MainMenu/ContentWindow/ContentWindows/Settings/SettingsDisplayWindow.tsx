import React, {Component} from "react";
import ReactDOM from "react-dom";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {
  Color,
  Vector2,
} from "three";

import {ContentWindow} from "../../ContentWindow";
import {ContentSection} from "../../ContentSection";
import {SettingsOptions} from "../../ContentWidgets/SettingOptions";
import {SettingOption} from "../../ContentWidgets/SettingOption";
import {ContentWindowSubClassMixin} from "../../ContentWindowSubClassMixin";

import NumericInput from "react-numeric-input";
import Select from "react-select";
import Slider, { createSliderWithTooltip } from "rc-slider";
const SliderWithTooltip = createSliderWithTooltip (Slider);
import Toggle from "react-toggle";

// TODO uninstall
import { SketchPicker, PhotoshopPicker  } from "react-color";

import ColorPicker from 'rc-color-picker';
import { Panel as ColorPickerPanel } from 'rc-color-picker';
import {StoreObservation} from "../../../../../../../../viewer/js/store/StoreObservation";
import {ValueVariantTypes} from "../../../../../../../../viewer/js/enums/EnumInfos";
import {MiscUtils} from "../../../../../../../../viewer/js/utils/MiscUtils";
import {Enums} from "../../../../../../../../viewer/js/enums/Enums";
import {
  formatNormalizedValueToPercentString,
  generateConverterAbsoluteRangeValueToNormalized,
  ValueAndNameConvertors,
} from "../../../../../../other/Settings/ValueAndNameConvertors";

import {DisplayQualitySettingsUtils} from "../../../../../../other/Settings/DisplayQualitySettings";
import {StyledScrollbar} from "../../../../../../widgets/Scrollbar/StyledScrollbar";

import {localization} from "../../../../../../other/Localization/Localization";

////////////////////////////////////////////////////////////////////////////////

/**
 * Renders the Coloring window of the Main Menu.
 *
 * @mixes ContentWindowSubClassMixin
 */
class SettingsDisplayWindow extends Component
{
  static propTypes =
    {
      ...ContentWindow.propTypesShared,
    };

  static defaultProps =
    {
      ...ContentWindow.defaultPropsShared,
    };

  constructor (props)
  {
    super (props);

    ////////////////////////////////////////////////////////////

    ContentWindowSubClassMixin.call (this);

    ////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////////

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    ////////////////////////////////////////////////
    //
    ////////////////////////////////////////////////

    this._displaySettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        displayBackgroundColor:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayBackgroundColor,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._displayBackgroundColorHelper.fromArray (value);
            },
          },

        displayResolutionCoeff:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayResolutionCoeff,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._flagCustomQuality();
            }
          },

        displayMinNodePixelSize:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayMinNodePixelSize,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._flagCustomQuality();
            }
          },

        displayMaxVisiblePoints:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayMaxVisiblePoints,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._flagCustomQuality();
            }
          },

        displayQuality:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayQuality,
            observedView: ValueVariantTypes.NORMAL,
          },
      });

    // TODO if we allow firing initial change callbacks for subscribed properties, we don't have to do this
    // (but we still need to do new Color(), and we would need to move this before the subscriptions)
    this._displayBackgroundColorHelper = new Color().fromArray (this._displaySettings.displayBackgroundColor);



    this._materialSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        pointShape:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointShape,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._flagCustomQuality();
            }
          },

        pointSizeType:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointSizeType,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._flagCustomQuality();
            }
          },

        pointSize:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointSize,
            observedView: ValueVariantTypes.NORMAL,
          },


        useEDL:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.useEDL,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value) =>
            {
              this._flagCustomQuality();
            }
          },

        edlStrength:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.edlStrength,
            observedView: ValueVariantTypes.NORMAL,
          },

        edlRadius:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.edlRadius,
            observedView: ValueVariantTypes.NORMAL,
          },

        edlNeighborCount:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.edlNeighborCount,
            observedView: ValueVariantTypes.NORMAL,
          },
      });

    ////////////////////////////////////////////////////////////
    // RENDER COMPONENTS MISC
    ////////////////////////////////////////////////////////////

    ////////////////////////////////////////////
    // POINT SIZE
    ////////////////////////////////////////////

    this._pointSizeSliderLimit =
      {
        min: 1,
        max: 50,
      };

    this._pointSizeSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._pointSizeSliderLimit.min,
        this._pointSizeSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    ////////////////////////////////////////////
    // LEVEL OF DETAIL
    ////////////////////////////////////////////

    this._levelOfDetailSliderLimit =
      {
        min: 0,
        max: 1,
      };

    this._levelOfDetailSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._levelOfDetailSliderLimit.min,
        this._levelOfDetailSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    ////////////////////////////////////////////
    // RESOLUTION QUALITY
    ////////////////////////////////////////////

    this._resolutionQualitySliderLimit =
      {
        min: 0.25,
        max: 1,
      };

    // notice we didn't generate converter; that's because we actually want to
    // display 25% when the slider is at its minimum (which is 0.25)
    this._resolutionQualitySliderTipFormatter = formatNormalizedValueToPercentString;

    ////////////////////////////////////////////
    // SHADING (EDL) STRENGTH
    ////////////////////////////////////////////

    this._shadingStrengthSliderLimit =
      {
        min: 0.1,
        max: 7,
      };

    this._shadingStrengthSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._shadingStrengthSliderLimit.min,
        this._shadingStrengthSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    ////////////////////////////////////////////
    // SHADING (EDL) THICKNESS
    ////////////////////////////////////////////

    this._shadingThicknessSliderLimit =
      {
        min: 0.2,
        max: 10,
      };

    this._shadingThicknessSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._shadingThicknessSliderLimit.min,
        this._shadingThicknessSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Ensures that paseed value of points will be <= to total point count from
   * the point cloud.
   *
   * @param   {number}  exactPointCountAsNumber   value of max points (as used in viewer), e.g. 2500000
   * @returns {number}                            value of max points that are for sure <= than total number of points in point cloud
   * @private
   */
  _clampMaxVisiblePointsValueToMax (exactPointCountAsNumber)
  {
    return Math.min (exactPointCountAsNumber, this.props.viewerInterfaceForUi.getPointCount());
  }

  //////////////////////////////////////////////////////////////////////////////
  // ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called whenever a property that is affected by quality presets is changed
   * (these are e.g. point shape type, point size type, etc., to see which
   * properties belong here, see DisplayQualityPresetDefinition).
   * Because when user changes a property, than current configuration no
   * longer equals to a quality preset.
   *
   * (note: we assume that properties affected by quality presets are changed
   * only from UI, which may not be entirely true, but whatever..)
   *
   * @private
   */
  _flagCustomQuality()
  {
    this._displaySettings.displayQuality = Enums.DisplayQualityPresets.CUSTOM_QUALITY;
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////
  // TYPEDEFS
  //////////////////////////////////////////////////////////////

  /**
   * Change callback of react-numeric-input (<NumericInput>).
   *
   * @function  NumericInputOnChangeCallback
   * @param     {number}                      valueAsNumber   current input value as number
   * @param     {string}                      valueAsString   current input value as string
   */


  /**
   * Object that represents definition of option for react-select component
   * (<Select>). Also passed as value in onChange() callbacks.
   *
   * @typedef   {Object}  ReactSelectOption
   * @property  {*}       value                     internal value
   * @property  {string}  label                     name that is displayed
   */

  /**
   * Change callback of react-numeric-input (<NumericInput>).
   *
   * @function  SelectOnChangeCallback
   * @param     {ReactSelectOption}     selectedOption   currently selected option
   */


  /**
   * Object that represents definition of the current state of the react-toggle
   * (<Toggle>). I think it's a classic Event, but I'm not sure and it
   * doesn't matter. What is important that the current toggle value can be
   * accessed by looking into "target.value".
   *
   * @typedef   {Object}  ReactToggleEvent
   * @property  {*}       target            toggle current value is stored in target.value
   */

  /**
   * Change callback of react-toggle (<Toggle>).
   *
   * @function  ToggleOnChangeCallback
   * @param     {ReactToggleEvent}     event   object containing current toggle value
   */


  /**
   * Change callback of rc-slider (<Slider>).
   *
   * @function  SliderOnChangeCallback
   * @param     {number}                value   current slider's value
   */


  /**
   * Object representing current color from color picker library rc-color-picker
   * (<ColorPicker>).
   *
   * @typedef   {Object}  ColorPickerValue
   * @property  {string}  color             current color as hex string (e.g. "#813232")
   * @property  {number}  alpha             number between 0 and 100 that represents alpha of the color
   * @property  {boolean} open
   */

  /**
   * Change callback of rc-color-picker (<ColorPicker>).
   *
   * @function  ColorPickerOnChangeCallback
   * @param     {ColorPickerValue}          value
   */

  //////////////////////////////////////////////////////////////

  /**
   * @function {SelectOnChangeCallback}
   */
  _qualityPresetOnChange = (selectedOption) =>
  {
    const selectedQualityPreset = selectedOption.value;

    if (selectedQualityPreset !== Enums.DisplayQualityPresets.CUSTOM_QUALITY)
    {
      DisplayQualitySettingsUtils.setDisplayQualityFromPreset (selectedQualityPreset, this.props.viewerInterfaceForUi.getStore());
    }

    this._displaySettings.displayQuality = selectedQualityPreset;

    this.forceUpdate();
  };

  /**
   * @function {NumericInputOnChangeCallback}
   */
  _maxVisiblePointsOnChange = (valueAsNumber, valueAsString) =>
  {
    const valueForViewer =
      ValueAndNameConvertors.settingsDisplayWindow.maxVisiblePoints.valueConversion.uiToViewer (valueAsNumber);

    this._displaySettings.displayMaxVisiblePoints = this._clampMaxVisiblePointsValueToMax (valueForViewer);
  };

  /**
   * @function {SelectOnChangeCallback}
   */
  _pointQualityOnChange = (selectedOption) =>
  {
    this._materialSettings.pointShape = selectedOption.value;
  };

  /**
   * @function {SelectOnChangeCallback}
   */
  _pointSizeTypeOnChange = (selectedOption) =>
  {
    this._materialSettings.pointSizeType = selectedOption.value;

    // point size (which may be changed when point size type is constant) also
    // affects rendering when in adaptive mode, size 1 looks ok for adaptive
    // mode, so we force change to it when turning adaptive on
    // (adaptive with point sizes larger than 1 usually look bad)
    if (selectedOption.value === Enums.MaterialSettings.pointSizeType.ADAPTIVE)
    {
      this._materialSettings.pointSize = 1;
    }
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _pointSizeOnChange = (value) =>
  {
    this._materialSettings.pointSize = value;
  };

  /**
   * Value is a float number between 0 and 1.
   *
   * @function {SliderOnChangeCallback}
   */
  _levelOfDetailOnChange = (value) =>
  {
    //this._displaySettings.displayMinNodePixelSize = this._convertLevelOfDetailValue (value, true);

    this._displaySettings.displayMinNodePixelSize =
      ValueAndNameConvertors.settingsDisplayWindow.levelOfDetail.valueConversion.uiToViewer (value);
  };

  /**
   * Value is number between 0 and 1.
   *
   * @function {SliderOnChangeCallback}
   */
  _resolutionCoeffOnChange = (value) =>
  {
    this._displaySettings.displayResolutionCoeff =
      ValueAndNameConvertors.settingsDisplayWindow.resolution.valueConversion.uiToViewer (value);
  };

  /**
   * @function {ToggleOnChangeCallback}
   */
  _shadingOnChange = (event) =>
  {
    const value = event.target.checked;

    this._materialSettings.useEDL = value;
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _shadingStrengthOnChange = (value) =>
  {
    this._materialSettings.edlStrength = value;
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _shadingThicknessOnChange = (value) =>
  {
    this._materialSettings.edlRadius = value;
  };

  /**
   * @function {SelectOnChangeCallback}
   */
  _shadingQualityOnChange = (selectedOption) =>
  {
    this._materialSettings.edlNeighborCount = selectedOption.value;
  };

  /**
   * @function {ColorPickerOnChangeCallback}
   */
  _displayBackgroundColorChangeFromPicker = ({color: hexColor}) =>
  {
    this._displayBackgroundColorHelper.setStyle(hexColor);

    // save into store as array, since that's how colors are stored in it
    this._displaySettings.displayBackgroundColor = [
      this._displayBackgroundColorHelper.r,
      this._displayBackgroundColorHelper.g,
      this._displayBackgroundColorHelper.b,

      // Don't change the alpha, leave it be with its current value.
      // It's not necessary for user to change alpha, so we forbid that, which
      // is good because color picker widget takes up less space.
      this._displaySettings.displayBackgroundColor[3],
    ];

    // Note: when the color is e.g. black or white, or generally is located
    // near the left edge of color picker panel visualization, the color picker
    // will behave strangely if panel version of it is used (ColorPickerPanel),
    // so that's why we need to use popup-version (ColorPicker)
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    ///////////////////////////////////////////
    // PREPARATION
    ///////////////////////////////////////////

    /////////////////////////////
    // BACKGROUND COLOR
    /////////////////////////////

    const displayBackgroundColorHexCss = `#${this._displayBackgroundColorHelper.getHexString()}`;

    /////////////////////////////
    // SETTINGS
    /////////////////////////////

    // We need to specify which options to display in settings, and under
    // which names. To do that, we have to convert enum value to corresponding
    // UI names.

    const converter = ValueAndNameConvertors.settingsDisplayWindow;

    const pointQualityOptions =
      [
        Enums.MaterialSettings.pointShape.SQUARE,
        Enums.MaterialSettings.pointShape.CIRCLE,
        Enums.MaterialSettings.pointShape.PARABOLOID,
        Enums.MaterialSettings.pointShape.SPLAT,
      ].map (pointShapeEnumValue =>
      {
        return {
          value: pointShapeEnumValue,
          label: converter.pointQuality.nameConversion.viewerToUiName (pointShapeEnumValue),
        }
      });

    const pointSizeTypeOptions =
      [
        Enums.MaterialSettings.pointSizeType.FIXED,
        Enums.MaterialSettings.pointSizeType.ADAPTIVE,
      ].map (pointSizeEnumValue =>
      {
        return {
          value: pointSizeEnumValue,
          label: converter.pointSizeType.nameConversion.viewerToUiName (pointSizeEnumValue),
        }
      });

    const qualityPresetOptions =
      [
        Enums.DisplayQualityPresets.HIDEOUS_QUALITY,
        Enums.DisplayQualityPresets.VERY_LOW_QUALITY,
        Enums.DisplayQualityPresets.LOW_QUALITY,
        Enums.DisplayQualityPresets.MEDIUM_QUALITY,
        Enums.DisplayQualityPresets.HIGH_QUALITY,
        Enums.DisplayQualityPresets.VERY_HIGH_QUALITY,
        Enums.DisplayQualityPresets.BEAUTIFUL_QUALITY,
        Enums.DisplayQualityPresets.CUSTOM_QUALITY,
      ].map (qualityPresetEnumValue =>
      {
        return {
          value: qualityPresetEnumValue,
          label: converter.qualityPreset.nameConversion.viewerToUiName (qualityPresetEnumValue),
        }
      });

    ///////////////////////////////////////////
    // RENDERING
    ///////////////////////////////////////////

    // Be careful - some UI widgets work with different data range of property
    // than how property is stored in viewer. We have to convert.

    return (
      <ContentWindow
        {...this.props}
        caption="Display Settings"
        cssClass="settings-display"
        ref={this._showHideSlideComponentRef}
      >
        <ContentSection caption="Quality">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsDisplayWindow__qualityPreset}>
              <div>Quality Preset</div>
              <div>
                <Select
                  autosize={true}
                  className="select-input"
                  value={this._displaySettings.displayQuality}
                  onChange={this._qualityPresetOnChange}
                  options={qualityPresetOptions}
                  clearable={false}
                  searchable={false}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsDisplayWindow__maxVisiblePoints}>
              <div>Maximum visible points</div>
              <div>
                <NumericInput
                  mobile={true}
                  className="numeric-input"
                  min={0.01}
                  max={converter.maxVisiblePoints.valueConversion.viewerToUi (this.props.viewerInterfaceForUi.getPointCount())}
                  value={converter.maxVisiblePoints.valueConversion.viewerToUi (
                    this._clampMaxVisiblePointsValueToMax (this._displaySettings.displayMaxVisiblePoints)
                  )}
                  step={0.5}
                  precision={1}
                  onChange={this._maxVisiblePointsOnChange}
                />
                <div className="max-visible-points-millions-text">millions</div>
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsDisplayWindow__pointShapeQuality}>
              <div>Point shape quality</div>
              <div>
                <Select
                  className="select-input"
                  value={this._materialSettings.pointShape}
                  onChange={this._pointQualityOnChange}
                  options={pointQualityOptions}
                  clearable={false}
                  searchable={false}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsDisplayWindow__pointSizingType}>
              <div>Point sizing type</div>
              <div>
                <Select
                  className="select-input"
                  value={this._materialSettings.pointSizeType}
                  onChange={this._pointSizeTypeOnChange}
                  options={pointSizeTypeOptions}
                  clearable={false}
                  searchable={false}
                />
              </div>
            </SettingOption>

            {(this._materialSettings.pointSizeType === Enums.MaterialSettings.pointSizeType.FIXED) &&
            <SettingOption
              explanationNew={localization.settingsDisplayWindow__pointSize}>
              <div>Point size</div>
              <div>
                <SliderWithTooltip
                  value={this._materialSettings.pointSize}
                  onChange={this._pointSizeOnChange}
                  min={this._pointSizeSliderLimit.min}
                  max={this._pointSizeSliderLimit.max}
                  step={0.1}
                  marks={
                    {
                      [this._pointSizeSliderLimit.min]: "small",
                      [this._pointSizeSliderLimit.max]: "large",
                    }
                  }
                  tipFormatter={this._pointSizeSliderTipFormatter}
                />
              </div>
            </SettingOption>
            }

            <SettingOption
              explanationNew={localization.settingsDisplayWindow__levelOfDetail}>
              <div>Level of Detail</div>
              <div>
                <SliderWithTooltip
                  value={converter.levelOfDetail.valueConversion.viewerToUi (this._displaySettings.displayMinNodePixelSize)}
                  onChange={this._levelOfDetailOnChange}
                  min={this._levelOfDetailSliderLimit.min}
                  max={this._levelOfDetailSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._levelOfDetailSliderLimit.min]: "low",
                      [this._levelOfDetailSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._levelOfDetailSliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsDisplayWindow__resolutionQuality}>
              <div>Resolution quality</div>
              <div>
                <SliderWithTooltip
                  value={converter.resolution.valueConversion.viewerToUi (this._displaySettings.displayResolutionCoeff)}
                  onChange={this._resolutionCoeffOnChange}
                  min={this._resolutionQualitySliderLimit.min}
                  max={this._resolutionQualitySliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._resolutionQualitySliderLimit.min]: "low",
                      [this._resolutionQualitySliderLimit.max]: "normal",
                    }
                  }
                  tipFormatter={this._resolutionQualitySliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsDisplayWindow__shading}>
              <div>Shading</div>
              <div>
                <Toggle
                  className="toggle-input"
                  checked={this._materialSettings.useEDL}
                  onChange={this._shadingOnChange}
                />
              </div>
            </SettingOption>

            {this._materialSettings.useEDL &&
            <React.Fragment>
              <SettingOption
                explanationNew={localization.settingsDisplayWindow__shadingStrength}>
                <div>Shading Strength</div>
                <div>
                  <SliderWithTooltip
                    value={this._materialSettings.edlStrength}
                    onChange={this._shadingStrengthOnChange}
                    min={this._shadingStrengthSliderLimit.min}
                    max={this._shadingStrengthSliderLimit.max}
                    step={0.1}
                    marks={
                      {
                        [this._shadingStrengthSliderLimit.min]: "low",
                        [this._shadingStrengthSliderLimit.max]: "high",
                      }
                    }
                    tipFormatter={this._shadingStrengthSliderTipFormatter}
                  />
                </div>
              </SettingOption>

              <SettingOption
                explanationNew={localization.settingsDisplayWindow__shadingThickness}>
                <div>Shading Thickness</div>
                <div>
                  <SliderWithTooltip
                    value={this._materialSettings.edlRadius}
                    onChange={this._shadingThicknessOnChange}
                    min={this._shadingThicknessSliderLimit.min}
                    max={this._shadingThicknessSliderLimit.max}
                    step={0.1}
                    marks={
                      {
                        [this._shadingThicknessSliderLimit.min]: "low",
                        [this._shadingThicknessSliderLimit.max]: "high",
                      }
                    }
                    tipFormatter={this._shadingThicknessSliderTipFormatter}
                  />
                </div>
              </SettingOption>

              <SettingOption
                explanationNew={localization.settingsDisplayWindow__shadingQuality}>
                <div>Shading Quality</div>
                <div>
                  <Select
                    className="select-input"
                    value={this._materialSettings.edlNeighborCount}
                    onChange={this._shadingQualityOnChange}
                    options={
                      [
                        // (number of EDL neighbors must be a power of 2!)
                        {
                          value: 2,
                          label: "Low",
                        },
                        {
                          value: 4,
                          label: "Medium",
                        },
                        {
                          value: 8,
                          label: "High",
                        },
                        {
                          value: 16,
                          label: "Very High",
                        },
                      ]
                    }
                    clearable={false}
                    searchable={false}
                  />
                </div>
              </SettingOption>
            </React.Fragment>
            }
          </SettingsOptions>
        </ContentSection>

        <ContentSection caption="Other">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsDisplayWindow__backgroundColor}>
              <div>Background color</div>
              <div>
                <ColorPicker
                  color={displayBackgroundColorHexCss}
                  enableAlpha={false}
                  onChange={this._displayBackgroundColorChangeFromPicker}
                  //placement="topLeft"
                  className="color-picker-input"
                />
              </div>
            </SettingOption>
          </SettingsOptions>
        </ContentSection>

      </ContentWindow>
    );
  }
}

Object.assign (SettingsDisplayWindow.prototype,
  ContentWindowSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {SettingsDisplayWindow};
