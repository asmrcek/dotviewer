import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {Menu} from "../Menu/Menu";
import {StatusIndicatorButton} from "./StatusIndicatorButton";

import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";

import {localization} from "../../other/Localization/Localization";
import {reduxActionsUiOld} from "../../../../store/StateManager";
import {NavigationType} from "../../../../types/enums";
import {
  flyNavPanSpeedMouseSelector, navigationTypeSelector
} from "../../../../store/selectors";
import {changeLimitboxActive} from "../../../../store/actions/volumes/boxVolumesActions";
import {
  limitboxActiveSelector,
  limitboxVisibleSelector
} from "../../../../store/selectors/volumes/boxVolumesSelectors";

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

    const reduxStoreUiOld = this.props.viewerInterfaceForUi.getStore();
    const reduxWatchUiOld = this.props.viewerInterfaceForUi.getStoreWatcher();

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
                      //this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.FLY_NAVIGATION;

                      reduxActionsUiOld.changeNavigationType (NavigationType.FLY_NAVIGATION);
                    },
                  },

                statusIndicatorNavigationButtonFly:
                  {
                    idName: "statusIndicatorNavigationButtonFly",
                    cssClass: "navigation-fly",

                    explanationNew: localization.statusIndicator__navigationFly,

                    actionCallback: () =>
                    {
                      //this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.DRAG_NAVIGATION;

                      reduxActionsUiOld.changeNavigationType (NavigationType.DRAG_NAVIGATION);
                    },
                  },

                statusIndicatorNavigationButtonDrag:
                  {
                    idName: "statusIndicatorNavigationButtonDrag",
                    cssClass: "navigation-drag",

                    explanationNew: localization.statusIndicator__navigationDrag,

                    actionCallback: () =>
                    {
                      //this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION;

                      reduxActionsUiOld.changeNavigationType (NavigationType.ORBIT_NAVIGATION);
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

                    explanationNew: localization.statusIndicator__limitboxDeactivate, // FIXME bad explanation?

                    actionCallback: () =>
                    {
                      // this._limitboxSettings.limitboxActive = true;
                      // this._limitboxSettings.limitboxVisible = true;

                      reduxActionsUiOld.changeLimitboxActive (true);
                      reduxActionsUiOld.changeLimitboxVisible (true);
                    },
                  },

                // activated, shown
                statusIndicatorLimitboxButtonActivated:
                  {
                    idName: "statusIndicatorLimitboxButtonActivated",
                    cssClass: "limitbox-activate",

                    explanationNew: localization.statusIndicator__limitboxActivate, // FIXME bad explanation?

                    actionCallback: () =>
                    {
                      // this._limitboxSettings.limitboxActive = true;
                      // this._limitboxSettings.limitboxVisible = false;

                      reduxActionsUiOld.changeLimitboxActive (true);
                      reduxActionsUiOld.changeLimitboxVisible (false);
                    },
                  },

                // activated, hidden
                statusIndicatorLimitboxButtonHidden:
                  {
                    idName: "statusIndicatorLimitboxButtonHidden",
                    cssClass: "limitbox-hide",

                    explanationNew: localization.statusIndicator__limitboxHide, // FIXME bad explanation?

                    actionCallback: () =>
                    {
                      //this._limitboxSettings.limitboxActive = false;

                      reduxActionsUiOld.changeLimitboxActive (false);
                    },
                  },
              },
          },

        // statusIndicatorGroupCadRenderingStyle:
        //   {
        //     idName: "statusIndicatorGroupCadRenderingStyle",
        //     cssClass: "navigation",
        //
        //     indicatorButtons:
        //       {
        //         statusIndicatorCadRenderingStyleButtonWireframe:
        //           {
        //             idName: "statusIndicatorCadRenderingStyleButtonWireframe",
        //             cssClass: "cad-rendering-style-wireframe",
        //
        //             //explanationNew: localization.statusIndicator__navigationOrbit,
        //
        //             actionCallback: () =>
        //             {
        //               //this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.FLY_NAVIGATION;
        //
        //
        //
        //               window.cadRendering.setCadRenderingMode("WIREFRAME_HIDDEN_LINES");
        //             },
        //           },
        //
        //         statusIndicatorCadRenderingStyleButtonWireframeHiddenLines:
        //           {
        //             idName: "statusIndicatorCadRenderingStyleButtonWireframeHiddenLines",
        //             cssClass: "cad-rendering-style-wireframe-hidden-lines",
        //
        //             //explanationNew: localization.statusIndicator__navigationFly,
        //
        //             actionCallback: () =>
        //             {
        //               //this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.DRAG_NAVIGATION;
        //
        //               window.cadRendering.setCadRenderingMode("SHADED");
        //             },
        //           },
        //
        //         statusIndicatorCadRenderingStyleButtonShaded:
        //           {
        //             idName: "statusIndicatorCadRenderingStyleButtonShaded",
        //             cssClass: "navigation-drag",
        //
        //             //explanationNew: localization.statusIndicator__navigationDrag,
        //
        //             actionCallback: () =>
        //             {
        //               //this._navigationSettings.navigationType = Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION;
        //
        //               window.cadRendering.setCadRenderingMode("FLAT_SHADED");
        //             },
        //           },
        //       },
        //   },
      };

    const indicators = this._indicatorDefinitions;

    reduxWatchUiOld.watchChange(
      {
        selector: navigationTypeSelector,
        changeCallback: (value) => {this._updateNavigationIndicator(); this.forceUpdate(); },
        fireOnInit: false,
        propertyName: "navigationTypeSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: limitboxActiveSelector,
        changeCallback: (value) => {this._updateLimitboxIndicator(); this.forceUpdate(); },
        fireOnInit: false,
        propertyName: "limitboxActiveSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: limitboxVisibleSelector,
        changeCallback: (value) => {this._updateLimitboxIndicator(); this.forceUpdate(); },
        fireOnInit: false,
        propertyName: "limitboxVisibleSelector ui",
      });

    // FIXME this is ugly and we shouldn't do it like this, but since ui will be refactored, fuck that :)
    // The problem is that using _updateLimitboxIndicator() in constructor doesn't update definition, probably calling .setState()
    // in ctor doesn't work, so we defer change callbacks a little bit.
    setTimeout (() =>
    {
      this._updateNavigationIndicator();
      this._updateLimitboxIndicator();
      this.forceUpdate();
    }, 200);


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


    ////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////////


    const store = this.props.viewerInterfaceForUi.getStore();

    // this._navigationSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     navigationType:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.navigationType,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: () =>
    //         {
    //           this._updateNavigationIndicator (this._navigationSettings);
    //         },
    //       },
    //   });

    // this._limitboxSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     limitboxActive:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxActive,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: () =>
    //         {
    //           this._updateLimitboxIndicator (this._limitboxSettings);
    //         },
    //       },
    //
    //     limitboxVisible:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxVisible,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: () =>
    //         {
    //           this._updateLimitboxIndicator (this._limitboxSettings);
    //         },
    //       },
    //   });
  }

  _updateNavigationIndicator = () =>
  {
    //const navigationType = navigationSettings.navigationType;

    const navigationType = navigationTypeSelector (this.props.viewerInterfaceForUi.getStore().getState());

    switch (navigationType)
    {
      case NavigationType.ORBIT_NAVIGATION:
      {
        this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupNavigation, this._indicatorDefinitions.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonOrbit);
      }
      break;

      case NavigationType.FLY_NAVIGATION:
      {
        this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupNavigation, this._indicatorDefinitions.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonFly);
      }
        break;

      case NavigationType.DRAG_NAVIGATION:
      {
        this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupNavigation, this._indicatorDefinitions.statusIndicatorGroupNavigation.indicatorButtons.statusIndicatorNavigationButtonDrag);
      }
        break;
    }
  };

  _updateLimitboxIndicator = () =>
  {
    const active = limitboxActiveSelector(this.props.viewerInterfaceForUi.getStore().getState());
    const visible = limitboxVisibleSelector(this.props.viewerInterfaceForUi.getStore().getState());

    if (!active)
    {
      this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupLimitbox, this._indicatorDefinitions.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonDeactivated);
      console.log("_updateLimitboxIndicator: !active");
    }
    else if (active && visible)
    {
      this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupLimitbox, this._indicatorDefinitions.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonActivated);
      console.log("_updateLimitboxIndicator: active && visible!");
    }
    else if (active && !visible)
    {
      console.log("_updateLimitboxIndicator: active, but hidden!");
      this._showSingleButtonFromGroup (this._indicatorDefinitions.statusIndicatorGroupLimitbox, this._indicatorDefinitions.statusIndicatorGroupLimitbox.indicatorButtons.statusIndicatorLimitboxButtonHidden);
    }
    else
    {
      console.error("_updateLimitboxIndicator: should not happen")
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
