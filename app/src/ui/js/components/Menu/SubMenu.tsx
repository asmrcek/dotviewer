import React, {Component, RefObject} from "react";
import PropTypes from "prop-types";
import classNames from "classnames";

import {SubMenuButton} from "./SubMenuButton";
import {MiscUtils} from "../../../../viewer/js/utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Little "window" that contains sub menu tool buttons. A sub menu can be opened
 * when clicked on a tool button (in tool menu) that actually has some sub menu
 * associated.
 */
class SubMenu extends Component
{
  static propTypes =
    {
      id: PropTypes.string.isRequired,

      // note: don't ever include .key in props!
      //key: PropTypes.string.isRequired,

      opened: PropTypes.bool.isRequired,

      // (sub)buttons appearing in submenu
      buttons: PropTypes.array.isRequired,

      // css class of menu where submenu belongs (e.g. "main-menu")
      cssClassMenu: PropTypes.string.isRequired,

      // ID of the top-level button which owns this sub-menu, i.e. opens it
      parentMenuButtonId: PropTypes.string.isRequired,

      handleSubMenuButtonClick: PropTypes.func.isRequired,

      // definition of all (sub)buttons in this submenu
      subMenuButtonsState: PropTypes.object.isRequired,
    };

  // (just a TypeScript test)
    subMenuRef: RefObject<Component>;

  constructor (props)
  {
    super (props);

    /**
     * React ref for submenu wrapper. Necessary for show/hide vertical sliding.
     */
    this.subMenuRef = React.createRef();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @param {CustomEvent} customEvent
   */
  handleSubMenuButtonClick = (customEvent) =>
  {
    this.props.handleSubMenuButtonClick (Object.assign (customEvent,
      {
        parentMenuButtonId: this.props.parentMenuButtonId,
      }));
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    // Note:
    // Don't check props.opened, showing/hiding is handled by sliding, see
    // the bottom of the method.

    const subMenuButtons = Object.values (this.props.buttons).map (subMenuButtonDef =>
    {
      return (
        <SubMenuButton
          id={subMenuButtonDef.idName}
          key={subMenuButtonDef.idName}

          caption={subMenuButtonDef.caption}
          cssClass={subMenuButtonDef.cssClass}
          cssClassMenu={this.props.cssClassMenu}
          explanation={subMenuButtonDef.explanation}

          visible={this.props.subMenuButtonsState[subMenuButtonDef.idName].visible}
          highlightAsActive={this.props.subMenuButtonsState[subMenuButtonDef.idName].highlightAsActive}

          handleSubMenuButtonClick={this.handleSubMenuButtonClick}
        />
      );
    });

    // important for vertical sliding of submenu,
    // see @mixin menu-submenu-show-hide-vertical-sliding in styles
    const showHideVerticalSlidingMaxHeightStyle =
      {
        maxHeight: this.subMenuRef.current && this.subMenuRef.current.scrollHeight
      };

    return (
      <div ref={this.subMenuRef}
           style={{...showHideVerticalSlidingMaxHeightStyle}}
        className={classNames(
          `${this.props.cssClassMenu}-submenu`,
          {
            [`${this.props.cssClassMenu}-submenu--show`]: this.props.opened,
            [`${this.props.cssClassMenu}-submenu--hide`]: !this.props.opened,
          })}

      >{subMenuButtons}</div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {SubMenu};
