import {
  Box2,
  Vector2,
} from "three";
import {
  changeRenderWindowHeight,
  changeRenderWindowWidth
} from "../../../store/actions";

import {
  displayMinNodePixelSizeSelector,
  displayResolutionCoeffSelector
} from "../../../store/selectors";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {Store} from "redux";
import {MasterRenderer} from "./MasterRenderer";
import {SVector2} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class which takes care of changing browser window dimensions and performing
 * necessary updates (e.g. regarding WebGL renderer).
 *
 * IMPORTANT: The class instance needs to be initialized after instantiation
 * by calling .initApplicationWindow() !!!
 *
 * @see ApplicationWindow#initApplicationWindow
 */
class ApplicationWindow
{
  //////////////////////////////////////
  // APP REFERENCES
  //////////////////////////////////////

  private readonly _store: Store;
  private readonly _storeWatcher: StoreWatcher;

  //////////////////////////////////////
  // APP WINDOW VARIABLES
  //////////////////////////////////////

  /**
   * Dimensions of WebGL rendering window.
   */
  private _renderWindowSize = new Vector2 ();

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
   * @link https://developer.mozilla.org/en-US/docs/Web/API/Element/clientWidth
   * @link https://developer.mozilla.org/en-US/docs/Web/API/Element/clientHeight
   */
  private _displayWindowSize = new Vector2 ();

  /**
   * Size of the diagonal of the window that displays WebGL rendering window.
   * Used e.g. in navigation classes for implementation of touch control.
   */
  private _displayWindowSizeDiagonal = 0;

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
   * @link https://developer.mozilla.org/en-US/docs/Web/API/Element/getBoundingClientRect
   */
  private _displayWindowBounds =
  {
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  };

  /**
   * Box representing display window. Similar to ._displayWindowBounds, but
   * used in more mathematical-like computations.
   */
  private _displayWindowBox = new Box2();

  /**
   * The position of the canvas element on the page. Since it doesn't
   * necessarily need to be at the top-left corner, we need to know its
   * position to be able to do correct computations regarding transforming
   * of mouse coordinates for picking.
   */
  private _displayWindowPosition = new Vector2();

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
   */
  private _displayToRenderCoeff = new Vector2();

  /**
   * Number of pixels within the rendering window
   * (renderWindowWidth * renderWindowHeight * 4 color channels)
   */
  private _renderWindowPixelCountRGBA = 0;

  /**
   * Functions executed when the window dimensions are
   * changed via ._setWindowSize(). Callbacks are registered
   * using .addResizeCallback() or .updateObjectAfterResize().
   *
   * Note that ._mainResizeCallback() is performed before callbacks starts to
   * execute.
   *
   * @see ApplicationWindow#_setWindowSize
   * @see ApplicationWindow#addResizeCallback
   * @see ApplicationWindow#updateObjectAfterResize
   * @see ApplicationWindow#_mainResizeCallback
   */
  private _windowResizeCallbacks: Function[] = [];
  // callbacks will be registered using .addResizeCallback(),
  // or with .updateObjectAfterResize()

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({store}: {store: Store})
  {
    //////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////

    this._store = store;
    this._storeWatcher = new StoreWatcher (store);

    // [DEV]
    ApplicationWindow._instance = this;

    ///////////////////////////////////////////////////
    // REGISTER RESIZE CALLBACK ON BROWSER WINDOW
    ///////////////////////////////////////////////////

    // (see optimizedWindowResizeEventInit at the bottom of the file)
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

    this._storeWatcher.watchChange(
      {
        selector: displayResolutionCoeffSelector,
        changeCallback: (value: SVector2) =>
        {
          this._displayToRenderCoeff.fromArray (value);

          this._mainResizeCallback ();
        },
        fireOnInit: true,
        propertyName: "displayResolutionCoeff",
      });
  }

