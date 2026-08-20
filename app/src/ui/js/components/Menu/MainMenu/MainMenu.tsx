import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {MenuButton} from "../MenuButton";
import {SubMenu} from "../SubMenu";
import {ViewerInterfaceForUi} from "../../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {HelpBar} from "../../HelpBar/HelpBar";
import {localization} from "../../../other/Localization/Localization";
import {Menu} from "../Menu";

import {MasterNavigation} from "../../../../../viewer/js/navigation/MasterNavigation";
import {StoreObservation} from "../../../../../viewer/js/store/StoreObservation";


import {Notification} from "../../Notification/Notification";

import {StyledScrollbar} from "../../../widgets/Scrollbar/StyledScrollbar";

import {MenuSubClassMixin} from "../MenuSubClassMixin";
import {ColoringAttributesWindow} from "./ContentWindow/ContentWindows/Coloring/ColoringAttributesWindow";
import {SettingsDisplayWindow} from "./ContentWindow/ContentWindows/Settings/SettingsDisplayWindow";
import {SettingsNavigationWindow} from "./ContentWindow/ContentWindows/Settings/SettingsNavigationWindow";
import {SettingsCameraWindow} from "./ContentWindow/ContentWindows/Settings/SettingsCameraWindow";
import {SettingsOtherWindow} from "./ContentWindow/ContentWindows/Settings/SettingsOtherWindow";
import {HelpWindow} from "./ContentWindow/ContentWindows/Help/HelpWindow";

////////////////////////////////////////////////////////////////////////////////

/**
 * @mixes MenuSubClassMixin
 */
