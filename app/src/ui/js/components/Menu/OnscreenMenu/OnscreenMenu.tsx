import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {MenuButton} from "../MenuButton.js";
import {SubMenu} from "../SubMenu.js";
import {ViewerInterfaceForUi} from "../../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {HelpBar} from "../../HelpBar/HelpBar";
import {localization} from "../../../other/Localization/Localization";
import {Menu} from "../Menu";
import {Enums} from "../../../../../viewer/js/enums/Enums";

import {MasterNavigation} from "../../../../../viewer/js/navigation/MasterNavigation";
import {StoreObservation} from "../../../../../viewer/js/store/StoreObservation";
import {ValueVariantTypes} from "../../../../../viewer/js/enums/EnumInfos";
import {MenuSubClassMixin} from "../MenuSubClassMixin";

////////////////////////////////////////////////////////////////////////////////

/**
 * @mixes MenuSubClassMixin
 */
class OnscreenMenu extends Component
{
  static propTypes =
    {
      // opens/hides tool menu (with sliding animation)
      changeOpenedStateToolMenu: PropTypes.func.isRequired,

      // opens/hides main menu (with sliding animation)
      changeOpenedStateMainMenu: PropTypes.func.isRequired,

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

    // Note: We can save store-related variables right now because the store
    // won't change (meaning its reference, i.e. it will be still the same
    // object during the entire application lifecycle).

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    const _this = this;

    ///////////////////////////////////////////////
    // DEFINITIONS
    ///////////////////////////////////////////////

    /**
     * @type {Object.<string, MenuButtonDefinition>}
     */
    this._buttonDefinitions =
      {
        menu:
          {
            idName: "menu",

            cssClass: "menu",
            explanation: localization.onscreenMenu__menu,

            actionCallback()
            {
              console.log("menu action!");

              this.props.changeOpenedStateMainMenu (true);

              //Notification.displayNotification (<Notification timeUntilVisible={0} timeBeingVisible={3000} timeUntilHidden={500}/>);

              // TODO show main menu
            },
          },

        tools:
          {
            idName: "tools",

            cssClass: "tools",
            explanation: localization.onscreenMenu__tools,

            actionCallback()
            {
              console.log("tools action!");

              this.props.changeOpenedStateToolMenu (true);
            },
          },
      };

    /**
     * @type {Object.<string,MenuButtonDefinition|SubMenuButtonDefinition>}
     * @private
     */
    this._allButtonsDefinitions =
      {
        ...this._buttonDefinitions,
      };

    ////////////////////////////////////////////////////////////
    // MENU DEFINITION
    ////////////////////////////////////////////////////////////

    const buttons = this._buttonDefinitions;

    /**
     * @type {MenuDefinition[]}
     * @private
     */
    this._menuDefinition =
      [
        {
          button: buttons.menu,
        },

        {
          button: buttons.tools,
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
            menu:
              {
                visible: true,
              },

            tools:
              {
                visible: true,
              },
          },
      };

    ////////////////////////////////////////////////////////////

    MenuSubClassMixin.call (this);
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
        cssClassMenu="onscreen-menu"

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

Object.assign (OnscreenMenu.prototype,
  MenuSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {OnscreenMenu};
