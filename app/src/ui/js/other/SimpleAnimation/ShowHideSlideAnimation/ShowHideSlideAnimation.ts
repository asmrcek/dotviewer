import {SimpleAnimationManager} from "../SimpleAnimationManager";
import {SimpleAnimation} from "../SimpleAnimation";
import {HelpBar} from "../../../components/HelpBar/HelpBar";

////////////////////////////////////////////////////////////////////////////////

// Decided to turn animations off for the time being. It was "flickering" a bit
// sometimes (don't know why) and overall, not necessary.
const TURN_OFF_ANIMATIONS = true;

const slideShowHideLeftAnimationStyle =
  {
    animationName: "slide-in-from-left",
    animationDuration: TURN_OFF_ANIMATIONS ? "0ms" : "800ms",
    animationTimingFunction: "ease",
    animationDelay: "0s",
    animationIterationCount: 1,
    animationDirection: "normal",
    animationFillMode: "none",
    animationPlayState: "running",
  };

const slideShowHideBottomToTopAnimationStyle =
  {
    animationName: "slide-in-from-bottom",
    animationDuration: TURN_OFF_ANIMATIONS ? "0ms" : "500ms",
    animationTimingFunction: "ease",
    animationDelay: "0s",
    animationIterationCount: 1,
    animationDirection: "normal",
    animationFillMode: "none",
    animationPlayState: "running",
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Keys are CSS properties, values are their values.
 *
 * @typedef {Object.<string,*>} ReactInlineStyle
 */

/**
 * This mixin should be used by components that directly control rendering
 * of content, e.g. Menu.js or ContentWindow.js. "Subclasses" of those, e.g.
 * ToolMenu.js, Annotations.js, should use ShowHideSlideForSubclassesMixin
 * to get the methods for slide showing/hiding.
 *
 * Passed callbacks should take care of correctly setting opened definition of
 * the component, i.e. they should contain lines like:
 *
 * this.props.changeOpenedState (true);
 *
 * ---
 *
 * Component that used this mixin should call .getShowHideSlideRenderStyle()
 * and if it returns null, it shouldn't render at all. If it returns an object
 * (holds animation style), it should apply it as inline style to the container
 * it renders, like this:
 *
 * render()
 * {
 *   const showHideStyle = this.getShowHideSlideRenderStyle();
 *   if (!showHideStyle)
 *   {
 *     return null;
 *   }
 *
 *   return (<div style={{...showHideStyle}}></div>);
 * }
 *
 * The render method can be, of course, more complex and we don't need to
 * render a <div> specifically, it could be any other element or component.
 *
 * Also, in component's .componentWillUnmonut(), we should do this:
 *
 * componentWillUnmount()
 * {
 *   ... standard unmount code...
 *
 *   this.showHideStyle_componentWillUnmount();
 * }
 *
 * ---
 *
 * IMPORTANT:
 * Assumes that component using this mixin has .opened prop which specifies
 * whether the component should be visible or not. This is important because
 * we decide whether we should play animation or render nothing at all.
 *
 * @param {function} onBeforePlayingCallbackShowSlide   callback executed before the slide show animation will start playing
 * @param {function} onBeforePlayingCallbackHideSlide   callback executed after the slide show animation will finish playing
 * @mixin
 */
function ShowHideSlideAnimation(
  {
    onBeforePlayingCallbackShowSlide,
    onBeforePlayingCallbackHideSlide,

    // TODO doc
    onAfterPlayingCallbackShowSlide,
    onAfterPlayingCallbackHideSlide,

    slideShowAnimationStyle = slideShowHideLeftAnimationStyle,
    slideHideAnimationStyle,
  }
)
{
  ///////////////////////////////////////////////
  // SLIDING SHOW/HIDE ANIMATIONS
  ///////////////////////////////////////////////

  /**
   * @type {function}
   */
  const forceUpdate = this.forceUpdate.bind (this);

  /**
   * @type {ReactInlineStyle}
   */
  // const slideShowAnimationStyle =
  //   {
  //     animationName: "slide-in-from-left",
  //     animationDuration: "800ms",
  //     animationTimingFunction: "ease",
  //     animationDelay: "0s",
  //     animationIterationCount: 1,
  //     animationDirection: "normal",
  //     animationFillMode: "none",
  //     animationPlayState: "running",
  //   };

  // the animation is same, just in reverse order

  // /**
  //  * @type {ReactInlineStyle}
  //  */
  // const slideHideAnimationStyle = Object.assign ({}, slideShowAnimationStyle,
  //   {
  //     animationDirection: "reverse",
  //
  //     // yes, it's really ease-IN, not out
  //     animationTimingFunction: "ease-in",
  //   });

  if (!slideHideAnimationStyle)
  {
    slideHideAnimationStyle = Object.assign ({}, slideShowAnimationStyle,
      {
        // TODO if the original animation is actually reverse, it won't be reversed, we should check that and flip to reverse only if original is normal
        animationDirection: "reverse",

        // yes, it's really ease-IN, not out
        animationTimingFunction: "ease-in",
      });
  }

  // TODO add method .addAnimation to SimpleAnimationManager
  if (typeof this._slidingAnimations !== "undefined")
  {
    throw new Error("Component already has some sliding animation.");
  }

  /**
   * @type {SimpleAnimationManager}
   * @private
   */
  this._slidingAnimations = new SimpleAnimationManager (
    {
      slideShow: new SimpleAnimation ({animationCssProperties: slideShowAnimationStyle, forceComponentRender: forceUpdate}),
      slideHide: new SimpleAnimation ({animationCssProperties: slideHideAnimationStyle, forceComponentRender: forceUpdate}),
    }
  );

  /**
   * @type {Function}
   * @private
   */
  this._onBeforePlayingCallbackShowSlide = onBeforePlayingCallbackShowSlide;

  /**
   * @type {Function}
   * @private
   */
  this._onBeforePlayingCallbackHideSlide = onBeforePlayingCallbackHideSlide;

  /**
   * @type {Function}
   * @private
   */
  this._onAfterPlayingCallbackShowSlide = onAfterPlayingCallbackShowSlide;

  /**
   * @type {Function}
   * @private
   */
  this._onAfterPlayingCallbackHideSlide = onAfterPlayingCallbackHideSlide;
}

//////////////////////////////////////////////////////////////////////////////
// ACTIONS
//////////////////////////////////////////////////////////////////////////////

Object.assign (ShowHideSlideAnimation.prototype,
  {
    /**
     * Plays the animation for slowly sliding component into the view.
     */
    showSlide()
    {
      // allow only if no animation is currently happening
      if (!this._slidingAnimations.isSomeAnimationPlaying ())
      {
        this._slidingAnimations.getAnimations().slideShow.playAnimation (() =>
        {
          if (this._onBeforePlayingCallbackShowSlide)
          {
            this._onBeforePlayingCallbackShowSlide();
          }
        }, () =>
        {
          if (this._onAfterPlayingCallbackShowSlide)
          {
            this._onAfterPlayingCallbackShowSlide();
          }
        });
      }
    },

    /**
     * Plays the animation for slowly sliding component out of the view.
     */
    hideSlide()
    {
      if (!this._slidingAnimations.isSomeAnimationPlaying ())
      {
        this._slidingAnimations.getAnimations().slideHide.playAnimation (() =>
        {
          // (since the menu will slide out, the help will be no longer
          // accurate, because mouse pointer won't be over the button anymore)
          HelpBar.displayHelpText ();

          if (this._onBeforePlayingCallbackHideSlide)
          {
            this._onBeforePlayingCallbackHideSlide();
          }
        }, () =>
        {
          if (this._onAfterPlayingCallbackHideSlide)
          {
            this._onAfterPlayingCallbackHideSlide();
          }
        });
      }
    },

    /**
     * Returns style which should be applied to the component so it makes the
     * desired slide behavior, or NULL if the component is hidden.
     *
     * @returns {?ReactInlineStyle}
     */
    getShowHideSlideRenderStyle()
    {
      // no need to render anything if the menu is hidden AND we're not currently
      // playing some animation (why check for animation? because the menu can
      // be set to hidden, but we may be still playing the hiding animation, so
      // we need the menu rendered)
      if (!this._slidingAnimations.isSomeAnimationPlaying() && !this.props.opened)
      {
        return null;
      }

      // just drop both animations' current CSS into the object, since they're
      // mutually exclusive (meaning either one or another can run at the same
      // time), it's ok to do it like this
      const renderStyle = {
        ...this._slidingAnimations.getAnimations().slideShow.getAnimationCurrentCss(),
        ...this._slidingAnimations.getAnimations().slideHide.getAnimationCurrentCss(),
      };

      return renderStyle;
    },

    showHideStyle_componentWillUnmount()
    {
      this._slidingAnimations.cancelAllAnimations();
    },
  });

////////////////////////////////////////////////////////////////////////////////

export {ShowHideSlideAnimation, slideShowHideLeftAnimationStyle, slideShowHideBottomToTopAnimationStyle};
