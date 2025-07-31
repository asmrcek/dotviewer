import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {MenuButton} from "./MenuButton";
import {SubMenu} from "./SubMenu";
import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";
import {HelpBar} from "../HelpBar/HelpBar";
import {localization} from "../../other/Localization/Localization";
import {
  SimpleAnimation,
  } from "../../other/SimpleAnimation/SimpleAnimation";
import {SimpleAnimationManager} from "../../other/SimpleAnimation/SimpleAnimationManager";
import {StyledScrollbar} from "../../widgets/Scrollbar/StyledScrollbar";
import {ShowHideSlideAnimation} from "../../other/SimpleAnimation/ShowHideSlideAnimation/ShowHideSlideAnimation";

////////////////////////////////////////////////////////////////////////////////

/**
 * Panel with buttons for application tools (measuring etc.), for main menu
 * etc.
 *
 * Don't render the component directly. It's meant to be rendered within
 * some of its "subclasses" like ToolMenu, MainMenu etc.
 *
 * @abstract
 * @mixes ShowHideSlideAnimation
 */
class Menu extends Component
{
  static propTypesShared =
    {
      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi).isRequired,
      opened: PropTypes.bool,

      // whether the rendered menu content should be wrapped in scrollbars
      // (note: this doesn't apply to possibly rendered content windows, since
      // they take care of their scrollbars themselves)
      displayScrollbar: PropTypes.bool,

