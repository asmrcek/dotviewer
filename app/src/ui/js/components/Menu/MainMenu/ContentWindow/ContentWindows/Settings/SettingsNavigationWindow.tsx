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

// TODO [test]
//const SettingOptionWithExplanation = withExplanation(SettingOption);


import {ContentWindowSubClassMixin} from "../../ContentWindowSubClassMixin";

import NumericInput from "react-numeric-input";
import Select from "react-select";
import Slider, { createSliderWithTooltip } from "rc-slider";

const SliderWithTooltip = createSliderWithTooltip (Slider);

import Toggle from "react-toggle";

import {MiscUtils} from "../../../../../../../../viewer/js/utils/MiscUtils";

import {
  formatNormalizedValueToPercentString,
  generateConverterAbsoluteRangeValueToNormalized,
  ValueAndNameConvertors,
} from "../../../../../../other/Settings/ValueAndNameConvertors";

import {DisplayQualitySettingsUtils} from "../../../../../../other/Settings/DisplayQualitySettings";
import {StyledScrollbar} from "../../../../../../widgets/Scrollbar/StyledScrollbar";
import {withExplanation} from "../../../../../../hoc/withExplanation";

import {localization} from "../../../../../../other/Localization/Localization";
import {
  displayBackgroundColorSelector, dragNavDollySpeedSelector,
  dragNavPanSpeedKeyboardSelector,
  dragNavRotationSpeedSelector,
  flyNavPanSpeedKeyboardSelector,
  flyNavPanSpeedMouseSelector,
  flyNavRotationSpeedSelector,
  orbitNavDollySpeedSelector,
  orbitNavPanSpeedKeyboardSelector,
  orbitNavPanSpeedMouseSelector,
  orbitNavRotationSpeedSelector
} from "../../../../../../../../store/selectors";
import {reduxActionsUiOld} from "../../../../../../../../store/StateManager";
import {
  changeDragNavDollySpeed,
  changeDragNavPanSpeedKeyboard,
  changeDragNavRotationSpeed,
  changeFlyNavPanSpeedKeyboard,
  changeFlyNavPanSpeedMouse,
  changeFlyNavRotationSpeed,
  changeOrbitNavDollySpeed,
  changeOrbitNavPanSpeedKeyboard,
  changeOrbitNavPanSpeedMouse,
  changeOrbitNavRotationSpeed
} from "../../../../../../../../store/actions";

////////////////////////////////////////////////////////////////////////////////

/**
 * Renders the Coloring window of the Main Menu.
 *
 * @mixes ContentWindowSubClassMixin
 */
