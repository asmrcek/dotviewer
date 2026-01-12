import {
  Box2,
  Vector2,
} from "three";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {StoreObservation} from "../store/StoreObservation";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class which takes care of changing browser window dimensions and performing
 * necessary updates (e.g. regarding WebGL renderer).
 *
 * IMPORTANT: The class instance needs to be initialized after instantiation
 * by calling .initApplicationWindow() !!!
 */
class ApplicationWindow
{
  /**
   *
   * @param {SettingsStore} store
   */
  constructor ({store})
  {
    //////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////

    ApplicationWindow._instance = this;

    //////////////////////////////////////
    // APP WINDOW VARIABLES
    //////////////////////////////////////

    /**
     * Dimensions of WebGL rendering window.
     *
     * @type {Vector2}
     */
    this.renderWindowSize = new Vector2 ();

    /**
     * Dimensions of window that displays WebGL rendering window. The difference
     * is that this window may be e.g. 2x bigger than WebGL rendering
     * window - in that case, the pixels from rendering window are upscaled by
     * the browser. The usage for this is simple - we can render in the half
     * of the resolution (to save resources), but display in full resolution;
     * the resulting image would be a little blurry though.
     *
     * This doesn't necessarily need to match dimension of the whole browser
     * window, although it currently does, since we stretch the canvas element
     * to full browser width and height.
     *
     * Note:
     * Corresponds to the .clientWidth and .clientHeight DOM properties of
     * the element where WebGL is rendered.
     *
     * @type {Vector2}
     */
    this.displayWindowSize = new Vector2 ();

    /**
     * Size of the diagonal of the window that displays WebGL rendering window.
     * Used e.g. in navigation classes for implementation of touch control.
     *
     * @type {number}
     */
    this.displayWindowSizeDiagonal = 0;

    /**
     * Similar to the object that would be returned if we would call:
     *
     * rendererDomElement.getBoundingClientRect()
     *
     * IMPORTANT !!!
     * Contains only .left, .right, .top and .bottom fields (.height, .width
     * and others are not included, unlike in the native implementation of the
     * .getBoundingClientRect() )
     *
     * @type {{left: number, right: number, top: number, bottom: number}}
     */
    this.displayWindowBounds =
      {
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      };

    /**
     * Box representing display window. Similar to .displayWindowBounds, but
     * used in more mathematical-like computations.
     *
     * @type {Box2}
     */
    this.displayWindowBox = new Box2();

    /**
     * The position of the canvas element on the page. Since it doesn't
     * necessarily need to be at the top-left corner, we need to know its
     * position to be able to do correct computations regarding transforming
     * of mouse coordinates for picking.
     *
     * @type {Vector2}
     */
    this.displayWindowPosition = new Vector2();

    /**
     * Desired ratio (coefficient) between displayed window and rendering window.
     * Used for computing dimensions of the rendering window from dimensions of
     * the display window. For example, if we want ratio of 0.5 and our display
     * window is 1000x500, then rendering window would be 500x250.
     * It's actually a 2D vector, but both its fields are, in practice, always
     * the same, e.g. (0.5, 0.5). However, if we want to, from some reason,
     * reduce number of pixels only in one axis, we can change it to something
     * like (0.5, 1.0). The image will be distorted then and I'm not sure if
     * it's something one would ever want to do, but you'll never know :)
     *
     * Value of 1.0 = the image will be displayed normally
     * Values < 1.0 = the image will be displayed with reduced quality (since
     * rendering window area is smaller than area where we display, browser
     * upscales the rendered image to fit the display area). Recommended to use
     * if you're willing to sacrifice quality for speed (when set to 0.5, the
     * application has to render 4x less pixes).
     * Values > 1.0 = image will be displayed with "improved" quality, it's
     * actually like doing SSAA (Super Sampling Anti Aliasing). I don't
     * recommend ever using this, since it dramatically decreases performance
     * (when set to 2, the application has to render 4x more pixels!)
     *
     * You should not change it directly, - resize callback won't be
     * fired that way, and the change won't come into the effect.
     *
     * @type {Vector2}
     * @subscriber
     */
    this.displayToRenderCoeff = null;

    /**
     * Number of pixels within the rendering window
     * (renderWindowWidth * renderWindowHeight * 4 color channels)
     *
     * @type {number}
     */
    this.renderWindowPixelCountRGBA = 0;

    /**
     * Functions executed when the window dimensions are
     * changed via .setWindowSize().
     *
     * @type {function[]}
     */
    this.windowResizeCallbacks = [];
    // callbacks will be registered using .addResizeCallback(),
    // or with .updateObjectAfterResize()

    ///////////////////////////////////////////////////
    // REGISTER RESIZE CALLBACK ON BROWSER WINDOW
    ///////////////////////////////////////////////////

    window.addEventListener ("optimizedResize", () =>
    {
      // the size of the window which is used for displaying graphic content
      // has changed
      // (we delay it a little - this should fix bug that the resize event
      // is fired before the window changed when it is maximized)
      // UPDATE: Seems like it's working now without the delay?
      //setTimeout (this._mainResizeCallback.bind (this), 150);

      this._mainResizeCallback();
    });

    /////////////////////////////////////////////////////////////////
    // DISPLAY SETTINGS LINKING
    /////////////////////////////////////////////////////////////////

    StoreObservation.subscribeProperties (this,
      {
        __renderWindowWidth:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.renderWindowWidth,
            observedView: ValueVariantTypes.NORMAL,

            /*changeCallback (value, allValues)
            {
              this._mainResizeCallback ();
            }*/
          },

        __renderWindowHeight:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.renderWindowHeight,
            observedView: ValueVariantTypes.NORMAL,

            /*changeCallback (value, allValues)
            {
              this._mainResizeCallback ();
            }*/
          },

        displayToRenderCoeff:
          {
            observedPropertyDefinition: store.getObservableStore ().displaySettings.displayResolutionCoeff,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback (value, allValues)
            {
              this._mainResizeCallback ();
            }
          },
      }
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // INITIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   *
   * @param {MasterRenderer}  masterRenderer
   */
  initApplicationWindow (masterRenderer)
  {
    // add the callback as the first one
    this.windowResizeCallbacks.unshift(() =>
      {
        this._computeRenderWindowPixelCount ();

        // WebGL rendering area resize (rendering window)
        masterRenderer.resizeRenderer (this.renderWindowSize.x, this.renderWindowSize.y);

        const rendererDomElement = masterRenderer.getRendererThree().domElement;

        // Canvas element resize (display window)
        // rendererDomElement.style.width = `${this.displayWindowSize.x}px`;
        // rendererDomElement.style.height = `${this.displayWindowSize.y}px`;

        // update position of display window (top-left corner of the canvas)
        this.displayWindowPosition.set (
          rendererDomElement.getBoundingClientRect ().left,
          rendererDomElement.getBoundingClientRect ().top,
        );
      },
    );

    this._mainResizeCallback();
  }

