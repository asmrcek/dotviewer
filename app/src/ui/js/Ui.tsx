import React, {Component} from "react";
import ReactDOM from "react-dom";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {Menu} from "./components/Menu/Menu";
import {ViewerInterfaceForUi} from "./other/CommunicationInterfaces/ViewerInterfaceForUi";

import {HelpBar} from "./components/HelpBar/HelpBar";
import {ProgressLoaderNodes} from "./components/ProgressLoaderNodes/ProgressLoaderNodes";
import {ViewerCursorManager} from "./other/ViewerCursorManager/ViewerCursorManager";
//import {localizationTextCompiler} from "./other/LocalizationTextCompiler/LocalizationTextCompiler";

import {Notification} from "./components/Notification/Notification";
import {UiInterfaceForViewer} from "./other/CommunicationInterfaces/UiInterfaceForViewer";
import {ToolMenu} from "./components/Menu/ToolMenu/ToolMenu";
import {OnscreenMenu} from "./components/Menu/OnscreenMenu/OnscreenMenu";
import {MainMenu} from "./components/Menu/MainMenu/MainMenu";
import {ContentWindow} from "./components/Menu/MainMenu/ContentWindow/ContentWindow";

import {localization} from "./other/Localization/Localization";

////////////////////////////////////////////////////////////////////////////////

import {SettingsOptions} from "./components/Menu/MainMenu/ContentWindow/ContentWidgets/SettingOptions";
import {SettingOption} from "./components/Menu/MainMenu/ContentWindow/ContentWidgets/SettingOption";
import {ContentSection} from "./components/Menu/MainMenu/ContentWindow/ContentSection";
import {ColoringAttributesWindow} from "./components/Menu/MainMenu/ContentWindow/ContentWindows/Coloring/ColoringAttributesWindow";
import {NotificationSimple} from "./components/NotificationSimple/NotificationSimple";
import {PointInfo} from "./components/PointInfo/PointInfo";
import {PointInfoManager} from "./components/PointInfo/PointInfoManager";
import {StatusIndicator} from "./components/StatusIndicator/StatusIndicator";
import {
  showHelpBarSelector,
  showStatusIndicatorSelector
} from "../../store/selectors";

////////////////////////////////////////////////////////////////////////////////

// TODO [Refactor]
// TODO menu buttons implement help bar explanation in old way (they don't use withExplanation HOC)

////////////////////////////////////////////////////////////////////////////////

class Ui extends Component
{
  static propTypes =
    {
      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi),

