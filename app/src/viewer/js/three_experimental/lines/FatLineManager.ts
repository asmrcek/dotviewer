
////////////////////////////////////////////////////////////////////////////////

/**
 * (Singleton) class that manages "fat lines", i.e. instances of THREE.Line2.
 * The problem with these (as of 06/2018, three.js r93) is that they're not
 * part of the three.js core (included only as examples), and thus their support
 * is kind of experimental (see Line2.js) the THREE.Line2 need to have up-to-date information
 * about the current renderer resolution, but this functionality isn't yet
 * implemented in them, so we have to do it manually, which is the purpose
 * of this class: it keeps track of created THREE.Line2 instances and updates
 * resolution info in them if the renderer size changes.
 *
 * When the THREE.Line2 makes it into the three.js core, this class will be
 * no longer necessary.
 */
class FatLineManager
{
  constructor ()
  {
    /**
     * @type {ApplicationWindow}
     * @private
     */
    this._applicationWindow = null;

    /**
     * @type {Map<THREE.Line2, THREE.Line2>}
     * @private
     */
    this._fatLineMap = new Map();
  }

  /**
   * Initializes the manager. Must be called only once, preferably during the
   * application init.
   *
   * @param {ApplicationWindow} applicationWindow
   */
  init ({applicationWindow})
  {
    console.assert (!this._applicationWindow,
      "You already initialized FatLineManager. This is an error, don't initialize it multiple times.");

    this._applicationWindow = applicationWindow;

    // update renderer resolution info in all THREE.Line2 instances
    applicationWindow.updateObjectAfterResize ((newRenderWindowWidth, newRenderWindowHeight) =>
    {
      for (let fatLine of this._fatLineMap.values())
      {
        fatLine.material.resolution.set (newRenderWindowWidth, newRenderWindowHeight);
      }
    });
  }

  /**
   * Returns current resolution of the renderer.
   *
   * @returns {Vector2}
   */
  getCurrentResolution()
  {
    console.assert (Boolean (this._fatLineMap),
      "You forgot to initialize FatLineManager. Please initialize it at the start of the app.");

    return this._applicationWindow.getRenderWindowSize().clone();
  }

  /**
   * Adds a fat line to the map. Called in
   *
   * @param {THREE.Line2} line2
   */
  addFatLine (line2)
  {
    console.assert (Boolean (this._fatLineMap),
      "You forgot to initialize FatLineManager. Please initialize it at the start of the app.");

    if (!line2)
    {
      throw new Error("Cannot add fat line to map - no line passed.");
    }

    this._fatLineMap.set (line2, line2);
  }

  /**
   *
   * @param {THREE.Line2} line2
   */
  removeFatLine (line2)
  {
    this._fatLineMap.delete (line2);
  }
}

////////////////////////////////////////////////////////////////////////////////

const fatLineManager = new FatLineManager();

export {fatLineManager as FatLineManager};
