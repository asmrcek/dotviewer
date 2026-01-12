"use strict";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around Canvas2D rendering.
 *
 * @namespace
 */
var Canvas2dUtils =
  {
    /**
     * Creates a context for 2D canvas.
     *
     * @param   {number} [width]
     * @param   {number} [height]
     * @returns {CanvasRenderingContext2D}
     */
    createCanvas2d (width, height)
    {
      const canvasElement = document.createElement ("canvas");
      const ctx = canvasElement.getContext ("2d");

      if (typeof width !== "undefined")
      {
        canvasElement.width = width;
      }

      if (typeof height !== "undefined")
      {
        canvasElement.height = height;
      }

      return ctx;
    },

    /**
     * Draws a rounded rectangle.
     *
     * @param {CanvasRenderingContext2D}  ctx canvas 2D context
     * @param {number}                    x   rectangle origin
     * @param {number}                    y   rectangle origin
     * @param {number}                    w   rectangle width
     * @param {number}                    h   rectangle height
     * @param {number}                    r   roundness (i.e. like CSS border-radius property)
     */
    drawRoundRectangle (ctx, x, y, w, h, r)
    {
      if (!ctx)
      {
        throw new Error("No canvas 2D context given.");
      }

      ctx.beginPath ();

      ctx.moveTo (x + r, y);
      ctx.lineTo (x + w - r, y);
      ctx.quadraticCurveTo (x + w, y, x + w, y + r);
      ctx.lineTo (x + w, y + h - r);
      ctx.quadraticCurveTo (x + w, y + h, x + w - r, y + h);
      ctx.lineTo (x + r, y + h);
      ctx.quadraticCurveTo (x, y + h, x, y + h - r);
      ctx.lineTo (x, y + r);
      ctx.quadraticCurveTo (x, y, x + r, y);
      ctx.closePath ();

      ctx.fill ();
      ctx.stroke ();
    },
  };

export {Canvas2dUtils};