      /**
       * Root HTML element container where the 3D viewer
       * application and the user interface are rendered.
       */
      rootHtmlElement: PropTypes.instanceOf (Element),
    };

  constructor (props)
  {
    ////////////////////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////////////////////

    // if (Ui._instance)
    // {
    //   throw new Error("UI has already been initialized.");
    // }

    ////////////////////////////////////////////////////////////

    super (props);

    const reduxStoreUiOld = this.props.viewerInterfaceForUi.getStore();
    const reduxWatchUiOld = this.props.viewerInterfaceForUi.getStoreWatcher();

    ////////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////////

    /**
     * @type {SettingsStore}
     */
    const store = this.props.viewerInterfaceForUi.getStore();

    reduxWatchUiOld.watchChange(
      {
        selector: showHelpBarSelector,
        changeCallback: (value) => {

          this.updateStateHelpBar ((prevState) =>
          {
            return update (prevState,
              {
                helpBar:
                  {
                    opened:
                      {
                        $set: value,
                      }
                  }
              });
          });

          this.forceUpdate();
        },
        fireOnInit: true,
        propertyName: "showHelpBarSelector ui",
      });

    reduxWatchUiOld.watchChange(
      {
        selector: showStatusIndicatorSelector,
        changeCallback: (value) => {

          this.setState ((prevState) =>
          {
            return update (prevState,
              {
                StatusIndicator:
                  {
                    visible:
                      {
                        $set: value,
                      },
                  },
              });
          });

          this.forceUpdate();
        },
        fireOnInit: true,
        propertyName: "showStatusIndicatorSelector ui",
      });

    // this._generalSettings = StoreObservation.subscribePropertiesForReactComponent (this, {},
    //   {
    //     showHelpBar:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().generalSettings.showHelpBar,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: (value) =>
    //         {
    //
    //           this.updateStateHelpBar ((prevState) =>
    //           {
    //             return update (prevState,
    //               {
    //                 helpBar:
    //                   {
    //                     opened:
    //                       {
    //                         $set: value,
    //                       }
    //                   }
    //               });
    //           });
    //
    //         },
    //       },
    //
    //     showStatusIndicator:
    //       {
    //         observedPropertyDefinition: store.getObservableStore ().generalSettings.showStatusIndicator,
    //         observedView: ValueVariantTypes.NORMAL,
    //
    //         changeCallback: (value) =>
    //         {
    //           this.setState ((prevState) =>
    //           {
    //             return update (prevState,
    //               {
    //                 StatusIndicator:
    //                   {
    //                     visible:
    //                       {
    //                         $set: value,
    //                       },
    //                   },
    //               });
    //           });
    //         },
    //       },
    //   });

    ////////////////////////////////////////////////////////////
    // STATE
    ////////////////////////////////////////////////////////////

    this.state =
      {
        // Note: we will follow a convention that when a component has a definition
        // where are properties that will actually be passed as props to
        // child components, name of such components will be written starting
        // with the upper case letter, like below.

        isMouseInUi: false,

        isMouseOverUi: false,

        isMouseOverDocument: false,

        ProgressLoaderNodes:
          {
            progress: 0,
          },

        HelpBar:
          {
            helpBar:
              {
                opened: showHelpBarSelector(reduxStoreUiOld.getState()),

                helpText: "",

                moreInfoOnHelpText: false,
              },
          },

        StatusIndicator:
          {
            visible: true,
          },

        targetProximityWarningNotification:
          {
            visible: false,
          },


        onscreenMenuOpened: true,
        toolMenuOpened: false,
        mainMenuOpened: false,

        pointInfo:
          {
            elementTargetPosition:
              {
                x: 301,
                y: 301,
              }
          },

      };

    ///////////////////////////////////////////////////
    // REFS
    ///////////////////////////////////////////////////

    this._onscreenMenuRef = React.createRef();
    this._toolMenuRef = React.createRef();
    this._mainMenuRef = React.createRef();

    ///////////////////////////////////////////////////
    // METHODS FOR OPENING/CLOSING MENUS
    ///////////////////////////////////////////////////

    this.changeOpenedStateOnscreenMenuFromAnother = this._generateChangeOpenedStateOfMenuFromAnother (this._onscreenMenuRef);
    this.changeOpenedStateToolMenuFromAnother = this._generateChangeOpenedStateOfMenuFromAnother (this._toolMenuRef);
    this.changeOpenedStateMainMenuFromAnother = this._generateChangeOpenedStateOfMenuFromAnother (this._mainMenuRef);

    ///////////////////////////////////////////////////

    this._pointInfoManagerRef = React.createRef();

    Notification.init (this);

    ///////////////////////////////////////////////////

    // [DEV]
    Ui._instance = this;

    // [DEV]
    window.ui = this;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  // TODO depr probably
  setMouseInUi (mouseInUi)
  {
    this.setState (update (this.state,
      {
        isMouseInUi: mouseInUi,
      }));
  }

  /**
   * @returns {ViewerInterfaceForUi}
   */
  getViewerInterfaceForUi()
  {
    return this.props.viewerInterfaceForUi;
  }

  /**
   * @returns {ReactRef}
   */
  getPointInfoRef()
  {
    return this._pointInfoManagerRef;
  }

  // TODO revise
  /**
   * Returns an object which contains properties whose values depend on the
   * viewer settings. The returned object can be passed into the .update method
   * of the immutability-helper.
   *
   * @returns {Object}
   * @private
   */
  _getStateUpdateThatDependsOnViewer()
  {
    return {
      ToolMenu:
        {
          limitboxActivate:
            {
              // visible only if limit box is hidden
              visible:
                {
                  // TODO wont work, settings in app doesnt have this
                  $set: !this.props.viewerInterfaceForUi.getTestSettings().limitboxVisible,
                },
            },

          limitboxDeactivate:
            {
              // visible only if limit box is shown
              visible:
                {
                  // TODO wont work, settings in app doesnt have this
                  $set: this.props.viewerInterfaceForUi.getTestSettings().limitboxVisible,
                },
            },

          limitboxReset:
            {
              // visible only if limit box is shown
              visible:
                {
                  // TODO wont work, settings in app doesnt have this
                  $set: this.props.viewerInterfaceForUi.getTestSettings().limitboxVisible,
                },
            },
        },
    };
  }

  // TODO revise
  /**
   * Some properties from the component's definition depend on settings in
   * the viewer. If a setting in the viewer is changed (not from UI), we need
   * to synchronize the settings and UI and that's why this method is called.
   *
   * It's not called often, since most of the time, changes are made from UI
   * only.
   */
  syncStateWithViewer()
  {
    // it's important to use the "previous definition", otherwise we could overwrite
    // other definition changes that happened before (i.e. hiding of some buttons)
    this.setState (prevState =>
    {
      const newState = update (prevState, this._getStateUpdateThatDependsOnViewer());

      return newState;
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleMouseOver = (event) =>
  {
    //console.log("ui mouse over");

    // TODO problem: we don't know that mouse move has stopped!
    // TODO   we could attach a setTimeout that would clear it after like 50ms here... or we can do it in viewer like we wanted initially?
    this.setState (update (this.state,
      {
        isMouseOverUi:
          {
            $set: true,
          },
      }));
  };

  handleMouseOut = (event) =>
  {
    //console.log("ui mouse out");

    this.setState (update (this.state,
      {
        isMouseOverUi:
          {
            $set: false,
          },
      }));
  };

  /**
   * Checks whether the mouse pointer is inside the HTML page.
   *
   * @param   {Event}   event   mouse event, coming e.g. from onmouseover, onmouseout or similar
   * @returns {boolean}         TRUE if mouse pointer is inside viewport (page), FALSE if not
   * @private
   */
  _isMouseInsideWindow (event)
  {
    //console.log("mouse coord: ", event.clientX, event.clientY);
    //console.log("win: ", window.innerWidth, window.innerHeight);

    // Important: don't use >= and <=, it's safer to use > and <.
    // The thing is that if we use mouseover and mouseout, which we does, then
    // when we move cursor slowly out of the window, then e.g. the mouseout event
    // will be fired once (which is perfectly valid), and it will be fired
    // with the coordinates of screen edge. It won't be fired again when we
    // continue further off the screen with the pointer. Which means that we
    // have to report false at screen edges (thus > and <), otherwise we may
    // miss the fact that the pointer will be out.
    return ((event.clientX > 0) && (event.clientX < window.innerWidth) &&
      (event.clientY > 0) && (event.clientY < window.innerHeight)
    );
  }

  handleMouseOverAndOutDocument = (event) =>
  {
    // For some reason I don't know, mouseover and mouseout events attached
    // to document (or window) are fired even if we hover with mouse over
    // some UI element, i.e. this will happen:
    //
    // (mouse over nothing) - nothing
    // (mouse over UI element) - mouseout, mouseover !
    //
    // The fact that this shit happens brings us problems, currently regarding
    // display of point infos, so we chose a different route: we will manually
    // check coordinates of mouse whether they're within window. We fire this
    // on both mouseover and mouseout.

    setTimeout (() =>
    {
      this.setState (update (this.state,
        {
          isMouseOverDocument:
            {
              $set: this._isMouseInsideWindow (event),
            },
        }));
    }, 100);
  };

  handleMouseOverDocument = (event) =>
  {
    console.log("mouse inside");

    //event.preventBubble();
    //event.stopImmediatePropagation();
    //event.stopPropagation();

    this.setState (update (this.state,
      {
        isMouseOverDocument:
          {
            $set: true,
          },
      }));
  };

  handleMouseOutDocument = (event) =>
  {
    console.log("mouse outside");

    //event.preventDefault();
    //event.stopImmediatePropagation();
    //event.stopPropagation();

    this.setState (update (this.state,
      {
        isMouseOverDocument:
          {
            $set: false,
          },
      }));
  };

  ////////////////////////////////////////////////////////////
  // POINT INSPECTION UPDATE
  ////////////////////////////////////////////////////////////

  // updatePointInfo = (newPosition) =>
  // {
  //   this.setState (update (this.definition,
  //     {
  //       pointInfo:
  //         {
  //           elementTargetPosition:
  //             {
  //               x:
  //                 {
  //                   $set: newPosition.x,
  //                 },
  //
  //               y:
  //                 {
  //                   $set: newPosition.y,
  //                 },
  //             }
  //         }
  //     }));
  // };

  ////////////////////////////////////////////////////////////
  // OPENING/CLOSING MENUS - SLIDING ANIMATIONS
  ////////////////////////////////////////////////////////////

  /**
   * I couldn't find a correct type for React ref, so that's why this typedef
   * exists.
   *
   * @typedef   {Object} ReactRef
   * @property  {Object} current
   */

  /**
   * Generates callbacks for showing/hiding menus. These callbacks are passed
   * to other menus, for example we need to show ToolMenu from OnscreenMenu,
   * so the OnscreenMenu receives callback generated from this method.
   *
   * Called only from the main UI class constructor! Never called directly.
   *
   * @param   {ReactRef} menuSubclassRef    ref to the menu "subclass" component (e.g. ref to ToolMenu, MainMenu, ...)
   * @returns {function}
   * @private
   */
  _generateChangeOpenedStateOfMenuFromAnother (menuSubclassRef)
  {
    /**
     * Opens/hides the appropriate menu using that menu's show/hide methods,
     * which means sliding animations will be played.
     *
     * @param {boolean} opened    TRUE to open the menu "subclass", FALSE to close it
     */
    return function handleOpenedStateOfMenuFromAnother (opened)
    {
      if (opened)
      {
        menuSubclassRef.current.showSlide();
      }
      else
      {
        menuSubclassRef.current.hideSlide();
      }
    };
  }

  ////////////////////////////////////////////////////////////
  // OPENING/CLOSING MENUS - CHANGING STATE
  ////////////////////////////////////////////////////////////

  // These callbacks change a menu's opened definition. When called, a menu is
  // immediately shown/hidden.

  /**
   * @typedef   {function}  ChangeOpenedStateMenu
   * @param     {boolean}   opened
   */

  /**
   * @function {ChangeOpenedStateMenu}
   */
  changeOpenedStateToolMenu = (opened) =>
  {
    this.setState (
      {
        toolMenuOpened: opened,
      }
    )
  };

  /**
   * @function {ChangeOpenedStateMenu}
   */
  changeOpenedStateOnscreenMenu = (opened) =>
  {
    this.setState (
      {
        onscreenMenuOpened: opened,
      }
    )
  };

  /**
   * @function {ChangeOpenedStateMenu}
   */
  changeOpenedStateMainMenu = (opened) =>
  {
    this.setState (
      {
        mainMenuOpened: opened,
      }
    )
  };

  //////////////////////////////////////////////////////////////////////////////
  // STATE UPDATES FOR COMPONENTS
  //////////////////////////////////////////////////////////////////////////////

  // We have a definition update method for each component. It updates only the
  // part of the definition that belongs to that component.

  // Notice the way how we actually obtain the object that will be passed to
  // the .setState() method. A component will call its definition update method
  // stored here, and will pass a callback as an argument.
  // This callback will be used to compute the definition update object. And here,
  // we pass the previous part of the definition (that belongs to a component)
  // to that callback. This is important - the component can then work with
  // the information about its previous definition.

  // TODO rename
  /**
   *
   * @param   {string}      componentName     e.g. "Menu", must correspond to name in .definition structure
   * @returns {function(*)}
   */
  make_updateStateOfComponent = (componentName) =>
  {
    /**
     * Method for updating part of the definition that belongs
     * to the component of given name.
     *
     * @param {function} stateProducingBoundCallback
     */
    return (stateProducingBoundCallback) =>
    {
      this.setState (prevState =>
      {
        return {
          // note: assumes that namespaces for component definition parts are at the
          // definition root level
          [componentName]:
            {
              ...stateProducingBoundCallback (prevState[componentName]),
            }
        };
      });
    };
  };

  updateStateHelpBar = this.make_updateStateOfComponent ("HelpBar");

  /**
   * Method for updating part of the definition that belongs
   * to the Menu component.
   *
   * @param {function} stateProducingBoundCallback
   */
  // updateStateMenu = (stateProducingBoundCallback) =>
  // {
  //   this.setState (prevState =>
  //   {
  //     return {
  //       Menu:
  //         {
  //           ...stateProducingBoundCallback (prevState.Menu),
  //         }
  //     };
  //   });
  // };

  // /**
  //  * Method for updating part of the definition that belongs
  //  * to the HelpBar component.
  //  *
  //  * @param {function} stateProducingBoundCallback
  //  */
  // updateStateHelpBar = (stateProducingBoundCallback) =>
  // {
  //   this.setState (prevState =>
  //   {
  //     return {
  //       HelpBar:
  //         {
  //           ...stateProducingBoundCallback (prevState.HelpBar),
  //         }
  //     };
  //   });
  // };

  // (this needs to be different that the previous update definition methods for components)
  /**
   * Updates progress loader for node with the current value of the download
   * progress.
   *
   * @param {number} progress   current download progress, number between 0 and 1
   */
  updateProgressLoaderNodes = (progress) =>
  {
    // don't update definition of the progress loader if the progress is same;
    // this is important because viewer application calls this method in
    // each frame and we don't want unnecessary updates
    if (this.state.ProgressLoaderNodes.progress !== progress)
    {
      this.setState (update (this.state,
        {
          ProgressLoaderNodes:
            {
              progress:
                {
                  $set: progress,
                }
            }
        }));
    }
  };

  //////////////////////////////////////////////////////////////////////////////
  // SPLASH SCREEN
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Hides (fades-out, to be more precise) the splash-screen and displays
   * the root element that contains the 3D viewer and the user interface.
   *
   * Called from the viewer application after the first point data nodes is
   * downloaded and ready to render.
   */
  hideSplashScreenAndShowApplication()
  {
    // the element with this id SHALL be present in the page markup
    const splashScreenElement = document.getElementById("splash-screen");

    if (!splashScreenElement)
    {
      console.error("Cannot find splashscreen element.");
      this.props.rootHtmlElement.style.visibility = "";
      return;
    }

    if (splashScreenElement.dataset.fatalerror)
    {
      return;
    }

    // fire after a little delay so the application has time to render the
    // first frame (this method is called right after the first /root/ point
    // data node has been loaded, but not yet rendered)
    setTimeout (() =>
    {
      // play the fade-out animation (it currently lasts about 0.5s)
      splashScreenElement.style.animationPlayState = "running";

      // TODO can probably depr now
      // we need the animation to be finished right away so the tool menu can
      // be in the final position of the animation; we need to do it like this,
      // otherwise, when starting with tool menu closed, we would be able to
      // see (a part) of the close animation, which would look weird (those
      // sliding animations should be only fired when user interacts)
      //this._refToolMenu.classList.add("force-animation-duration-minimal");

      // just to be sure that the splash loader css animation won't take up
      // resources, we hide the element after 1s (we could have hidden it after
      // 0.5s but 1s seems safer, just in case if we decide to make the fade-out
      // animation to last longer in CSS and forget to increase the
      // timeout delay here in JS)
      setTimeout (() =>
      {
        // only hide the splash screen if no fatal error has occurred
        if (!splashScreenElement.dataset.fatalerror)
        {
          splashScreenElement.style.display = "none";
          splashScreenElement.style.animationPlayState = "";
        }
      }, 1000);

      // make the element visible (we previously set its inline visibility to
      // hidden, so we can just delete its inline style to make it visible)
      this.props.rootHtmlElement.style.visibility = "";
    }, 10);
  }

  //////////////////////////////////////////////////////////////////////////////
  // TARGET PROXIMITY WARNING NOTIFICATION
  //////////////////////////////////////////////////////////////////////////////

  setTargetProximityWarningNotificationVisibility (visible)
  {
    this.setState (prevState =>
      {
        return update (prevState,
          {
            targetProximityWarningNotification:
              {
                visible:
                  {
                    $set: visible,
                  }
              }
          })
      }
    );
  }

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE METHODS
  //////////////////////////////////////////////////////////////////////////////

  componentDidMount()
  {
    // note: attaching to .document or .window doesn't work, dunno why
    this.props.rootHtmlElement.addEventListener("mouseenter", this.handleMouseOverDocument);
    this.props.rootHtmlElement.addEventListener("mouseleave", this.handleMouseOutDocument);

    // TODO dont register by grabbing id, grab elemem from props or ref
    document.getElementById("ui").addEventListener("mouseenter", this.handleMouseOver);
    document.getElementById("ui").addEventListener("mouseleave", this.handleMouseOut);

     // document.addEventListener("mouseover", this.handleMouseOverAndOutDocument);
     // document.addEventListener("mouseout", this.handleMouseOverAndOutDocument);

    // document.addEventListener("mouseenter", this.handleMouseOverAndOutDocument);
    // document.addEventListener("mouseleave", this.handleMouseOverAndOutDocument);

    //document.addEventListener("mousemove", this.handleMouseOverAndOutDocument);
  }

  componentWillUnmount()
  {
    this.props.rootHtmlElement.removeEventListener("mouseenter", this.handleMouseOverDocument);
    this.props.rootHtmlElement.removeEventListener("mouseleave", this.handleMouseOutDocument);

    document.getElementById("ui").removeEventListener("mouseenter", this.handleMouseOver);
    document.getElementById("ui").removeEventListener("mouseleave", this.handleMouseOut);

    //document.removeEventListener("mousemove", this.handleMouseOverAndOutDocument);

     // document.removeEventListener("mouseover", this.handleMouseOverAndOutDocument);
     // document.removeEventListener("mouseout", this.handleMouseOverAndOutDocument);

    // document.removeEventListener("mouseenter", this.handleMouseOverAndOutDocument);
    // document.removeEventListener("mouseleave", this.handleMouseOverAndOutDocument);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    return (
      <div className={
        classNames(
          "ui-inside",
          {
            "help-bar-hidden": !this.state.HelpBar.helpBar.opened,
          }
        )
      }
           // onMouseEnter={this.handleMouseOver}
           // onMouseLeave={this.handleMouseOut}
      >
        <ToolMenu
          ref={this._toolMenuRef}
          opened={this.state.toolMenuOpened}

          changeOpenedState={this.changeOpenedStateToolMenu}

          viewerInterfaceForUi={this.props.viewerInterfaceForUi}

          pointInfoManagerRef={this._pointInfoManagerRef}
        />

        <OnscreenMenu
          ref={this._onscreenMenuRef}

          opened={this.state.onscreenMenuOpened}

          changeOpenedState={this.changeOpenedStateOnscreenMenu}
          changeOpenedStateToolMenu={this.changeOpenedStateToolMenuFromAnother}
          changeOpenedStateMainMenu={this.changeOpenedStateMainMenuFromAnother}

          viewerInterfaceForUi={this.props.viewerInterfaceForUi}
        />

        <MainMenu
          ref={this._mainMenuRef}

          opened={this.state.mainMenuOpened}
          displayScrollbar={true}
          changeOpenedState={this.changeOpenedStateMainMenu}

          viewerInterfaceForUi={this.props.viewerInterfaceForUi}
        />

        <div className="progress-loader-and-help-bar-container">
          <ProgressLoaderNodes progress={this.state.ProgressLoaderNodes.progress} />
          <HelpBar
            opened={this.state.HelpBar.helpBar.opened}
            helpText={this.state.HelpBar.helpBar.helpText}
            moreInfoOnHelpText={this.state.HelpBar.helpBar.moreInfoOnHelpText}
            updateStateHelpBar={this.updateStateHelpBar}
            viewerInterfaceForUi={this.props.viewerInterfaceForUi}
          />
        </div>

        <NotificationSimple notificationText={localization.targetProximityWarningNotification}
                            cssClass="target-proximity-warning-notification"
                            visible={this.state.targetProximityWarningNotification.visible}
        />

        {/*this is necessary in order to render an array of components (or wrap inside a div)*/}
        {Notification.getAllNotifications().map (not => not)}

        <PointInfoManager
          ref={this._pointInfoManagerRef}
          viewerInterfaceForUi={this.props.viewerInterfaceForUi}
          isMouseOverUi={this.state.isMouseOverUi}
          isMouseOverDocument={this.state.isMouseOverDocument}
        />

        <StatusIndicator
          viewerInterfaceForUi={this.props.viewerInterfaceForUi}
          visible={this.state.StatusIndicator.visible}
        />

        {/*<PointInfo visible={true} elementTargetPosition={this.definition.pointInfo.elementTargetPosition} updatePointInfo={this.updatePointInfo} />*/}
      </div>
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Initializes the whole user interface of the application. Called from the
   * viewer in initialization phase.
   *
   * @param   {ViewerInterfaceForUi} viewerInterfaceForUi   interface object through which UI can access viewer
   * @returns {UiInterfaceForViewer}                        interface object through which 3D viewer can access UI functionality
   */
  static initUi (viewerInterfaceForUi)
  {
    ////////////////////////////////////////////////////
    // MARKUP INIT
    ////////////////////////////////////////////////////

    // We need to create some minimalistic HTML markup into which we can render
    // our React UI.

    // root element that will contain the entire application
    const rootHtmlElement = document.createElement("div");
    rootHtmlElement.id = "root";
    document.body.appendChild (rootHtmlElement);

    // hidden at first
    rootHtmlElement.style.visibility = "hidden";

    // element that will contain the entire user interface
    const uiHtmlElement = document.createElement("div");
    uiHtmlElement.id = "ui";
    uiHtmlElement.className = "ui";

    rootHtmlElement.appendChild (uiHtmlElement);

    // [DEV] It's annoying to watch splash screen during development, so we turn
    // it off.
    // if (!viewerInterfaceForUi.isProductionMode())
    // {
    //   document.getElementById("splash-screen").style.display = "none";
    //   console.warn("splash screen hidden");
    // }

    ////////////////////////////////////////////////////
    // REACT UI INIT
    ////////////////////////////////////////////////////

    const ui =
      <Ui
        rootHtmlElement={rootHtmlElement}
        viewerInterfaceForUi={viewerInterfaceForUi}
      />;

      // [DEV]
      window.ui = ui;

    // start rendering UI and retrieve reference to the UI component instance
    const uiInstanceHandler = ReactDOM.render (ui, uiHtmlElement);

    ////////////////////////////////////////////////////
    // UI UTILITY CLASSES INIT
    ////////////////////////////////////////////////////

    viewerInterfaceForUi.setCallbackOnSetViewerInstance (() =>
    {
      // nothing yet
    });

    ////////////////////////////////////////////////////
    // INTERFACE INIT
    ////////////////////////////////////////////////////

    // Note: The shape of the interface is NOT specified by the object we pass
    // to the constructor! It's specified by the class itself.
    const uiInterfaceForViewer = new UiInterfaceForViewer (
      {
        // although viewer shouldn't really need the UI instance itself, we
        // provide it - there may be justified use cases
        uiInstance: uiInstanceHandler,

        rootHtmlElement: rootHtmlElement,

        viewerInterfaceForUi: viewerInterfaceForUi,
      });

    ////////////////////////////////////////////////////

    return uiInterfaceForViewer;
  }

  /**
   * Displayed when a point cloud info file isn't found during the
   * application initialization.
   */
  static displayErrorInSplashScreen()
  {
    const rootElement = document.getElementById("root");

    if (rootElement)
    {
      rootElement.style.display = "none";
    }

    const splashScreenElement = document.getElementById("splash-screen");

    // turn on fatal error flag (we add it as a DOM attribute to the element
    // so we don't have to complicate the entire thing and pass some container
    // object, or set variable on an UI instance, or whatever..)
    splashScreenElement.dataset.fatalerror = true;

    // reset possible inline styles
    splashScreenElement.style.display = "";
    // maybe the hiding animation has been already executed, so we have to do this
    splashScreenElement.style.animationPlayState = "";
    //splashScreenElement.style.animationDirection = "reverse";

    // the element with this class SHALL be present in the page markup
    const splashScreenLoader = document.querySelector(".splash-screen__loader");
    splashScreenLoader.style.display = "none";

    // display error warning
    document.querySelector(".splash-screen__text").style.color = "#ff7070";
    document.querySelector(".splash-screen__text").innerHTML = `An error has occurred.<br> Unable to load the model - sorry.`;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @type {Ui}
   * @private
   */
  static _instance = null;
}

////////////////////////////////////////////////////////////////////////////////

const initUi = Ui.initUi;
const displayErrorInSplashScreen = Ui.displayErrorInSplashScreen;

export {initUi, displayErrorInSplashScreen};
