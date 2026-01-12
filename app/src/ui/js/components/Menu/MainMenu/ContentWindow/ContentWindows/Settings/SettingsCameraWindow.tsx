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


import {StoreObservation} from "../../../../../../../../viewer/js/store/StoreObservation";
import {ValueVariantTypes} from "../../../../../../../../viewer/js/enums/EnumInfos";
import {MiscUtils} from "../../../../../../../../viewer/js/utils/MiscUtils";
import {Enums} from "../../../../../../../../viewer/js/enums/Enums";
import {
  formatNormalizedValueToPercentString, formatValueToAngleInDegreesString,
  generateConverterAbsoluteRangeValueToNormalized,
  ValueAndNameConvertors,
} from "../../../../../../other/Settings/ValueAndNameConvertors";

import {localization} from "../../../../../../other/Localization/Localization";

////////////////////////////////////////////////////////////////////////////////

/**
 * Renders the Settings - Camera window of the Main Menu.
 *
 * @mixes ContentWindowSubClassMixin
 */
class SettingsCameraWindow extends Component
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

    this._cameraSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        cameraFovPerspective:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraFovPerspective,
            observedView: ValueVariantTypes.NORMAL,
          },

        cameraZoomOrtho:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraZoomOrtho,
            observedView: ValueVariantTypes.NORMAL,
          },

        cameraNear:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraNear,
            observedView: ValueVariantTypes.NORMAL,
          },

        cameraFar:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraFar,
            observedView: ValueVariantTypes.NORMAL,
          },

        cameraWarnAboutTargetNear:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraWarnAboutTargetNear,
            observedView: ValueVariantTypes.NORMAL,
          },
      });

    ////////////////////////////////////////////////////////////
    // RENDER COMPONENTS MISC
    ////////////////////////////////////////////////////////////

    /////////////////////////////////////
    // FOV
    /////////////////////////////////////

    this._cameraFovPerspectiveSliderLimit =
      {
        min: 1,
        max: 179,
      };

    this._cameraFovPerspectiveSliderTipFormatter = formatValueToAngleInDegreesString;

    /////////////////////////////////////
    // ZOOM
    /////////////////////////////////////

    this._cameraZoomOrthoSliderLimit =
      {
        min: 0,
        max: 1,
      };

    this._cameraZoomOrthoSliderTipFormatter = formatNormalizedValueToPercentString;

    /////////////////////////////////////
    // NEAR
    /////////////////////////////////////

    /////////////////////////////////////
    // FAR
    /////////////////////////////////////

    /////////////////////////////////////
    // WARNING ABOUT TARGET
    /////////////////////////////////////
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @function {SliderOnChangeCallback}
   */
  _cameraFovPerspectiveOnChange = (value) =>
  {
    this._cameraSettings.cameraFovPerspective = value;
  };

  /**
   * @function {NumericInputOnChangeCallback}
   */
  _cameraNearOnChange = (valueAsNumber, valueAsString) =>
  {
    this._cameraSettings.cameraNear = valueAsNumber;
  };

  /**
   * @function {NumericInputOnChangeCallback}
   */
  _cameraFarOnChange = (valueAsNumber, valueAsString) =>
  {
    this._cameraSettings.cameraFar = valueAsNumber;
  };

  /**
   * Value is a float number between 0 and 1.
   *
   * @function {SliderOnChangeCallback}
   */
  _cameraZoomOrthoOnChange = (value) =>
  {
    this._cameraSettings.cameraZoomOrtho = value
  };

  /**
   * @function {ToggleOnChangeCallback}
   */
  _cameraWarnAboutTargetNearOnChange = (event) =>
  {
    const value = event.target.checked;

    this._cameraSettings.cameraWarnAboutTargetNear = value;
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    ///////////////////////////////////////////
    // RENDERING
    ///////////////////////////////////////////

    // Be careful - some UI widgets work with different data range of property
    // than how property is stored in viewer. We have to convert.

    return (
      <ContentWindow
        {...this.props}
        caption="Camera Settings"
        cssClass="settings-camera"
        ref={this._showHideSlideComponentRef}
      >
        <ContentSection caption="Perspective Camera">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsCameraWindow__fieldOfView}>
              <div>Field of view</div>
              <div>
                <SliderWithTooltip
                  value={this._cameraSettings.cameraFovPerspective}
                  onChange={this._cameraFovPerspectiveOnChange}
                  min={this._cameraFovPerspectiveSliderLimit.min}
                  max={this._cameraFovPerspectiveSliderLimit.max}
                  step={1}
                  marks={
                    {
                      [this._cameraFovPerspectiveSliderLimit.min]: "small",
                      [this._cameraFovPerspectiveSliderLimit.max]: "large",
                    }
                  }
                  tipFormatter={this._cameraFovPerspectiveSliderTipFormatter}
                />
              </div>
            </SettingOption>
          </SettingsOptions>
        </ContentSection>

        {/*TODO currently hidden, ortho cam not implemented yet*/}
        {/*<ContentSection caption="Orthographic Camera">*/}
          {/*<SettingsOptions>*/}
            {/*<SettingOption*/}
              {/*explanationNew={localization.settingsCameraWindow__zoom}>*/}
              {/*<div>Zoom</div>*/}
              {/*<div>*/}
                {/*<SliderWithTooltip*/}
                  {/*value={this._cameraSettings.cameraZoomOrtho}*/}
                  {/*onChange={this._cameraZoomOrthoOnChange}*/}
                  {/*min={this._cameraZoomOrthoSliderLimit.min}*/}
                  {/*max={this._cameraZoomOrthoSliderLimit.max}*/}
                  {/*step={0.01}*/}
                  {/*marks={*/}
                    {/*{*/}
                      {/*[this._cameraZoomOrthoSliderLimit.min]: "small",*/}
                      {/*[this._cameraZoomOrthoSliderLimit.max]: "large",*/}
                    {/*}*/}
                  {/*}*/}
                  {/*tipFormatter={this._cameraZoomOrthoSliderTipFormatter}*/}
                {/*/>*/}
              {/*</div>*/}
            {/*</SettingOption>*/}
          {/*</SettingsOptions>*/}
        {/*</ContentSection>*/}

        <ContentSection caption="General Settings">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsCameraWindow__near}>
              <div>Near plane</div>
              <div>
                <NumericInput
                  mobile={true}
                  className="numeric-input"
                  min={0.01}
                  max={10000}
                  value={this._cameraSettings.cameraNear}
                  step={0.1}
                  precision={2}
                  onChange={this._cameraNearOnChange}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsCameraWindow__far}>
              <div>Far plane</div>
              <div>
                <NumericInput
                  mobile={true}
                  className="numeric-input"
                  min={1}
                  max={1000000000}
                  value={this._cameraSettings.cameraFar}
                  step={1000}
                  onChange={this._cameraFarOnChange}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsCameraWindow__targetProximityWarning}>
              <div>Target proximity warning</div>
              <div>
                <Toggle
                  className="toggle-input"
                  checked={this._cameraSettings.cameraWarnAboutTargetNear}
                  onChange={this._cameraWarnAboutTargetNearOnChange}
                />
              </div>
            </SettingOption>
          </SettingsOptions>
        </ContentSection>

      </ContentWindow>
    );
  }
}

Object.assign (SettingsCameraWindow.prototype,
  ContentWindowSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {SettingsCameraWindow};
