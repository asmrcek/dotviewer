import React, { Component } from "react";
import {Scrollbars} from "react-custom-scrollbars";
import {MiscUtils} from "../../../../viewer/js/utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Our customly styled scrollbar using "react-custom-scrollbars" library.
 */
class StyledScrollbar extends Component
{
  // Don't forget to include default styles in your custom CSS because they're
  // lost and nothing would be visible, it's a bug,
  // see https://github.com/malte-wessel/react-custom-scrollbars/issues/227
  // In other words, say that you want to customize how vertical track of
  // scrollbar looks. Then:
  // 1) Pass function to renderTrackVertical prop of <Scrollbars>, see code below
  // 2) In that function, define the CSS class you want to use.
  // 3) Go to https://github.com/malte-wessel/react-custom-scrollbars/blob/master/src/Scrollbars/styles.js
  //    and copy over the default style to you CSS class. This will be your base.
  // 4) Overwrite base how you want.

  // Also see https://github.com/malte-wessel/react-custom-scrollbars/issues/208
  // for some more examples.

  // Another important thing regarding the use of react-custom-scrollbars in
  // our application is that the wrapper elements produced by <Scrollbars>
  // (there are 2 of them, look at the markup of the page) will sometimes steal
  // events, i.e. they won't get through to the 3D viewer.
  // To fix this, we need to make sure that those wrapper elements have
  // "pointer-events: none", and at the same time, scrollbar track elements
  // and our content wrapped by the <Scrollbars> have pointer-events active.
  // This is achieved by wrapping the <Scrollbars> in our custom element which
  // has .scrollbar-wrapper that correctly sets pointer-events as described.

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  renderTrackVertical = (props) => <div {...props} className="scrollbar-track-vertical"/>;
  renderThumbVertical = (props) => <div {...props} className="scrollbar-thumb-vertical"/>;

  // (not currently used)
  //renderTrackHorizontal = (props) => <div {...props} className="scrollbar-track-horizontal"/>;
  //renderThumbHorizontal = (props) => <div {...props} className="scrollbar-thumb-horizontal"/>;
  //renderView = (props) => <div {...props} className="scrollbar-view"/>;

  render ()
  {
    // Because of how Scrollbars library works (it wraps the element we give it),
    // it can fuck up some of our styles. For example, there's a problem with
    // some properties, for example background color e.g. when the content
    // is horizontally scrolled - a little
    // part will then have no background color. We need to define background color
    // on parent container (where we insert Scrollbars, or to be more precise
    // where we insert our StyledScrollbar component) and force Scrollbars
    // to inherit background color by inlining the rule.
    const propertiesThatNeedToBeInheritedStyle =
      {
        backgroundColor: "inherit",
      };



    return (
      <div style={{...propertiesThatNeedToBeInheritedStyle}} className="scrollbar-wrapper">
      <Scrollbars
        hideTracksWhenNotNeeded={true}

        renderTrackVertical={this.renderTrackVertical}
        renderThumbVertical={this.renderThumbVertical}

        //renderTrackHorizontal={this.renderTrackHorizontal}
        //renderThumbHorizontal={this.renderThumbHorizontal}
        //renderView={this.renderView}

        style={{...propertiesThatNeedToBeInheritedStyle, height: "100%"}}
        {...this.props} >{this.props.children}</Scrollbars>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {StyledScrollbar}
