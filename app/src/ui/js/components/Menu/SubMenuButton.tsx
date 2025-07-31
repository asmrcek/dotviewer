import React, {Component} from "react";
import PropTypes from "prop-types";
import classNames from "classnames";

import {HelpBar} from "../HelpBar/HelpBar";
import {localization} from "../../other/Localization/Localization";

////////////////////////////////////////////////////////////////////////////////

class SubMenuButton extends Component
{
  static propTypes =
    {
      id: PropTypes.string.isRequired,

      caption: PropTypes.string.isRequired,
      cssClass: PropTypes.string.isRequired,
      cssClassMenu: PropTypes.string.isRequired,
      explanation: PropTypes.func,

      visible: PropTypes.bool.isRequired,

      // can highlight the button in a different color
      highlightAsActive: PropTypes.bool,

      handleSubMenuButtonClick: PropTypes.func.isRequired,
    };

  static defaultProps =
    {
      explanation: localization.nothingDisplayed,

      highlightAsActive: false,
    };

  constructor (props)
  {
    super (props);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleSubMenuButtonClick = (event) =>
  {
    this.props.handleSubMenuButtonClick(
      {
        id: this.props.id,
      }
    );
  };

  handleSubMenuButtonMouseOver = (event) =>
  {
    HelpBar.displayHelpText (this.props.explanation);
  };

  handleSubMenuButtonMouseOut = (event) =>
  {
    HelpBar.displayHelpText();
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    if (!this.props.visible)
    {
      return null;
    }

    return (
      <div className={classNames (
        `${this.props.cssClassMenu}-submenu-button`,
        {"highlight-as-active": this.props.highlightAsActive},
      )}
           onClick={this.handleSubMenuButtonClick}
           onMouseOver={this.handleSubMenuButtonMouseOver}
           onMouseOut={this.handleSubMenuButtonMouseOut}
      >
        <div
          className={classNames (
            `${this.props.cssClassMenu}-submenu-button-caption`,
            this.props.cssClass,
          )}>{this.props.caption}</div>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {SubMenuButton};
