import {Color, DataTexture, NearestFilter, RGBAFormat, Texture} from "three";
import {createCanvas2d} from "../utils/Canvas2dUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains definition of palette used for visualization of classification and
 * gradient palettes used for visualization of attributes like height, and
 * exposes a function obtain texture with desired palettes.
 */

////////////////////////////////////////////////////////////////////////////////

/**
 * Defines RGB colors that will be used for visualization of specified
 * classification (number) values. In practice, colors are defined only for
 * a few values, not for all in the 0-255 range, since practically only
 * classification values 0-32 appear.
 *
 * Additionally, each palette contains .defaultColor property which is used
 * when a point has classification number for which is not any color specified
 * in the palette.
 */
export type ClassificationPaletteDefinition =
  {
    [classificationClass: number]: Color,
    defaultColor: Color,
  };

/**
 * Defines how a gradient looks like by listing its stops.
 *
 * A gradient stop is a 2-element array where:
 * [0] = offset where the stop starts (number between 0 to 1)
 * [1] = color of the stop (Color)
 *
 * See the following link for why we have chosen this format:
 * @link https://developer.mozilla.org/en-US/docs/Web/API/CanvasGradient/addColorStop
 */
export type GradientPaletteDefinition = [number,Color][];

/**
 * Collection of color palettes (for classification, for gradient, ...).
 */
type PalettesDefinitions =
  {
    [classificationPaletteName in AllPalettes]: ClassificationPaletteDefinition | GradientPaletteDefinition
  };

////////////////////////////////////////////////////////////////////////////////

export enum ClassificationPalettes
  {
    DEFAULT_CLASSIFICATION_PALETTE = "DEFAULT_CLASSIFICATION_PALETTE",
  }

export enum VisualizationPalettes
{
  RAINBOW_PALETTE = "RAINBOW_PALETTE",
  SPECTRAL_PALETTE = "SPECTRAL_PALETTE",
  PLASMA_PALETTE = "PLASMA_PALETTE",
  YELLOW_GREEN_PALETTE = "YELLOW_GREEN_PALETTE",
  VIRIDIS_PALETTE = "VIRIDIS_PALETTE",
  INFERNO_PALETTE = "INFERNO_PALETTE",
  GRAYSCALE_PALETTE = "GRAYSCALE_PALETTE",
}

export type AllPalettes = ClassificationPalettes | VisualizationPalettes;

////////////////////////////////////////////////////////////////////////////////

/**
 * Collection of color palettes for point cloud materials.
 */