class MainMenu extends Component
{
  static propTypes =
    {
      ...Menu.propTypesShared,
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

    const _this = this;

    ///////////////////////////////////////////////
    // DEFINITIONS
    ///////////////////////////////////////////////

    /**
     * Definitions of all buttons appearing in a menu.
     *
     * @type {Object.<string, MenuButtonDefinition>}
     */
    this._buttonDefinitions =
      {
        mainMenuHeader:
          {
            idName: "mainMenuHeader",
            caption: "Menu",

            cssClass: "main-menu-header",

            explanationIcon: localization.mainMenu__applicationLogo,
            explanation: localization.mainMenu__hideMainMenu,

            // TODO document
            fakeSubmenu: true,

            actionCallbackIcon()
            {
              console.log("mainMenuHeader icon action!");
            },

            actionCallback()
            {
              console.log("mainMenuHeader action!");

              this.hideSlide();
            },
          },

        // TODO not implemented yet
        // measurements:
        //   {
        //     idName: "measurements",
        //     caption: "Measurements",
        //
        //     // TODO won't it clash with tool menu css class?
        //     cssClass: "measurements",
        //     explanation: localization.mainMenu__measurements,
        //
        //     subMenu:
        //       {
        //         measurementsAll:
        //           {
        //             idName: "measurementsAll",
        //             caption: "All",
        //
        //             cssClass: "measurements-all not-yet-implemented",
        //             explanation: localization.mainMenu__measurements_all,
        //
        //
        //             actionCallback()
        //             {
        //               console.log("measurementsAll action!");
        //
        //               Notification.displayNotification (localization.notYetImplementedNotification,
        //                 {
        //                   timeUntilVisible: 300,
        //                   timeBeingVisible: 2000,
        //                   timeUntilHidden: 1000,
        //                 });
        //             },
        //           },
        //
        //         measurementsPoint:
        //           {
        //             idName: "measurementsPoint",
        //             caption: "Point",
        //
        //             cssClass: "measurements-point not-yet-implemented",
        //             explanation: localization.mainMenu__measurements_point,
        //
        //             actionCallback()
        //             {
        //               console.log("measurementsPoint action!");
        //
        //               Notification.displayNotification (localization.notYetImplementedNotification,
        //                 {
        //                   timeUntilVisible: 300,
        //                   timeBeingVisible: 2000,
        //                   timeUntilHidden: 1000,
        //                 });
        //
        //             },
        //           },
        //
        //         measurementsDistance:
        //           {
        //             idName: "measurementsDistance",
        //             caption: "Distance",
        //
        //             cssClass: "measurements-distance not-yet-implemented",
        //             explanation: localization.mainMenu__measurements_distance,
        //
        //             actionCallback()
        //             {
        //               console.log("measurementsDistance action!");
        //
        //               Notification.displayNotification (localization.notYetImplementedNotification,
        //                 {
        //                   timeUntilVisible: 300,
        //                   timeBeingVisible: 2000,
        //                   timeUntilHidden: 1000,
        //                 });
        //
        //             },
        //           },
        //
        //         measurementsAngle:
        //           {
        //             idName: "measurementsAngle",
        //             caption: "Angle",
        //
        //             cssClass: "measurements-angle not-yet-implemented",
        //             explanation: localization.mainMenu__measurements_angle,
        //
        //             actionCallback()
        //             {
        //               console.log("measurementsAngle action!");
        //
        //               Notification.displayNotification (localization.notYetImplementedNotification,
        //                 {
        //                   timeUntilVisible: 300,
        //                   timeBeingVisible: 2000,
        //                   timeUntilHidden: 1000,
        //                 });
        //
        //             },
        //           },
        //
        //         measurementsArea:
        //           {
        //             idName: "measurementsArea",
        //             caption: "Area",
        //
        //             cssClass: "measurements-area not-yet-implemented",
        //             explanation: localization.mainMenu__measurements_area,
        //
        //             actionCallback()
        //             {
        //               console.log("measurementsArea action!");
        //
        //               Notification.displayNotification (localization.notYetImplementedNotification,
        //                 {
        //                   timeUntilVisible: 300,
        //                   timeBeingVisible: 2000,
        //                   timeUntilHidden: 1000,
        //                 });
        //
        //             },
        //           },
        //
        //         measurementsVolume:
        //           {
        //             idName: "measurementsVolume",
        //             caption: "Volume",
        //
        //             cssClass: "measurements-volume not-yet-implemented",
        //             explanation: localization.mainMenu__measurements_volume,
        //
        //             actionCallback()
        //             {
        //               console.log("measurementsVolume action!");
        //
        //               Notification.displayNotification (localization.notYetImplementedNotification,
        //                 {
        //                   timeUntilVisible: 300,
        //                   timeBeingVisible: 2000,
        //                   timeUntilHidden: 1000,
        //                 });
        //
        //             },
        //           },
        //
        //       },
        //   },

        // TODO not implemented yet
        // annotations:
        //   {
        //     idName: "annotations",
        //     caption: "Annotations",
        //
        //     cssClass: "annotations",
        //     explanation: localization.mainMenu__annotations,
        //
        //     actionCallback()
        //     {
        //       console.log("Annotations action!");
        //     },
        //   },

        coloring:
          {
            idName: "coloring",
            caption: "Coloring",

            cssClass: "coloring",
            explanation: localization.mainMenu__coloring,

            subMenu:
              {
                coloringAttributes:
                  {
                    idName: "coloringAttributes",
                    caption: "by Attributes",

                    cssClass: "coloring-attributes",
                    explanation: localization.mainMenu__coloring_attributes,

                    // TODO doc
                    contentWindowToOpen: ColoringAttributesWindow,

                    // actionCallback()
                    // {
                    //   console.log("coloringAttributes action!");
                    // },
                  },

                // TODO not implemented yet
                // coloringFiltering:
                //   {
                //     idName: "coloringFiltering",
                //     caption: "by Filtering",
                //
                //     cssClass: "coloring-filtering not-yet-implemented",
                //     explanation: localization.mainMenu__coloring_filtering,
                //
                //
                //     actionCallback()
                //     {
                //       console.log("coloringFiltering action!");
                //
                //       Notification.displayNotification (localization.notYetImplementedNotification,
                //         {
                //           timeUntilVisible: 300,
                //           timeBeingVisible: 2000,
                //           timeUntilHidden: 1000,
                //         });
                //     },
                //   },

              },
          },

        settings:
          {
            idName: "settings",
            caption: "Settings",

            cssClass: "settings",
            explanation: localization.mainMenu__settings,

            subMenu:
              {
                settingsOther:
                  {
                    idName: "settingsOther",
                    caption: "Other",

                    cssClass: "settings-other",
                    explanation: localization.mainMenu__settings_other,

                    contentWindowToOpen: SettingsOtherWindow,
                  },

                settingsDisplay:
                  {
                    idName: "settingsDisplay",
                    caption: "Display",

                    cssClass: "settings-display",
                    explanation: localization.mainMenu__settings_display,

                    contentWindowToOpen: SettingsDisplayWindow,
                  },

                // settingsLimitbox:
                //   {
                //     idName: "settingsLimitbox",
                //     caption: "Limitbox",
                //
                //     cssClass: "settings-limitbox",
                //     explanation: localization.mainMenu__settings_limitbox,
                //
                //     contentWindowToOpen: SettingsLimitboxWindow,
                //   },

                settingsCamera:
                  {
                    idName: "settingsCamera",
                    caption: "Camera",

                    cssClass: "settings-camera",
                    explanation: localization.mainMenu__settings_camera,

                    contentWindowToOpen: SettingsCameraWindow,
                  },

                // settingsMeasurements:
                //   {
                //     idName: "settingsMeasurements",
                //     caption: "Measurements",
                //
                //     cssClass: "settings-measurements",
                //     explanation: localization.mainMenu__settings_measurements,
                //
                //
                //     actionCallback()
                //     {
                //       console.log("settingsMeasurements action!");
                //     },
                //   },

                settingsNavigation:
                  {
                    idName: "settingsNavigation",
                    caption: "Navigation",

                    cssClass: "settings-navigation",
                    explanation: localization.mainMenu__settings_navigation,

                    contentWindowToOpen: SettingsNavigationWindow,
                  },
              },
          },

        help:
          {
            idName: "help",
            caption: "Help",

            cssClass: "help",
            explanation: localization.mainMenu__help,

            contentWindowToOpen: HelpWindow,
          },
      };

    /**
     * Contains sub menu buttons from ALL sub menus.
     * Keys are ids of sub menu buttons, values are their definitions.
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

    ////////////////////////////////////////
    // GATHER CONTENT WINDOWS
    ////////////////////////////////////////
    
    // We need to gather content windows from both buttons and sub-buttons.

    /**
     * Dictionary where keys are either button or sub-button ids and values
     * are associated React Components which represent content window that
     * shall be opened.
     * 
     * @type {Object.<string, MenuButtonDefinition|SubMenuButtonDefinition>}
     * @private
     */
    this._contentWindowsNamesToMenuButtonsDefinitionsDict = Object.assign({},
      ...Object.entries (this._allButtonsDefinitions)
               .filter (menuButtonIdAndDef => menuButtonIdAndDef[1].contentWindowToOpen)
               .map (menuButtonIdAndDef =>
               {
                 return {
                   [menuButtonIdAndDef[0]]: menuButtonIdAndDef[1],
                 }
               })
    );
    
    ////////////////////////////////////////////////////////////
    // MAIN MENU DEFINITION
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
          button: buttons.mainMenuHeader,
        },

