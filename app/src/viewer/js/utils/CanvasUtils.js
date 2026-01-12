"use strict";

// TODO DEPR?

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around Canvas WebGL rendering.
 *
 * @namespace
 */
var CanvasGlUtils =
  {
    /**
     * Creates a context for 2D canvas.
     *
     * @returns {HTMLElement}
     */
    createCanvasGlElement ()
    {
      const canvasGlElement = document.createElement ("canvas");

      return canvasGlElement;

      // const ctx = canvasElement.getContext ("2d");
      //
      // const wrapperElement = document
      //   .createElement ("div")
      //   .innerHTML = '<div id="renderingArea"></div>';
      //
      // wrapperElement.appendChild (canvasGlElement);
      //
      // return ctx;
    },
  };

export {CanvasGlUtils};