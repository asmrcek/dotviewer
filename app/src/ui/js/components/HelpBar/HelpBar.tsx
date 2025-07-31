import React, {Component} from "react";
import * as PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {Notification} from "../Notification/Notification";
import {localization} from "../../other/Localization/Localization";
import {ShowHideSlideAnimation, slideShowHideBottomToTopAnimationStyle} from "../../other/SimpleAnimation/ShowHideSlideAnimation/ShowHideSlideAnimation";

import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {changeShowHelpBar} from "../../../../store/actions";
import {reduxActionsUiOld} from "../../../../store/StateManager";
import {
  orbitNavPanSpeedMouseSelector,
  showHelpBarSelector
} from "../../../../store/selectors";

////////////////////////////////////////////////////////////////////////////////

/**
 * Bar at the bottom of the screen where brief help for actions appear.
 *
 * @mixes ShowHideSlideAnimation
 */
class HelpBar extends Component
{
  static propTypes =
    {
      opened: PropTypes.bool.isRequired,
      helpText: PropTypes.node.isRequired,

      // TODO need to further decide how to handle this
      moreInfoOnHelpText: PropTypes.any,

      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi).isRequired,
    };

  static defaultProps =
    {
      moreInfoOnHelpText: false,
    };

  /**
   * @type {HelpBar}
   * @private
   */
  static _instance = null;

  constructor (props)
  {
    ///////////////////////////////////
    // SAFETY CHECK
    ///////////////////////////////////

    // if (HelpBar._instance)
    // {
    //   throw new Error("HelpBar class has already been initialized (it's a singleton).");
    // }

    ///////////////////////////////////

    super (props);

    HelpBar._instance = this;

    ////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////////

    const reduxStoreUiOld = this.props.viewerInterfaceForUi.getStore();
    const reduxWatchUiOld = this.props.viewerInterfaceForUi.getStoreWatcher();

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    reduxWatchUiOld.watchChange(
      {
        selector: showHelpBarSelector,
        changeCallback: (value) => {
          if (value)
          {
            //this.showHelpBar();
            this.showWithoutAnimation();
          }
          else
          {
            //this.hideHelpBar();
            this.hideWithoutAnimation();
          }

          this.forceUpdate();
          },
        fireOnInit: true,
        propertyName: "showHelpBarSelector ui",
      });

    // this._generalSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     showHelpBar:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().generalSettings.showHelpBar,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: (value) =>
    //         {
    //           if (value)
    //           {
    //             //this.showHelpBar();
    //             this.showWithoutAnimation();
    //           }
    //           else
    //           {
    //             //this.hideHelpBar();
    //             this.hideWithoutAnimation();
    //           }
    //         },
    //       },
    //   });

    ///////////////////////////////////////////////
    // SLIDING SHOW/HIDE ANIMATIONS
    ///////////////////////////////////////////////

    ShowHideSlideAnimation.call (this,
      {
        onBeforePlayingCallbackShowSlide: () =>
        {
          //this.props.changeOpenedState (true);

          //this.showHelpBar();

          // this.props.updateStateHelpBar (
          //   this._setHelpBarOpenedState.bind (this,
          //     {
          //       openedState: true,
          //     }
          //   )
          // );
          this.showWithoutAnimation();
        },

        onBeforePlayingCallbackHideSlide: () =>
        {
          //this.props.changeOpenedState (false);

          //this.hideHelpBar();

          // this.props.updateStateHelpBar (
          //   this._setHelpBarOpenedState.bind (this,
          //     {
          //       openedState: false,
          //     }
          //   )
          // );
          this.hideWithoutAnimation();
        },

        slideShowAnimationStyle: slideShowHideBottomToTopAnimationStyle,

        // note: unlike in case of ContentWindow.js, we don't need to force
        // update of component, so no need to specify onAfterPlaying callbacks
        // as well
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  showWithoutAnimation = () =>
  {
    this.props.updateStateHelpBar (
      this._setHelpBarOpenedState.bind (this,
        {
          openedState: true,
        }
      )
    );
  };

  hideWithoutAnimation = () =>
  {
    this.props.updateStateHelpBar (
      this._setHelpBarOpenedState.bind (this,
        {
          openedState: false,
        }
      )
    );
  };

  /**
   * Creates definition update object that will change opened definition of the help bar
   * (i.e. if it's visible).
   *
   * @param   {boolean} openedState   TRUE if help bar should be opened (shown)
   * @param   {Object}  prevState
   * @returns {Object}
   * @private
   */
  _setHelpBarOpenedState ({openedState}, prevState)
  {
    return update (prevState,
      {
        helpBar:
          {
            opened:
              {
                $set: openedState,
              }
          }
      });
  }

  /**
   * Creates definition update object that will make text to be displayed
   * in the help bar.
   *
   * @param   {string}  helpText            the text to be displayed
   * @param   {*}       moreInfoOnHelpText
   * @param   {Object}  prevState
   * @returns {Object}
   * @private
   */
  _setHelpBarText ({helpText, moreInfoOnHelpText}, prevState)
  {
    return update (prevState,
      {
        helpBar:
          {
            helpText:
              {
                $set: helpText,
              },

            moreInfoOnHelpText:
              {
                $set: moreInfoOnHelpText,
              },
          }
      });
  }

  /**
   * Displays the given text in the help bar.
   *
   * Note:
   * Not called directly (there's a static method for that).
   *
   * @param   {LocalizationText} [helpTextLocalizationRetriever]
   * @private
   */
  _displayHelpText = (helpTextLocalizationRetriever = localization.nothingDisplayed) =>
  {
    // I know this is fucking weird, but since we pass around instances
    // of LocalizationText and NOT LocalizationTextDefinition, we have to
    // retrieve it using this weird construct.
    const localizationTextDefinition = helpTextLocalizationRetriever (null, null, true);

    this.props.updateStateHelpBar (
      this._setHelpBarText.bind (this,
        {
          helpText: helpTextLocalizationRetriever(),
          moreInfoOnHelpText: localizationTextDefinition.info && localizationTextDefinition.info.moreLink,
        }
      )
    );
  };

  /**
   * Makes the help bar visible.
   */
  showHelpBar = () =>
  {
    this.showSlide();
  };

  /**
   * Makes the help bar hidden.
   */
  hideHelpBar = () =>
  {
    this.hideSlide();

    Notification.displayNotification (localization.helpBar__barHidden,
      {
        timeUntilVisible: 500,
        timeBeingVisible: 3000,
        timeUntilHidden: 1000,
      });
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleHideButtonMouseOver = (event) =>
  {
    HelpBar.displayHelpText (localization.helpBar__hide);
  };

  handleHideButtonMouseOut = (event) =>
  {
    HelpBar.displayHelpText();
  };

  /**
   * (invoked when we click on hide arrow of help bar).
   *
   * @param {Event} event
   */
  handleHelpBarHideClick = (event) =>
  {
    //this._generalSettings.showHelpBar = false;

    reduxActionsUiOld.changeShowHelpBar(false);

    this.hideSlide();
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const showHideStyle = this.getShowHideSlideRenderStyle();
    if (!showHideStyle)
    {
      return null;
    }

    return (
    <div
      className={classNames (
        "help-bar",
        {
          "help-bar--show-more-info": this.props.moreInfoOnHelpText,
        },
      )}
      style=
        {
          {
            ...showHideStyle,
          }
        }
    >
      <div className="help-bar__arrow"
           onClick={this.handleHelpBarHideClick}
           onMouseOver={this.handleHideButtonMouseOver}
           onMouseOut={this.handleHideButtonMouseOut}
      >
        <div className="help-bar__arrow-image"/>
      </div>
      <div className="help-bar__content">{this.props.helpText}</div>
      <div className="help-bar__more"><a href="#">More</a></div>
    </div>
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Displays a given help text in the help bar. API method for the whole
   * application (used by both UI and viewer).
   *
   * @param {LocalizationText} [helpTextLocalizationRetriever]
   */
  static displayHelpText (helpTextLocalizationRetriever?)
  {
    HelpBar._instance._displayHelpText (helpTextLocalizationRetriever);
  }
}

Object.assign (HelpBar.prototype,
  ShowHideSlideAnimation.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {HelpBar};
