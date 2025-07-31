import React, {Component} from "react";
import update from "immutability-helper";

import {Store} from "redux";
import {Provider} from "react-redux";

import "../../../styles/partials/reset.module.scss";
import "../../../styles/partials/general.module.scss";

import "../../../styles/partials/globalStyles.scss";

import {Menu} from "./Menu/Menu";

import {
  ConvertedModelsInfosJson,
  DotconverterState
} from "../store/state/types";
//import {DotconverterStore} from "../store/store";

import actions, {addAllLastConvertedModelInfo} from "../screens/conversion/LastConvertedModelsInfos/ducks/actions";

import {ToastContainer} from "react-toastify";
import "react-toastify/scss/main.scss";

import {HashRouter} from "react-router-dom";

import {RouteContent} from "./RouteContent/RouteContent";
import {getAbsolutePathInElectronApp} from "../../other/utils/utils";

import fse from "fs-extra";
import {CONVERTER_STATE_FILEPATH} from "../../other/constants";
import {LastConvertedModelsInfos} from "../screens/conversion/LastConvertedModelsInfos/LastConvertedModelsInfos";
import {
  IWatchChange,
  IWatchChangeOpts
} from "../../../../../app/src/store/StoreWatcher";
import {Selector} from "reselect";
import {watchStoreChange} from "../../other/utils/storeUtils";
import {defaultDotconverterState} from "../store/state/constants";
import {configureStore} from "../store/store";
import {InitSpinnerLoader} from "./init/InitSpinnerLoader/InitSpinnerLoader";


// TODO [dev] for debugging
// @ts-ignore
window.actions = actions;

////////////////////////////////////////////////////////////////////////////////

type DotconverterUiState =
  {
    /**
     * Height of the rendered <Menu> component.
     */
    menuHeight: number,

    menuVisible: boolean,

    viewerPreviewVisible: boolean,

    /**
     * Flag indicating whether the initial state has been already loaded or not.
     */
    stateLoaded: boolean,
  };

/**
 * The main class for our React UI. Renders the whole user interface.
 */
export class DotconverterUi extends Component<{}, DotconverterUiState>
{
  store: Store<DotconverterState>;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    console.log("Dotconverter UI ctor");

    //this.store = DotconverterStore;

    // TODO [dev] for debugging
    // @ts-ignore
    window.DotconverterUi = this;
  }

  state: DotconverterUiState =
    {
      menuHeight: 0,

      menuVisible: true,
      viewerPreviewVisible: false,

      stateLoaded: false,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  private _setStateLoaded = (loaded: boolean) =>
  {
    this.setState ((prevState) =>
    {
      return update (prevState,
        {
          stateLoaded:
            {
              $set: loaded,
            },
        });
    });
  };

  private _updateMenuHeight2 = (newMenuHeight: number) =>
  {
      if (this.state.menuHeight !== newMenuHeight)
      {
        this.setState((prevState) =>
        {
          return update (prevState,
            {
              menuHeight:
                {
                  $set: newMenuHeight,
                },
            });
        });
      }
  };

  private _setMenuVisible = (visible: boolean) =>
  {
    this.setState ((prevState) =>
    {
      return update (prevState,
        {
          menuVisible:
            {
              $set: visible,
            },
        });
    });
  };

  private _setViewerPreviewVisible = (visible: boolean) =>
  {
    this.setState ((prevState) =>
    {
      return update (prevState,
        {
          viewerPreviewVisible:
            {
              $set: visible,
            },
        });
    });
  };

  //////////////////////////////////////////////////////////////////////////////
  // STORE/STATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Loads initial state from the disk and initializes store watchers. Should be
   * called once at the app load.
   */
  private async _initStoreAndWatchers()
  {
    const initialState = await this._fetchSerializedState();

    this.store = configureStore (initialState);

    this._setStateLoaded (true);

    const lastConvertedModelsInfosSelector = (state: DotconverterState) => state.conversion.lastConvertedModelsInfos;

    watchStoreChange ({
      store: this.store,
      selector: lastConvertedModelsInfosSelector,
      propertyName: "lastConvertedModelsInfosSelector",
      changeCallback: (newValue: ConvertedModelsInfosJson, oldValue: ConvertedModelsInfosJson) =>
      {
        //this._serializeState (newValue);

        this._serializeState ();
      }
    });
  }

  /**
   * Loads serialized state from the disk.
   *
   * @returns object which represents state
   */
  private async _fetchSerializedState(): Promise<DotconverterState>
  {
    const stateFile = getAbsolutePathInElectronApp (CONVERTER_STATE_FILEPATH);

    const stateFileExists = await fse.pathExists (stateFile);

    if (stateFileExists)
    {
      let stateFileJson: DotconverterState;

      try
      {
        stateFileJson = await fse.readJson (stateFile);
      }
      catch (err)
      {
        console.error(`Cannot fetch JSON for initial state at '${stateFile}'.`);
      }

      //console.log(`JSON for initial state fetched from '${stateFile}'. State will be initialized using it.`);

      console.log(`JSON for initial state fetched from '${stateFile}'.`);

      return stateFileJson;

      //this.store.dispatch (addAllLastConvertedModelInfo (stateFileJson));
    }
    else
    {
      console.log(`No JSON for initial state exists at '${stateFile}'. This is not an error.`);

      return defaultDotconverterState;
    }
  }

  /**
   * Serializes the current state to the disk.
   */
  private async _serializeState ()
  {
    const state = this.store.getState();

    const stateFilePath = getAbsolutePathInElectronApp (CONVERTER_STATE_FILEPATH);

    try
    {
      await fse.outputJson (stateFilePath, state, {spaces: 2});

      console.log(`State serialized successfully to '${stateFilePath}'.`);
    }
    catch (err)
    {
      console.error(`Error while serializing state to '${stateFilePath}', error: ${err.toString()}`);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE
  //////////////////////////////////////////////////////////////////////////////

  async componentDidMount()
  {
    await this._initStoreAndWatchers();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    if (this.state.stateLoaded)
    {
      // Note: For Electron application, it's important to use HashRouter
      // instead of the classic BrowserRouter, otherwise no route would match at
      // the startup, see https://stackoverflow.com/questions/48207988/electron-location-pathname-is-incorrect-on-initial-load

      return (
        <Provider store={this.store}>
          <HashRouter>
            <>
              <Menu visible={this.state.menuVisible}
                    updateMenuHeight={this._updateMenuHeight2}
              />
              <RouteContent offsetFromTopPx={this.state.menuHeight}

                            menuVisible={this.state.menuVisible}
                            setMenuVisible={this._setMenuVisible}

                            viewerPreviewVisible={this.state.viewerPreviewVisible}
                            setViewerPreviewVisible={this._setViewerPreviewVisible}
              />

              <ToastContainer />
            </>
          </HashRouter>
        </Provider>
      );
    }
    else
    {
      return (
        <InitSpinnerLoader/>
      );
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Initializes DIV container for the whole user interface. Used only once, during
 * the first (and only) call to the ReactDOM.render().
 */
export function initDotconverterUiElement()
{
  const uiElem = document.createElement("div");

  uiElem.id = "ui";

  document.body.appendChild (uiElem);

  return uiElem;
}
