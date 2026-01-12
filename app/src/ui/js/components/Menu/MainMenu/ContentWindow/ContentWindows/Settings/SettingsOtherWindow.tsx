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
 * Renders the Settings - Limitbox window of the Main Menu.
 *
 * @mixes ContentWindowSubClassMixin
 */
class SettingsOtherWindow extends Component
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

    this._materialSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        clipMode:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.clipMode,
            observedView: ValueVariantTypes.NORMAL,
          },
      });

    this._generalSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        showHelpBar:
          {
            observedPropertyDefinition: store.getObservableStore ().generalSettings.showHelpBar,
            observedView: ValueVariantTypes.NORMAL,
          },

        showStatusIndicator:
          {
            observedPropertyDefinition: store.getObservableStore ().generalSettings.showStatusIndicator,
            observedView: ValueVariantTypes.NORMAL,
          },
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @function {ToggleOnChangeCallback}
   */
  _showHelpBarOnChange = (event) =>
  {
    const value = event.target.checked;

    this._generalSettings.showHelpBar = value;
  };

  /**
   * @function {ToggleOnChangeCallback}
   */
  _showStatusIndicatorOnChange = (event) =>
  {
    const value = event.target.checked;

    this._generalSettings.showStatusIndicator = value;
  };

  /**
   * @function {SelectOnChangeCallback}
   */
  _clipModeOnChange = (selectedOption) =>
  {
    this._materialSettings.clipMode = selectedOption.value;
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
    // SETTINGS
    /////////////////////////////

    // We need to specify which options to display in settings, and under
    // which names. To do that, we have to convert enum value to corresponding
    // UI names.

    const converter = ValueAndNameConvertors.settingsLimitboxWindow;

    const limitboxClipModeOptions =
      [
        Enums.MaterialSettings.clipMode.OUTSIDE,
        Enums.MaterialSettings.clipMode.INSIDE,
        //Enums.MaterialSettings.clipMode.HIGHLIGHT_INSIDE,
      ].map (clipModeEnumValue =>
      {
        return {
          value: clipModeEnumValue,
          label: converter.clipMode.nameConversion.viewerToUiName (clipModeEnumValue),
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
        caption="Other Settings"
        cssClass="settings-other"
        ref={this._showHideSlideComponentRef}
      >
        <ContentSection caption="General Settings">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsOtherWindow__showHelpBar}>
              <div>Show help bar</div>
              <div>
                <Toggle
                  className="toggle-input"
                  checked={this._generalSettings.showHelpBar}
                  onChange={this._showHelpBarOnChange}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsOtherWindow__showStatusIndicator}>
              <div>Show status indicators</div>
              <div>
                <Toggle
                  className="toggle-input"
                  checked={this._generalSettings.showStatusIndicator}
                  onChange={this._showStatusIndicatorOnChange}
                />
              </div>
            </SettingOption>
          </SettingsOptions>
        </ContentSection>

        <ContentSection caption="Limitbox Settings">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsOtherWindow__limitboxClippingMode}>
              <div>Clipping mode</div>
              <div>
                <Select
                  autosize={true}
                  className="select-input"
                  value={this._materialSettings.clipMode}
                  onChange={this._clipModeOnChange}
                  options={limitboxClipModeOptions}
                  clearable={false}
                  searchable={false}
                />
              </div>
            </SettingOption>
          </SettingsOptions>
        </ContentSection>

      </ContentWindow>
    );
  }
}

Object.assign (SettingsOtherWindow.prototype,
  ContentWindowSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {SettingsOtherWindow};
