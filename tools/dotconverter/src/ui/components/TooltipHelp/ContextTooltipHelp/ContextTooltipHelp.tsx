import React, {Component, forwardRef} from "react";

import Tippy, {TippyProps} from "@tippy.js/react";

import tooltipGeneralStyles from "../TooltipHelp.module.scss";
//import styles from "./InlineTooltipHelp.module.scss";
import {computeMaxWidthForTooltip, processTooltipText} from "../common";
import {StandardButton} from "../../StandardButton/StandardButton";

////////////////////////////////////////////////////////////////////////////////

type Props = TippyProps;

/**
 * Class for displaying context help, i.e. similar to when we hover with mouse
 * over some element with title attribute. Help is displayed as a tooltip.
 * It's actually just a thin wrapper around Tippy component
 * from Tippy.js (react version).
 */
export class ContextTooltipHelp extends Component<Props, {}>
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
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    // Note:
    // It's necessary to wrap the children in span element, otherwise if children
    // contain a component, tooltip may not be rendered. That's because
    // ref of component normally points to that component and not to DOM node it
    // renders. The alternative to this solution is to ensure that each component
    // forwards ref to its DOM node, but it's a hassle, so we use this workaround.
    // See:
    //   https://github.com/atomiks/tippy.js-react#component-children
    //   https://reactjs.org/docs/forwarding-refs.html
    return (
      <Tippy {...this.props} content={processTooltipText(this.props.content)} maxWidth={computeMaxWidthForTooltip()}>
        <span>
          {this.props.children}
        </span>
      </Tippy>
    );
  }
}
