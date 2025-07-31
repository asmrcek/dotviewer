
////////////////////////////////////////////////////////////////////////////////

/**
 * Container class for storing simple animations.
 */
class SimpleAnimationManager
{
  constructor (animations)
  {
    /**
     * Dictionary of animations.
     *
     * Keys are animation names, values are their CSS properties definitions
     * in React style (i.e. font-size is written like fontSize and such).
     *
     * @type {Object.<string,Object.<string,string>>}
     */
    this._animations = animations;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {Object.<string, Object.<string, string>>}
   */
  getAnimations ()
  {
    return this._animations;
  }

  /**
   * @returns {boolean}
   */
  isSomeAnimationPlaying ()
  {
    return Object.values (this._animations).some (anim => anim.isPlaying ());
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Used for .componentWillUnmount() to unset setTimeouts.
   */
  cancelAllAnimations ()
  {
    Object.values (this._animations).forEach (anim => anim.cancelAnimation ());
  }
}

////////////////////////////////////////////////////////////////////////////////

export {SimpleAnimationManager};