  //////////////////////////////////////////////////////////////////////////////
  // GETTERS
  //////////////////////////////////////////////////////////////////////////////

  get renderWindowWidth()
  {
    return this.renderWindowSize.x;
  }

  get renderWindowHeight()
  {
    return this.renderWindowSize.y;
  }

  get displayWindowWidth()
  {
    return this.displayWindowSize.x;
  }

  get displayWindowHeight()
  {
    return this.displayWindowSize.y;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RESIZE CALLBACKS
  //////////////////////////////////////////////////////////////////////////////

  _mainResizeCallback ()
  {
    /////////////////////////////////
    // RESIZING
    /////////////////////////////////

    const [newWidth, newHeight] = this._detectWindowDimensionsWithoutScrollbars();

    // changes window size and also fires registered on-resize callbacks
    this.setWindowSize (newWidth, newHeight);
  }

  /**
   * Adds a callback to the list of callbacks which are executed when the
   * browser window is resized.
   *
   * @param {function}  callback    e.g. function which updates uniforms in shader with new resolution etc.
   */
  addResizeCallback (callback)
  {
    this.windowResizeCallbacks.push (callback);
  }

  /**
   * Makes sure that the object is resized as well after the window is resized.
   * The argument is a callback which is used for changing the object
   * size - it receives current window dimensions in this function and is
   * called.
   *
   * I'm sure it is clear, but each objectResizeCallback registered by
   * this function is called after the window is resized.
   *
   * All created WebGLRenderTargets and this stuff shall use this.
   *
   * @param   {function}  objectResizeCallback    function used for changing dimensions of the object, it receives dimensions of this window
   */
  updateObjectAfterResize (objectResizeCallback)
  {
    this.addResizeCallback (() =>
    {
      objectResizeCallback (this.renderWindowWidth, this.renderWindowHeight);
    });
  };

  //////////////////////////////////////////////////////////////////////////////
  // CHANGING WINDOW SIZE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Changes dimensions of the display window and performs necessary updates.
   *
   * @param {number}  displayWindowWidth    new width of the display window
   * @param {number}  displayWindowHeight   new height of the display window
   */
  setWindowSize (displayWindowWidth, displayWindowHeight)
  {
    this._setDisplayWindowSize (displayWindowWidth, displayWindowHeight);

    // don't forget rounding to ensure integer dimensions
    this._setRenderWindowSize (
      Math.round (displayWindowWidth * this.displayToRenderCoeff.x),
      Math.round (displayWindowHeight * this.displayToRenderCoeff.y),
    );

    // execute all registered callbacks
    this.windowResizeCallbacks.forEach (resizeCallback => resizeCallback());
  }

  /**
   * Changes dimensions of the rendering window.
   *
   * @param   {number}  renderWindowWidth   new width of the rendering window
   * @param   {number}  renderWindowHeight  new height of the rendering window
   * @private
   */
  _setRenderWindowSize (renderWindowWidth, renderWindowHeight)
  {
    this.renderWindowSize = this.renderWindowSize.set (renderWindowWidth, renderWindowHeight);

    this.__renderWindowWidth = renderWindowWidth;
    this.__renderWindowHeight = renderWindowHeight;
  }

  /**
   * Changes dimensions of the display window.
   *
   * @param   {number}  displayWindowWidth    new width of the display window
   * @param   {number}  displayWindowHeight   new height of the display window
   * @private
   */
  _setDisplayWindowSize (displayWindowWidth, displayWindowHeight)
  {
    this.displayWindowSize = this.displayWindowSize.set (displayWindowWidth, displayWindowHeight);

    // also compute the new size of the diagonal
    this.displayWindowSizeDiagonal = this.displayWindowSize.length();

    // ... and client bounding rectangle
    this.displayWindowBounds.left = this.displayWindowPosition.x;
    this.displayWindowBounds.top = this.displayWindowPosition.y;
    this.displayWindowBounds.right = this.displayWindowBounds.left + this.displayWindowSize.width;
    this.displayWindowBounds.bottom = this.displayWindowBounds.top + this.displayWindowSize.height;

    // TODO freeze the .displayWindowBounds object?

    // min = top-left corner, max = bottom-right corner
    this.displayWindowBox.set (
      new Vector2 (this.displayWindowBounds.left, this.displayWindowBounds.top),
      new Vector2 (this.displayWindowBounds.right, this.displayWindowBounds.bottom),
    );
  }

  /**
   * Computes total number of pixels in the rendering window (assuming each
   * pixel has R, G, B, A info).
   *
   * @private
   */
  _computeRenderWindowPixelCount()
  {
    this.renderWindowPixelCountRGBA = this.renderWindowSize.x * this.renderWindowSize.y * 4;
  }

  //////////////////////////////////////////////////////////////////////////////
  // WINDOW DIMENSIONS DETECTION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Finds out size of the browser window without scrollbars included.
   *
   * @returns {[number, number]}    [0] = width, [1] = height
   * @private
   */
  _detectWindowDimensionsWithoutScrollbars()
{
  // TODO currently commented out, since it gives height 0 at the startup
  //      it would be necessary to rework window initialization, but for now,
  //      we will use quick fix with innerWidth and Height
  //var $body = $("body");
  //
  //// force hide scrollbars
  //var originalOverflowAttr = $body.css("overflow");
  //$body.css("overflow", "hidden");
  //
  //var dimensions = [$(window).width(), $(window).height()];
  //
  //$body.css("overflow", originalOverflowAttr);

  const dimensions = [window.innerWidth, window.innerHeight];

  return dimensions;
}

  //////////////////////////////////////////////////////////////////////////////
  // COORDINATE TRANSFORMATION BETWEEN RENDER AND DISPLAY WINDOW
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Transforms window mouse coordinates (obtained by something like
   * event.clientX, event.clientY) to the coordinates valid in WebGL render
   * window. Takes into the account the fact that (browser, i.e. display) window
   * may be bigger than render window and that it may not necessarily be placed
   * at top-left corner (i.e. at [0,0]).
   *
   * @param   {number}          browserX  X mouse coordinate (standard browser window coordinate system)
   * @param   {number}          browserY  Y mouse coordinate (standard browser window coordinate system)
   * @returns {[number,number]}           mouse coordinates in render window (WebGL coordinate system)
   */
  transformCoordinatesFromDisplayToRenderWindow (browserX, browserY)
  {
    // translate to origin and then multiply by coefficient to get
    // coordinate in render window
    const renderX = (browserX - this.displayWindowPosition.x) * this.displayToRenderCoeff.x;

    // translate to origin, "flip" the value (remember that WebGL coordinate
    // system starts at the bottom-left, so we have to "flip" y value),
    // the multiply by coefficient
    const renderY = (this.displayWindowHeight - (browserY - this.displayWindowPosition.y)) * this.displayToRenderCoeff.y;

    // ensure that the coordinates are integer values
    return [Math.round (renderX), Math.round(renderY)]; // WebGL coordinate system
  }

  // TODO doc, the equations are just reversed equations from .transformCoordinatesFromDisplayToRenderWindow
  transformCoordinatesFromRenderToDisplayWindow (renderX, renderY)
  {
    const browserX = (renderX / this.displayToRenderCoeff.x) + this.displayWindowPosition.x;

    const browserY = this.displayWindowPosition.y + this.displayWindowHeight - (renderY / this.displayToRenderCoeff.y);

    return [Math.round (browserX), Math.round(browserY)]; // browser coordinate system
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 *
 * @type {ApplicationWindow}
 * @private
 */
ApplicationWindow._instance = null;

////////////////////////////////////////////////////////////////////////////////
// OPTIMIZED WINDOW RESIZE
////////////////////////////////////////////////////////////////////////////////

// (https://developer.mozilla.org/en-US/docs/Web/Events/resize)
;(function optimizedWindowResizeEventInit()
{
  const throttle = function (type, name, obj)
  {
    // use self rather than window (better for web workers)
    var obj = obj || self;
    let running = false;
    const func = function ()
    {
      if (running)
      {
        return;
      }
      running = true;
      requestAnimationFrame (function ()
      {
        obj.dispatchEvent (new CustomEvent (name));
        running = false;
      });
    };
    obj.addEventListener (type, func);
  };

  /* init - you can init any event */
  throttle ("resize", "optimizedResize");
}) ();

////////////////////////////////////////////////////////////////////////////////

export {ApplicationWindow};
