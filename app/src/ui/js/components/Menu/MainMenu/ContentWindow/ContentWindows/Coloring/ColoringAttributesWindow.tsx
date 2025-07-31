import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import Toggle from "react-toggle";
import NumericInput from "react-numeric-input";
import Select from "react-select";
import Slider, { createSliderWithTooltip } from "rc-slider";
const Range = Slider.Range;

const SliderWithTooltip = createSliderWithTooltip (Slider);

import {ContentWindow} from "../../ContentWindow";
import {ContentSection} from "../../ContentSection";
import {SettingsOptions} from "../../ContentWidgets/SettingOptions";
import {SettingOption} from "../../ContentWidgets/SettingOption";
import {ContentWindowSubClassMixin} from "../../ContentWindowSubClassMixin";
import {PointCloudMaterial} from "../../../../../../../../viewer/js/materials/PointCloudMaterial";

import {localization} from "../../../../../../other/Localization/Localization";

import {
  Color,
} from "three";

import ColorPicker from "rc-color-picker";
import {reduxActionsUiOld} from "../../../../../../../../store/StateManager";
import {
  orbitNavPanSpeedMouseSelector, singlePointColorSelector,
  useSinglePointColorSelector
} from "../../../../../../../../store/selectors";
import {
  changeSinglePointColor,
  changeUseSinglePointColor
} from "../../../../../../../../store/actions";

////////////////////////////////////////////////////////////////////////////////

// TODO rename, it doesn't render coloring window, but coloring by attributes window
/**
 * Renders the Coloring window of the Main Menu.
 *
 * @mixes ContentWindowSubClassMixin
 */
