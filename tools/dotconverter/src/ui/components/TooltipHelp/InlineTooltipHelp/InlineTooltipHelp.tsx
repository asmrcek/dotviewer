import React, {Component} from "react";

import Tippy, {TippyProps} from "@tippy.js/react";

import classNames from "classnames";

import tooltipGeneralStyles from "../TooltipHelp.module.scss";
import styles from "./InlineTooltipHelp.module.scss";
import {computeMaxWidthForTooltip, processTooltipText} from "../common";

////////////////////////////////////////////////////////////////////////////////

// see: https://stackoverflow.com/questions/48215950/exclude-property-from-type, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-8.html
type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;

type Props = Omit<TippyProps, "children"> &
  {
    // we forbid passing any children to component, since we already render the
    // question mark inside Tippy as children
    children?: never,

    customCssClassButton?: string,

    customCssClassContent?: string,
  };

/**
 * Class for displaying info icons (buttons) that, when hovered, show tooltip
 * info. It's actually just a thin wrapper around Tippy component
 * from Tippy.js (react version).
 */
export class InlineTooltipHelp extends Component<Props, {}>
{
  static defaultProps: Partial<TippyProps> =
    {
      className: tooltipGeneralStyles.tooltipLightTheme,
      animation: "fade",

      arrow: true,

      a11y: false,

      // (useful for testing)
      //delay: [0,9999999],
    };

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
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  private _handleIconClick = (event: React.MouseEvent) =>
  {
    // important, otherwise when the user (for whatever reason) tries to click
    // on the icon, then because the icon is actually an anchor element, it will
    // do a redirect, which we don't want...
    event.preventDefault();
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {customCssClassButton, customCssClassContent, ...tippyProps} = this.props;

    return (
      <Tippy {...tippyProps}
             className={classNames (tippyProps.className, customCssClassContent)}
             content={processTooltipText (this.props.content)}
             maxWidth={computeMaxWidthForTooltip ()}>
        <a className={classNames (styles.tooltipInfoButton, customCssClassButton)} href="#" onClick={this._handleIconClick}>?</a>
      </Tippy>
    );
  }
}
