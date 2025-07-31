import React, {Component} from "react";
import ReactDOM from "react-dom";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {HelpBar} from "../components/HelpBar/HelpBar";

////////////////////////////////////////////////////////////////////////////////

// HOC prototype for help bar explanation display

// TODO https://reactjs.org/docs/higher-order-components.html
// TODO   dont forget to add that stuff with display name for better debugging

/**
 * Higher-order component that allows the wrapped component/element to display
 * explanation when mouse is hoverer over it.
 *
 * @param   {Component} WrappedComponent
 * @returns {Component}
 */
function withExplanation (WrappedComponent)
{
  return class extends Component
  {
    static propTypes =
      {
        // explanation displayed in help bar for the button;
        // yes, it's actually a function, see LocalizationTextDefinition
        explanationNew: PropTypes.func,
      };

    constructor (props)
    {
      super (props);
    }

  //////////////////////////////////////////////////////////////////////////////
  // --- MEMBER METHODS ---
  //////////////////////////////////////////////////////////////////////////////

    /**
     * @param {Event} event   React event
     */
    handleMouseOver = (event) =>
    {
      //console.log(this.props.explanationNew);

      HelpBar.displayHelpText (this.props.explanationNew);
    };

    /**
     * @param {Event} event   React event
     */
    handleMouseOut = (event) =>
    {
      HelpBar.displayHelpText();
    };

    ////////////////////////////////////////////////////////////////////////////
    // RENDER
    ////////////////////////////////////////////////////////////////////////////

    render()
    {
      const {explanationNew, ...passThroughProps} = this.props;

      return (
        <div onMouseOver={this.handleMouseOver} onMouseOut={this.handleMouseOut}>
          <WrappedComponent
            {...passThroughProps}
          />
        </div>
      );
    }
  };
}

////////////////////////////////////////////////////////////////////////////////

export {withExplanation};
