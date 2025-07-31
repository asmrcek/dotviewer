import React, {Component} from "react";
import PropTypes from "prop-types";
import {UiPropTypes} from "../../other/UiPropTypes/UiPropTypes";

////////////////////////////////////////////////////////////////////////////////

/**
 * Displays info about the progress of node data download in the 3D viewer.
 */
class ProgressLoaderNodes extends Component
{
  static propTypes =
    {
      progress: UiPropTypes.number0to1,

      //
      // /**
      //  * Info about how much of the node data is downloaded.
      //  */
      // progress: (props, propName, componentName) =>
      // {
      //   const value = props[propName];
      //
      //   if (typeof value !== "number")
      //   {
      //     return new Error (`${propName} in ${componentName} should be number.`);
      //   }
      //
      //   if (!((value >= 0) && (value <= 1)))
      //   {
      //     return new Error (`${propName} in ${componentName} should be between 0 and 1, but is ${value}.`);
      //   }
      // },
    };

  static defaultProps =
    {
      progress: 0,
    };

  constructor (props)
  {
    super (props);

    //////////////////////////////////
    // STATE
    //////////////////////////////////

    this.state =
      {
        visible: true,
      };

    //////////////////////////////////
    // HIDING LOADER
    //////////////////////////////////

    /**
     * How long will the loader still be visible after it reaches full
     * completion (i.e. progress === 1). In ms.
     *
     * @type {number}
     * @private
     */
    this._HIDE_DELAY = 400;

    /**
     * Timer ID for hiding the loader.
     *
     * @type {?number}
     * @private
     */
    this._hideTimer = null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE METHODS
  //////////////////////////////////////////////////////////////////////////////

  static getDerivedStateFromProps (nextProps, prevState)
  {
    // loading is in progress?
    if (nextProps.progress < 1)
    {
      // if the loader is hidden, make it visible
      if (!prevState.visible)
      {
        return {
          visible: true,
        };
      }
    }

    return null;
  }

  componentDidUpdate (prevProps, prevState)
  {
    // Handles hiding of the loader after a little delay when load is complete

    // loading is in progress
    if (this.props.progress < 1)
    {
      // deactivate timer for hiding, since the loading is (again) in progress
      if (this._hideTimer !== null)
      {
        clearTimeout (this._hideTimer);
        this._hideTimer = null;
      }
    }
    // loading is complete
    else
    {
      // set the timer for hiding (if hasn't been set yet)
      if (this._hideTimer === null)
      {
        // hide after a little delay so the user sees 100% completion
        this._hideTimer = setTimeout (() =>
        {
          this.setState ({
            visible: false,
          });

          this._hideTimer = null;
        }, this._HIDE_DELAY);
      }
    }
  }

  componentWillUnmount()
  {
    // just to be sure
    if (this._hideTimer !== null)
    {
      clearTimeout (this._hideTimer);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Formats progress number for displaying.
   *
   * Example:
   * input: 0.6
   * output: "60%"
   *
   * @param   {number}  progress    number between 0 and 1
   * @returns {string}              percentage string
   */
  formatProgress (progress)
  {
    return `${(progress * 100).toFixed(0)}%`;
  }

  render()
  {
    if (!this.state.visible)
    {
      return null;
    }

    // FIXME hide for cad demo
    return null;

    return (
      <div className="progress-loader">
        <div className="progress-loader__loading-info">
          <div className="progress-loader__loading-info-text">LOADING...</div>
          <div className="progress-loader__loading-info-completion">{this.formatProgress(this.props.progress)}</div>
        </div>
        <div className="progress-loader__icon"/>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ProgressLoaderNodes};