      changeOpenedState: PropTypes.func.isRequired,
    };

  static defaultPropsShared =
    {
      opened: false,
      displayScrollbar: false,
    };

  static propTypes =
    {
      // Specifies CSS class used to style the menu. This is very important,
      // since it can radically change how the menu is displayed.
      cssClassMenu: PropTypes.string.isRequired,

      // buttonDefinitions and subMenuDefinitions together
      allButtonsDefinitions: PropTypes.object.isRequired,

      // definitions of top-level buttons
      buttonDefinitions: PropTypes.object.isRequired,

      // definitions of sub-buttons
      subMenuDefinitions: PropTypes.object,

      // dictionary which maps content window names (i.e. button IDs) to
      // associated button definitions
      contentWindowsNamesToMenuButtonsDefinitionsDict: PropTypes.object,

      // defines order of buttons in the menu
      menuDefinition: PropTypes.array.isRequired,

      updateStateMenu: PropTypes.func.isRequired,

      stateMenu: PropTypes.object.isRequired,

      ...Menu.propTypesShared,
    };

  static defaultProps =
    {
      ...Menu.defaultPropsShared,
    };

  // we get all button and stuff definitions passed in from "subclass"
  // (it's not really a subclass in OOP sense - that would be
  // considered as an anti-pattern in React)
  constructor (props)
  {
    super (props);

    ///////////////////////////////////////////////

    // [DEV]
    if (!window.menus)
    {
      window.menus = [];
    }
    window.menus[window.menus.length] = this;

    ///////////////////////////////////////////////
    // CONTENT WINDOWS REFS
    ///////////////////////////////////////////////

    /**
     * Keys are content windows' names (i.e. IDs of associated menu buttons),
     * values are refs to their components. Initialized in .render().
     *
     * @type {Object.<string,ReactRef>}
     * @private
     */
    this._contentWindowsRefs = {};

    ///////////////////////////////////////////////
    // SLIDING SHOW/HIDE ANIMATIONS
    ///////////////////////////////////////////////

    ShowHideSlideAnimation.call (this,
      {
        onBeforePlayingCallbackShowSlide: () =>
        {
          this.props.changeOpenedState (true);
        },

        onBeforePlayingCallbackHideSlide: () =>
        {
          this.props.changeOpenedState (false);
        },

        // note: unlike in case of ContentWindow.js, we don't need to force
        // update of component, so no need to specify onAfterPlaying callbacks
        // as well
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * IMPORTANT:
   * This function is actually "grabbed" by menu "subclasses" which will bound
   * their 'this' to it, and then pass such function as prop into the Menu class
   * as updateStateMenu prop. We do that because we need 'this' to be bound
   * to "subclass" instance so we can call this.setState().
   *
   * The method itself is NEVER called from Menu class. To be sure, I added the
   * _specific_ prefix so you won't inadvertently try to use this method.
   *
   * @param {function} stateProducingBoundCallback
   * @this  {ToolMenu|MainMenu}
   */
  _specific_updateStateMenu (stateProducingBoundCallback)
  {
    this.setState (prevState =>
    {
      return stateProducingBoundCallback (prevState);
    });
  };

  //////////////////////////////////////////////////////////////////////////////
  // ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleSubMenuButtonClick = (customEvent) =>
  {
    const id = customEvent.id;

    const clickedSubButton = this.props.subMenuDefinitions[id];

    // this must be first, otherwise when we imperatively hide
    // some sub buttons in action callback, the submenu won't be closed
    if (clickedSubButton.actionCallback)
    {
      clickedSubButton.actionCallback.call(this);
    }

    this._tryOpenContentWindowAssociatedWithClickedMenuButton (id);

    // this will hide the submenu on sub-button we just clicked
    this.props.updateStateMenu (
      this._updateSubMenusOpenedState.bind (this,
        {
          clickedButtonId: customEvent.parentMenuButtonId,
        })
    );
  };

  handleMenuButtonClick = (customEvent) =>
  {
    const id = customEvent.id;

    const clickedButton = this.props.buttonDefinitions[id];

    // special action for event that happened on button icon
    if (customEvent.eventHappenedOnIcon && clickedButton.actionCallbackIcon)
    {
      clickedButton.actionCallbackIcon.call (this);
    }
    // the usual case, no special action for events happening on icon,
    // possibly only general action for the entire button
    else
    {
      if (clickedButton.actionCallback)
      {
        clickedButton.actionCallback.call(this);
      }
    }

    this._tryOpenContentWindowAssociatedWithClickedMenuButton (id);

    // note: the third (well, second actually) argument 'prevState' of
    // the ._updateSubMenusOpenedState() is supplied by .updateStateMenu()
    this.props.updateStateMenu (
      this._updateSubMenusOpenedState.bind (this,
        {
          clickedButtonId: id,
        })
    );
  };

  /**
   * Changes opened definition of a content window that is associated with given
   * menu button ID.
   *
   * @param   {string}  buttonOrSubButtonId   name of the button whose associated content window we shall open or close
   * @param   {boolean} contentWindowOpened   TRUE if content window shall be opened, FALSE if hidden
   * @private
   */
  _changeContentWindowOpenedState = ({menuButtonId, contentWindowOpened}) =>
  {
    const menuButtonDefinition = this.props.allButtonsDefinitions[menuButtonId];

    // does the button even have some content window associated?
    if (menuButtonDefinition.contentWindowToOpen)
    {
      this.props.updateStateMenu (this._updateContentWindowsOpenedState.bind
      (this,
        {
          menuButtonId: menuButtonId,
          contentWindowOpened: contentWindowOpened,
        }
      ));
    }
  };

  /**
   * Changes opened definition of content window associated with button whose ID
   * is passed. All other content windows (i.e. those associated with other
   * buttons) will be closed.
   *
   * @param   {string}  menuButtonId          button ID associated with content window
   * @param   {boolean} contentWindowOpened   desired opened definition of content window associated with passed button
   * @param   {Object}  prevState
   * @returns {Object}
   * @private
   */
  _updateContentWindowsOpenedState ({menuButtonId, contentWindowOpened}, prevState)
  {
    const state = this.props.stateMenu;

    let hideAllContentWindowsUpdateObject = {};

    // contentWindowsNamesToMenuButtonsDefinitionsDict

    // first, hide all content windows
    for (let [menuButtonId, menuButtonState] of Object.entries (state.buttons))
    {
      if (typeof menuButtonState.isContentWindowOpened !== "undefined")
      {
        Object.assign (hideAllContentWindowsUpdateObject,
          {
            [menuButtonId]:
              {
                isContentWindowOpened:
                  {
                    $set: false,
                  },
              },
          });
      }
    }

    return update (prevState,
      {
        buttons:
          {
            ...hideAllContentWindowsUpdateObject,

            // set desired visibility for the content window associated with
            // button whose ID has been passed as an argument
            [menuButtonId]:
              {
                isContentWindowOpened:
                  {
                    $set: contentWindowOpened,
                  },
              }
          },
      }
    )
  }

  /**
   * Will open content window associated with a menu button whose ID is
   * passed as an argument (if associated content window exists), using
   * a slide show animation.
   * Called from .handleMenuButtonClick() and .handleSubMenuButtonClick().
   *
   * @param   {string} clickedMenuButtonId
   * @private
   */
  _tryOpenContentWindowAssociatedWithClickedMenuButton (clickedMenuButtonId)
  {
    // note: to open content window without slide animation, do this:
    // this._changeContentWindowOpenedState (
    //   {
    //     menuButtonId: clickedMenuButtonId,
    //     contentWindowOpened: true,
    //   }
    // );

    const menuButtonDefinition = this.props.allButtonsDefinitions[clickedMenuButtonId];

    // does the button even have some content window associated?
    if (menuButtonDefinition.contentWindowToOpen)
    {
      this._contentWindowsRefs[clickedMenuButtonId].current.showSlide();
    }
  }

  /**
   * Resolves visibility of all submenus (i.e. hides those that shall be hidden,
   * shows THE one submenu that shall be visible); called each time when
   * a button in menu is clicked on.
   *
   * @param   {string}  clickedButtonId   clicked top-level button ID
   * @param   {Object}  prevState
   * @returns {Object}
   * @private
   */
  _updateSubMenusOpenedState ({clickedButtonId}, prevState)
  {
    // We're using .update method of immutability-helper to construct a new
    // definition because our definition is nested. This preserves the object structure.
    // If we haven't used .update(), we would have to make sure that we
    // preserve values of "sibling" properties (just .visible in this case),
    // since the standard .setState() doesn't merge nested objects.
    // In other words, all our buttons would lose .visible property

    const buttonsNewState = {
      buttons: Object.assign (
        {},
        ...Object.keys (this.props.buttonDefinitions).map (buttonName =>
        {
          const hasSubMenu = Boolean (this.props.buttonDefinitions[buttonName].subMenu);

          // if the currently processed button is the clicked one, flip
          // its visibility (but only if it actually has a sub menu)
          // for all other buttons, hide them
          const subMenuOpened = (buttonName === clickedButtonId)
            ? !prevState.buttons[clickedButtonId].isSubMenuOpened && hasSubMenu
            : false;

          return {
            [buttonName]:
              {
                isSubMenuOpened:
                  {
                    $set: subMenuOpened,
                  },
              },

          }
        })),
    };

    return update (prevState, buttonsNewState);
  }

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

  /**
   * See ContentWindow.js props for more info.
   *
   * @type {(function(this:Menu))|*}
   * @private
   */
  _forceRenderForContentWindow = this.forceUpdate.bind (this);

  /**
   * Checks if some content window inside the menu is playing its sliding
   * show/hide animation, and if it does, an object that forbid pointer events
   * is returned.
   *
   * See ContentWindow.js props for more info.
   *
   * @returns {ReactInlineStyle}
   * @private
   */
  _getContentWindowPointerEventsForbidStyle ()
  {
    const contentWindowSlideAnimPlaying = Object.values (this._contentWindowsRefs).some (specificContentWindowRef =>
    {

      // specificContentWindowRef is a ref to e.g. AnnotationsWindow.js and such
      // content window "subclasses", but we need to get ref to the underlying
      // general content window, since sliding animations are handled by
      // general content windows (ContentWindow.js)
      if (specificContentWindowRef.current)
      {
        const generalContentWindowRef = specificContentWindowRef.current._showHideSlideComponentRef;

        if (generalContentWindowRef)
        {
          if (generalContentWindowRef.current)
          {
            return generalContentWindowRef.current._slidingAnimations.isSomeAnimationPlaying();
          }
        }
      }

      return false;
    });

    const contentWindowPointerEvents = contentWindowSlideAnimPlaying ?
      {
        pointerEvents: "none",
      } : {};

    return contentWindowPointerEvents;
  }

  render()
  {
    const showHideStyle = this.getShowHideSlideRenderStyle();
    if (!showHideStyle)
    {
      return null;
    }

    const stateMenu = this.props.stateMenu;

    const menuMarkup = (
      <div
        style=
          {
            {
              ...showHideStyle,
              ...this._getContentWindowPointerEventsForbidStyle(),
            }
          }
        className={this.props.cssClassMenu}
      >
        {
          this.props.menuDefinition
              .map (menuRecord =>
              {
                const buttonDef = menuRecord.button;
                const subMenuButtonsDefinitions = menuRecord.subMenu;

                const buttonState = stateMenu.buttons[buttonDef.idName];

                const hasSubMenu = Boolean (buttonDef.subMenu);

                // Sometimes we "fake" submenus of buttons for the purpose
                // of displaying an arrow in the button, even though the
                // button doesn't really have a submenu (this is e.g. case
                // of main menu header button with logo and arrow for hiding
                // the main menu). So we need to check if the submenu is
                // real or "fake" (empty).
                //const subMenuNotEmpty = (Object.keys (buttonDef.subMenu).length !== 0);

                const fakeSubMenu = Boolean (buttonDef.fakeSubmenu);

                const subMenuButtonsState = hasSubMenu && !fakeSubMenu &&
                  Object.assign ({},
                    ...subMenuButtonsDefinitions.map (subMenuButtonsDefinition =>
                    {
                      const subMenuButtonId = subMenuButtonsDefinition.idName;
                      //const subButtonState = stateMenu.subButtons[subMenuButtonId];
                      const subButtonState = stateMenu.buttons[subMenuButtonId];

                      return {
                        [subMenuButtonId]:
                          {
                            // cast to Boolean to force undefined values
                            // to be false
                            visible: Boolean (subButtonState.visible),
                            highlightAsActive: Boolean (subButtonState.highlightAsActive),
                          },
                      }
                    })
                  );

                return (
                  <MenuButton
                    key={buttonDef.idName}

                    id={buttonDef.idName}
                    visible={buttonState.visible}

                    caption={buttonDef.caption}
                    cssClass={buttonDef.cssClass}
                    cssClassMenu={this.props.cssClassMenu}

                    // TODO is it necessary to pass explanations to component? we pull it from def objects, no?
                    //    not terribly necessary, but easier...
                    explanation={buttonDef.explanation}
                    explanationIcon={buttonDef.explanationIcon}

                    hasSubMenu={hasSubMenu}
                    isSubMenuOpened={buttonState.isSubMenuOpened}

                    hasFakeSubMenu={fakeSubMenu}

                    handleMenuButtonClick={this.handleMenuButtonClick}
                  >
                    {
                      // We have to place submenu inside the menu button
                      // component so it can be rendered relative to button
                      // position (to the right, below etc.).
                      // Also, don't render sub menu if the menu is hidden.
                    }
                    {(hasSubMenu && !fakeSubMenu && this.props.opened &&
                      <SubMenu
                        id={buttonDef.idName + "_submenu"}
                        parentMenuButtonId={buttonDef.idName}

                        opened={buttonState.isSubMenuOpened}
                        handleSubMenuButtonClick={this.handleSubMenuButtonClick}
                        cssClassMenu={this.props.cssClassMenu}

                        buttons={subMenuButtonsDefinitions}
                        subMenuButtonsState={subMenuButtonsState}
                      />
                    )}
                  </MenuButton>
                );
              })
        }
      </div>
    );

    const contentWindowsMarkup = this.props.contentWindowsNamesToMenuButtonsDefinitionsDict ? (
      // render all content windows
      // (note: in practice, only one will be opened at once)
      Object.entries (this.props.contentWindowsNamesToMenuButtonsDefinitionsDict)
            .map (menuButtonIdAndDefinition =>
            {
              const menuButtonId = menuButtonIdAndDefinition[0];
              const menuButtonDefinition = menuButtonIdAndDefinition[1];

              // button ID is same as a name of an associated content window
              const contentWindowName = menuButtonId;

              const SpecificContentWindow = menuButtonDefinition.contentWindowToOpen;

              // some menu buttons don't have associated content windows, skip them
              if (!SpecificContentWindow)
              {
                return null;
              }

              // create a ref for content window if it doesn't exist yet
              if (!this._contentWindowsRefs[contentWindowName])
              {
                this._contentWindowsRefs[contentWindowName] = React.createRef();
              }

              const isContentWindowOpened = stateMenu.buttons[menuButtonId].isContentWindowOpened;

              return <SpecificContentWindow
                key={contentWindowName}
                viewerInterfaceForUi={this.props.viewerInterfaceForUi}
                opened={isContentWindowOpened}

                buttonDefinitions={this.props.buttonDefinitions}
                subMenuDefinitions={this.props.subMenuDefinitions}
                stateMenu={stateMenu}

                changeContentWindowOpenedState={this._changeContentWindowOpenedState}
                associatedButtonOrSubButtonId={contentWindowName}
                forceOwnerMenuRender={this._forceRenderForContentWindow}
                ref={this._contentWindowsRefs[contentWindowName]}
              />;
            })
    ) : null;

    if (this.props.displayScrollbar)
    {
      return (
        <React.Fragment>
          <StyledScrollbar>
            {menuMarkup}
          </StyledScrollbar>
          {contentWindowsMarkup}
        </React.Fragment>
      );
    }
    else
    {
      return (
        <React.Fragment>
          {menuMarkup}
          {contentWindowsMarkup}
        </React.Fragment>
      );
    }
  }
}

Object.assign (Menu.prototype,
  ShowHideSlideAnimation.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {Menu};
