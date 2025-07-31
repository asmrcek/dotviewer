import React, {Component} from "react";
import classNames from "classnames";

import {connect} from "react-redux";

import {withTranslation, WithTranslation} from "react-i18next";

import {withRouter, RouteComponentProps} from "react-router";

import update from "immutability-helper";

import {remote, shell} from "electron";

import {
  ELECTRON_TITLE_MAX_CHARS_PATH_LIMIT,
  truncatePathToMaxLength
} from "../../../other/utils/utils";

import i18n from "../../../translation/i18n";
import {bindActionCreators, Dispatch} from "redux";
import {changeWebAppPreviewInputsValid} from "./ValidInputs/ducks/actions";
import {
  changeInputFileWebAppPreview,
  changeNameWebAppPreview,
  changeOpenPreviewImmediately,
  changePreviousRoutePathWebAppPreview
} from "./WebAppPreviewOptions/ducks/actions";
import {webAppPreviewInputsValidSelector} from "./ValidInputs/ducks/selectors";
import {
  inputFileWebAppPreviewSelector,
  nameWebAppPreviewSelector,
  openPreviewImmediatelySelector,
  previousRoutePathWebAppPreviewSelector
} from "./WebAppPreviewOptions/ducks/selectors";
import {WebAppPreviewDisplay} from "./WebAppPreviewDisplay/WebAppPreviewDisplay";
import {WebAppPreviewOptions} from "./WebAppPreviewOptions/WebAppPreviewOptions";
import {DotconverterState} from "../../store/state/types";
import {Section} from "../../components/Section/Section";
import {LaunchButton} from "../../components/LaunchButton/LaunchButton";

////////////////////////////////////////////////////////////////////////////////

// SOUNDS:

// fanfare: https://freesound.org/data/previews/397/397355_4284968-lq.ogg
// https://freesound.org/people/plasterbrain/sounds/397355/

// failure: https://freesound.org/data/previews/350/350987_5450487-lq.ogg
// https://freesound.org/people/cabled_mess/sounds/350987/

type OwnProps =
  {
    setMenuVisible: Function,

    viewerPreviewVisible: boolean,
    setViewerPreviewVisible: Function,
  };

type AdditionalProps = WithTranslation & Partial<RouteComponentProps>;

/**
 * Represents the screen where a web app (e.g. Dotviewer application) may be
 * displayed. Used for previewing converted models that were created as web apps,
 * but actually it may display any HTML file (app).
 */
class WebAppPreviewScreen extends Component<Props,{}>
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    if (this.props.webAppPreviewOptions.openPreviewImmediately)
    {
      this._openPreview();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /////////////////////////////////////////////
  // WEB APP OPEN/CLOSE
  /////////////////////////////////////////////

  /**
   * Makes web app preview visible, i.e. screen will start to display iframe with
   * web app.
   */
  private _openPreview = () =>
  {
    this.props.setViewerPreviewVisible (true);
    this.props.setMenuVisible (false);

    displayWebAppPathInDocumentTitle (this.props.webAppPreviewOptions.inputFileWebAppPreview);
  };

  /**
   * Closes web app preview, i.e. screen will no longer display iframe with web
   * app.
   */
  private _closePreview = () =>
  {
    this.props.setViewerPreviewVisible (false);
    this.props.setMenuVisible (true);

    this.props.changeNameWebAppPreview ("");

    restoreOriginalDocumentTitle();

    if (this.props.webAppPreviewOptions.openPreviewImmediately)
    {
      this.props.changeOpenPreviewImmediately (false);

      if (this.props.webAppPreviewOptions.previousRoutePathWebAppPreview)
      {
        // redirect
        this.props.history.push (this.props.webAppPreviewOptions.previousRoutePathWebAppPreview);
      }
    }
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    if (this.props.viewerPreviewVisible)
    {
      return (
        <WebAppPreviewDisplay
          close={this._closePreview}
          visible={this.props.viewerPreviewVisible}
          webAppPreviewName={this.props.webAppPreviewOptions.nameWebAppPreview}
          webAppPreviewHtmlPath={this.props.webAppPreviewOptions.inputFileWebAppPreview}
        />
      );
    }
    else
    {
      return (
        <>
          <WebAppPreviewOptions
            inputFileWebAppPreview={this.props.webAppPreviewOptions.inputFileWebAppPreview}
            changeInputFileWebAppPreview={this.props.changeInputFileWebAppPreview}
            changeWebAppPreviewInputsValid={this.props.changeWebAppPreviewInputsValid}
          />

          <Section sectionTitle={t("common:headerCaptions.webAppPreviewControl")}>
            <LaunchButton enabled={this.props.validInputs.webAppPreviewInputsValid}
                          launchCallback={this._openPreview}
                          errorMessageWhenDisabled={t("common:validationErrors.webAppPreviewValidationError")}
            >{t("common:buttons.launchWebApp")}</LaunchButton>
          </Section>
        </>
      );
    }
  }
}

