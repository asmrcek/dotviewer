import * as THREE from "three";
import {Canvas2dUtils} from "./Canvas2dUtils.js";

////////////////////////////////////////////////////////////////////////////////

var TextureUtils =
  {
    /**
     * Create a new texture whose pixels are initialized to the given color.
     * Intended use is not for rendering, but rather for a data storage.
     *
     * Used for storing visible nodes from the point cloud.
     *
     * @param   {number}            width   width of the texture
     * @param   {number}            height  height of the texture
     * @param   {Color}             color   initial color of the all pixels in the texture
     * @returns {DataTexture}
     */
    generateDataTextureForVisibleNodes (width, height, color)
    {
      const size = width * height;
      const data = new Uint8Array (3 * width * height);

      const r = Math.floor (color.r * 255);
      const g = Math.floor (color.g * 255);
      const b = Math.floor (color.b * 255);

      for (let i = 0; i < size; i++)
      {
        data[i * 3] = r;
        data[i * 3 + 1] = g;
        data[i * 3 + 2] = b;
      }

      const texture = new THREE.DataTexture (data, width, height, THREE.RGBFormat);

      // nearest filters should have been set by default, but just to be sure
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;

      texture.needsUpdate = true;

      return texture;
    },

    ////////////////////////////////////////////////////////////////////////////
    // GRADIENT AND CLASSIFICATION TEXTURE GENERATION
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Creates a classification texture (which will be used in shaders for
     * visualizing classification) based on the provided palette, which will be
     * used in the shader for mapping classification value to a (point) color.
     *
     * The classification texture is 256x1, since classification is UINT8 type
     * and thus can have values 0 to 255. Height is 1 because we only need
     * one row.
     *
     * The resulting texture looks something like this:
     *
     * Pixel Index: |0    | 1     | 2   | 3      | ...
     * Stored color:|gray | brown | red | orange | ...
     *
     * @param   {ClassificationPalette} classificationPalette   1:1 mapping between classification values and colors
     * @returns {DataTexture}                                   classification texture "painted" using the provided palette
     */
    createClassificationTexture (classificationPalette)
    {
      const width = 256;

      // (remember, the texture has only 1 row, i.e. height = 1)

      // RGBA, so 4 channels for each pixel
      const data = new Uint8Array (4 * width);

      for (let x = 0; x < width; x++)
      {
        const pixelAddress = x * 4;

        let color;

        // if the lookup table contains a record for
        // the current classification (x), assign it
        // (we can get values between 0 to 255)
        if (classificationPalette[x])
        {
          color = classificationPalette[x];
        }
        // TODO the modulo doesn't make sense... if no color is defined for a classification value, just use the default one, no?
        // no record for current classification (x), that's unfortunate, we
        // will modulo the current classification by 32 and hope there's a
        // record for the resulting number
        else if (classificationPalette[x % 32])
        {
          color = classificationPalette[x % 32];
        }
        // if we had no luck even after modulo, we'll assign a default color
        // from the classification palette
        else
        {
          color = classificationPalette.defaultColor;
        }

        data[pixelAddress + 0] = 255 * color.x;
        data[pixelAddress + 1] = 255 * color.y;
        data[pixelAddress + 2] = 255 * color.z;
        data[pixelAddress + 3] = 255 * color.w;
      }

      const texture = new THREE.DataTexture (data, width, 1, THREE.RGBAFormat);
      texture.magFilter = THREE.NearestFilter;
      texture.needsUpdate = true;

      return texture;
    },

    /**
     * Generates a look-up texture for gradient values (height, intensity, ...).
     *
     * @param   {GradientPalette} gradientPalette   definition of the gradient (color stops and their offsets)
     * @returns {Texture}                           texture with the gradient painted using the provided palette
     */
    createGradientTexture (gradientPalette)
    {
      // Note: The texture is created differently than for classification,
      // because in classification texture, we specified 1:1 mapping between
      // value and color.
      // However, in gradient texture, there's no such mapping. Moreover,
      // 2D Canvas offers method for easy generation of a gradient, so we use
      // that and paint the gradient on the invisible 2D canvas and then take
      // that canvas and create a three.js texture from it.

      const size = 64;

      const ctx = Canvas2dUtils.createCanvas2d (size, size);

      // draw gradient
      ctx.rect (0, 0, size, size);
      const ctxGradient = ctx.createLinearGradient (0, 0, size, size);

      for (let i = 0; i < gradientPalette.length; i++)
      {
        const step = gradientPalette[i];

        ctxGradient.addColorStop (step[0], "#" + step[1].getHexString ());
      }

      ctx.fillStyle = ctxGradient;
      ctx.fill ();

      const texture = new THREE.Texture (ctx.canvas);
      texture.needsUpdate = true;

      return texture;
    },
  };

export {TextureUtils};