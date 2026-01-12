import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {Menu} from "../Menu/Menu";
import {StatusIndicatorButton} from "./StatusIndicatorButton";
import {ValueVariantTypes} from "../../../../viewer/js/enums/EnumInfos";
import {StoreObservation} from "../../../../viewer/js/store/StoreObservation";
import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {Enums} from "../../../../viewer/js/enums/Enums";
import {localization} from "../../other/Localization/Localization";

////////////////////////////////////////////////////////////////////////////////

class StatusIndicator extends Component
{
  static propTypes =
    {
      cssClassStatusIndicator: PropTypes.string,

      visible: PropTypes.bool,

      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi).isRequired,
    };

  static defaultProps =
    {
      cssClassStatusIndicator: "status-indicator",
      visible: true,
    };

  constructor (props)
  {
    super (props);

    this._indicatorDefinitions =
      {
        statusIndicatorGroupNavigation:
          {
            idName: "statusIndicatorGroupNavigation",
            cssClass: "navigation",

            indicatorButtons:
              {
                statusIndicatorNavigationButtonOrbit:
                  {
                    idName: "statusIndicatorNavigationButtonOrbit",
                    cssClass: "navigation-orbit",

                    explanationNew: localization.statusIndicator__navigationOrbit,

                    actionCallback: () =>
                    {
                      this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.FLY_NAVIGATION;
                    },
                  },

                statusIndicatorNavigationButtonFly:
                  {
                    idName: "statusIndicatorNavigationButtonFly",
                    cssClass: "navigation-fly",

                    explanationNew: localization.statusIndicator__navigationFly,

                    actionCallback: () =>
                    {
                      this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.DRAG_NAVIGATION;
                    },
                  },

                statusIndicatorNavigationButtonDrag:
                  {
                    idName: "statusIndicatorNavigationButtonDrag",
                    cssClass: "navigation-drag",

                    explanationNew: localization.statusIndicator__navigationDrag,

                    actionCallback: () =>
                    {
                      this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION;
                    },
                  },
              },
          },

        statusIndicatorGroupLimitbox:
          {
            idName: "statusIndicatorGroupLimitbox",
            cssClass: "limitbox",

            indicatorButtons:
              {
                statusIndicatorLimitboxButtonDeactivated:
                  {
                    idName: "statusIndicatorLimitboxButtonDeactivated",
                    cssClass: "limitbox-deactivate",

                    explanationNew: localization.statusIndicator__limitboxDeactivate,

                    actionCallback: () =>
                    {
                      this._limitboxSettings.limitboxActive = true;
                      this._limitboxSettings.limitboxVisible = true;
                    },
                  },

                // activated, shown
                statusIndicatorLimitboxButtonActivated:
                  {
                    idName: "statusIndicatorLimitboxButtonActivated",
                    cssClass: "limitbox-activate",

                    explanationNew: localization.statusIndicator__limitboxActivate,

                    actionCallback: () =>
                    {
                      this._limitboxSettings.limitboxActive = true;
                      this._limitboxSettings.limitboxVisible = false;
                    },
                  },

                // activated, hidden
                statusIndicatorLimitboxButtonHidden:
                  {
                    idName: "statusIndicatorLimitboxButtonHidden",
                    cssClass: "limitbox-hide",

                    explanationNew: localization.statusIndicator__limitboxHide,

                    actionCallback: () =>
                    {
                      this._limitboxSettings.limitboxActive = false;
                    },
                  },
              },
          },
      };

    const indicators = this._indicatorDefinitions;

    this._indicatorPanelDefinition =
      [
        {
          indicatorGroup: indicators.statusIndicatorGroupLimitbox,
          indicatorButtons:
            [
              indicators.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonDeactivated,
              indicators.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonActivated,
              indicators.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonHidden,
            ],
        },

        {
          indicatorGroup: indicators.statusIndicatorGroupNavigation,
          indicatorButtons:
            [
              indicators.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonOrbit,
              indicators.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonFly,
              indicators.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonDrag,
            ],
        },
      ];

    this.state =
      {
        indicatorButton:
          {
            statusIndicatorNavigationButtonOrbit:
              {
                visible: true,
              },

            statusIndicatorNavigationButtonFly:
              {
                visible: false,
              },

            statusIndicatorNavigationButtonDrag:
              {
                visible: false,
              },



            statusIndicatorLimitboxButtonDeactivated:
              {
                visible: true,
              },

            statusIndicatorLimitboxButtonActivated:
              {
                visible: false,
              },

            statusIndicatorLimitboxButtonHidden:
              {
                visible: false,
              },
          },
      };

    ////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////////

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    this._navigationSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        navigationType:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.navigationType,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: () =>
            {
              this._updateNavigationIndicator (this._navigationSettings);
            },
          },
      });

    this._limitboxSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
      {
        limitboxActive:
          {
            observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxActive,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: () =>
            {
              this._updateLimitboxIndicator (this._limitboxSettings);
            },
          },

        limitboxVisible:
          {
            observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxVisible,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: () =>
            {
              this._updateLimitboxIndicator (this._limitboxSettings);
            },
          },
      });
  }

  _updateNavigationIndicator = (navigationSettings) =>
  {
    const navigationType = navigationSettings.navigationType;

    switch (navigationType)
    {
      case Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION:
      {
        this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupNavigation, this._indicatorDefinitions.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonOrbit);
      }
      break;

      case Enums.NavigationSettings.navigationType.FLY_NAVIGATION:
      {
        this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupNavigation, this._indicatorDefinitions.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonFly);
      }
        break;

      case Enums.NavigationSettings.navigationType.DRAG_NAVIGATION:
      {
        this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupNavigation, this._indicatorDefinitions.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonDrag);
      }
        break;
    }
  };

  _updateLimitboxIndicator = (limitboxSettings) =>
  {
    const active = limitboxSettings.limitboxActive;
    const visible = limitboxSettings.limitboxVisible;

    if (!active)
    {
      this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupLimitbox, this._indicatorDefinitions.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonDeactivated);
    }
    else if (active && visible)
    {
      this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupLimitbox, this._indicatorDefinitions.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonActivated);
    }
    else if (active && !visible)
    {
      this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupLimitbox, this._indicatorDefinitions.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonHidden);
    }
  };

  _showSingleButtonFromGroup (indicatorGroup, buttonToShow)
  {
    const buttonToShowId = buttonToShow.idName;

    const updateObject =
      {
        indicatorButton:
          {
            ...Object.assign ({}, ...Object.values(indicatorGroup.indicatorButtons).map (({idName}) =>
            {
              return {
                [idName]:
                  {
                    visible:
                      {
                        $set: (idName === buttonToShowId),
                      },
                  },
              }
            }))
          },
      };

    this.setState (prevState =>
    {
      return update (prevState, updateObject);
    });
  }

  render()
  {
    if (!this.props.visible)
    {
      return null;
    }

    const markup = (
      <div className={this.props.cssClassStatusIndicator}>
        {
          this._indicatorPanelDefinition.map (({indicatorGroup, indicatorButtons}) =>
          {
            return (
              <div key={indicatorGroup.idName} className={`${this.props.cssClassStatusIndicator}__group ${indicatorGroup.cssClass}`}>
                {
                  indicatorButtons.map (button =>
                  {
                    const id = button.idName;

                    return (
                      <StatusIndicatorButton
                        key={button.idName}
                        idName={button.idName}
                        cssClass={button.cssClass}
                        visible={this.state.indicatorButton[id].visible}
                        explanationNew={button.explanationNew}
                        handleStatusIndicatorButtonClick={button.actionCallback}
                      />
                    );
                  })
                }
              </div>
            );
          })
        }
      </div>
    );

    return markup;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {StatusIndicator};
