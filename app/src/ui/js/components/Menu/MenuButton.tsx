import React, {Component} from "react";
import PropTypes from "prop-types";
import classNames from "classnames";

import {HelpBar} from "../HelpBar/HelpBar";
import {localization} from "../../other/Localization/Localization";

////////////////////////////////////////////////////////////////////////////////

/**
 * Button in a menu. They can either trigger some kind of action when clicked,
 * or open an associated submenu (if they have some).
 */
class MenuButton extends Component
{
  static propTypes =
    {
      id: PropTypes.string.isRequired,
      caption: PropTypes.string.isRequired,

      visible: PropTypes.bool.isRequired,

      // css class for this button
      cssClass: PropTypes.string.isRequired,

      // css class of menu where this button belongs
      cssClassMenu: PropTypes.string.isRequired,

      // explanation displayed in help bar for the button;
      // yes, it's actually a function, see LocalizationTextDefinition
      explanation: PropTypes.func,
      explanationIcon: PropTypes.func,

      // fake submenu is artificial construct we use to display arrow even
      // when button doesn't really have a submenu (used for main menu header
      // where a logo is)
      hasFakeSubMenu: PropTypes.bool,

      hasSubMenu: PropTypes.bool.isRequired,
      isSubMenuOpened: PropTypes.bool,

      // callback executed when we click on a button
      actionCallback: PropTypes.func,

      // callback executed when we click on an icon of the button
      // (used for main menu header where we want to perform an action when
      // the user clicks app logo icon)
      actionCallbackIcon: PropTypes.func,

      handleMenuButtonClick: PropTypes.func.isRequired,
    };

  static defaultProps =
    {
      hasFakeSubMenu: false,
    };

  constructor (props)
  {
    super (props);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Returns TRUE if the event has happened over the button's icon image,
   * otherwise FALSE.
   *
   * @returns {boolean}
   */
  _didEventHappenedOnButtonIcon (event)
  {
    return event.target.classList.contains(`${this.props.cssClassMenu}-button__image`);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @typedef   {Object}  CustomEvent
   * @property  {string}  id                    id of button that was interacted with
   * @property  {boolean} eventHappenedOnIcon
   * @property  {Event}   originalReactEvent    reference to the original React event
   */

  /**
   * @param {Event} event   React event
   */
  handleMenuButtonClick = (event) =>
  {
    this.props.handleMenuButtonClick (
      {
        id: this.props.id,

        // TODO add also to others
        eventHappenedOnIcon: this._didEventHappenedOnButtonIcon (event),

        originalReactEvent: event,
      }
    );
  };

  /**
   * @param {Event} event   React event
   */
  handleMenuButtonMouseOver = (event) =>
  {
    // if there's a some explanation for icon available and the event
    // happened over the icon, display the icon explanation
    if (this.props.explanationIcon && this._didEventHappenedOnButtonIcon (event))
    {
      HelpBar.displayHelpText (this.props.explanationIcon);
    }
    // otherwise, display regular button explanation
    else
    {
      HelpBar.displayHelpText (this.props.explanation);
    }
  };

  /**
   * @param {Event} event   React event
   */
  handleMenuButtonMouseOut = (event) =>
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
      <div className={classNames(
        `${this.props.cssClassMenu}-button-all-wrapper`,
        {
          [`${this.props.cssClassMenu}-button-all-wrapper--show`]: this.props.isSubMenuOpened,
          [`${this.props.cssClassMenu}-button-all-wrapper--hide`]: !this.props.isSubMenuOpened,
        })}>
        <div className={classNames (
          `${this.props.cssClassMenu}-button-wrapper`,
          this.props.cssClass,
          {"sub-menu-opened": this.props.isSubMenuOpened},
        )}
             onClick={this.handleMenuButtonClick}
             onMouseOver={this.handleMenuButtonMouseOver}
             onMouseOut={this.handleMenuButtonMouseOut}
        >
          <div className={`${this.props.cssClassMenu}-button`}>
            <div className={classNames(
              `${this.props.cssClassMenu}-button__image`,
              this.props.cssClass,
            )}/>
            <div className={classNames(
              `${this.props.cssClassMenu}-button-caption`,
              {[`${this.props.cssClassMenu}-button-submenu-indicator`]: this.props.hasSubMenu || this.props.hasFakeSubMenu},
            )}>{this.props.caption}</div>
          </div>
        </div>
        {/* contains submenu, if available */}
        {this.props.children}
      </div>

    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {MenuButton};
