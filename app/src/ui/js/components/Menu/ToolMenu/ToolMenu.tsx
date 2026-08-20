import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {confirmAlert} from "react-confirm-alert";

import {MenuButton} from "../MenuButton";
import {SubMenu} from "../SubMenu";
import {ViewerInterfaceForUi} from "../../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {HelpBar} from "../../HelpBar/HelpBar";
import {localization} from "../../../other/Localization/Localization";
import {Menu} from "../Menu";


import {MasterNavigation} from "../../../../../viewer/js/navigation/MasterNavigation";



import {MenuSubClassMixin} from "../MenuSubClassMixin";

import {Notification} from "../../Notification/Notification";
import {PointInfoManager} from "../../PointInfo/PointInfoManager";
import {reduxActionsUiOld} from "../../../../../store/StateManager";
import {
  changeNavigationType
} from "../../../../../store/actions";
import {CameraTypes, NavigationType} from "../../../../../types/enums";
import {
  navigationTypeSelector
} from "../../../../../store/selectors";

import {CameraSideViews} from "../../../../../viewer/js/view/masterCameraUtils";
import {
  limitboxActiveSelector,
  limitboxVisibleSelector
} from "../../../../../store/selectors/volumes/boxVolumesSelectors";
import {changeLimitboxActive} from "../../../../../store/actions/volumes/boxVolumesActions";
import {
  currentCameraNavigationCameraActiveTypeSelector
} from "../../../../../store/selectors/cameraSelectors";

////////////////////////////////////////////////////////////////////////////////

/**
 * @mixes MenuSubClassMixin
 */
class ToolMenu extends Component
{
  static propTypes =
    {
      ...Menu.propTypesShared,

      // so we're able to launch Point Inspection
      pointInfoManagerRef: PropTypes.any.isRequired,
    };

  static defaultProps =
    {
      ...Menu.defaultPropsShared,
    };