class SettingsNavigationWindow extends Component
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

    const reduxStoreUiOld = this.props.viewerInterfaceForUi.getStore();
    const reduxWatchUiOld = this.props.viewerInterfaceForUi.getStoreWatcher();

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    ////////////////////////////////////////////////
    //
    ////////////////////////////////////////////////

    reduxWatchUiOld.watchChange(
      {
        selector: orbitNavPanSpeedMouseSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "orbitNavPanSpeedMouseSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: orbitNavPanSpeedKeyboardSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "orbitNavPanSpeedKeyboardSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: orbitNavRotationSpeedSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "orbitNavRotationSpeedSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: orbitNavDollySpeedSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "orbitNavDollySpeedSelector ui",
      });

    // this._navigationSettingsOrbit = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     panSpeedMouse:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.panSpeedMouse,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     panSpeedKeyboard:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.panSpeedKeyboard,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     rotationSpeed:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.rotationSpeed,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     dollySpeed:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.orbitNav.dollySpeed,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //   });

    reduxWatchUiOld.watchChange(
      {
        selector: flyNavPanSpeedMouseSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "flyNavPanSpeedMouseSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: flyNavPanSpeedKeyboardSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "flyNavPanSpeedKeyboardSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: flyNavRotationSpeedSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "flyNavRotationSpeedSelector ui",
      });

    // this._navigationSettingsFly = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     panSpeedMouse:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.flyNav.panSpeedMouse,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     panSpeedKeyboard:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.flyNav.panSpeedKeyboard,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     rotationSpeed:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.flyNav.rotationSpeed,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //   });

    reduxWatchUiOld.watchChange(
      {
        selector: dragNavPanSpeedKeyboardSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "dragNavPanSpeedKeyboardSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: dragNavRotationSpeedSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "dragNavRotationSpeedSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: dragNavDollySpeedSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "dragNavDollySpeedSelector ui",
      });

    // this._navigationSettingsDrag = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     panSpeedKeyboard:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.dragNav.panSpeedKeyboard,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     rotationSpeed:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.dragNav.rotationSpeed,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     dollySpeed:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.dragNav.dollySpeed,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //   });

    ////////////////////////////////////////////////////////////
    // RENDER COMPONENTS MISC
    ////////////////////////////////////////////////////////////

    //////////////////////////////////////////////
    // ORBIT NAVIGATION
    //////////////////////////////////////////////

    /////////////////////////
    // PAN SPEED MOUSE
    /////////////////////////

    this._panSpeedMouseOrbitSliderLimit =
      {
        min: 0.1,
        max: 5,
      };

    this._panSpeedMouseOrbitSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
      this._panSpeedMouseOrbitSliderLimit.min,
      this._panSpeedMouseOrbitSliderLimit.max,
      false,
      formatNormalizedValueToPercentString,
    );

    /////////////////////////
    // PAN SPEED KEYBOARD
    /////////////////////////

    this._panSpeedKeyboardOrbitSliderLimit =
      {
        min: 0.05,
        max: 5,
      };

    this._panSpeedKeyboardOrbitSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._panSpeedKeyboardOrbitSliderLimit.min,
        this._panSpeedKeyboardOrbitSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    /////////////////////////
    // ROTATION SPEED
    /////////////////////////

    this._rotationSpeedOrbitSliderLimit =
      {
        min: 0.1,
        max: 5,
      };

    this._rotationSpeedOrbitSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._rotationSpeedOrbitSliderLimit.min,
        this._rotationSpeedOrbitSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    /////////////////////////
    // DOLLY SPEED
    /////////////////////////

    // dolly speed has a fucking complex range, it's like 0.1 to 0.99
    // and inverted (lower value means bigger etc.), so we will do it "safely"
    // and use normalized value (i.e. [0,1] interval) in UI, and we will let
    // value conversion functions to handle conversions. So look into the
    // ValueAndNameConvertors.js, where we actually define limits for the
    // value of dolly speed
    this._dollySpeedOrbitSliderLimit =
      {
        min: 0,
        max: 1,
      };

    this._dollySpeedOrbitSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._dollySpeedOrbitSliderLimit.min,
        this._dollySpeedOrbitSliderLimit.max,
        // watch out, even though dolly speed has inverted range, at this time
        // we're generating function for tool tip formatter which operates
        // on normalized range [0,1], so we don't invert!
        false,
        formatNormalizedValueToPercentString,
      );

    //////////////////////////////////////////////
    // FLY NAVIGATION
    //////////////////////////////////////////////

    /////////////////////////
    // PAN SPEED MOUSE
    /////////////////////////

    this._panSpeedMouseFlySliderLimit =
      {
        min: 0.1,
        max: 5,
      };

    this._panSpeedMouseFlySliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._panSpeedMouseFlySliderLimit.min,
        this._panSpeedMouseFlySliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    /////////////////////////
    // PAN SPEED KEYBOARD
    /////////////////////////

    this._panSpeedKeyboardFlySliderLimit =
      {
        min: 0.1,
        max: 500,
      };

    this._panSpeedKeyboardFlySliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._panSpeedKeyboardFlySliderLimit.min,
        this._panSpeedKeyboardFlySliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    /////////////////////////
    // ROTATION SPEED
    /////////////////////////

    this._rotationSpeedFlySliderLimit =
      {
        min: 0.1,
        max: 5,
      };

    this._rotationSpeedFlySliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._rotationSpeedFlySliderLimit.min,
        this._rotationSpeedFlySliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    //////////////////////////////////////////////
    // DRAG NAVIGATION
    //////////////////////////////////////////////

    /////////////////////////
    // PAN SPEED KEYBOARD
    /////////////////////////

    this._panSpeedKeyboardDragSliderLimit =
      {
        min: 0.05,
        max: 10,
      };

    this._panSpeedKeyboardDragSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._panSpeedKeyboardDragSliderLimit.min,
        this._panSpeedKeyboardDragSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    /////////////////////////
    // ROTATION SPEED
    /////////////////////////

    this._rotationSpeedDragSliderLimit =
      {
        min: 0.1,
        max: 3,
      };

    this._rotationSpeedDragSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._rotationSpeedDragSliderLimit.min,
        this._rotationSpeedDragSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );

    /////////////////////////
    // DOLLY SPEED
    /////////////////////////

    this._dollySpeedDragSliderLimit =
      {
        min: 0.01,
        max: 1,
      };

    this._dollySpeedDragSliderTipFormatter =
      generateConverterAbsoluteRangeValueToNormalized (
        this._dollySpeedDragSliderLimit.min,
        this._dollySpeedDragSliderLimit.max,
        false,
        formatNormalizedValueToPercentString,
      );
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  ////////////////////////////////////////
  // ORBIT NAVIGATION
  ////////////////////////////////////////

  /**
   * @function {SliderOnChangeCallback}
   */
  _panSpeedMouseOrbitOnChange = (value) =>
  {
    //this._navigationSettingsOrbit.panSpeedMouse = value;

    reduxActionsUiOld.changeOrbitNavPanSpeedMouse (value);
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _panSpeedKeyboardOrbitOnChange = (value) =>
  {
    //this._navigationSettingsOrbit.panSpeedKeyboard = value;

    reduxActionsUiOld.changeOrbitNavPanSpeedKeyboard (value);
  };
  /**
   * @function {SliderOnChangeCallback}
   */
  _rotationSpeedOrbitOnChange = (value) =>
  {
    //this._navigationSettingsOrbit.rotationSpeed = value;

    reduxActionsUiOld.changeOrbitNavRotationSpeed (value);
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _dollySpeedOrbitOnChange = (value) =>
  {
    // this._navigationSettingsOrbit.dollySpeed =
    //   ValueAndNameConvertors.settingsNavigationWindow.orbitNav.dollySpeed.valueConversion.uiToViewer (value);

    const valueConv = ValueAndNameConvertors.settingsNavigationWindow.orbitNav.dollySpeed.valueConversion.uiToViewer (value);

    reduxActionsUiOld.changeOrbitNavDollySpeed (valueConv);
  };

  ////////////////////////////////////////
  // FLY NAVIGATION
  ////////////////////////////////////////

  /**
   * @function {SliderOnChangeCallback}
   */
  _panSpeedMouseFlyOnChange = (value) =>
  {
    //this._navigationSettingsFly.panSpeedMouse = value;

    reduxActionsUiOld.changeFlyNavPanSpeedMouse (value);
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _panSpeedKeyboardFlyOnChange = (value) =>
  {
    //this._navigationSettingsFly.panSpeedKeyboard = value;

    reduxActionsUiOld.changeFlyNavPanSpeedKeyboard (value);
  };
  /**
   * @function {SliderOnChangeCallback}
   */
  _rotationSpeedFlyOnChange = (value) =>
  {
    //this._navigationSettingsFly.rotationSpeed = value;

    reduxActionsUiOld.changeFlyNavRotationSpeed (value);
  };

  ////////////////////////////////////////
  // DRAG NAVIGATION
  ////////////////////////////////////////

  /**
   * @function {SliderOnChangeCallback}
   */
  _panSpeedKeyboardDragOnChange = (value) =>
  {
    //this._navigationSettingsDrag.panSpeedKeyboard = value;

    reduxActionsUiOld.changeDragNavPanSpeedKeyboard (value);
  };
  /**
   * @function {SliderOnChangeCallback}
   */
  _rotationSpeedDragOnChange = (value) =>
  {
    //this._navigationSettingsDrag.rotationSpeed = value;

    reduxActionsUiOld.changeDragNavRotationSpeed (value);
  };

  /**
   * @function {SliderOnChangeCallback}
   */
  _dollySpeedDragOnChange = (value) =>
  {
    //this._navigationSettingsDrag.dollySpeed = value;

    reduxActionsUiOld.changeDragNavDollySpeed (value);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const converter = ValueAndNameConvertors.settingsNavigationWindow;

    return (
      <ContentWindow
        {...this.props}
        caption="Navigation Settings"
        cssClass="settings-navigation"
        ref={this._showHideSlideComponentRef}
      >
        <ContentSection caption="Orbit Navigation">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsNavigationWindow__orbitNav_panSpeedMouse}>
              <div>Pan speed</div>
              <div>
                <SliderWithTooltip
                  value={orbitNavPanSpeedMouseSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._panSpeedMouseOrbitOnChange}
                  min={this._panSpeedMouseOrbitSliderLimit.min}
                  max={this._panSpeedMouseOrbitSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._panSpeedMouseOrbitSliderLimit.min]: "low",
                      [this._panSpeedMouseOrbitSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._panSpeedMouseOrbitSliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__orbitNav_panSpeedKeyboard}>
              <div>Pan speed (keyboard)</div>
              <div>
                <SliderWithTooltip
                  value={orbitNavPanSpeedKeyboardSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._panSpeedKeyboardOrbitOnChange}
                  min={this._panSpeedKeyboardOrbitSliderLimit.min}
                  max={this._panSpeedKeyboardOrbitSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._panSpeedKeyboardOrbitSliderLimit.min]: "low",
                      [this._panSpeedKeyboardOrbitSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._panSpeedKeyboardOrbitSliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__orbitNav_rotationSpeed}>
              <div>Rotation speed</div>
              <div>
                <SliderWithTooltip
                  value={orbitNavRotationSpeedSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._rotationSpeedOrbitOnChange}
                  min={this._rotationSpeedOrbitSliderLimit.min}
                  max={this._rotationSpeedOrbitSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._rotationSpeedOrbitSliderLimit.min]: "low",
                      [this._rotationSpeedOrbitSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._rotationSpeedOrbitSliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__orbitNav_dollySpeed}>
              <div>Zoom speed</div>
              <div>
                <SliderWithTooltip
                  value={converter.orbitNav.dollySpeed.valueConversion.viewerToUi (orbitNavDollySpeedSelector(this.props.viewerInterfaceForUi.getStore().getState()))}
                  onChange={this._dollySpeedOrbitOnChange}
                  min={this._dollySpeedOrbitSliderLimit.min}
                  max={this._dollySpeedOrbitSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._dollySpeedOrbitSliderLimit.min]: "low",
                      [this._dollySpeedOrbitSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._dollySpeedOrbitSliderTipFormatter}
                />
              </div>
            </SettingOption>

          </SettingsOptions>
        </ContentSection>

        <ContentSection caption="Fly Navigation">
          <SettingsOptions>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__flyNav_panSpeedMouse}>
              <div>Pan speed</div>
              <div>
                <SliderWithTooltip
                  value={flyNavPanSpeedMouseSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._panSpeedMouseFlyOnChange}
                  min={this._panSpeedMouseFlySliderLimit.min}
                  max={this._panSpeedMouseFlySliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._panSpeedMouseFlySliderLimit.min]: "low",
                      [this._panSpeedMouseFlySliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._panSpeedMouseFlySliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__flyNav_panSpeedKeyboard}>
              <div>Fly speed</div>
              <div>
                <SliderWithTooltip
                  value={flyNavPanSpeedKeyboardSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._panSpeedKeyboardFlyOnChange}
                  min={this._panSpeedKeyboardFlySliderLimit.min}
                  max={this._panSpeedKeyboardFlySliderLimit.max}
                  step={0.1}
                  marks={
                    {
                      [this._panSpeedMouseFlySliderLimit.min]: "low",
                      [this._panSpeedMouseFlySliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._panSpeedKeyboardFlySliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__flyNav_rotationSpeed}>
              <div>Look-around speed</div>
              <div>
                <SliderWithTooltip
                  value={flyNavRotationSpeedSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._rotationSpeedFlyOnChange}
                  min={this._rotationSpeedFlySliderLimit.min}
                  max={this._rotationSpeedFlySliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._rotationSpeedFlySliderLimit.min]: "low",
                      [this._rotationSpeedFlySliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._rotationSpeedFlySliderTipFormatter}
                />
              </div>
            </SettingOption>

          </SettingsOptions>
        </ContentSection>

        <ContentSection caption="Drag Navigation">
          <SettingsOptions>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__dragNav_panSpeedKeyboard}>
              <div>Pan speed (keyboard)</div>
              <div>
                <SliderWithTooltip
                  value={dragNavPanSpeedKeyboardSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._panSpeedKeyboardDragOnChange}
                  min={this._panSpeedKeyboardDragSliderLimit.min}
                  max={this._panSpeedKeyboardDragSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._panSpeedKeyboardDragSliderLimit.min]: "low",
                      [this._panSpeedKeyboardDragSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._panSpeedKeyboardDragSliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__dragNav_rotationSpeed}>
              <div>Rotation speed</div>
              <div>
                <SliderWithTooltip
                  value={dragNavRotationSpeedSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._rotationSpeedDragOnChange}
                  min={this._rotationSpeedDragSliderLimit.min}
                  max={this._rotationSpeedDragSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._rotationSpeedDragSliderLimit.min]: "low",
                      [this._rotationSpeedDragSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._rotationSpeedDragSliderTipFormatter}
                />
              </div>
            </SettingOption>

            <SettingOption
              explanationNew={localization.settingsNavigationWindow__dragNav_dollySpeed}>
              <div>Dolly speed</div>
              <div>
                <SliderWithTooltip
                  value={dragNavDollySpeedSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                  onChange={this._dollySpeedDragOnChange}
                  min={this._dollySpeedDragSliderLimit.min}
                  max={this._dollySpeedDragSliderLimit.max}
                  step={0.01}
                  marks={
                    {
                      [this._dollySpeedDragSliderLimit.min]: "low",
                      [this._dollySpeedDragSliderLimit.max]: "high",
                    }
                  }
                  tipFormatter={this._dollySpeedDragSliderTipFormatter}
                />
              </div>
            </SettingOption>

          </SettingsOptions>
        </ContentSection>

      </ContentWindow>
    );
  }
}

Object.assign (SettingsNavigationWindow.prototype,
  ContentWindowSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {SettingsNavigationWindow};
