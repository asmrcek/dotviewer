import React, {Component, RefObject} from "react";
import classNames from "classnames";

import {withTranslation, WithTranslation} from "react-i18next";

import styles from "./WebAppPreviewDisplay.module.scss";

import arrowDownImage from "../../../../../assets/images/arrow-down.svg";

import {InlineTooltipHelp} from "../../../components/TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";
import {WebAppPreviewActions} from "./WebAppPreviewActions/WebAppPreviewActions";
import {__CONVERTER_APP_INFO__} from "../../../../globals";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    visible: boolean,

    webAppPreviewHtmlPath: string,
    webAppPreviewName?: string,

    close: () => void,
  };

type AdditionalProps = Partial<WithTranslation>;

////////////////////////////////////////////////////////////////////////////////

const WEB_APP_NAME_MAX_CHAR_LENGTH = 64;

/**
 * Component that displays web app in an iframe element. Actually, any HTML file
 * can be displayed, it doesn't need to be Dotviewer application or something.
 * The web app can access file on local disk.
 */
class WebAppPreviewDisplay extends Component<Props,{}>
{
  private _iframeRef: RefObject<HTMLIFrameElement> = React.createRef();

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
  // LIFECYCLE
  //////////////////////////////////////////////////////////////////////////////

  componentDidUpdate()
  {
    this._setMaximumAvailableIframeHeight();
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes maximum available height for iframe. This is necessary, since
   * simply setting iframe's height to 100% won't work as expected.
   */
  private _setMaximumAvailableIframeHeight()
  {
    if (this._iframeRef.current)
    {
      const screenContentRect = this._iframeRef.current.getBoundingClientRect();

      this._iframeRef.current.style.height = `calc(100% - ${screenContentRect.top}px)`;
    }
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

    const {t} = this.props;

    let webAppPreviewName: string;

    // limit app preview name just to be sure
    if (this.props.webAppPreviewName)
    {
      if (this.props.webAppPreviewName.length > WEB_APP_NAME_MAX_CHAR_LENGTH)
      {
        webAppPreviewName = this.props.webAppPreviewName.substring(0, WEB_APP_NAME_MAX_CHAR_LENGTH - "...".length) + "...";
      }
      else
      {
        webAppPreviewName = this.props.webAppPreviewName;
      }
    }

    return (
      <div className={styles.previewControlBarWrapper}>
        <div data-no-offset-from-menu="true">
          <div className={styles.previewControlBar}>

            <WebAppPreviewActions
              visible={__CONVERTER_APP_INFO__.features.previewActions}
            />

            <div className={styles.webAppPreviewWarningWrapper}>
              <div className={styles.webAppPreviewWarning}>
                {webAppPreviewName} (web application preview <InlineTooltipHelp
                content={t ("common:tooltips.webAppPreview")}
              />)
              </div>
            </div>

            <div className={styles.closePreview}
                 onClick={this.props.close}>
              Close Preview<div className={styles.closePreviewCross}>✖</div>
            </div>

          </div>
        </div>

        <iframe src={this.props.webAppPreviewHtmlPath}
                className={styles.iframeViewerPreview}
                ref={this._iframeRef}
        />

      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const WebAppPreviewDisplayHOC = withTranslation (null, {withRef: true})(WebAppPreviewDisplay);

export {WebAppPreviewDisplayHOC as WebAppPreviewDisplay};