////////////////////////////////////////////////////////////////////////////////
// DOCUMENT TITLE CHANGE
////////////////////////////////////////////////////////////////////////////////

/**
 * @see restoreOriginalDocumentTitle
 */
let originalDocumentTitle: string = "";

/**
 * Displays path to the previewed web application in the Electron window title
 * (= document title).
 * The path to app may be truncated ans we also prepend some information string,
 * i.e. the finally displayed title is something like:
 *
 * @example
 * "App preview - C:/app/myapp.html"
 * "App preview - C:/some/very/long/path/to/app/verylong...myapp.html"
 *
 * @param pathToDisplayInTitle    path to HTML file (entry point for web app) that will be loaded in web app preview
 */
function displayWebAppPathInDocumentTitle (pathToDisplayInTitle: string)
{
  originalDocumentTitle = document.title;

  const prefixOfTitle = i18n.t("common:misc.webAppPreviewTitle");

  const availableCharsForPath = ELECTRON_TITLE_MAX_CHARS_PATH_LIMIT - prefixOfTitle.length;

  const title = prefixOfTitle + truncatePathToMaxLength (pathToDisplayInTitle, availableCharsForPath);

  document.title = title;
}

/**
 * Restores original document (Electron window) title before it was changed by
 * the displayWebAppPathInDocumentTitle().
 *
 * @see displayWebAppPathInDocumentTitle
 */
function restoreOriginalDocumentTitle()
{
  document.title = originalDocumentTitle;
}

////////////////////////////////////////////////////////////////////////////////

interface StateProps
{
  validInputs:
    {
      webAppPreviewInputsValid: ReturnType<typeof webAppPreviewInputsValidSelector>,
    },

  webAppPreviewOptions:
    {
      nameWebAppPreview: ReturnType<typeof nameWebAppPreviewSelector>,
      inputFileWebAppPreview: ReturnType<typeof inputFileWebAppPreviewSelector>,

      previousRoutePathWebAppPreview: ReturnType<typeof previousRoutePathWebAppPreviewSelector>,
      openPreviewImmediately: ReturnType<typeof openPreviewImmediatelySelector>,
    },
}

function mapStateToProps (state: DotconverterState): StateProps
{
  return {
    validInputs:
      {
        webAppPreviewInputsValid: webAppPreviewInputsValidSelector (state),
      },

    webAppPreviewOptions:
      {
        nameWebAppPreview: nameWebAppPreviewSelector (state),
        inputFileWebAppPreview: inputFileWebAppPreviewSelector (state),

        previousRoutePathWebAppPreview: previousRoutePathWebAppPreviewSelector (state),
        openPreviewImmediately: openPreviewImmediatelySelector (state),
      },
  };
}

interface DispatchProps
{
  changeWebAppPreviewInputsValid: typeof changeWebAppPreviewInputsValid;
  changeInputFileWebAppPreview: typeof changeInputFileWebAppPreview;
  changeNameWebAppPreview: typeof changeNameWebAppPreview;

  changePreviousRoutePathWebAppPreview: typeof changePreviousRoutePathWebAppPreview,
  changeOpenPreviewImmediately: typeof changeOpenPreviewImmediately,
}

function mapDispatchToProps (dispatch: Dispatch): DispatchProps
{
  //return {};

  return bindActionCreators (
    {
      changeWebAppPreviewInputsValid,
      changeInputFileWebAppPreview,
      changeNameWebAppPreview,
      changePreviousRoutePathWebAppPreview,
      changeOpenPreviewImmediately,
    }, dispatch);
}

type Props = StateProps & DispatchProps & AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const ViewerPreviewScreenHOC = withTranslation (null, {withRef: true})(WebAppPreviewScreen);

const ViewerPreviewScreenContainer = connect(mapStateToProps, mapDispatchToProps)(ViewerPreviewScreenHOC);

// @ts-ignore I have no clue how to make TS shut up about incorrect type
const ViewerPreviewScreenContainerWithRouter = withRouter (ViewerPreviewScreenContainer);

//export {ViewerPreviewScreenContainer as ViewerPreviewScreen};
export {ViewerPreviewScreenContainerWithRouter as ViewerPreviewScreen};
