import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {Menu} from "../Menu/Menu";
import {StatusIndicatorButton} from "./StatusIndicatorButton";

import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";

import {localization} from "../../other/Localization/Localization";
import {reduxActionsUiOld} from "../../../../store/StateManager";
import {CameraTypes, NavigationType} from "../../../../types/enums";
import {
  flyNavPanSpeedMouseSelector, navigationTypeSelector, displayBackgroundColorSelector
} from "../../../../store/selectors";
import {changeLimitboxActive} from "../../../../store/actions/volumes/boxVolumesActions";
import {
  limitboxActiveSelector,
  limitboxVisibleSelector
} from "../../../../store/selectors/volumes/boxVolumesSelectors";
import {
  currentCameraNavigationCameraActiveTypeSelector
} from "../../../../store/selectors/cameraSelectors";
import {SColor} from "../../../../types/types";
import {
  convertColorMapRgbaArrayToCss
} from "../../../../viewer/js/utils/MiscUtils";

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

    const reduxStoreUiOld = this.props.viewerInterfaceForUi.getStore();
    const reduxWatchUiOld = this.props.viewerInterfaceForUi.getStoreWatcher();

    this.state =
      {
        // Background color of the status indicator element holding all
        // the buttons. Intended to be the same as the background color of
        // the scene (except for the alpha) so that indicator element normally
        // appears to have no background, but when the pointcloud is underneath
        // the indicator, it will be a bit shaded so it's still discernible (useful
        // especially for point clouds without colors and EDL on).
        // Synced with background color stored in the app state.
        statusIndicatorsBgCssColor:
          this._computeCssBgColorForStatusIndicatorElemFromSceneDisplayBgColor(
            displayBackgroundColorSelector(reduxStoreUiOld.getState())
          ),

        indicatorButton:
          {
            statusIndicatorShareLinkButton:
              {
                visible: true,
              },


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

            statusIndicatorPerspectiveCameraButton:
              {
                visible: true,
              },

            statusIndicatorOrthographicCameraButton:
              {
                visible: false,
              },
          },
      };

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

                      const curCamType =
                        currentCameraNavigationCameraActiveTypeSelector(reduxStoreUiOld.getState());

                      if (curCamType === CameraTypes.PERSPECTIVE_CAMERA)
                      {
                        reduxActionsUiOld.changeNavigationType (NavigationType.DRAG_NAVIGATION);
                      }
                      else
                      {
                        // (Drag navigation not supported for ortho camera)

                        reduxActionsUiOld.changeNavigationType (NavigationType.ORBIT_NAVIGATION);
                      }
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

        statusIndicatorGroupCamera:
          {
            idName: "statusIndicatorGroupCamera",
            cssClass: "camera",

            indicatorButtons:
              {
                statusIndicatorPerspectiveCameraButton:
                  {
                    idName: "statusIndicatorPerspectiveCameraButton",
                    cssClass: "camera-perspective",

                    explanationNew: localization.statusIndicator__cameraPerspective,

                    actionCallback: () =>
                    {
                      window.app.masterCamera.changeCameraTypePublic(CameraTypes.ORTHO_CAMERA);

                      // note: changing via store doesn't work, we have to change via
                      // master camera (yeah, it's messed up..)

                      // reduxWatchUiOld.dispatchNoGuard (
                      //   currentCameraNavigationCameraActiveTypeSelector,
                      //   changeCurrentCameraNavigationCameraActiveType (CameraTypes.ORTHO_CAMERA)
                      // );

                      //reduxActionsUiOld.changeCurrentCameraNavigationCameraActiveType (CameraTypes.ORTHO_CAMERA);
                    },
                  },

                statusIndicatorOrthographicCameraButton:
                  {
                    idName: "statusIndicatorOrthographicCameraButton",
                    cssClass: "camera-orthographic",

                    explanationNew: localization.statusIndicator__cameraOrthographic,

                    actionCallback: () =>
                    {
                      window.app.masterCamera.changeCameraTypePublic(CameraTypes.PERSPECTIVE_CAMERA);

                      // reduxActionsUiOld.changeCurrentCameraNavigationCameraActiveType (CameraTypes.PERSPECTIVE_CAMERA);

                      // reduxWatchUiOld.dispatchNoGuard (
                      //   currentCameraNavigationCameraActiveTypeSelector,
                      //   changeCurrentCameraNavigationCameraActiveType (CameraTypes.PERSPECTIVE_CAMERA)
                      // );
                    },
                  },
              },
          },

        statusIndicatorGroupShareLink:
          {
            idName: "statusIndicatorGroupShareLink",
            cssClass: "share-link",

            indicatorButtons:
              {
                statusIndicatorShareLinkButton:
                  {
                    idName: "statusIndicatorShareLinkButton",
                    cssClass: "share-link",

                    explanationNew: localization.statusIndicator__shareLink,

                    actionCallback: () =>
                    {
                      window.dotviewer_addons?.generateAndDisplayShareLink();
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
        selector: currentCameraNavigationCameraActiveTypeSelector,
        changeCallback: (value) => {this._updateCameraIndicator(); this.forceUpdate(); },
        fireOnInit: false,
        propertyName: "camera type selector ui",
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

    reduxWatchUiOld.watchChange (
      {
        selector      : displayBackgroundColorSelector,
        changeCallback: this._displayBackgroundColorChangeCallback,
        fireOnInit    : true,
        propertyName  : "displayBackgroundColor in ui (status indicator)",
      });

    // FIXME this is ugly and we shouldn't do it like this, but since ui will be refactored, fuck that :)
    // The problem is that using _updateLimitboxIndicator() in constructor doesn't update definition, probably calling .setState()
    // in ctor doesn't work, so we defer change callbacks a little bit.
    setTimeout (() =>
    {
      this._updateNavigationIndicator();
      this._updateCameraIndicator();
      this._updateLimitboxIndicator();
      this.forceUpdate();
    }, 200);


    this._indicatorPanelDefinition =
      [
        {
          indicatorGroup: indicators.statusIndicatorGroupShareLink,
          indicatorButtons:
            [
              indicators.statusIndicatorGroupShareLink.indicatorButtons.statusIndicatorShareLinkButton,
            ],
        },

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
          indicatorGroup: indicators.statusIndicatorGroupCamera,
          indicatorButtons:
            [
              indicators.statusIndicatorGroupCamera.indicatorButtons.statusIndicatorPerspectiveCameraButton,
              indicators.statusIndicatorGroupCamera.indicatorButtons.statusIndicatorOrthographicCameraButton,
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

  _computeCssBgColorForStatusIndicatorElemFromSceneDisplayBgColor = (value: SColor) =>
  {
    const bgColorForStatusIndicatorElem: SColor = [...value];
    // we want alpha of CSS background to be always 0.45 (so the element with
    // status indicators is discernible against pointcloud, but appears as if
    // no bg when pointcloud is not underneath)
    bgColorForStatusIndicatorElem[3] = 0.45;

    const cssColor = convertColorMapRgbaArrayToCss (bgColorForStatusIndicatorElem);

    return cssColor;
  }

  _displayBackgroundColorChangeCallback = (value: SColor) =>
  {
    this.setState({
      statusIndicatorsBgCssColor: this._computeCssBgColorForStatusIndicatorElemFromSceneDisplayBgColor(value),
    });
  };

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

  _updateCameraIndicator = () =>
  {
    const curCameraType =
      currentCameraNavigationCameraActiveTypeSelector (
        this.props.viewerInterfaceForUi.getStore().getState()
      );

    switch (curCameraType)
    {
      case CameraTypes.PERSPECTIVE_CAMERA:
      {
        this._showSingleButtonFromGroup (
          this._indicatorDefinitions.statusIndicatorGroupCamera,
          this._indicatorDefinitions.statusIndicatorGroupCamera.indicatorButtons.statusIndicatorPerspectiveCameraButton
        );
      }
        break;

      case CameraTypes.ORTHO_CAMERA:
      {
        this._showSingleButtonFromGroup (
          this._indicatorDefinitions.statusIndicatorGroupCamera,
          this._indicatorDefinitions.statusIndicatorGroupCamera.indicatorButtons.statusIndicatorOrthographicCameraButton
        );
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

  // no update for share link - it's actually not an indicator, just a simple button
  // which is always visible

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
      <div
        className={this.props.cssClassStatusIndicator}
        style={{backgroundColor: this.state.statusIndicatorsBgCssColor}}
      >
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
