import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {withExplanation} from "../../hoc/withExplanation";

////////////////////////////////////////////////////////////////////////////////

class StatusIndicatorButton extends Component
{
  static propTypes =
    {
      //cssClassStatusIndicator: PropTypes.string.isRequired,

      visible: PropTypes.bool,

      //actionCallback: PropTypes.func,

      handleStatusIndicatorButtonClick: PropTypes.func,

      explanationNew: PropTypes.func,

      idName: PropTypes.string.isRequired,
      cssClass: PropTypes.string,
    };

  static defaultProps =
    {
      visible: true,
      cssClass: "status-indicator-button",
    };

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

  handleStatusIndicatorButtonClick = () =>
  {
    this.props.handleStatusIndicatorButtonClick();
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

    return (
      <div
        className={`status-indicator-button ${this.props.cssClass}`}
        onClick={this.handleStatusIndicatorButtonClick}
      >
        <div className={`status-indicator-button__image ${this.props.cssClass}`}>
        </div>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

const StatusIndicatorButtonWithExplanation = withExplanation (StatusIndicatorButton);

export {
  StatusIndicatorButtonWithExplanation as StatusIndicatorButton,
};