        // TODO currently hidden, measurements overview not implemented yet
        // {
        //   button: buttons.measurements,
        //   subMenu:
        //     [
        //       subMenus.measurementsAll,
        //
        //       subMenus.measurementsPoint,
        //       subMenus.measurementsDistance,
        //       subMenus.measurementsAngle,
        //       subMenus.measurementsArea,
        //       subMenus.measurementsVolume,
        //     ],
        // },

        // TODO currently hidden, annotations not implemented
        // {
        //   button: buttons.annotations,
        // },

        {
          button: buttons.coloring,
          subMenu:
            [
              subMenus.coloringAttributes,

              // TODO currently hidden, not implemented
              //subMenus.coloringFiltering,
            ],
        },

        {
          button: buttons.settings,
          subMenu:
            [
              subMenus.settingsOther,
              subMenus.settingsDisplay,
              //subMenus.settingsLimitbox,
              subMenus.settingsCamera,
              //subMenus.settingsMeasurements,
              subMenus.settingsNavigation,
            ],
        },

        {
          button: buttons.help,
        },
      ];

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

            mainMenuHeader:
              {
                visible: true,
              },

            // TODO not implemented yet
            // measurements:
            //   {
            //     visible: true,
            //     isSubMenuOpened: false,
            //   },

            // TODO (annotations not implemented, so we don't display them in menu yet)
            // annotations:
            //   {
            //     visible: false,
            //
            //     isContentWindowOpened: false,
            //   },

            coloring:
              {
                visible: true,
                isSubMenuOpened: false,
              },

            settings:
              {
                visible: true,
                isSubMenuOpened: false,
              },

            help:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            /////////////////////////////
            // SUB-MENUS BUTTONS
            /////////////////////////////

            measurementsAll:
              {
                visible: true,
                isContentWindowOpened: false,
              },

            measurementsPoint:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            measurementsDistance:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            measurementsAngle:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            // TODO not implemented yet
            // measurementsArea:
            //   {
            //     visible: true,
            //
            //     isContentWindowOpened: false,
            //   },

            measurementsVolume:
              {
                visible: true,

                isContentWindowOpened: false,
              },


            coloringAttributes:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            // TODO not implemented yet
            // coloringFiltering:
            //   {
            //     visible: true,
            //
            //     isContentWindowOpened: false,
            //   },


            settingsOther:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            settingsDisplay:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            settingsCamera:
              {
                visible: true,

                isContentWindowOpened: false,
              },

            settingsNavigation:
              {
                visible: true,

                isContentWindowOpened: false,
              },
          },
      };

    ////////////////////////////////////////////////////////////

    MenuSubClassMixin.call (this);

    // [DEV]
    window.mainMenu = this;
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
    // DO NOT DO THIS! The visibility is controlled by Menu component.
    // if (!this.props.opened)
    // {
    //   return false;
    // }

    // render using a general component for menus
    return (
      <Menu
        {...this.props}
        cssClassMenu="main-menu"

        allButtonsDefinitions={this._allButtonsDefinitions}
        buttonDefinitions={this._buttonDefinitions}
        subMenuDefinitions={this._subMenusButtonsDefinitions}
        contentWindowsNamesToMenuButtonsDefinitionsDict={this._contentWindowsNamesToMenuButtonsDefinitionsDict}
        menuDefinition={this._menuDefinition}

        stateMenu={this.state}
        updateStateMenu={this.updateStateMenu}

        // for some reason, the wrapper around our scrollbar component extends
        // full-width which is problematic because of pointer-events... since we
        // don't need scrollbar or main menu anyway (not a lot of content there),
        // just don't display it
        displayScrollbar={false}

        ref={this._showHideSlideComponentRef}
      />
    );

    // Note:
    // If you want to render additional content, try to do it from Menu.js,
    // it's problematic to render it here.
  }
}

Object.assign (MainMenu.prototype,
  MenuSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {MainMenu};