const Palettes: PalettesDefinitions =
  {
    DEFAULT_CLASSIFICATION_PALETTE:
      {
        0: 			new Color(0.5 , 0.5 , 0.5 ),
        1: 			new Color(0.5 , 0.5 , 0.5 ),
        2: 			new Color(0.63, 0.32, 0.18),
        3: 			new Color(0.0 , 1.0 , 0.0 ),
        4: 			new Color(0.0 , 0.8 , 0.0 ),
        5: 			new Color(0.0 , 0.6 , 0.0 ),
        6: 			new Color(1.0 , 0.66, 0.0 ),
        7:			new Color(1.0 , 0.0 , 1.0 ),
        8: 			new Color(1.0 , 0.0 , 0.0 ),
        9: 			new Color(0.0 , 0.0 , 1.0 ),
        12:			new Color(1.0 , 1.0 , 0.0 ),

        defaultColor: new Color(0.3 , 0.6 , 0.6 ),
      },

    RAINBOW_PALETTE:
      [
        [0.0, new Color (0.278, 0, 0.714)],
        [1/6, new Color (0, 0, 1)],
        [2/6, new Color (0, 1, 1)],
        [3/6, new Color (0, 1, 0)],
        [4/6, new Color (1, 1, 0)],
        [5/6, new Color (1, 0.64, 0)],
        [1.0, new Color (1, 0, 0)],
      ],

    // from chroma spectral http://gka.github.io/chroma.js/
    SPECTRAL_PALETTE:
      [
        [0.0, new Color (0.3686, 0.3098, 0.6353)],
        [0.1, new Color (0.1961, 0.5333, 0.7412)],
        [0.2, new Color (0.4000, 0.7608, 0.6471)],
        [0.3, new Color (0.6706, 0.8667, 0.6431)],
        [0.4, new Color (0.9020, 0.9608, 0.5961)],
        [0.5, new Color (1.0000, 1.0000, 0.7490)],
        [0.6, new Color (0.9961, 0.8784, 0.5451)],
        [0.7, new Color (0.9922, 0.6824, 0.3804)],
        [0.8, new Color (0.9569, 0.4275, 0.2627)],
        [0.9, new Color (0.8353, 0.2431, 0.3098)],
        [1.0, new Color (0.6196, 0.0039, 0.2588)],
      ],

    PLASMA_PALETTE:
      [
        [0.0, new Color (0.241, 0.015, 0.610)],
        [0.1, new Color (0.387, 0.001, 0.654)],
        [0.2, new Color (0.524, 0.025, 0.653)],
        [0.3, new Color (0.651, 0.125, 0.596)],
        [0.4, new Color (0.752, 0.227, 0.513)],
        [0.5, new Color (0.837, 0.329, 0.431)],
        [0.6, new Color (0.907, 0.435, 0.353)],
        [0.7, new Color (0.963, 0.554, 0.272)],
        [0.8, new Color (0.992, 0.681, 0.195)],
        [0.9, new Color (0.987, 0.822, 0.144)],
        [1.0, new Color (0.940, 0.975, 0.131)],
      ],

    YELLOW_GREEN_PALETTE:
      [
        [0.0, new Color (0.1647, 0.2824, 0.3451)],
        [0.1, new Color (0.1338, 0.3555, 0.4227)],
        [0.2, new Color (0.0610, 0.4319, 0.4864)],
        [0.3, new Color (0.0000, 0.5099, 0.5319)],
        [0.4, new Color (0.0000, 0.5881, 0.5569)],
        [0.5, new Color (0.1370, 0.6650, 0.5614)],
        [0.6, new Color (0.2906, 0.7395, 0.5477)],
        [0.7, new Color (0.4453, 0.8099, 0.5201)],
        [0.8, new Color (0.6102, 0.8748, 0.4850)],
        [0.9, new Color (0.7883, 0.9323, 0.4514)],
        [1.0, new Color (0.9804, 0.9804, 0.4314)],
      ],

    VIRIDIS_PALETTE:
      [
        [0.0, new Color (0.267, 0.005, 0.329)],
        [0.1, new Color (0.283, 0.141, 0.458)],
        [0.2, new Color (0.254, 0.265, 0.530)],
        [0.3, new Color (0.207, 0.372, 0.553)],
        [0.4, new Color (0.164, 0.471, 0.558)],
        [0.5, new Color (0.128, 0.567, 0.551)],
        [0.6, new Color (0.135, 0.659, 0.518)],
        [0.7, new Color (0.267, 0.749, 0.441)],
        [0.8, new Color (0.478, 0.821, 0.318)],
        [0.9, new Color (0.741, 0.873, 0.150)],
        [1.0, new Color (0.993, 0.906, 0.144)],
      ],

    INFERNO_PALETTE:
      [
        [0.0, new Color (0.077, 0.042, 0.206)],
        [0.1, new Color (0.225, 0.036, 0.388)],
        [0.2, new Color (0.373, 0.074, 0.432)],
        [0.3, new Color (0.522, 0.128, 0.420)],
        [0.4, new Color (0.665, 0.182, 0.370)],
        [0.5, new Color (0.797, 0.255, 0.287)],
        [0.6, new Color (0.902, 0.364, 0.184)],
        [0.7, new Color (0.969, 0.516, 0.063)],
        [0.8, new Color (0.988, 0.683, 0.072)],
        [0.9, new Color (0.961, 0.859, 0.298)],
        [1.0, new Color (0.988, 0.998, 0.645)],
      ],

    GRAYSCALE_PALETTE:
      [
        [0, new Color (0, 0, 0)],
        [1, new Color (1, 1, 1)],
      ],
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Stores all palette textures generated so far.
 */
const generatedPalettesMap = new Map<AllPalettes, Texture>();

/**
 * Used for retrieving visualization color palette texture that can be used in
 * shaders. Uses lazy generation of palette textures.
 *
 * @returns               three.js texture for use in shaders
 */
export function getTextureForPalette (paletteName: AllPalettes)
{
  // the texture for the given palette hasn't yet been generated, generate it
  if (!generatedPalettesMap.has (paletteName))
  {
    const paletteDefinitionUntyped: ClassificationPaletteDefinition | GradientPaletteDefinition = Palettes[paletteName];

    if (!paletteDefinitionUntyped)
    {
      throw new Error("Cannot find palette definition for pallete.");
    }

    // we assume that if the palette definition has .defaultColor property,
    // it's a classification palette
    if (typeof (paletteDefinitionUntyped as ClassificationPaletteDefinition).defaultColor !== "undefined")
    {
      const paletteDefinition = paletteDefinitionUntyped as ClassificationPaletteDefinition;

      const paletteTexture = createClassificationTexture (paletteDefinition);

      generatedPalettesMap.set (paletteName, paletteTexture);
    }
    else
    {
      const paletteDefinition = paletteDefinitionUntyped as GradientPaletteDefinition;

      const paletteTexture = createGradientTexture (paletteDefinition);

      generatedPalettesMap.set (paletteName, paletteTexture);
    }
  }

  return generatedPalettesMap.get (paletteName);
}

////////////////////////////////////////////////////////////////////////////////
// PALETTES GENERATION
////////////////////////////////////////////////////////////////////////////////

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
 * @param   classificationPalette   1:1 mapping between classification values and colors
 * @returns                         texture "painted" using the provided palette
 */
function createClassificationTexture (classificationPalette: ClassificationPaletteDefinition)
{
  const width = 256;

  // (remember, the texture has only 1 row, i.e. height = 1)

  // RGBA, so 4 channels for each pixel
  const data = new Uint8Array (4 * width);

  for (let x = 0; x < width; x++)
  {
    const pixelAddress = x * 4;

    let color: Color;

    // if the lookup table contains a record for
    // the current classification (x), assign it
    // (we can get values between 0 to 255)
    if (classificationPalette[x])
    {
      color = classificationPalette[x];
    }
    // No record for current classification (x), that's unfortunate, we
    // will modulo the current classification by 32 and hope there's a
    // record for the resulting number. We could have assigned default color,
    // but this is better: if there are classification classes > 32, then
    // if we would always assigned default color, they would be indistinguishable.
    // Doing it like this, they became distinguishable, although several classes
    // may use same color, which isn't very good, but better than if some classes
    // had the same default color.
    // (the 32 is used probably because even the more advanced LAS/LAZ formats
    // define some classifications only up to 32, classification classes > 32
    // are used-defined ones and we don't support that and thus don't care, yet)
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

    // don't forget to convert to range 0-255
    data[pixelAddress + 0] = 255 * color.r;
    data[pixelAddress + 1] = 255 * color.g;
    data[pixelAddress + 2] = 255 * color.b;
    data[pixelAddress + 3] = 255; // (won't be used)
  }

  const texture = new DataTexture (data, width, 1, RGBAFormat);
  texture.magFilter = NearestFilter;
  texture.needsUpdate = true;

  return texture;
}

/**
 * Generates a look-up texture for gradient values. Used for generating
 * visualization palettes.
 *
 * @param   gradientPalette   definition of the gradient (color stops and their offsets)
 * @returns                   texture with the gradient painted using the provided palette
 */
function createGradientTexture (gradientPalette: GradientPaletteDefinition)
{
  // Note: The texture is created differently than for classification,
  // because in classification texture, we specified 1:1 mapping between
  // value and color.
  // However, in gradient texture, there's no such mapping. Moreover,
  // 2D Canvas offers method for easy generation of a gradient, so we use
  // that and paint the gradient on the invisible 2D canvas and then take
  // that canvas and create a three.js texture from it.

  const size = 64;

  const ctx = createCanvas2d (size, size);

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

  const texture = new Texture (ctx.canvas);
  texture.needsUpdate = true;

  return texture;
}

////////////////////////////////////////////////////////////////////////////////
