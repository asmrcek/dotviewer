import React, {Component} from "react";

import "./SubSection.module.scss";
import {InlineTooltipHelp} from "../TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";

////////////////////////////////////////////////////////////////////////////////

type SubSectionProps =
  {
    title: string,

    /**
     * Tooltip for the sub section. Will be displayed after the title.
     */
    tooltip?: React.ClassicElement<InlineTooltipHelp>,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Used for visual grouping, similar to Section component. For example, if we
 * have a section for "Point cloud conversion", then that Section may contain
 * sub-sections "Input file" and "Column format" as its descendants (usually
 * they will be direct children).
 */
export class SubSection extends Component<SubSectionProps, {}>
{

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
    return (
      <div styleName="SubSection">
        <div styleName="title">{this.props.title}{this.props.tooltip}</div>
        <div>{this.props.children}</div>
      </div>
    );
  }
}
