import React, {Component} from "react";
import PropTypes from "prop-types";
import ElementPropTypes from "react-element-proptypes";
import update from "immutability-helper";
import classNames from "classnames";

import {StyledScrollbar} from "../../../../widgets/Scrollbar/StyledScrollbar";
import {ViewerInterfaceForUi} from "../../../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {ContentWindowSubClassMixin} from "./ContentWindowSubClassMixin";
import {HelpBar} from "../../../HelpBar/HelpBar";
import {SimpleAnimationManager} from "../../../../other/SimpleAnimation/SimpleAnimationManager";
import {SimpleAnimation} from "../../../../other/SimpleAnimation/SimpleAnimation";
import {ShowHideSlideAnimation} from "../../../../other/SimpleAnimation/ShowHideSlideAnimation/ShowHideSlideAnimation";

////////////////////////////////////////////////////////////////////////////////

/**
 * A general representation of a window from the main menu (MainMenu).
 * By window we mean "sections" of main menu like Annotations,
 * Coloring by Attribute, Coloring by Filtering, General Settings,
 * Display Settings, etc. Note that there's no window e.g. for Coloring,
 * because corresponding button in main menu just opens the submenu where
 * (sub)buttons for Coloring by Attribute and Coloring by Filtering are shown,
 * and yes - they are windows for them. The actual, specific implementations
 * of windows are all stored in ContentWindows/ directory.
 *
 * Example of usage:
 * ("..." means that some parts are omitted, this is just an illustration after all)

 * <ContentWindow caption="Awesome window" cssClass="awesome">
 *   <ContentSection>
 *     <div>Welcome to an awesome window.</div>
 *   </ContentSection>
 *
 *   <ContentSection caption="Awesome settings">
 *     <SettingOptions ...>
 *       ...
 *     </SettingOptions>
 *   </ContentSection>
 * </ContentWindow>
 *
 * This will translate into something like this:
 *
 * |------------------------------------
 * |Awesome window                     |
 * |------------------------------------
 * |                                   |
 * | Welcome to an awesome window.     |
 * |                                   |
 * | AWESOME SETTINGS                  |
 * | ...                               |
 * |                                   |
 * |                                   |
 * |------------------------------------
 *
 * Please note that we shall wrap content that we want to be included in the
 * window into the <ContentSection> component.
 *
 * @abstract
 * @mixes ShowHideSlideAnimation
 */
class ContentWindow extends Component
{
  static propTypesShared =
    {
      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi).isRequired,
      opened: PropTypes.bool,

      // method which allows us to set opened definition of arbitrary content window,
      // although usually we use it to set opened definition of this window
      // (however it's really important that we can open ANY window we want,
      // for example we may have a link in content window that should redirect
      // to other content window, in which case, we can use this method to
      // open that content window)
      changeContentWindowOpenedState: PropTypes.func.isRequired,

      // menu button which can open this content window
      associatedButtonOrSubButtonId: PropTypes.string.isRequired,

      // Content window is associated with some button, and that button belongs
      // to some menu; This function allows us to force re-rendering of that
      // menu. We need it because of sliding show/hide animations of content
      // window - because in .render() of Menu.js, we check if some content
      // window is playing animations, and if it does, we forbid pointer events
      // on the whole menu (by assigning "pointer-events: none" as an inline
      // style). The problem is that when animation finishes, the Menu.js .render()
      // isn't called, so it won't allow pointer events again, so we have to
      // call its render method manually when sliding animation finishes.
      // As for why are we forbidding the pointer events: If we don't do that,
      // then when some content window is sliding out and at the same time
      // menu is re-rendered for some reason (e.g. because we move mouse over
      // it), the content window will "flicker". This isn't likely to happen
      // for normal user since when he will hide content window, he usually
      // won't be that fast to move mouse over the menu, but it can happen.
      forceOwnerMenuRender: PropTypes.func.isRequired,
    };

  static defaultPropsShared =
    {
      opened: false,
    };

  static propTypes =
    {
      // caption of the window displayed in the bar at the top
      caption: PropTypes.string.isRequired,

      // specific CSS class that influences styling of the window
      cssClass: PropTypes.string.isRequired,

      // top-level buttons definitions of associated menu (most likely buttons of MainMenu.js)
      buttonDefinitions: PropTypes.object.isRequired,

      // sub-buttons definitions of associated menu (most likely sub-buttons of MainMenu.js)
      subMenuDefinitions: PropTypes.object,

      // definition of the associated menu (most likely a definition of MainMenu.js)
      stateMenu: PropTypes.object.isRequired,

      // sections with content for the window
      children: PropTypes.oneOfType([
        // it should be either single or array of ContentSection component,
        // but I cannot get prop definition to work for it
        PropTypes.element,
        PropTypes.arrayOf(PropTypes.element),
      ]),

      ...ContentWindow.propTypesShared,
    };

  static defaultProps =
    {
      ...ContentWindow.defaultPropsShared,
    };

  constructor (props)
  {
    super (props);

    ///////////////////////////////////////////////
    // SLIDING SHOW/HIDE ANIMATIONS
    ///////////////////////////////////////////////

    ShowHideSlideAnimation.call (this,
      {
        onBeforePlayingCallbackShowSlide: () =>
        {
          // set opened definition of this content window to true
          this.props.changeContentWindowOpenedState (
            {
              menuButtonId: this.props.associatedButtonOrSubButtonId,
              contentWindowOpened: true,
            });
        },

        onBeforePlayingCallbackHideSlide: () =>
        {
          // set opened definition of this content window to false
          this.props.changeContentWindowOpenedState (
            {
              menuButtonId: this.props.associatedButtonOrSubButtonId,
              contentWindowOpened: false,
            });
        },

        onAfterPlayingCallbackShowSlide: () =>
        {
          // important! see comments at propTypes
          this.props.forceOwnerMenuRender();
        },

        onAfterPlayingCallbackHideSlide: () =>
        {
          // important! see comments at propTypes
          this.props.forceOwnerMenuRender();
        },
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  hideSlide = this.hideSlide.bind (this);

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE METHODS
  //////////////////////////////////////////////////////////////////////////////

  componentWillUnmount()
  {
    this.showHideStyle_componentWillUnmount();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    // Don't check this.props.opened an potentially terminate rendering,
    // that is handled brlow by the showHideStyle.

    const showHideStyle = this.getShowHideSlideRenderStyle();
    if (!showHideStyle)
    {
      return null;
    }

    // The actual content is wrapped by the scrollbar library (StyledScrollbar)
    // so we get a support for customizable scrollbars and don't have to use
    // the ugly default ones.

    return (
      <div style={showHideStyle} className={`main-menu-content-window ${this.props.cssClass}`}>
        <div
          className="main-menu-content-window__header">{this.props.caption}
          <div onClick={this.hideSlide} className="hide-control" />
          </div>
        <StyledScrollbar>
          <div
            className="main-menu-content-window__inside">{this.props.children}</div>
        </StyledScrollbar>
      </div>
    );
  }
}

Object.assign (ContentWindow.prototype,
  ShowHideSlideAnimation.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {ContentWindow};
