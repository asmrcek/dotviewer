
/**
 * Creates a context for 2D canvas.
 */
export function createCanvas2d (width = 0, height = 0)
{
  const canvasElement = document.createElement ("canvas");
  const ctx = canvasElement.getContext ("2d");

  canvasElement.width = width;
  canvasElement.height = height;

  return ctx;
}

/**
 * Draws a rounded rectangle.
 *
 * @param ctx         canvas 2D context
 * @param x           rectangle origin
 * @param y           rectangle origin
 * @param width       rectangle width
 * @param height      rectangle height
 * @param roundness   rectangle roundness (i.e. like CSS border-radius property)
 */
export function drawRoundRectangle (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, roundness: number)
{
  if (!ctx)
  {
    throw new Error("No canvas 2D context given.");
  }

  ctx.beginPath ();

  ctx.moveTo (x + roundness, y);
  ctx.lineTo (x + width - roundness, y);
  ctx.quadraticCurveTo (x + width, y, x + width, y + roundness);
  ctx.lineTo (x + width, y + height - roundness);
  ctx.quadraticCurveTo (x + width, y + height, x + width - roundness, y + height);
  ctx.lineTo (x + roundness, y + height);
  ctx.quadraticCurveTo (x, y + height, x, y + height - roundness);
  ctx.lineTo (x, y + roundness);
  ctx.quadraticCurveTo (x, y, x + roundness, y);
  ctx.closePath ();

  ctx.fill ();
  ctx.stroke ();
}
