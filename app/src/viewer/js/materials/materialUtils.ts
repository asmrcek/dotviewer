import {Color, DataTexture, NearestFilter, RGBFormat} from "three";

////////////////////////////////////////////////////////////////////////////////
// CONSTANTS
////////////////////////////////////////////////////////////////////////////////

/**
 * Dummy value passed to three.js Uniform constructor. A Uniform with this will
 * have its value initialized later (usually via some watch callback).
 */
export const NO_UNIFORM_VALUE = 0;
/**
 * Dummy value for uniforms that are Matrix4. Uniforms initialized using this
 * value will be initialized later (i.e. via some watch callback). If we would
 * pass NO_UNIFORM_VALUE or NO_UNIFORM_VALUE_NUMBER, i.e. 0 or null instead of
 * the 16-element zero array, the uniform would be initialized wrongly, since
 * three.js probably autodetects type based on the input parameter.
 *
 * @see NO_UNIFORM_VALUE
 * @see NO_UNIFORM_VALUE_NUMBER
 */
export const NO_UNIFORM_VALUE_MATRIX4 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

////////////////////////////////////////////////////////////////////////////////
// TEXTURE GENERATION UTILS
////////////////////////////////////////////////////////////////////////////////

/**
 * Create a new texture whose pixels are initialized to the given color.
 * Intended use is not for rendering, but rather for a data storage.
 *
 * Used for storing visible nodes from the point cloud.
 *
 * @param   width   width of the texture
 * @param   height  height of the texture
 * @param   color   initial color of the all pixels in the texture
 */
export function generateDataTextureForVisibleNodes (width: number, height: number, color: Color)
{
  const size = width * height;
  const data = new Uint8Array (3 * width * height);

  const r = Math.floor (color.r * 255);
  const g = Math.floor (color.g * 255);
  const b = Math.floor (color.b * 255);

  for (let i = 0; i < size; i++)
  {
    data[i * 3 + 0] = r;
    data[i * 3 + 1] = g;
    data[i * 3 + 2] = b;
  }

  const texture = new DataTexture (data, width, height, RGBFormat);

  // nearest filters should have been set by default, but just to be sure
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;

  texture.needsUpdate = true;

  return texture;
}

