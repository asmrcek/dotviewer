import React, {Component} from "react";
import {ContentWindow} from "../../ContentWindow";
import {ContentSection} from "../../ContentSection";
import {SettingsOptions} from "../../ContentWidgets/SettingOptions";
import {SettingOption} from "../../ContentWidgets/SettingOption";
import {ContentWindowSubClassMixin} from "../../ContentWindowSubClassMixin";
import NumericInput from "react-numeric-input";
import Slider, {createSliderWithTooltip} from "rc-slider";
const SliderWithTooltip = createSliderWithTooltip (Slider);
import Toggle from "react-toggle";
import {
  formatNormalizedValueToPercentString,
  formatValueToAngleInDegreesString,
} from "../../../../../../other/Settings/ValueAndNameConvertors";
import {localization} from "../../../../../../other/Localization/Localization";
import {reduxActionsUiOld} from "../../../../../../../../store/StateManager";
import {
  cameraOrthoNearTypeSelector,
  cameraWarnAboutTargetNearSelector,
  currentCameraNavigationCameraFarPerspectiveSelector,
  currentCameraNavigationCameraFovPerspectiveSelector,
  currentCameraNavigationCameraNearPerspectiveSelector
} from "../../../../../../../../store/selectors/cameraSelectors";
import {OrthoCameraNearType} from "../../../../../../../../types/enums";
import {
  MasterCamera
} from "../../../../../../../../viewer/js/view/MasterCamera";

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
        selector: cameraOrthoNearTypeSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "cameraOrthoNearTypeSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: currentCameraNavigationCameraFovPerspectiveSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "currentCameraNavigationCameraFovPerspectiveSelector ui",
      });

    // TODO tmp off, gave problems, probably because we didn't create selectors/reducers etc. for it (we added some of those ad-hoc quickly but still fucked up, never mind, we'll be reworking the UI anyway)
    // reduxWatchUiOld.watchChange(
    //   {
    //     selector: currentCameraNavigationCameraZoomOrthoSelector,
    //     changeCallback: (value) => this.forceUpdate(),
    //     fireOnInit: true,
    //     propertyName: "currentCameraNavigationCameraZoomOrthoSelector ui",
    //   });

    reduxWatchUiOld.watchChange(
      {
        selector: currentCameraNavigationCameraNearPerspectiveSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "currentCameraNavigationCameraNearPerspectiveSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: currentCameraNavigationCameraFarPerspectiveSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "currentCameraNavigationCameraFarPerspectiveSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: cameraWarnAboutTargetNearSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "cameraWarnAboutTargetNearSelector ui",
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
    //this._cameraSettings.cameraFovPerspective = value;

    reduxActionsUiOld.changeCurrentCameraNavigationCameraFovPerspective (value);
  };

  /**
   * @function {NumericInputOnChangeCallback}
   */
  _cameraNearOnChange = (valueAsNumber, valueAsString) =>
  {
    //this._cameraSettings.cameraNear = valueAsNumber;

    reduxActionsUiOld.changeCurrentCameraNavigationCameraNearPerspective(valueAsNumber);
  };

  /**
   * @function {NumericInputOnChangeCallback}
   */
  _cameraFarOnChange = (valueAsNumber, valueAsString) =>
  {
    //this._cameraSettings.cameraFar = valueAsNumber;

    reduxActionsUiOld.changeCurrentCameraNavigationCameraFarPerspective(valueAsNumber);
  };

  /**
   * Value is a float number between 0 and 1.
   *
   * @function {SliderOnChangeCallback}
   */
  _cameraZoomOrthoOnChange = (value) =>
  {
    //this._cameraSettings.cameraZoomOrtho = value

    reduxActionsUiOld.changeCurrentCameraNavigationCameraZoomOrtho(value);
  };

  /**
   * @function {ToggleOnChangeCallback}
   */
  _cameraWarnAboutTargetNearOnChange = (event) =>
  {
    const value = event.target.checked;

    //this._cameraSettings.cameraWarnAboutTargetNear = value;

    reduxActionsUiOld.changeCameraWarnAboutTargetNear(value);
  };

  /**
   * @function {ToggleOnChangeCallback}
   */
  _cameraOrthoNearTypeOnChange = (event) =>
  {
    const checked: boolean = event.target.checked;

    // We have a boolean value coming from checkbox which represents "Near clipping on/off",
    // and "Near clipping" = SAME_NEAR_AS_PERSPECTIVE_CAMERA.
    // We now have to convert the boolean to the appropriate enum.
    const orthoCameraNearType: OrthoCameraNearType =
      checked
        ? OrthoCameraNearType.SAME_NEAR_AS_PERSPECTIVE_CAMERA
        : MasterCamera.ORTHO_CAMERA_NEAR_TYPE_WHEN_NOT_CLIPPED;

    reduxActionsUiOld.changeCameraOrthoNearType(orthoCameraNearType);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  private formatNum(numOrNumAsStr: number | string, cntDecimalPlaces = 3)
  {
    const num = typeof numOrNumAsStr === "number" ? numOrNumAsStr : Number(numOrNumAsStr);

    return num.toFixed(cntDecimalPlaces);
  }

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
              explanationNew={localization.settingsCameraWindow__fieldOfView}
              style={{marginBottom: "0.25rem"}}
            >
              <div>Field of view</div>
              <div>
                <SliderWithTooltip
                  value={currentCameraNavigationCameraFovPerspectiveSelector(this.props.viewerInterfaceForUi.getStore().getState())}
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

        <ContentSection caption="Orthographic Camera">
          <SettingsOptions>
            <SettingOption
              explanationNew={localization.settingsCameraWindow__orthoCameraNearType}>
              <div>Near clipping</div>
              <div>
                <Toggle
                  className="toggle-input"
                  checked={cameraOrthoNearTypeSelector(this.props.viewerInterfaceForUi.getStore().getState()) === OrthoCameraNearType.SAME_NEAR_AS_PERSPECTIVE_CAMERA}
                  onChange={this._cameraOrthoNearTypeOnChange}
                />
              </div>
            </SettingOption>
          </SettingsOptions>
        </ContentSection>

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
                  format={this.formatNum}
                  value={currentCameraNavigationCameraNearPerspectiveSelector(this.props.viewerInterfaceForUi.getStore().getState())}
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
                  format={this.formatNum}
                  // Note that because of using the `formatNum`, the value will
                  // be in practice always "rounded" to 3 decimals (e.g. `1240.068`).
                  // Beware that if the value is something like `2795.936910335157`,
                  // and you change the value (or just click into the input!), it
                  // will fire onChange with something like `2795.936` (actually
                  // `2795.936` due to the way how `toFixed` performs "rounding").
                  // Shouldn't be an issue, but it's something to keep in mind.
                  // This applies to all places where `formatNum` is used.
                  value={currentCameraNavigationCameraFarPerspectiveSelector(this.props.viewerInterfaceForUi.getStore().getState())}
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
                  checked={cameraWarnAboutTargetNearSelector(this.props.viewerInterfaceForUi.getStore().getState())}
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
