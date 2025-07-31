
////////////////////////////////////////////////////////////////////////////////

/**
 * Represents a simple animation with duration.
 * I know there is a ReactCSSTransitionGroup, but I didn't want to dive into
 * it for a few simple animations. The class is currently used for menu
 * sliding show and sliding hide animations.
 */
class SimpleAnimation
{
  /**
   * CSS of animation is passed directly and we should retrieve it in a
   * component's .render() method using .getAnimationCurrentCss(), and apply
   * the style inline. One of the reason why this class was created is because
   * it's safer to apply animations as inline styles - when applied as class,
   * animations won't reset itself (see https://css-tricks.com/restart-css-animation/
   * or google the problem), which is a problem since we want to run animations
   * repeatedly.
   *
   * ---
   *
   * IMPORTANT notice for .animationCssProperties:
   * Make sure you either use the "full" syntax and not the shorthand one,
   * or if you do want to use the shorthand syntax, make sure to also include
   * property animationDuration where you specify duration of the animation,
   * i.e. you can do:
   *
   * {
   *   animation: "some-animation-name ease reverse",
   *   animation-duration: "1000ms",
   * }
   *
   * If you want to know how syntax looks, see:
   * https://developer.mozilla.org/en-US/docs/Web/CSS/animation
   *
   * ---
   *
   * @param {Object<string,string>} animationCssProperties  definition of the animation, preferably NOT in a shorthand synta
   * @param {function}              forceComponentRender    bounded .forceUpdate() method of component in which we render the animation (or, more precisely, its CSS)
   * @param {string}                [name]                  optional animation name, for [DEV] purposes
   */
  constructor ({animationCssProperties, forceComponentRender, name})
  {
    ///////////////////////////////////////
    // ANIMATION DURATION RETRIEVAL
    ///////////////////////////////////////

    if (!animationCssProperties.animationDuration)
    {
      console.error(`No animation duration was given. Animation properties: `, animationCssProperties);
      throw new Error("No animation duration was given.");
    }

    // we automatically detect animation duration from the provided CSS
    let duration = parseFloat (animationCssProperties.animationDuration);

    if (isNaN(duration))
    {
      console.error(`Cannot parse animation duration, got NaN. Animation properties: `, animationCssProperties);
      throw new Error("Invalid animation duration.");
    }

    // duration given in seconds, but we need ms
    if (!animationCssProperties.animationDuration.includes("ms"))
    {
      duration /= 1000;
    }

    ///////////////////////////////////////
    // ANIMATION VARIABLES
    ///////////////////////////////////////

    /**
     * TRUE if the animation is currently playing.
     *
     * @type {boolean}
     * @private
     */
    this._isPlaying = false;

    /**
     * Animation duration in ms. Inferred from .animationCssProperties input
     * argument object.
     *
     * @type {Number}
     * @private
     */
    this._duration = duration;

    /**
     * CSS definition of the animation.
     *
     * @type {Object.<string, string>}
     * @private
     */
    this._animationCssProperties = animationCssProperties;

    /**
     * Bounded .forceUpdate() method of component in which we render the
     * animation (or, more precisely, its CSS).
     *
     * @type {Function}
     * @private
     */
    this._forceComponentRender = forceComponentRender;

    /**
     * [DEV] Animation name.
     *
     * @type {?string}
     * @private
     */
    this._name = name;

    /**
     * Timer for controlling the animation. Used by .setTimeout.
     *
     * @type {?number}
     * @private
     */
    this._animationTimer = null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {boolean}
   */
  isPlaying()
  {
    return this._isPlaying;
  }

  /**
   * Returns the animation's CSS definition if the animation is currently
   * being played, or an empty object if it's not being played.
   *
   * @returns {Object.<string,string>|{}}
   */
  getAnimationCurrentCss()
  {
    if (this.isPlaying())
    {
      return this._animationCssProperties;
    }
    else
    {
      return {};
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Starts the animation.
   *
   * @param {function} onBeforePlayingCallback    function that will be executed if the animation will successfully start to play
   * @param {function} [onAfterPlayingCallback]   function that will be executed after the animation successfully finishes
   */
  playAnimation (onBeforePlayingCallback, onAfterPlayingCallback)
  {
    if (!this.isPlaying())
    {
      if (onBeforePlayingCallback) onBeforePlayingCallback();

      //console.log("started animation ", this._name, this);
      
      this._isPlaying = true;

      // important (the component will need to attach animation's CSS)
      this._forceComponentRender();

      this._animationTimer = setTimeout (() =>
      {
        //console.log("finished animation ", this._name);

        // important to cancel the animation before we force render
        this.cancelAnimation();

        // important (the component will need to remove animation's CSS)
        this._forceComponentRender();

        if (onAfterPlayingCallback)
        {
          onAfterPlayingCallback();
        }
      }, this._duration);
    }
  }

  /**
   * Cancels the animation. If it's running, its handler for .setTimeout is
   * cleared.
   */
  cancelAnimation()
  {
    if (this._animationTimer !== null)
    {
      clearTimeout (this._animationTimer);

      this._animationTimer = null;
    }

    this._isPlaying = false;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {SimpleAnimation};
