import React, {Component} from "react";

////////////////////////////////////////////////////////////////////////////////

// I know that mixins are now considered an anti-pattern in React...
// Please, don't hurt me.

/**
 * Mixin that allows "subclasses" of components that control sliding
 * (e.g. "subclasses" of Menu.js and ContentWindow.js, which are e.g. ToolMenu.js,
 * MainMenu.js; AnnotationsWindow.js, ColoringByAttributeWindow.js, etc.
 * respectively) to call slide show/hide methods.
 *
 * This mixin should be used by "subclasses", e.g. ToolMenu.js,
 * AnnotationsWindow.js. See ShowHideSlideAnimation.js for more info.
 *
 * @mixin
 */
function ShowHideSlideForSubclassesMixin()
{
  if (typeof this._showHideSlideComponentRef === "undefined")
  {
    this._showHideSlideComponentRef = React.createRef();

    // IMPORTANT:
    // Don't forget to assign ref variable to the ref prop while
    // rendering the "superclass" (e.g. <Menu>) component in "subclass"!
    // E.g. in ToolMenu.js .render(), there should be something like this:
    // render()
    // {
    //   ...
    //   <Menu ref={this._showHideSlideComponentRef} ...>
    //   ...
    // }
  }
}

Object.assign (ShowHideSlideForSubclassesMixin.prototype,
  {
    /**
     * @see ShowHideSlideAnimation.showSlide
     */
    showSlide()
    {
      this._showHideSlideComponentRef.current.showSlide();
    },

    /**
     * @see ShowHideSlideAnimation.hideSlide
     */
    hideSlide()
    {
      this._showHideSlideComponentRef.current.hideSlide();
    },
  }
);

////////////////////////////////////////////////////////////////////////////////

export {ShowHideSlideForSubclassesMixin};
