import React, {Component} from "react";

import update from "immutability-helper";

import classNames from "classnames";

import {withTranslation, WithTranslation} from "react-i18next";

import styles from "./WebAppPreviewActions.module.scss";

import arrowDownImage from "../../../../../../assets/images/arrow-down.svg";

import "../../../../../../styles/partials/misc.module.scss";
import {InlineTooltipHelp} from "../../../../components/TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    visible: boolean,
  };

type AdditionalProps = Partial<WithTranslation>;

type State =
  {
    /**
     * TRUE if list of actions is expanded.
     */
    expanded: boolean,
  }

/**
 * Displays small expandable "widget" with list of actions for web app preview,
 * like saving state and such.
 */
class WebAppPreviewActions extends Component<Props,State>
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

  state: State =
    {
      expanded: false,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  private _setExpanded = (expanded: boolean) =>
  {
    this.setState ((prevState) =>
    {
      return update (prevState,
        {
          expanded:
            {
              $set: expanded,
            },
        });
    });
  };

  private _toggleExpanded = () =>
  {
    this._setExpanded (!this.state.expanded);
  };

  /////////////////////////////////////////////
  // ACTIONS
  /////////////////////////////////////////////

  saveState = () =>
  {
    console.log("TODO saveState");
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

    const {t} = this.props;

    const header = (
      <div className={styles.previewActionsHeaderWrapper} onClick={this._toggleExpanded}>
        <div className={styles.expandPreviewActionsArrow}>
          <img src={arrowDownImage}
               className={classNames ({[styles.expanded]: this.state.expanded})}/>
        </div>
        <div className={styles.previewActionsHeaderTitle}>{t("common:menus.previewActions.previewActionsTitle")}</div>
      </div>
    );

    const actions = (
      <div className={styles.actionsWrapper}>

        <div className={styles.action} onClick={this.saveState}>{t("common:menus.previewActions.saveState")}<InlineTooltipHelp
          content={t("common:tooltips.saveState")}
          customCssClassButton={styles.actionTooltip}/>
        </div>

      </div>
    );

    return (
      <div className={classNames (styles.previewActionsWrapper, {[styles.expanded]: this.state.expanded})}>
        {header}
        {
          this.state.expanded && actions
        }
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const WebAppPreviewActionsHOC = withTranslation (null, {withRef: true})(WebAppPreviewActions);

export {WebAppPreviewActionsHOC as WebAppPreviewActions};