class ColoringAttributesWindow extends Component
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

    // To keep things simple, we will subscribe to all filtering settings
    // that exist. Almost the same code snippet can be found
    // in PointCloudMaterial.ts constructor.

    // TODO ditched filtering
    // create filtering subscription definitions, namespace by namespace
    // /**
    //  * Key = namespace of filtering setting, e.g. key can be "coloringFiltering".
    //  * Value = definition of subscriptions for that filtering namespace.
    //  *
    //  * @type {Object.<string,SubscriptionDefinitions>}
    //  * @private
    //  */
    // this._filteringSettingSubscriptions = {};
    //
    // // for each namespace
    // for (let [curFilteringSettingsName, curFilteringSettings] of Object.entries(store.getObservableStore().filteringSettings))
    // {
    //   const curFilteringSettingsSubscription = {};
    //   this._filteringSettingSubscriptions[curFilteringSettingsName] = curFilteringSettingsSubscription;
    //
    //   // for each property in namespace
    //   for (let [observablePropertyName, observablePropertyDefinition] of Object.entries (curFilteringSettings))
    //   {
    //     curFilteringSettingsSubscription[observablePropertyName] =
    //       {
    //         observedPropertyDefinition: observablePropertyDefinition,
    //         observedView: ValueVariantTypes.NORMAL, // or shader right away?
    //
    //         //changeCallback: flagUpdateShaderSource,
    //       }
    //   }
    // }
    //
    // this._filteringSettings = {};
    //
    // // subscribe all filtering properties, namespace by namespace
    // for (let [curFilteringSettingsName, curFilteringSettingsSubscriptions] of Object.entries(this._filteringSettingSubscriptions))
    // {
    //   //console.log("Will subscribe: ", curFilteringSettingsSubscriptions);
    //
    //   this._filteringSettings[curFilteringSettingsName] = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //     curFilteringSettingsSubscriptions
    //   );
    // }

    ////////////////////////////////////////////////////////////

    // However, we need to collect attributes that are present in the
    // point cloud. Notice we're checking only some of attributes. That's
    // because not all attributes can be filtered.

    // TODO ditched filtering
    // this._allPresentAttributesFilteringSettings = [
    //   this.props.viewerInterfaceForUi.isColorAttributePresent() && this.getColorFilteringSettings(),
    //   this.props.viewerInterfaceForUi.isIntensityAttributePresent() && this.getIntensityFilteringSettings(),
    //   this.props.viewerInterfaceForUi.isClassificationAttributePresent() && this.getClassificationFilteringSettings(),
    //   this.props.viewerInterfaceForUi.isReturnNumberAttributePresent() && this.getReturnNumberFilteringSettings(),
    //   this.props.viewerInterfaceForUi.isPointSourceIdAttributePresent() && this.getSourceFilteringSettings(),
    // ].filter (attributeFilteringSettings => attributeFilteringSettings); // throw out falsy values

    // [DEV]
    window.coloringByAttributes = this;

    this._colorFilteringToggleOnChange = this._generateAttributeFilteringToggleOnChange (this.getColorFilteringSettings());
    // TODO ditched filtering
    // this._intensityFilteringToggleOnChange = this._generateAttributeFilteringToggleOnChange (this.getIntensityFilteringSettings());
    // this._classificationFilteringToggleOnChange = this._generateAttributeFilteringToggleOnChange (this.getClassificationFilteringSettings());
    // this._returnNumberFilteringToggleOnChange = this._generateAttributeFilteringToggleOnChange (this.getReturnNumberFilteringSettings());
    // this._sourceFilteringToggleOnChange = this._generateAttributeFilteringToggleOnChange (this.getSourceFilteringSettings());

    ///////////////////////

    reduxWatchUiOld.watchChange(
      {
        selector: useSinglePointColorSelector,
        changeCallback: (value) => this.forceUpdate(),
        fireOnInit: true,
        propertyName: "useSinglePointColorSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: singlePointColorSelector,
        changeCallback: (value) => {
          this._singlePointColorHelper.fromArray (value);
          this.forceUpdate()
        },
        fireOnInit: !true,
        propertyName: "singlePointColorSelector ui",
      });
    
    // this._materialSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     useSinglePointColor:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().materialSettings.useSinglePointColor,
    //         observedView: ValueVariantTypes.NORMAL,
    //       },
    //
    //     singlePointColor:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().materialSettings.singlePointColor,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: (value) =>
    //         {
    //           this._singlePointColorHelper.fromArray (value);
    //         },
    //       },
    //   });

    // TODO if we allow firing initial change callbacks for subscribed properties, we don't have to do this
    // (but we still need to do new Color(), and we would need to move this before the subscriptions)
    this._singlePointColorHelper = new Color().fromArray (singlePointColorSelector(reduxStoreUiOld.getState()));
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {Subscriber}
   */
  getColorFilteringSettings()
  {

    //return this._filteringSettings.colorFiltering;

    // TODO ditched filtering
    return null;
  }

  /**
   * @returns {Subscriber}
   */
  getDepthFilteringSettings()
  {
    return this._filteringSettings.depthFiltering;
  }

  /**
   * @returns {Subscriber}
   */
  getDepthClassicFilteringSettings()
  {
    return this._filteringSettings.depthClassicFiltering;
  }

  /**
   * @returns {Subscriber}
   */
  getHeightFilteringSettings()
  {
    return this._filteringSettings.heightFiltering;
  }

  // rgb height was deprecated
  // /**
  //  * @returns {Subscriber}
  //  */
  // getRgbHeightFilteringSettings()
  // {
  //   return this._filteringSettings.rgbHeightFiltering;
  // }

  /**
   * @returns {Subscriber}
   */
  getIntensityFilteringSettings()
  {
    return this._filteringSettings.intensityFiltering;
  }

  /**
   * @returns {Subscriber}
   */
  getTreeDepthFilteringSettings()
  {
    return this._filteringSettings.treeDepthFiltering;
  }

  /**
   * @returns {Subscriber}
   */
  getClassificationFilteringSettings()
  {
    return this._filteringSettings.classificationFiltering;
  }

  /**
   * @returns {Subscriber}
   */
  getReturnNumberFilteringSettings()
  {
    return this._filteringSettings.returnNumberFiltering;
  }

  /**
   * @returns {Subscriber}
   */
  getSourceFilteringSettings()
  {
    return this._filteringSettings.sourceFiltering;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  _divideFilteringWeightsEquallyToAttributes ()
  {
    // The situation at the start of this method:
    // Attributes that have toggled visibility on have a weight assigned in
    // their filtering settings. For example, if 3 attributes are toggled on,
    // each will have 0.33 weight assigned in their filtering settings.
    // ! Now, this method is called when the user changes visibility toggle of
    // one attribute. Suppose that he toggled on 4th attribute, which was
    // previously toggled off. Toggle onChange handler will "temporarily" assign
    // weight 1000 to such attribute to indicate that it was toggled on.
    // Here in this function we need to compute the new weight for all 4 toggled
    // attributes and assign such weight to them, and assign zero weight to
    // all other, i.e. untoggled attributes.

    // count number of attributes that have visibility toggled on
    let cntVisibleAttributes = 0;
    this._allPresentAttributesFilteringSettings.forEach (filteringSetting =>
    {
      if (this._isAttributeFiltered(filteringSetting))
      {
        cntVisibleAttributes++;
      }
    });

    const eachAttributeWeight = 1 / cntVisibleAttributes;

    // for those attributes that have visibility toggled on, assign weight
    // (it may have already a weight assigned, but its value is NOT valid),
    // otherwise assign 0
    this._allPresentAttributesFilteringSettings.forEach (filteringSetting =>
    {
      if (this._isAttributeFiltered(filteringSetting))
      {
        filteringSetting.weight = eachAttributeWeight;
      }
      else
      {
        filteringSetting.weight = 0;
      }
    });
  }

  _isAttributeFiltered (attributeFilteringSetting)
  {
    return (attributeFilteringSetting.weight > 0);
  }

  _generateAttributeFilteringToggleOnChange = (attributeFilteringSetting) =>
  {
    return function attributeFilteringToggleOnChange (event)
    {
      // TODO we ditched filtering, so for now fuk it
      return;

      const value = event.target.checked;

      if (value)
      {
        attributeFilteringSetting.weight = 1000;
      }
      else
      {
        attributeFilteringSetting.weight = -1000;
      }

      this._divideFilteringWeightsEquallyToAttributes();
    }.bind (this);
  };


  /**
   * @function {ToggleOnChangeCallback}
   */
  _useSingleColorOnChange = (event) =>
  {
    const value = event.target.checked;

    //this._materialSettings.useSinglePointColor = value;

    reduxActionsUiOld.changeUseSinglePointColor (value);
  };

  /**
   * @function {ColorPickerOnChangeCallback}
   */
  _singlePointColorChangeFromPicker = ({color: hexColor}) =>
  {
    this._singlePointColorHelper.setStyle(hexColor);

    // save into store as array, since that's how colors are stored in it
    reduxActionsUiOld.changeSinglePointColor ([
      this._singlePointColorHelper.r,
      this._singlePointColorHelper.g,
      this._singlePointColorHelper.b,
      1.0,

      // Don't change the alpha, leave it be with its current value.
      // It's not necessary for user to change alpha, so we forbid that, which
      // is good because color picker widget takes up less space.
      //this._materialSettings.singlePointColor[3],
    ]);

    // // save into store as array, since that's how colors are stored in it
    // this._materialSettings.singlePointColor = [
    //   this._singlePointColorHelper.r,
    //   this._singlePointColorHelper.g,
    //   this._singlePointColorHelper.b,
    //
    //   // Don't change the alpha, leave it be with its current value.
    //   // It's not necessary for user to change alpha, so we forbid that, which
    //   // is good because color picker widget takes up less space.
    //   //this._materialSettings.singlePointColor[3],
    // ];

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
    // const classificationSubOption = (
    //   <SettingsOptions columnCaptions={["Classification", "Visible"]}>
    //     <SettingOption>
    //       <div>Class 0</div>
    //       <div>yes</div>
    //     </SettingOption>
    //     <SettingOption>
    //       <div>Class 1</div>
    //       <div>yes</div>
    //     </SettingOption>
    //     <SettingOption>
    //       <div>Class 2</div>
    //       <div>no</div>
    //     </SettingOption>
    //   </SettingsOptions>
    // );

    /////////////////////////////
    // BACKGROUND COLOR
    /////////////////////////////

    const singlePointColorHexCss = `#${this._singlePointColorHelper.getHexString()}`;

    return (
      <ContentWindow
        {...this.props}
        caption="Coloring by Attributes"
                     cssClass="coloring-attributes"
        ref={this._showHideSlideComponentRef}
      >
        {
          /* TODO ditched filtering */
          true
          /*this._isAttributeFiltered (this._filteringSettings.colorFiltering)*/

          &&
        <React.Fragment>
          <ContentSection caption="Point color">
            <SettingsOptions>
              <SettingOption
                explanationNew={localization.settingsColoringAttributesWindow__useCustomColor}>
                <div>Use custom color</div>
                <div>
                  <Toggle
                    className="toggle-input"
                    checked={useSinglePointColorSelector(this.props.viewerInterfaceForUi.getStore().getState())}
                    onChange={this._useSingleColorOnChange}
                  />
                </div>
              </SettingOption>

              {useSinglePointColorSelector(this.props.viewerInterfaceForUi.getStore().getState()) &&
              <React.Fragment>
                <SettingOption
                  explanationNew={localization.settingsColoringAttributesWindow__customColor}>
                  <div>Custom color</div>
                  <div>
                    <ColorPicker
                      color={singlePointColorHexCss}
                      enableAlpha={false}
                      onChange={this._singlePointColorChangeFromPicker}
                      //placement="topLeft"
                      className="color-picker-input"
                    />
                  </div>
                </SettingOption>
              </React.Fragment>
              }

            </SettingsOptions>
          </ContentSection>
        </React.Fragment>
        }

        <ContentSection caption="Attributes">
          <SettingsOptions columnCaptions={["Attribute", "Visible"]}>

            {
              //this.props.viewerInterfaceForUi.isColorAttributePresent() &&

              // TODO Toggling color on/off wont work now, since we ditched filtering and hardcoded color filtering into shaders.

              <SettingOption>
                <div>Color</div>
                <div>
                  <Toggle
                    className="toggle-input"
                    // TODO ditched
                    // checked={this._isAttributeFiltered (this._filteringSettings.colorFiltering)}
                    checked={true}
                    onChange={this._colorFilteringToggleOnChange}
                  />
                </div>
              </SettingOption>
            }

            {/* CURRENTLY OUT, because we ditched filtering (at least for now) */}

            {/*{*/}
              {/*this.props.viewerInterfaceForUi.isIntensityAttributePresent() &&*/}

              {/*<SettingOption>*/}
                {/*<div>Intensity</div>*/}
                {/*<div>*/}
                  {/*<Toggle*/}
                    {/*className="toggle-input"*/}
                    {/*checked={this._isAttributeFiltered (this.getIntensityFilteringSettings())}*/}
                    {/*onChange={this._intensityFilteringToggleOnChange}*/}
                  {/*/>*/}
                {/*</div>*/}
              {/*</SettingOption>*/}
            {/*}*/}

            {/*{*/}
              {/*this.props.viewerInterfaceForUi.isClassificationAttributePresent() &&*/}

              {/*<SettingOption>*/}
                {/*<div>Classification</div>*/}
                {/*<div>*/}
                  {/*<Toggle*/}
                    {/*className="toggle-input"*/}
                    {/*checked={this._isAttributeFiltered (this.getClassificationFilteringSettings())}*/}
                    {/*onChange={this._classificationFilteringToggleOnChange}*/}
                  {/*/>*/}
                {/*</div>*/}
              {/*</SettingOption>*/}
            {/*}*/}

            {/*{*/}
              {/*this.props.viewerInterfaceForUi.isReturnNumberAttributePresent() &&*/}

              {/*<SettingOption>*/}
                {/*<div>Return Number</div>*/}
                {/*<div>*/}
                  {/*<Toggle*/}
                    {/*className="toggle-input"*/}
                    {/*checked={this._isAttributeFiltered (this.getReturnNumberFilteringSettings())}*/}
                    {/*onChange={this._returnNumberFilteringToggleOnChange}*/}
                  {/*/>*/}
                {/*</div>*/}
              {/*</SettingOption>*/}
            {/*}*/}

            {/*{*/}
              {/*this.props.viewerInterfaceForUi.isPointSourceIdAttributePresent() &&*/}

              {/*<SettingOption>*/}
                {/*<div>Point Source</div>*/}
                {/*<div>*/}
                  {/*<Toggle*/}
                    {/*className="toggle-input"*/}
                    {/*checked={this._isAttributeFiltered (this.getSourceFilteringSettings())}*/}
                    {/*onChange={this._sourceFilteringToggleOnChange}*/}
                  {/*/>*/}
                {/*</div>*/}
              {/*</SettingOption>*/}
            {/*}*/}



            {/*<SettingOption subOptionsOpened={true}*/}
                           {/*subOptions={classificationSubOption}>*/}
              {/*<div>Classification</div>*/}
              {/*<div>no</div>*/}
            {/*</SettingOption>*/}

          </SettingsOptions>
        </ContentSection>

      </ContentWindow>
    );
  }

}


Object.assign (ColoringAttributesWindow.prototype,
  ContentWindowSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {ColoringAttributesWindow};