  constructor (props)
  {
    super (props);

    ////////////////////////////////////////////////////////////
    // BUTTONS AND SUBMENUS DEFINITION
    ////////////////////////////////////////////////////////////

    ///////////////////////////////////////////////
    // HELPER VARIABLES
    ///////////////////////////////////////////////

    const reduxStoreUiOld = this.props.viewerInterfaceForUi.getStore();
    const reduxWatchUiOld = this.props.viewerInterfaceForUi.getStoreWatcher();

    // Note: We can save store-related variables right now because the store
    // won't change (meaning its reference, i.e. it will be still the same
    // object during the entire application lifecycle).

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    // Unlike with store, we cannot assign viewer instance to a variable,
    // since viewer instance isn't yet available at the time when this component
    // is being created.
    //const getViewer = () => this.props.viewerInterfaceForUi.getViewerInstance();

    // (we have to do this)
    Object.defineProperty (this, "_viewer",
      {
        get ()
        {
          return this.props.viewerInterfaceForUi.getViewerInstance ();
        },

        set (value)
        {
          // nothing
        },
      });

    const _this = this;

    ///////////////////////////////////////////////
    // DEFINITIONS
    ///////////////////////////////////////////////

    /**
     * Definition of a button in a menu.
     *
     * Either .actionCallback or .subMenu is defined (not both).
     * If .subMenu is defined, then a sub menu window containing buttons in
     * the .subMenu is displayed. Otherwise, .actionCallback is fired.
     *
     * @typedef   {Object}                                      MenuButtonDefinition
     * @property  {string}                                      idName                    id of the button
     * @property  {string}                                      caption                   caption of the button displayed in a menu
     * @property  {string}                                      cssClass                  CSS class associated with the button
     * @property  {LocalizationTextDefinition}                  explanation               help text for the button displayed in the help bar
     * @property  {MenuButtonActionCallback}                    [actionCallback]          callback executed when the button is clicked
     * @property  {Object.<string,SubMenuButtonDefinition>}     [subMenu]                 if the button has an associated sub menu, this object contains definitions of buttons that appear in it
     */

    /**
     * Definition of a sub button in a menu. Such button is visible when
     * a sub menu in which it resides in is opened (sub menus are opened by
     * clicking on menu buttons /if a button contains a sub menu,
     * of course/).
     *
     * @typedef   {Object}                      SubMenuButtonDefinition
     * @property  {string}                      idName                        id of the sub menu button
     * @property  {string}                      caption                       caption of the sub menu button displayed in the sub menu window
     * @property  {string}                      cssClass                      CSS class associated with the sub menu button
     * @property  {LocalizationTextDefinition}  explanation                   help text for the sub menu button displayed in the help bar
     * @property  {MenuButtonActionCallback}    actionCallback                callback executed when the sub menu button is clicked
     */


    /**
     *
     * IMPORTANT:
     * 'this' will be bounded to Menu instance when the callback is executed.
     * This means that if you need to access 'this' in context
     * of Menu "subclass", i.e. if you want to access methods or definition of that
     * "subclass", which you very often do want, you'll have to save 'this'
     * into variable and use that variable in action callback. Example:
     *
     * ToolMenu extends Component (we DO NOT extend Menu!!!)
     * {
     *   constructor (...)
     *   {
     *     ...
     *
     *     const _this = this;
     *
     *     ... button definitions of tool menu ...
     *       ... some button definition ...
     *       actionCallback()
     *       {
     *         this.hideMenu(); // .hideMenu() will be invoked at Menu class
     *
     *         _this.setState (...); // .setState() will be invoked at ToolMenu class
     *       }
     *       ...
     *     ...
     *
     *     ...
     *   }
     * }
     *
     * ---
     *
     * @function  MenuButtonActionCallback
     * @this      Menu
     */

    /**
     * Definition of a button in a menu.
     *
     * Either .actionCallback or .subMenu is defined (not both).
     * If .subMenu is defined, then a sub menu window containing buttons in
     * the .subMenu is displayed. Otherwise, .actionCallback is fired.
     *
     * @typedef   {Object}                                      MenuButtonDefinition
     * @property  {string}                                      idName                    id of the button
     * @property  {string}                                      [caption]                 caption of the button displayed in a menu
     * @property  {string}                                      cssClass                  CSS class associated with the button
     * @property  {LocalizationTextDefinition}                  explanation               help text for the button displayed in the help bar
     * @property  {MenuButtonActionCallback}                    [actionCallback]          callback executed when the button is clicked
     * @property  {Object.<string,SubMenuButtonDefinition>}     [subMenu]                 if the button has an associated sub menu, this object contains definitions of buttons that appear in it
     */

    /**
     * Definitions of all buttons appearing in a menu.
     *
     * @type {Object.<string, MenuButtonDefinition>}
     */
    this._buttonDefinitions =
      {
        arrowLeft:
          {
            idName: "arrowLeft",
            // (not displayed)
            caption: "(hide)",

            cssClass: "arrow-left",
            explanation: localization.toolMenu__arrowLeft,

            actionCallback()
            {
              console.log("arrow left action!");

              this.hideSlide();
            },
          },

        limitbox:
          {
            idName: "limitbox",
            caption: "Limitbox",

            cssClass: "limitbox",
            explanation: localization.toolMenu__limitbox,

            subMenu:
              {
                limitboxActivate:
                  {
                    idName: "limitboxActivate",
                    caption: "Activate",

                    cssClass: "limitbox-activate",
                    explanation: localization.toolMenu__subMenu_limitboxActivate,


                    actionCallback()
                    {
                      console.log("limitboxActivate action!");

                      //limitboxSettings.limitboxActive = true;
                      reduxActionsUiOld.changeLimitboxActive (true);

                      // TODO if we change limitbox definition from app, it will be out of sync with menu,
                      //      necessary to resolve button visibilities depending on store
                      // TODO is this still relevant?
                    },
                  },

                limitboxDeactivate:
                  {
                    idName: "limitboxDeactivate",
                    caption: "Deactivate",

                    cssClass: "limitbox-deactivate",
                    explanation: localization.toolMenu__subMenu_limitboxDeactivate,

                    actionCallback()
                    {
                      console.log("limitboxDeactivate action!");

                      //limitboxSettings.limitboxActive = false;
                      reduxActionsUiOld.changeLimitboxActive (false);
                    },
                  },

                limitboxReset:
                  {
                    idName: "limitboxReset",
                    caption: "Reset",

                    cssClass: "limitbox-reset",
                    explanation: localization.toolMenu__subMenu_limitboxReset,

                    actionCallback()
                    {
                      console.log("limitboxReset action!", this);

                      // TODO maybe just call the appropriate method in viewer just like we do with navigation type change
                      // we need to set the value to OTHER value, otherwise
                      // it won't be updated since we forbid updating with the
                      // same value!
                      //limitboxSettings.limitboxActionReset = !limitboxSettings.limitboxActionReset;

                      window.limitbox.resetLimitbox();
                    },
                  },

                limitboxShow:
                  {
                    idName: "limitboxShow",
                    caption: "Show",

                    cssClass: "limitbox-show",
                    explanation: localization.toolMenu__subMenu_limitboxShow,

                    actionCallback()
                    {
                      console.log("limitboxShow action!", this);

                      //limitboxSettings.limitboxVisible = true;
                      reduxActionsUiOld.changeLimitboxVisible (true);
                    },
                  },

                limitboxHide:
                  {
                    idName: "limitboxHide",
                    caption: "Hide",

                    cssClass: "limitbox-hide",
                    explanation: localization.toolMenu__subMenu_limitboxHide,

                    actionCallback()
                    {
                      console.log("limitboxHide action!", this);

                      //limitboxSettings.limitboxVisible = false;
                      reduxActionsUiOld.changeLimitboxVisible (false);
                    },
                  },
              },
          },

        measurements:
          {
            idName: "measurements",
            caption: "Measure",

            cssClass: "measurements",
            explanation: localization.toolMenu__measurements,

            subMenu:
              {
                measurementsPoint:
                  {
                    idName: "measurementsPoint",
                    caption: "Point",

                    cssClass: "measurements-point not-yet-implemented",
                    explanation: localization.toolMenu__subMenu_measurementsPoint,

                    actionCallback()
                    {
                      console.log ("measurementsPoint action!");

                      Notification.displayNotification (localization.notYetImplementedNotification,
                        {
                          timeUntilVisible: 300,
                          timeBeingVisible: 2000,
                          timeUntilHidden: 1000,
                        });
                    },
                  },

                measurementsDistance:
                  {
                    idName: "measurementsDistance",
                    caption: "Distance",

                    cssClass: "measurements-distance",
                    explanation: localization.toolMenu__subMenu_measurementsDistance,

                    actionCallback()
                    {
                      console.log ("measurementsDistance action!");

                      this.props.viewerInterfaceForUi.createDistanceGraph();

                      // we have to postpone the displaying a little bit because
                      // the button which owns this action callback will call its
                      // on mouse out handler which will clear the help bar
                      // right away, so nothing would be visible
                      setTimeout(() => HelpBar.displayHelpText (localization.measurements__distanceInstructions), 250);
                    },
                  },

                measurementsAngle:
                  {
                    idName: "measurementsAngle",
                    caption: "Angle",

                    cssClass: "measurements-angle",
                    explanation: localization.toolMenu__subMenu_measurementsAngle,

                    actionCallback()
                    {
                      console.log ("measurementsAngle action!", this);

                      this.props.viewerInterfaceForUi.createAngleGraph();

                      setTimeout(() => HelpBar.displayHelpText (localization.measurements__angleInstructions), 250);
                    },
                  },

                measurementsArea:
                  {
                    idName: "measurementsArea",
                    caption: "Area",

                    cssClass: "measurements-area not-yet-implemented",
                    explanation: localization.toolMenu__subMenu_measurementsArea,

                    actionCallback()
                    {
                      console.log ("measurementsArea action!", this);

                      Notification.displayNotification (localization.notYetImplementedNotification,
                        {
                          timeUntilVisible: 300,
                          timeBeingVisible: 2000,
                          timeUntilHidden: 1000,
                        });
                    },
                  },

                measurementsVolume:
                  {
                    idName: "measurementsVolume",
                    caption: "Volume",

                    cssClass: "measurements-volume",
                    explanation: localization.toolMenu__subMenu_measurementsVolume,

                    actionCallback()
                    {
                      console.log ("measurementsVolume action!", this);

                      this.props.viewerInterfaceForUi.createVolumeGraph();

                      setTimeout(() => HelpBar.displayHelpText (localization.measurements__volumeInstructions), 250);
                    },
                  },

                measurementsDelete:
                  {
                    idName: "measurementsDelete",
                    caption: "Delete All",

                    cssClass: "measurements-delete",
                    explanation: localization.toolMenu__subMenu_measurementsDelete,

                    actionCallback()
                    {
                      console.log ("measurementsDelete action!", this);

                      confirmAlert({
                        title: "Confirm deletion",
                        message: "Do you really want to delete all measurements? This action cannot be reversed.",
                        buttons: [
                          {
                            label: "OK",
                            onClick: () =>
                            {
                              this.props.viewerInterfaceForUi.deleteAllMeasurements();
                            }
                          },
                          {
                            label: "Cancel",
                          }
                        ]
                      });

                    },
                  },
              },
          },

        view:
          {
            idName: "view",
            caption: "View",

            cssClass: "view",
            explanation: localization.toolMenu__view,

            subMenu:
              {
                viewFit:
                  {
                    idName: "viewFit",
                    caption: "Fit",

                    cssClass: "view-fit",
                    explanation: localization.toolMenu__subMenu_viewFit,

                    actionCallback()
                    {
                      console.log ("viewFit action!");
                    },
                  },

                viewReset:
                  {
                    idName: "viewReset",
                    caption: "Reset",

                    cssClass: "view-reset",
                    explanation: localization.toolMenu__subMenu_viewReset,

                    actionCallback()
                    {
                      console.log ("viewReset action!");

                      //this.props.viewerInterfaceForUi.getViewerInstance().appControl.masterNavigation.setSideView(CameraSideViews)

                      // Alternative to how we did an action e.g. like limitbox reset - we just invoke it directly
                      _this._viewer.appControl._masterCamera.fitObjectToScreen();
                    },
                  },

                viewLeft:
                  {
                    idName: "viewLeft",
                    caption: "Left",

                    cssClass: "view-left",
                    explanation: localization.toolMenu__subMenu_viewLeft,

                    actionCallback()
                    {
                      console.log ("viewLeft action!");

                      _this._viewer.appControl._masterCamera.setSideView(CameraSideViews.LEFT_VIEW);
                    },
                  },

                viewRight:
                  {
                    idName: "viewRight",
                    caption: "Right",

                    cssClass: "view-right",
                    explanation: localization.toolMenu__subMenu_viewRight,

                    actionCallback()
                    {
                      console.log ("viewRight action!");

                      _this._viewer.appControl._masterCamera.setSideView(CameraSideViews.RIGHT_VIEW);
                    },
                  },

                viewTop:
                  {
                    idName: "viewTop",
                    caption: "Top",

                    cssClass: "view-top",
                    explanation: localization.toolMenu__subMenu_viewTop,

                    actionCallback()
                    {
                      console.log ("viewTop action!");

                      _this._viewer.appControl._masterCamera.setSideView(CameraSideViews.TOP_VIEW);
                    },
                  },

                viewBottom:
                  {
                    idName: "viewBottom",
                    caption: "Bottom",

                    cssClass: "view-bottom",
                    explanation: localization.toolMenu__subMenu_viewBottom,

                    actionCallback()
                    {
                      console.log ("viewBottom action!");

                      _this._viewer.appControl._masterCamera.setSideView(CameraSideViews.BOTTOM_VIEW);
                    },
                  },

                viewFront:
                  {
                    idName: "viewFront",
                    caption: "Front",

                    cssClass: "view-front",
                    explanation: localization.toolMenu__subMenu_viewFront,

                    actionCallback()
                    {
                      console.log ("viewFront action!");

                      _this._viewer.appControl._masterCamera.setSideView(CameraSideViews.FRONT_VIEW);
                    },
                  },

                viewBack:
                  {
                    idName: "viewBack",
                    caption: "Back View",

                    cssClass: "view-back",
                    explanation: localization.toolMenu__subMenu_viewBack,

                    actionCallback()
                    {
                      console.log ("viewBack action!");

                      _this._viewer.appControl._masterCamera.setSideView(CameraSideViews.BACK_VIEW);
                    },
                  },
              },
          },

        camera:
          {
            idName: "camera",
            caption: "Camera",

            cssClass: "camera",
            explanation: localization.toolMenu__camera,

            subMenu:
              {
                cameraPerspective:
                  {
                    idName: "cameraPerspective",
                    caption: "Perspective",

                    cssClass: "camera-perspective",
                    explanation: localization.toolMenu__subMenu_cameraPerspective,

                    actionCallback()
                    {
                      console.log ("cameraPerspective action!");

                      // doesn't work - change callback in MasterCamera don't fire
                      //reduxActionsUiOld.changeCurrentCameraNavigationCameraActiveType (CameraTypes.PERSPECTIVE_CAMERA);

                      _this._viewer.appControl._masterCamera.changeCameraTypePublic(CameraTypes.PERSPECTIVE_CAMERA);
                    },
                  },

                cameraOrtho:
                  {
                    idName: "cameraOrtho",
                    caption: "Orthographic",

                    cssClass: "camera-ortho",
                    explanation: localization.toolMenu__subMenu_cameraOrtho,

                    actionCallback()
                    {
                      console.log ("cameraOrtho action!");

                      // doesn't work - change callback in MasterCamera don't fire
                      //reduxActionsUiOld.changeCurrentCameraNavigationCameraActiveType (CameraTypes.ORTHO_CAMERA);

                      _this._viewer.appControl._masterCamera.changeCameraTypePublic(CameraTypes.ORTHO_CAMERA);
                    },
                  },
              },
          },

        navigation:
          {
            idName: "navigation",
            caption: "Navigation",

            cssClass: "navigation",
            explanation: localization.toolMenu__navigation,

            subMenu:
              {
                navigationOrbit:
                  {
                    idName: "navigationOrbit",
                    caption: "Orbit",

                    cssClass: "navigation-orbit",
                    explanation: localization.toolMenu__subMenu_navigationOrbit,

                    actionCallback()
                    {
                      console.log ("navigationOrbit action!");

                      //navigationSettings.navigationType = Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION;

                      reduxActionsUiOld.changeNavigationType (NavigationType.ORBIT_NAVIGATION);



                      setTimeout(() => HelpBar.displayHelpText (localization.navigation__orbitInstructions), 250);
                    },
                  },

                navigationFly:
                  {
                    idName: "navigationFly",
                    caption: "Fly",

                    cssClass: "navigation-fly",
                    explanation: localization.toolMenu__subMenu_navigationFly,

                    actionCallback()
                    {
                      console.log ("navigationFly action!");

                      //navigationSettings.navigationType = Enums.NavigationSettings.navigationType.FLY_NAVIGATION;
                      reduxActionsUiOld.changeNavigationType (NavigationType.FLY_NAVIGATION);

                      setTimeout(() => HelpBar.displayHelpText (localization.navigation__flyInstructions), 250);
                    },
                  },

                navigationDrag:
                  {
                    idName: "navigationDrag",
                    caption: "Drag",

                    cssClass: "navigation-drag",
                    explanation: localization.toolMenu__subMenu_navigationDrag,

                    actionCallback()
                    {
                      console.log ("navigationDrag action!");

                      const curCameraType = currentCameraNavigationCameraActiveTypeSelector(reduxStoreUiOld.getState());

                      if (curCameraType === CameraTypes.ORTHO_CAMERA)
                      {
                        Notification.displayNotification (
                          "Drag navigation is not available for orthographic camera.",
                          {
                            timeUntilVisible: 300,
                            timeBeingVisible: 3000,
                            timeUntilHidden: 600,
                          });

                        return;
                      }

                      //navigationSettings.navigationType = Enums.NavigationSettings.navigationType.DRAG_NAVIGATION;

                      reduxActionsUiOld.changeNavigationType (NavigationType.DRAG_NAVIGATION);

                      setTimeout(() => HelpBar.displayHelpText (localization.navigation__dragInstructions), 250);
                    },
                  },
              },
          },

        target:
          {
            idName: "target",
            caption: "Target",

            cssClass: "target",
            explanation: localization.toolMenu__target,

            actionCallback()
            {
              console.log("target action!");

              _this._viewer.cameraTarget.startCameraTargetPositionManipulationMode ();

              setTimeout(() => HelpBar.displayHelpText (localization.target__chooseTargetInstructions), 250);
            },
          },

        other:
          {
            idName: "other",
            caption: "Other",

            cssClass: "other",
            explanation: localization.toolMenu__other,

            subMenu:
              {
                otherPointInfo:
                  {
                    idName: "otherPointInfo",
                    caption: "Point Info",

                    cssClass: "other-point-info",
                    explanation: localization.toolMenu__subMenu_otherPointInfo,

                    actionCallback()
                    {
                      console.log("other point info action!");

                      const pointInfoManager = this.props.pointInfoManagerRef.current;

                      if (pointInfoManager)
                      {
                        const isPointInspectionActive = pointInfoManager.isPointInspectionActive();

                        if (isPointInspectionActive)
                        {
                          this.props.pointInfoManagerRef.current.deactivatePointInspection();
                        }
                        else
                        {
                          this.props.pointInfoManagerRef.current.activatePointInspection();
                        }

                        // turn on/off highlight of the button
                        _this.setState (update (_this.state,
                          {
                            buttons:
                              {
                                otherPointInfo:
                                  {
                                    highlightAsActive:
                                      {
                                        // (yes, we set to negation, since when
                                        // inspection is active at the start of
                                        // the method, it will became inactive
                                        // by now
                                        $set: !isPointInspectionActive,
                                      },
                                  },
                              },
                          }));
                      }
                    },
                  },

                otherScreenshot:
                  {
                    idName: "otherScreenshot",
                    caption: "Screenshot",

                    cssClass: "other-screenshot",
                    explanation: localization.toolMenu__subMenu_screenshot,

                    actionCallback()
                    {
                      console.log("screenshot action!");

                      this.props.viewerInterfaceForUi.makeScreenshot();
                    },
                  },
              },
          },
      };

    /**
     * Contains sub menu buttons from ALL sub menus.
     * Keys are ids of sub menu buttons, value are their definitions.
     *
     * @type {Object.<string,SubMenuButtonDefinition>}
     * @private
     */
    this._subMenusButtonsDefinitions = Object.assign({}, ...Object.values (this._buttonDefinitions)
                                                                  .filter (buttonDef => buttonDef.subMenu)
                                                                  .map (buttonDef => buttonDef.subMenu)
    );

    /**
     * Contains definitions of all buttons and sub-buttons appearing in a
     * menu. We assume that buttons and sub-buttons have unique IDs, i.e.
     * it cannot happen that some buttons has same ID as some sub-button.
     *
     * @type {Object.<string,MenuButtonDefinition|SubMenuButtonDefinition>}
     * @private
     */
    this._allButtonsDefinitions =
      {
        ...this._buttonDefinitions,
        ...this._subMenusButtonsDefinitions,
      };

    ////////////////////////////////////////////////////////////
    // TOOL MENU DEFINITION
    ////////////////////////////////////////////////////////////

    const buttons = this._buttonDefinitions;
    const subMenus = this._subMenusButtonsDefinitions;

    /**
     * @typedef   {Object}                    MenuDefinition
     * @property  {MenuButtonDefinition}      button
     * @property  {SubMenuButtonDefinition[]} [subMenu]
     */

    /**
     * The definition of a menu. We could have used button definitions
     * object, but the order of the properties isn't guaranteed (it seems that
     * in practice, it is, but according to the specification, as far as I know,
     * it isn't), so we use this array. It's also kind of easier to see how
     * the tool menu will look.
     *
     * @type {MenuDefinition[]}
     * @private
     */
    this._menuDefinition =
      [
        {
          button: buttons.arrowLeft,
        },

        {
          button: buttons.limitbox,
          subMenu:
            [
              subMenus.limitboxActivate,

              subMenus.limitboxDeactivate,
              subMenus.limitboxHide,
              subMenus.limitboxShow,
              subMenus.limitboxReset,
            ],
        },

        {
          button: buttons.measurements,
          subMenu:
            [
              // TODO not implemented
              //subMenus.measurementsPoint,
              subMenus.measurementsDistance,
              subMenus.measurementsAngle,

              // TODO currently hidden, area measurement not implemented
              //subMenus.measurementsArea,

              subMenus.measurementsVolume,
              subMenus.measurementsDelete,
            ],
        },

        {
          button: buttons.view,
          subMenu:
            [
              //subMenus.viewFit,
              subMenus.viewReset,
              subMenus.viewLeft,
              subMenus.viewRight,
              subMenus.viewTop,
              subMenus.viewBottom,
              subMenus.viewFront,
              subMenus.viewBack,
            ],
        },

        {
          button: buttons.camera,
          subMenu:
            [
              subMenus.cameraPerspective,
              subMenus.cameraOrtho,
            ],
        },

        {
          button: buttons.navigation,
          subMenu:
            [
              subMenus.navigationOrbit,
              subMenus.navigationFly,
              subMenus.navigationDrag,
            ],
        },

        {
          button: buttons.target,
        },

        {
          button: buttons.other,
          subMenu:
            [
              subMenus.otherPointInfo,
              subMenus.otherScreenshot,
            ],
        },
      ];

    ////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////////

    ////////////////////////////////////////////////
    // LIMITBOX SETTINGS
    ////////////////////////////////////////////////

    /**
     * Resolves correct visibilities of limitbox sub menu buttons depending on
     * limitbox active and visibility definition. Returns an object that can be
     * used to update definition (i.e. passed to .setState() ).
     *
     * @param   {Subscriber}    limitboxSettings  object that subscribed to limitbox settings
     * @returns {Object}                          new version of the entire definition
     */
    function getStateUpdateObjectForResolvedLimitboxSubMenuButtonsVisibilities ()
    {
      const limitboxActive = limitboxActiveSelector(reduxStoreUiOld.getState());
      const limitboxVisible = limitboxVisibleSelector(reduxStoreUiOld.getState());

      return update (_this.state,
        {
          buttons:
            {
              limitboxActivate:
                {
                  visible:
                    {
                      $set: !limitboxActive,
                    },
                },

              limitboxDeactivate:
                {
                  visible:
                    {
                      $set: limitboxActive,
                    },
                },

              limitboxShow:
                {
                  visible:
                    {
                      $set: limitboxActive && !limitboxVisible,
                    },
                },

              limitboxHide:
                {
                  visible:
                    {
                      $set: limitboxActive && limitboxVisible,
                    },
                },

              limitboxReset:
                {
                  visible:
                    {
                      $set: limitboxActive,
                    },
                },
            },
        });
    }

    /**
     * @type {ChangeCallbackForSubscribedProperty}
     */
    function limitboxPropertyChangeCallbackUi ()
    {
      _this.setState (getStateUpdateObjectForResolvedLimitboxSubMenuButtonsVisibilities ());
    }

    // const limitboxSettings = StoreObservation.subscribeProperties ({},
    //   {
    //     limitboxActive:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxActive,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: limitboxPropertyChangeCallbackUi,
    //       },
    //
    //     limitboxVisible:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().limitboxSettings.limitboxVisible,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: limitboxPropertyChangeCallbackUi,
    //       },
    //   },
    //   false);


    ////////////////////////////////////////////////
    // NAVIGATION SETTINGS
    ////////////////////////////////////////////////

    /**
     * Resolves correct highlighting of navigation sub menu buttons depending on
     * navigation type (the current one is highlighted). Returns an object
     * that can be used to update definition (i.e. passed to .setState() ).
     *
     * @param   {Subscriber}    navigationSettings  object that subscribed to navigation settings
     * @returns {Object}                            new version of the entire definition
     */
    function getStateUpdateObjectForResolvedNavigationSubMenuButtonsHighlight ()
    {
      //const navigationType = navigationSettings.navigationType;

      return update (_this.state,
        {
          buttons:
            {
              navigationOrbit:
                {
                  highlightAsActive:
                    {
                      $set: (navigationTypeSelector(reduxStoreUiOld.getState()) === NavigationType.ORBIT_NAVIGATION),
                    },
                },

              navigationFly:
                {
                  highlightAsActive:
                    {
                      $set: (navigationTypeSelector(reduxStoreUiOld.getState()) === NavigationType.FLY_NAVIGATION),
                    },
                },

              navigationDrag:
                {
                  highlightAsActive:
                    {
                      $set: (navigationTypeSelector(reduxStoreUiOld.getState()) === NavigationType.DRAG_NAVIGATION),
                    },
                },
            },
        });
    }

    /**
     * @type {ChangeCallbackForSubscribedProperty}
     */
    function navigationTypeChangeCallbackUi ()
    {
      _this.setState (getStateUpdateObjectForResolvedNavigationSubMenuButtonsHighlight ());
    }

    // const navigationSettings = StoreObservation.subscribeProperties ({},
    //   {
    //     navigationType:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().navigationSettings.navigationType,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: navigationTypeChangeCallbackUi,
    //       },
    //   },
    //   false);


    reduxWatchUiOld.watchChange(
      {
        selector: navigationTypeSelector,
        changeCallback: (value) => {navigationTypeChangeCallbackUi(); this.forceUpdate(); },
        fireOnInit: !true,
        propertyName: "navigationTypeSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: limitboxActiveSelector,
        changeCallback: (value) => {limitboxPropertyChangeCallbackUi(); this.forceUpdate(); },
        fireOnInit: !true,
        propertyName: "limitboxActiveSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: limitboxVisibleSelector,
        changeCallback: (value) => {limitboxPropertyChangeCallbackUi(); this.forceUpdate(); },
        fireOnInit: !true,
        propertyName: "limitboxVisibleSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: currentCameraNavigationCameraActiveTypeSelector,
        changeCallback: (value) => {

          _this.setState(update (_this.state,
            {
              buttons:
                {
                  cameraPerspective:
                    {
                      highlightAsActive:
                        {
                          $set: (currentCameraNavigationCameraActiveTypeSelector(reduxStoreUiOld.getState()) === CameraTypes.PERSPECTIVE_CAMERA),
                        },
                    },

                  cameraOrtho:
                    {
                      highlightAsActive:
                        {
                          $set: (currentCameraNavigationCameraActiveTypeSelector(reduxStoreUiOld.getState()) === CameraTypes.ORTHO_CAMERA),
                        },
                    },
                },
            }));

          this.forceUpdate();
          },
        fireOnInit: !true,
        propertyName: "currentCameraNavigationCameraActiveTypeSelector ui",
      });

    ////////////////////////////////////////////////////////////
    // STATE
    ////////////////////////////////////////////////////////////

    ////////////////////////////////////////////
    // STATE INIT
    ////////////////////////////////////////////

    this.state =
      {
        /////////////////////////////
        // ALL MENU BUTTONS
        /////////////////////////////

        buttons:
          {
            /////////////////////////////
            // TOP-LEVEL BUTTONS
            /////////////////////////////

            arrowLeft:
              {
                visible: true,
              },

            limitbox:
              {
                visible: true,

                isSubMenuOpened: false,
              },

            measurements:
              {
                visible: true,

                isSubMenuOpened: false,
              },

            view:
              {
                visible: true,

                isSubMenuOpened: false,
              },

            camera:
              {
                visible: true,

                isSubMenuOpened: false,
              },

            navigation:
              {
                visible: true,

                isSubMenuOpened: false,
              },

            target:
              {
                visible: true,
              },

            other:
              {
                visible: true,

                isSubMenuOpened: false,
              },

            /////////////////////////////
            // SUB-MENUS BUTTONS
            /////////////////////////////

            limitboxActivate:
              {
                // visible only if limit box is deactivated
                visible: true,
              },

            limitboxDeactivate:
              {
                // visible only if limit box is active
                visible: true,
              },

            limitboxShow:
              {
                // visible only if limit box is hidden
                visible: true,
              },

            limitboxHide:
              {
                // visible only if limit box is shown
                visible: true,
              },

            limitboxReset:
              {
                // visible only if limit box is active
                visible: true,
              },


            measurementsPoint:
              {
                visible: true,
              },

            measurementsDistance:
              {
                visible: true,
              },

            measurementsAngle:
              {
                visible: true,
              },

            measurementsArea:
              {
                visible: true,
              },

            measurementsVolume:
              {
                visible: true,
              },

            measurementsDelete:
              {
                visible: true,
              },


            viewFit:
              {
                visible: true,
              },

            viewReset:
              {
                visible: true,
              },

            viewLeft:
              {
                visible: true,
              },

            viewRight:
              {
                visible: true,
              },

            viewTop:
              {
                visible: true,
              },

            viewBottom:
              {
                visible: true,
              },

            viewFront:
              {
                visible: true,
              },

            viewBack:
              {
                visible: true,
              },


            cameraPerspective:
              {
                visible: true,

                highlightAsActive: true,
              },

            cameraOrtho:
              {
                visible: true,
              },


            navigationOrbit:
              {
                visible: true,

                // TODO [DEV], later pull from settings
                //highlightAsActive: true,
              },

            navigationFly:
              {
                visible: true,
              },

            navigationDrag:
              {
                visible: true,
              },


            otherPointInfo:
              {
                visible: true,

                highlightAsActive: false,
              },

            otherScreenshot:
              {
                visible: true,
              },
          },
      };

    ////////////////////////////////////////////
    // STATE POST-INIT
    ////////////////////////////////////////////

    // apply correct initial visibility for limitbox submenu buttons
    this.state = getStateUpdateObjectForResolvedLimitboxSubMenuButtonsVisibilities ();

    // apply correct initial highlighting for navigation definition sub buttons
    this.state = getStateUpdateObjectForResolvedNavigationSubMenuButtonsHighlight ();

    ////////////////////////////////////////////

    MenuSubClassMixin.call (this);

    // [DEV]
    window.toolMenu = this;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  updateStateMenu = Menu.prototype._specific_updateStateMenu.bind (this);

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    // render using a general component for menus
    return (
      <Menu
        {...this.props}
        cssClassMenu="tool-menu"

        allButtonsDefinitions={this._allButtonsDefinitions}

        buttonDefinitions={this._buttonDefinitions}
        subMenuDefinitions={this._subMenusButtonsDefinitions}
        menuDefinition={this._menuDefinition}

        stateMenu={this.state}
        updateStateMenu={this.updateStateMenu}

        ref={this._showHideSlideComponentRef}
      />
    );
  }
}

Object.assign (ToolMenu.prototype,
  MenuSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {ToolMenu};
