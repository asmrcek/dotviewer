import React, {Component, RefObject} from "react";

import "./Menu.module.scss";

import iconConversion from "../../../../assets/images/icon-conversion.svg";
import iconSettings from "../../../../assets/images/icon-settings.svg";
import iconHelp from "../../../../assets/images/icon-help.svg";
import iconViewerPreview from "../../../../assets/images/icon-window-with-play.svg";
import {MenuButton} from "../../components/MenuButton/MenuButton";

import {routes} from "../routes/routes";
import {__CONVERTER_APP_INFO__} from "../../../globals";

////////////////////////////////////////////////////////////////////////////////

type MenuProps =
  {
    visible: boolean,

    updateMenuHeight: Function,
  };

/**
 * Component that displays menu of the Dotconverter at the top of the screen.
 * The user can switch between different "screens" using the menu.
 */
export class Menu extends Component<MenuProps,{}>
{
  menuElementRef: RefObject<HTMLDivElement> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

  static defaultProps: Partial<MenuProps> =
    {
      visible: true,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  _updateHeight()
  {
    if (this.menuElementRef.current)
    {
      const newMenuHeight = this.menuElementRef.current.getBoundingClientRect ().height;

      this.props.updateMenuHeight(newMenuHeight);

      //console.log("upd height, new is: ", newMenuHeight);
    }
    // no ref means the element was detached from DOM, so its height is 0
    else
    {
      this.props.updateMenuHeight (0);

      //console.log("upd height, BUT NO REF");
    }
  }

  componentDidUpdate()
  {
    //console.log("menu did update");

    this._updateHeight();
  }

  componentDidMount()
  {
    this._updateHeight();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    if (!this.props.visible)
    {
      return null;
    }

    // Note: each <MenuButton> should have corresponding <Route> in the <Content> component.

    // TODO icons for viewer preview, settings, ...

    return (
      <div styleName="Menu" ref={this.menuElementRef}>
        <MenuButton title="Conversion"
                    path={routes.conversion.path}
                    icon={iconConversion}
        />

        <MenuButton title="Settings"
                    path={routes.settings.path}
                    icon={iconSettings}
        />

        {
          __CONVERTER_APP_INFO__.features.explicitViewerPreviewScreen &&
          <MenuButton title="Preview"
                      path={routes.webAppPreview.path}
                      icon={iconViewerPreview}
          />
        }

        <MenuButton title="Upload"
                    path={routes.upload.path}
                    icon={iconSettings}
                    visible={false}
        />

        <MenuButton title="Help"
                    path={routes.help.path}
                    icon={iconHelp}
        />
      </div>
    );
  }
}
