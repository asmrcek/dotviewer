import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

////////////////////////////////////////////////////////////////////////////////

/**
 * A "logical" unit of content placed in a window. Each content should be
 * wrapped in the ContentSection component, even if we don't need a caption
 * for it.
 */
class ContentSection extends Component
{
  static propTypes =
    {
      // the caption displayed above the section
      caption: PropTypes.string,
    };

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
      <div className="main-menu-content-window__inside-section">
        {this.props.caption &&
        <div className="main-menu-content-window__inside-section-header">{this.props.caption}</div>
        }<div className="main-menu-content-window__inside-section-content">{this.props.children}</div>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ContentSection};
