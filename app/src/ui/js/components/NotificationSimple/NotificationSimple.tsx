import React, {Component} from "react";
import ReactDOM from "react-dom";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

////////////////////////////////////////////////////////////////////////////////

/**
 * Simple notification that is either visible or not. Contains no interactive
 * elements (like closing cross or something like that).
 */
class NotificationSimple extends Component
{
  static propTypes =
    {
      notificationText: PropTypes.func.isRequired,

      visible: PropTypes.bool,

      cssClass: PropTypes.string,
    };

  static defaultProps =
    {
      visible: false,
      cssClass: "",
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
    if (!this.props.visible)
    {
      return null;
    }

    return (
      <div className={
        classNames(
          "notification",
          {
            [this.props.cssClass]: this.props.cssClass,
          },
        )
      }>
        <div className="notification__content">
          <div className="notification__content-text">{this.props.notificationText()}</div>
        </div>
      </div>
    )
  }
}

////////////////////////////////////////////////////////////////////////////////

export {NotificationSimple};