  //////////////////////////////////////////////////////////////////////////////
  // INITIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  initApplicationWindow (masterRenderer: MasterRenderer)
  {
    // add the callback as the first one
    this._windowResizeCallbacks.unshift(() =>
      {
        this._computeRenderWindowPixelCount ();

        // WebGL rendering area resize (rendering window)
        masterRenderer.resizeRenderer (
          this._renderWindowSize.width,
          this._renderWindowSize.height
        );

        const rendererDomElement = masterRenderer.getRendererThree().domElement;

        // Canvas element resize (display window)
        // rendererDomElement.style.width = `${this._displayWindowSize.x}px`;
        // rendererDomElement.style.height = `${this._displayWindowSize.y}px`;

        // update position of display window (top-left corner of the canvas)
        this._displayWindowPosition.set (
          rendererDomElement.getBoundingClientRect ().left,
          rendererDomElement.getBoundingClientRect ().top,
        );
      },
    );

    this._mainResizeCallback();
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  get renderWindowWidth()
  {
    return this._renderWindowSize.width;
  }

  get renderWindowHeight()
  {
    return this._renderWindowSize.height;
  }

  get displayWindowWidth()
  {
    return this._displayWindowSize.width;
  }

  get displayWindowHeight()
  {
    return this._displayWindowSize.height;
  }

  get renderWindowAspect()
  {
    return (this.renderWindowWidth / this.renderWindowHeight);
  }

  getDisplayWindowBounds()
  {
    return this._displayWindowBounds;
  }

  getDisplayWindowSizeDiagonal()
  {
    return this._displayWindowSizeDiagonal;
  }

  getDisplayWindowSize()
  {
    return this._displayWindowSize;
  }

  getRenderWindowSize()
  {
    return this._renderWindowSize;
  }

  getRenderWindowPixelCountRGBA()
  {
    return this._renderWindowPixelCountRGBA;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // RESIZE CALLBACKS
  //////////////////////////////////////////////////////////////////////////////

  private _mainResizeCallback ()
  {
    /////////////////////////////////
    // RESIZING
    /////////////////////////////////

    const [newWidth, newHeight] = this._detectWindowDimensionsWithoutScrollbars();

    // changes window size and also fires registered on-resize callbacks
    this._setWindowSize (newWidth, newHeight);
  }

  /**
   * Adds a callback to the list of callbacks which are executed when the
   * browser window is resized.
   *
   * @param callback    e.g. function which updates uniforms in shader with new resolution etc.
   */
  addResizeCallback (callback: Function)
  {
    this._windowResizeCallbacks.push (callback);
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
   * @param   objectResizeCallback    function used for changing dimensions of the object, it receives dimensions of this window
   */
  updateObjectAfterResize (objectResizeCallback: (newRenderWindowWidth, newRenderWindowHeight) => void)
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
   * Well, to be more precise, it updates information about display window
   * dimensions - we cannot set the display window dimension ourselves; only
   * user can do that by resizing the browser.
   *
   * @param displayWindowWidth    new width of the display window (in px)
   * @param displayWindowHeight   new height of the display window (in px)
   */
  private _setWindowSize (displayWindowWidth: number, displayWindowHeight: number)
  {
    this._setDisplayWindowSize (displayWindowWidth, displayWindowHeight);

    // don't forget rounding to ensure integer dimensions
    this._setRenderWindowSize (
      Math.round (displayWindowWidth * this._displayToRenderCoeff.x),
      Math.round (displayWindowHeight * this._displayToRenderCoeff.y),
    );

    // execute all registered callbacks
    this._windowResizeCallbacks.forEach (resizeCallback => resizeCallback());
  }

  /**
   * Changes dimensions of the rendering window.
   *
   * @param   renderWindowWidth   new width of the rendering window
   * @param   renderWindowHeight  new height of the rendering window
   */
  private _setRenderWindowSize (renderWindowWidth: number, renderWindowHeight: number)
  {
    this._renderWindowSize = this._renderWindowSize.set (renderWindowWidth, renderWindowHeight);

    // update in store
    this._store.dispatch (changeRenderWindowWidth(renderWindowWidth));
    this._store.dispatch (changeRenderWindowHeight(renderWindowHeight));
  }

  /**
   * Changes dimensions of the display window.
   *
   * @param   displayWindowWidth    new width of the display window (in px)
   * @param   displayWindowHeight   new height of the display window (in px)
   */
  private _setDisplayWindowSize (displayWindowWidth: number, displayWindowHeight: number)
  {
    this._displayWindowSize = this._displayWindowSize.set (displayWindowWidth, displayWindowHeight);

    // also compute the new size of the diagonal
    this._displayWindowSizeDiagonal = this._displayWindowSize.length();

    // ... and client bounding rectangle
    this._displayWindowBounds.left = this._displayWindowPosition.x;
    this._displayWindowBounds.top = this._displayWindowPosition.y;
    this._displayWindowBounds.right = this._displayWindowBounds.left + this._displayWindowSize.width;
    this._displayWindowBounds.bottom = this._displayWindowBounds.top + this._displayWindowSize.height;

    // min = top-left corner, max = bottom-right corner
    this._displayWindowBox.set (
      new Vector2 (this._displayWindowBounds.left, this._displayWindowBounds.top),
      new Vector2 (this._displayWindowBounds.right, this._displayWindowBounds.bottom),
    );
  }

  /**
   * Computes total number of pixels in the rendering window (assuming each
   * pixel has R, G, B, A info).
   */
  private _computeRenderWindowPixelCount()
  {
    this._renderWindowPixelCountRGBA = 4 * this._renderWindowSize.width * this._renderWindowSize.height;
  }

  //////////////////////////////////////////////////////////////////////////////
  // WINDOW DIMENSIONS DETECTION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Finds out size of the browser window without scrollbars included.
   *
   * @returns 2-element number tuple (vector-like) where [0] = width, [1] = height
   */
  private _detectWindowDimensionsWithoutScrollbars (): SVector2
  {
    // TODO not sure whether grabbing innerWidth and innerHeight is sufficient
    const dimensions: SVector2 = [window.innerWidth, window.innerHeight];

    return dimensions;
  }

  //////////////////////////////////////////////////////////////////////////////
  // COORDINATE TRANSFORMATION BETWEEN RENDER AND DISPLAY WINDOW
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Transforms window coordinates (usually it's mouse coordinates obtained from
   * native browser event - something like event.clientX, event.clientY) to
   * the coordinates valid in WebGL render window. Takes into the account
   * the fact that (browser, i.e. display) window may be bigger than render
   * window and that it may not necessarily be placed at top-left
   * corner (i.e. at [0,0]).
   *
   * @param   browserX  X coordinate (standard browser window coordinate system)
   * @param   browserY  Y coordinate (standard browser window coordinate system)
   * @returns           coordinates in render window (WebGL coordinate system)
   */
  transformCoordinatesFromDisplayToRenderWindow (browserX: number, browserY: number): SVector2
  {
    // translate to origin and then multiply by coefficient to get
    // coordinate in render window
    const renderX = (browserX - this._displayWindowPosition.x) * this._displayToRenderCoeff.x;

    // translate to origin, "flip" the value (remember that WebGL coordinate
    // system starts at the bottom-left, so we have to "flip" y value),
    // the multiply by coefficient
    const renderY = (this.displayWindowHeight - (browserY - this._displayWindowPosition.y)) * this._displayToRenderCoeff.y;

    // ensure that the coordinates are integer values
    return [Math.round (renderX), Math.round(renderY)]; // WebGL coordinate system
  }

  /**
   * Inverse method to .transformCoordinatesFromDisplayToRenderWindow() which
   * transforms coordinates from render window (WebGL coordinate system) to
   * display window (standard browser window coordinate system).
   *
   * @see ApplicationWindow#transformCoordinatesFromDisplayToRenderWindow
   *
   * @param   renderX   X coordinate (WebGL coordinate system)
   * @param   renderY   Y coordinate (WebGL coordinate system)
   * @returns           coordinates in display window (standard browser window coordinate system)
   */
  transformCoordinatesFromRenderToDisplayWindow (renderX: number, renderY: number): SVector2
  {
    // the equations are just reversed equations from .transformCoordinatesFromDisplayToRenderWindow()

    const browserX = (renderX / this._displayToRenderCoeff.x) + this._displayWindowPosition.x;
    const browserY = this._displayWindowPosition.y + this.displayWindowHeight - (renderY / this._displayToRenderCoeff.y);

    return [Math.round (browserX), Math.round(browserY)]; // browser coordinate system
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  static _instance: ApplicationWindow;
}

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
  // @ts-ignore third argument for throttle is optional
  throttle ("resize", "optimizedResize");
}) ();

////////////////////////////////////////////////////////////////////////////////

export {ApplicationWindow};
