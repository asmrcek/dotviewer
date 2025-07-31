import React, {Component, CSSProperties} from "react";
import classNames from "classnames";

import "./MenuButton.module.scss";

import {Link} from "react-router-dom";
import {withRouter, RouteComponentProps} from "react-router";
import {initialRoute} from "../../main/routes/routes";

////////////////////////////////////////////////////////////////////////////////

type MenuButtonProps = Partial<RouteComponentProps> &
  {
    visible: boolean,

    title: string,
    icon: string,

    /**
     * Route path that corresponds to the button.
     */
    path: string,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * A button that appears in the menu at the top of the application. The button
 * usually switches "screens".
 */
class MenuButton extends Component<MenuButtonProps, {}>
{
  static defaultProps: Partial<MenuButtonProps> =
    {
      visible: true,
    };

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    if (!this.props.visible)
    {
      return null;
    }

    const appAtInitialRoute = (this.props.history.location.pathname === initialRoute.path);
    const buttonIsForInitialRoute = (this.props.path === initialRoute.routePath);

    const isActive =
      (this.props.history.location.pathname === this.props.path) ||
      (appAtInitialRoute && buttonIsForInitialRoute);

    const linkStyle: CSSProperties =
      {
        // we don't want link to be clickable if its route is active (displayed)
        pointerEvents: isActive ? "none" : "auto",
      };

    return (
      <Link to={this.props.path} style={linkStyle}>
        <div styleName={classNames("menuButton", {"active": isActive})}>
          <img styleName="menuButtonIcon" src={this.props.icon} />
          <div styleName="menuButtonTitle">{this.props.title}</div>
        </div>
      </Link>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

const MenuButtonWithRouter = withRouter (MenuButton);

export {MenuButtonWithRouter as MenuButton};
