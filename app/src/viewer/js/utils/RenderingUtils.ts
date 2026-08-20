import {
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  DataTexture, WebGLRenderTarget, Box2, Camera, Frustum, Matrix4,
} from "three";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {createCanvas2d} from "./Canvas2dUtils";
import {MasterCamera} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {NOTHING_PICKED_COLOR_RGBA} from "../app/constants/PickingSettings";
import {SColor} from "../../../types/types";
import {SVector4} from "../../../types/types";
import {FloatType, UnsignedByteType} from "three/src/constants";

////////////////////////////////////////////////////////////////////////////////
// FRUSTUM
////////////////////////////////////////////////////////////////////////////////

/**
 * Computes camera frustum in given object space (object space is determined by
 * the object's world matrix).
 *
 * @param   camera                three.js camera for which we're computing frustum
 * @param   objectMatrixWorld     world matrix of the object space where we want frustum
 * @param   frustumInObjectSpace  frustum object; if omitted, a new will be created
 * @returns                       frustum object in object space
 */
export function computeFrustumInObjectSpace (
  {
    camera,
    objectMatrixWorld,
    frustumInObjectSpace = new Frustum(),
  }:
    {
      camera: Camera,
      objectMatrixWorld: Matrix4,
      frustumInObjectSpace?: Frustum,
    }
)
{
  camera.updateMatrixWorld (true);

  const viewMatrixInv = camera.matrixWorldInverse;
  const worldMatrix = objectMatrixWorld;
  const projectionMatrix = camera.projectionMatrix;

  const frustumMatrix = new Matrix4 ()
    .multiply (projectionMatrix)
    .multiply (viewMatrixInv)
    .multiply (worldMatrix);

  frustumInObjectSpace.setFromMatrix (frustumMatrix);

  return frustumInObjectSpace;
}

////////////////////////////////////////////////////////////////////////////////
// RENDERER FEATURES DETECTION
////////////////////////////////////////////////////////////////////////////////

/**
 * Detects if the browser is displaying WebGL using native GL driver or
 * ANGLE (Almost Native Graphics Layer Engine).
 */
export function isUsedANGLE (renderer: WebGLRenderer)
{
  if (!renderer)
  {
    throw new Error("Cannot detect ANGLE - no WebGL renderer passed.");
  }

  const gl = renderer.getContext();

  if (gl)
  {
    const h = gl.getParameter (gl.ALIASED_LINE_WIDTH_RANGE);

    // we actually test whether the browser is using ANGLE rendering
    const isANGLE = (h && (h.length === 2) && (h[0] === 1) && (h[1] === 1));

    return isANGLE;
  }
  else
  {
    console.error(`Unable to detect whether ANGLE is used because WebGL 
      context couldn't have been retrieved.`);
  }
}

////////////////////////////////////////////////////////////////////////////////
// IMAGE/TEXTURE/RENDER TARGET INSPECTION
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Displays content of the render target. Useful for inspecting e.g.
 * render targets for picking ("Did we manage to draw something, or is it
 * still fucked up?").
 *
 * Note that alpha values are not preserved in the image
 * (see {@link createImageFromRgbaOrFloatData} used internally).
 *
 * @returns buffer ({@link Uint8Array}) containing pixels of the image stored in the render target
 */
export function viewRenderTarget (
  renderTarget: WebGLRenderTarget,
  createImageFromRgbaOrFloatDataOpts?: CreateImageFromRgbaOrFloatDataOpts,
  renderer: WebGLRenderer = MasterRenderer._instance.getRendererThree()
)
{
  if (!renderTarget)
  {
    console.error(`Cannot view render target - none passed.`);

    return;
  }

  // if height or width is 0, it usually means that something is fucked up
  if ((renderTarget.width === 0) || (renderTarget.height === 0))
  {
    console.warn (`Some texture dimension is 0. That's probably not right, 
        just so you know. Dimensions: `, renderTarget.width, renderTarget.height);
  }

  const dataBuffer = (() =>
  {
    // 4 because render target is (regardless of its type) always an image with
    // pixels, and each pixel have 4 channels (RGBA)
    const cntValues = renderTarget.width * renderTarget.height * 4;

    const textureType = renderTarget.texture.type;

    switch (textureType)
    {
      case UnsignedByteType:
      {
        // TODO or Uint8ClampedArray?
        return new Uint8Array (cntValues * 4);
      }

      case FloatType:
      {
        return new Float32Array (cntValues * 4);
      }

      default:
      {
        throw new Error(`Unsupported render target texture type (${textureType}). Only 'UnsignedByteType' (${UnsignedByteType}) and 'FloatType' (${FloatType}) are supported.`);
      }
    }
  })();

  saveRenderTargetDataToBuffer (renderTarget, dataBuffer, renderer);
  createImageFromRgbaOrFloatData (dataBuffer, renderTarget.width, renderTarget.height, createImageFromRgbaOrFloatDataOpts);

  return dataBuffer;
}

/**
 * Displays a Three.js texture-like object as an image.
 *
 * @param threeTexture      some kind of Three.js texture object (e.g. DataTexture)
 */
export function viewTexture (threeTexture: DataTexture | any)
{
  if (!threeTexture)
  {
    throw new Error("Cannot view texture - no texture to view has been passed.");
  }

  if (!threeTexture.image)
  {
    console.error("Texture object: ", threeTexture);
    throw new Error("Cannot view texture - unable to acess the underlying image.");
  }

  if (!threeTexture.image.data)
  {
    const isCanvas = threeTexture.image.constructor && (threeTexture.image.constructor.name === "HTMLCanvasElement");

    // if it's canvas, use .toDataURL() to obtain an image and terminate
    // after opening the image in a new window
    if (isCanvas)
    {
      window.open (threeTexture.image.toDataURL());

      return;
    }
    else
    {
      if (threeTexture.image.src)
      {
        window.open (threeTexture.image.src);

        return;
      }
      else
      {
        console.error("Texture object: ", threeTexture);
        throw new Error("Cannot view texture - unable to find texture data inside the underlying image object. Please inspect the object manually whether the data is even there.");
      }
    }
  }

  if ((typeof threeTexture.image.width === "undefined") || (typeof threeTexture.image.height === "undefined"))
  {
    console.error("Texture object: ", threeTexture);
    throw new Error("Cannot view texture - unable to detect texture dimensions. Please provide them manually.");
  }

  createImageFromRgbaOrFloatData (threeTexture.image.data, threeTexture.image.width, threeTexture.image.height);
}

/**
 * Possible types of images created by {@link createImageFromRgbaOrFloatData}:
 * - `"rgb"`: RGB set to RGB of source data (classic RGB colored image is produced)
 * - `"rrr"`: RGB set to R of source data (so grayscale image is produced)
 * - `"ggg"`: RGB set to G of source data (so grayscale image is produced)
 * - `"bbb"`: RGB set to B of source data (so grayscale image is produced)
 * - `"aaa"`: RGB set to A of source data (so grayscale image is produced)
 */
type CreateImageFromRgbaOrFloatDataImageType = "rgb" | "rrr" | "ggg" | "bbb" | "aaa";

/**
 * Options for {@link createImageFromRgbaOrFloatData}.
 *
 * @property imageTypes               array of image types that will be created; `"rgb"` creates a classic RGB image with RGB values from source (note that alpha is NOT included), `"rrr"` creates a grayscale image where R, G and B values are all set to values of R from the source; for other options see {@link CreateImageFromRgbaOrFloatDataImageType}
 * @property includeImageTypeCaption  if set, each created image will include a caption denoting the image type (useful so we know which type of image we're looking at)
 */
type CreateImageFromRgbaOrFloatDataOpts =
  {
    imageTypes?: CreateImageFromRgbaOrFloatDataImageType[] | "RGB_IMAGE_NO_ALPHA" | "SEPARATE_RGBA_CHANNELS_AS_GRAYSCALE",
    includeImageTypeCaption?: boolean,
  };

/**
 * Creates (and possibly opens) an image from the given
 * RGBA data ({@link Uint8Array}) or float data ({@link Float32Array}).
 * Useful for inspecting contents of buffers which, for example, contain pixels
 * retrieved by {@link https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/readPixels gl.readPixels()}.
 *
 * As default, if you pass no options, RGB image will be created and opened.
 * **Beware that the image will not contain values from the A (alpha) channel of
 * the buffer**. If you need to display also values from A, you can pass `"aaa"`
 * image type into options (will display grayscale image where R, G and B are all
 * set to A values). When you want to display both RGB and A image,
 * pass `["rgb", "aaa"]` – 2 images will be opened.
 *
 * There are also aliases for 2 most common options:
 * - `"RGB_IMAGE_NO_ALPHA"` = default, i.e. single RGB image – `["rgb"]`
 * - `"SEPARATE_RGBA_CHANNELS_AS_GRAYSCALE"` = 4 grayscale RGB images,
 * each visualizing one channel in the data – `["rrr", "ggg", "bbb", "aaa']`
 *
 * All created and displayed images are RGB only, A is always set to `255`.
 * We do that because when `A=0` is written as the alpha of a pixel, then
 * because of how PNG image format (PNG is used for creating the images)
 * is specified/implemented, RGB values of that pixel will ultimately end up
 * as `0` in the final image, i.e. we lose their values (I think it's because of
 * "premultiplied alpha" thing). This is okay for normal images, but for buffers
 * coming from render targets, we often just write to RGB portions and leave A
 * portion on `0`. So, to avoid confusion "why is the image empty?", we
 * explicitly always generate RGB images.
 *
 * Float data is converted from `0-1` range to `0-255`. Beware that often, floats
 * stored in textures (from which we typically obtain buffers passed into this
 * function) are very small, so the image will not look very meaningful. If that's
 * the case, it's up to you to potentially transform the float values
 * (in the buffer) before passing it inside this function so they can display
 * meaningfully.
 *
 * @param rgbaOrFloatData   buffer with either pixel data (for RGBA sources) or float data
 * @param width             width of the image (should be known, usually screen width or something like that)
 * @param height            height of the image (should be known, usually screen height)
 * @param opts              optional options for creating the image (see {@link CreateImageFromRgbaOrFloatDataOpts}); defaults to a single RGB image with RGB from the source (alpha from the source not included!), and the image will be opened in a new window/tab
 */
export function createImageFromRgbaOrFloatData (
  rgbaOrFloatData: Uint8Array | Float32Array,
  width: number,
  height: number,
  opts?: CreateImageFromRgbaOrFloatDataOpts,
)
{
  const {
    imageTypes = "RGB_IMAGE_NO_ALPHA",
    includeImageTypeCaption = true,
  } = opts ?? {};

  if (!width || !height)
  {
    throw new Error ("You need to provide a non-zero width and height.");
  }

  // create <canvas> where we will output pixels from the buffer
  const ctx2d = createCanvas2d (width, height);
  const canvasForImage = ctx2d.canvas;

  const drawImageTypeCaption = (() =>
  {
    if (!includeImageTypeCaption)
    {
      return;
    }

    // setup font properties on canvas

    const FONT_SIZE_PX = 16;

    ctx2d["font"] = `${FONT_SIZE_PX}px sans-serif`;

    // text outline
    ctx2d.lineWidth = 2;
    ctx2d["strokeStyle"] = "rgba(0,0,0,1)";

    // actual color
    ctx2d["fillStyle"] = "rgba(255,255,255,1)";

    ctx2d["letterSpacing"] = "1px";

    return function drawCaption(caption: string)
    {
      const CAPTION_COORDS = [4, 0 + FONT_SIZE_PX] as const;

      ctx2d.strokeText (caption, ...CAPTION_COORDS);
      ctx2d.fillText (caption, ...CAPTION_COORDS);
    }
  })();

  // conversion from IMAGE COORDINATE SYSTEM <-> WEBGL COORDINATE SYSTEM
  function getOtherCoordinateSystemCoord (x: number, y: number, width: number, height: number)
  {
    return (height - 1 - y) * 4 * width + x * 4;
  }

  // retrieves first address (contains Red portion) of the pixel at (x,y),
  // we need width information for that (pixels are stored row-by-row)
  function getCoord (x: number, y: number, width: number)
  {
    return y * 4 * width + x * 4;
  }

  const imageTypesToGenerate: CreateImageFromRgbaOrFloatDataImageType[] = (() =>
  {
    if (Array.isArray(imageTypes))
    {
      return imageTypes;
    }

    switch (imageTypes)
    {
      case "RGB_IMAGE_NO_ALPHA": return ["rgb"];
      case "SEPARATE_RGBA_CHANNELS_AS_GRAYSCALE": return ["rrr", "ggg", "bbb", "aaa"];
    }
  })();

  // alpha in our images will be always set to 255
  const NO_ALPHA = 255;

  const imageDataUrls = imageTypesToGenerate.map(curImageType =>
  {
    // init empty data for pixels on <canvas>
    const outputImageData = ctx2d.createImageData (width, height);

    // copy pixel data from buffer to the pixels on <canvas>, the trick is we
    // need to flip the Y coordinate when writing to the output image, since
    // buffer pixels are in WebGL coordinate system and image output
    // pixels (i.e. <canvas>) works in image coordinate system
    for (let x = 0; x < width; x++)
    {
      for (let y = 0; y < height; y++)
      {
        const firstBufferImageAddress = getCoord (x, y, width);
        const firstOutputImageAddress = getOtherCoordinateSystemCoord (x, y, width, height);

        const R_data = rgbaOrFloatData[firstBufferImageAddress + 0];
        const G_data = rgbaOrFloatData[firstBufferImageAddress + 1];
        const B_data = rgbaOrFloatData[firstBufferImageAddress + 2];
        const A_data = rgbaOrFloatData[firstBufferImageAddress + 3];

        const [R_img, G_img, B_img, A_img] =
          rgbaOrFloatData instanceof Uint8Array
            ? [R_data, G_data, B_data, A_data]
            : [
              Math.round(R_data * 255),
              Math.round(G_data * 255),
              Math.round(B_data * 255),
              Math.round(A_data * 255)
            ];

        switch (curImageType)
        {
          case "rrr":
          {
            outputImageData.data.set([R_img, R_img, R_img, NO_ALPHA], firstOutputImageAddress);
          }
          break;

          case "ggg":
          {
            outputImageData.data.set([G_img, G_img, G_img, NO_ALPHA], firstOutputImageAddress);
          }
            break;

          case "bbb":
          {
            outputImageData.data.set([B_img, B_img, B_img, NO_ALPHA], firstOutputImageAddress);
          }
            break;

          case "aaa":
          {
            outputImageData.data.set([A_img, A_img, A_img, NO_ALPHA], firstOutputImageAddress);
          }
            break;

          case "rgb":
          {
            outputImageData.data.set([R_img, G_img, B_img, NO_ALPHA], firstOutputImageAddress);
          }
            break;
        }
      }
    }

    ctx2d.putImageData (outputImageData, 0, 0);

    if (includeImageTypeCaption)
    {
      const caption = `Image type = ${curImageType}`;

      drawImageTypeCaption?.(caption);
    }

    // make a base64 string of the image data (the array above)
    const imgDataUrl = canvasForImage.toDataURL ();

    return imgDataUrl;
  });

  imageDataUrls.forEach(imgDataUrl => window.open (imgDataUrl));
}

////////////////////////////////////////////////////////////////////////////////
// PACKING/UNPACKING DEPTH (FLOAT <-> COLOR)
////////////////////////////////////////////////////////////////////////////////

/**
 * Unpacks (decodes/reconstructs) depth from range [0,1] which was encoded
 * into 4D RGBA vector.
 * The packing function used all portions of RGBA, i.e. depth was
 * encoded in 32b.
 *
 * Currently used for unpacking colors from picking framebuffer.
 *
 * @param     rgba_depth    4D vector containing encoded depth in its fields as colors (range [0,255])
 * @returns                 depth which was encoded in 4D vector, number is in range [0,1]
 */
export function unpackDepth32 (rgba_depth: Uint8Array | SVector4): number
{
  //var bit_shift = new THREE.Vector4(1.0/(256.0*256.0*256.0), 1.0/(256.0*256.0), 1.0/256.0, 1.0);
  //return rgba_depth.dot(bit_shift);

  // more efficient version:
  // (we have to divide by 255, since the output is in [0,255] and we
  // want output in [0,1]
  return (  rgba_depth[0] * (1.0 / (256.0 * 256.0 * 256.0)) + rgba_depth[1] * (1.0 / (256.0 * 256.0)) + rgba_depth[2] * (1.0 / 256.0) + rgba_depth[3] * (1.0)  ) / 255;
}

/**
 * Packs (encodes) depth (range [0,1]) into the 4D vector, i.e. RGBA color.
 * It uses all portions for encoding (RGBA), i.e. full 32b.
 *
 * This function is not used, because we need to pack depth in shaders,
 * not in JS, but it is included as well for completeness.
 *
 * @param     depth   number between [0,1]
 * @returns           4D vector which contains encoded depth in its fields as color
 */
export function packDepth32 (depth: number): SVector4
{
  const bit_shift = new Vector4 (256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0);
  const bit_mask = new Vector4 (0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0);

  const res = new Vector4 ().copy (bit_shift).multiplyScalar (depth).multiplyScalar (255);

  res.x = (res.x % 256) / 255;
  res.y = (res.y % 256) / 255;
  res.z = (res.z % 256) / 255;
  res.w = (res.w % 256) / 255;

  const xxyz_mul_bitMask = new Vector4 (res.x, res.x, res.y, res.z);
  xxyz_mul_bitMask.x *= bit_mask.x;
  xxyz_mul_bitMask.y *= bit_mask.y;
  xxyz_mul_bitMask.z *= bit_mask.z;
  xxyz_mul_bitMask.w *= bit_mask.w;

  res.sub (xxyz_mul_bitMask);

  // values are in float range [0,1], we want them as color values [0,255]
  res.x *= 255;
  res.y *= 255;
  res.z *= 255;
  res.w *= 255;

  // FIXME we need to round/floor the values so they are integer

  // we want to return standard array, because unpack function works on
  // standard arrays; modify this behavior if needed
  return res.toArray () as SVector4;
}

/**
 * Unpacks (decodes/reconstructs) depth from range [0,1] which was encoded
 * into 4D RGBA vector.
 * The packing function used only RGB portions, i.e. depth was
 * encoded in 24b.
 *
 * @param     rgba_depth    4D vector containing encoded depth in its fields as colors (range [0,255])
 * @returns                 depth which was encoded in 4D vector, number is in range [0,1]
 */
export function unpackDepth24 (rgba_depth: SVector4): number
{
  // unoptimized version:
  //  const rgb_depth = new THREE.Vector3 (rgba_depth[0], rgba_depth[1], rgba_depth[2]);
  //  const scale = new THREE.Vector3 (65536.0 / 65793.0, 256.0 / 65793.0, 1.0 / 65793.0);
  //  return rgb_depth.dot (scale) / 255; // we get value in 0 to 255, but we want 0 to 1

  // the same as above, more efficient
  return (rgba_depth[0] * (65536.0 / 65793.0) + rgba_depth[1] * (256.0 / 65793.0) + rgba_depth[2] * (1.0 / 65793.0)) / 255;
}

/**
 * Packs (encodes) depth (range [0,1]) into the 4D vector, i.e. RGBA color.
 * It uses only RGB portion for encoding, i.e. 24b.
 *
 * This function is JavaScript version of packDepth24() shader function
 * which can be found somewhere on the internet.
 *
 * It is not actually used in the code (because we need to pack in shaders,
 * not in JavaScript), but it is included as well.
 *
 * @param   depth   number between [0,1]
 * @returns         4D vector (color) which contains encoded depth in its fields
 */
export function packDepth24 (depth: number): SVector4
{
  const scale = new Vector3 (1.0, 256.0, 65536.0);
  const ogb = new Vector2 (65536.0 / 16777215.0, 256.0 / 16777215.0);
  const normal = 256.0 / 255.0;

  const unit = new Vector3 (depth, depth, depth);
  unit.y -= Math.floor (unit.y / ogb.x) * ogb.x;
  unit.z -= Math.floor (unit.z / ogb.y) * ogb.y;

  const color = new Vector3 ();
  color.copy (unit);
  color.multiply (scale);

  color.x = color.x - Math.floor (color.x);
  color.y = color.y - Math.floor (color.y);
  color.z = color.z - Math.floor (color.z);

  color.multiplyScalar (normal);

  color.x -= (color.y / 256.0);
  color.y -= (color.z / 256.0);

  return new Vector4 (
    floatToRGB (color.x),
    floatToRGB (color.y),
    floatToRGB (color.z),
    floatToRGB (1.0)
  ).toArray () as SVector4;
}

////////////////////////////////////////////////////////////////////////////////
// CONVERTING FLOAT <-> RGB <-> GL COLOR
////////////////////////////////////////////////////////////////////////////////

/**
 * Converts color in the float range [0,1] to RGB range [0,255].
 * Inverse to .RGBtoFloat().
 *
 * @see RGBtoFloat
 *
 * @param   float0to1   floating point number between 0.0 and 1.0
 * @returns             integer number between 0 and 255
 */
export function floatToRGB (float0to1: number): number
{
  return Math.min (255, Math.round (float0to1 * 256));
}

/**
 * Inverse function to floatToRGB().
 * Converts color in the RGB range [0,255] to float range [0,1].
 *
 * @see floatToRGB
 *
 * @param   rgb0to255   integer number between 0 and 255
 * @returns             floating point number between 0.0 and 1.0
 */
export function RGBtoFloat (rgb0to255: number): number
{
  return (rgb0to255 / 255);
}

/**
 * Converts vector representing RGB color with integer values (range 0-255
 * on RGB, A is not taken into account and considered as 255) to the vector
 * with float values (range 0-1).
 *
 * @param   rgba  4D RGBA color vector (values between 0-255)
 * @returns       modified 4D RGBA color vector (values between 0-1)
 */
export function RGBAToGlColor (rgba: Vector4): Vector4
{
  rgba.x = RGBtoFloat (rgba.x);
  rgba.y = RGBtoFloat (rgba.y);
  rgba.z = RGBtoFloat (rgba.z);
  rgba.w = 1.0;

  return rgba;
}

////////////////////////////////////////////////////////////////////////////////
// READING PIXEL COLOR
////////////////////////////////////////////////////////////////////////////////

// (pixel address is usually computed inline and not through this function, since
// the computation is easy)
/**
 * Computes the address of the pixel at (x,y) at the buffer which has
 * specified width. Note that due to the manner how pixels are stored in
 * the buffer (image), we only need to supply width of the buffer, height
 * is not needed.
 *
 * However, if we would want to perform safety checks, we would need
 * height as well.
 *
 * @param   width    width of the buffer (width of image)
 * @param   x
 * @param   y
 */
export function getPixelAddress (width: number, x: number, y: number)
{
  return (y * 4 * width + x * 4);
}

// TODO deprecate?
/**
 * Checks if the pixel is "defined", based on its color.
 */
export function isPixelDefined (pixel: Uint8Array | SVector4)
{
  // if pixel is RGBA, do not check last value (alpha)
  for (let i = 0, len = Math.min (pixel.length, 3); i < len; i++)
  {
    if (pixel[i] !== 0)
    {
      return true;
    }
  }

  return false;
}

/**
 * Reads color of the pixel from the buffer at the given position.
 *
 * @param   buffer    buffer (array) with pixels
 * @param   width     width of the buffer (width of framebuffer from which we have this values)
 * @param   height    height of the buffer
 * @param   x         X position of pixel in buffer
 * @param   y         Y position of pixel in buffer
 * @returns           color of the pixel as regular array (not THREE vector!)
 */
export function readPixelColor (buffer: Uint8Array, width: number, height: number, x: number, y: number): SColor
{
  if (x >= width || y >= height || x < 0 || y < 0)
  {
    // return color of background (nothing picked, since we are
    // out of canvas)
    return NOTHING_PICKED_COLOR_RGBA;
  }

  if (!buffer)
  {
    console.error (`Error - cannot read pixel color. It seems that
        framebuffer was not captured?`);
  }

  const firstAddress = y * 4 * width + x * 4;

  return [
    buffer[firstAddress],
    buffer[firstAddress + 1],
    buffer[firstAddress + 2],
    buffer[firstAddress + 3],
  ];
}

////////////////////////////////////////////////////////////////////////////////
// SCREENSHOTS
////////////////////////////////////////////////////////////////////////////////

/**
 * Saves the framebuffer (contents of the rendering area) into an image
 * and opens it in a new window.
 */
export function makeScreenshot (canvas: HTMLCanvasElement)
{
  if (!canvas)
  {
    canvas = MasterRenderer._instance && MasterRenderer._instance.getRendererThree().domElement;

    if (!canvas)
    {
      throw new Error(`Cannot make a screenshot - no canvas element was 
          given, and canvas of rendering area couldn't have been retrieved.`);
    }
  }

  window.open (canvas.toDataURL ());
}

/**
 * Makes a screenshot of the auxiliary 2D canvas' contents.
 */
export function makeScreenshot2d (canvas2dElement: HTMLCanvasElement)
{
  if (!canvas2dElement)
  {
    throw new Error(`Cannot make a screenshot - no canvas element was 
          given`);
  }

  window.open (canvas2dElement.toDataURL ());
}

///////////////////////////////////////////////////////////////////////////////
// LOADING IMAGE AS DATA INTO THE ARRAY
////////////////////////////////////////////////////////////////////////////////

// |Note: PIXEL STORAGE FORMAT
// Take following image for example (letters are pixels):
//
// |A|B|C|D|
// |E|F|G|H|
// |I|J|K|L|
//
// order of pixel storage in the image data array will be:
// I,J,K,L,E,F,G,H,A,B,C,D

// TODO probably not used anymore
/**
 * Retrieves color of the image pixels.
 * Output is huge flat array of pixels, which will be stored in the
 * outObject[outPropertyName] via reflection.
 * Each pixel spans 4 consecutive array cells (color portions R,G,B,A).
 * The first stored pixel is at the bottom-left corner of the image.
 * Pixels are stored in rows, from left to right.
 * First stored row is actually last image row (n-th row), second stored
 * row is (n-1th row), ... last stored row is first row.
 * So the last stored pixel is at the top-right corner of the image.
 *
 * @param image             input image
 * @param outObject         into which object will be pixel data saved
 * @param outPropertyName   into which property of the outObject will be pixel data saved
 */
export function loadImageAsData (image: HTMLImageElement, outObject: object, outPropertyName: string)
{
  // (note: don't do ctx.width = imageObj.width etc., will draw in
  // incorrect size)
  // in this case, we change only <canvas> element attributes .width and
  // .height, style.width or style.height!
  // the .createCanvas2d() takes care of setting .width and .height
  const ctx = createCanvas2d (image.width, image.height);
  const canvas2dElement = ctx.canvas;

  // SCALING
  ctx.save ();

  // flip vertically to go into WebGL coordinate system
  ctx.scale (1, -1);

  ctx.clearRect (0, 0, canvas2dElement.width, canvas2dElement.height);

  // start at (0, -height) ... that is now the bottom-left corner
  ctx.drawImage (image, 0, -image.height); // SCALING

  // standard draw without scaling
  //ctx.drawImage(image, 0, 0);

  outObject[outPropertyName] = ctx.getImageData (0, 0, canvas2dElement.width, canvas2dElement.height).data;

  // go back to standard screen coordinate system
  ctx.restore ();
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Saves contents of WebGLRenderTarget's texture to the given buffer.
 * Used e.g. during picking for saving result of the picking pass.
 *
 * @param   renderTarget  captured image whose pixels we want to save into the buffer
 * @param   buffer        buffer where pixels of render target will be stored; output parameter
 * @param   renderer      three.js renderer
 * @returns               object passed as `buffer` (it's still the same object, we're returning it only for DX reasons)
 */
export function saveRenderTargetDataToBuffer (renderTarget: WebGLRenderTarget, buffer: Uint8Array | Float32Array, renderer: WebGLRenderer)
{
  if (renderTarget.width * renderTarget.height * 4 > buffer.length)
  {
    console.warn(`Number of render target pixels (${renderTarget.width * renderTarget.height * 4}) 
        is larger than length of the buffer (${buffer.length}). It's thus not possible to save 
        the entire render target data to the buffer. This is probably a mistake.`);

    // note: when render target pixel count is less than buffer length,
    // it's ok - we often reuse "old" buffers when they are big enough to
    // contain render target pixels
  }

  renderer.readRenderTargetPixels (renderTarget, 0, 0, renderTarget.width, renderTarget.height, buffer);

  return buffer;
}

/**
 * Checks whether the given point is inside viewport (screen).
 *
 * @param   pointCoordsNdc    NDC coordinates of point (i.e. after projection, BEFORE viewport transformation)
 */
export function isPointInsideViewport (pointCoordsNdc: Vector2 | Vector3 | Vector4)
{
  return (
    (pointCoordsNdc.x >= -1) && (pointCoordsNdc.x <= 1) &&
    (pointCoordsNdc.y >= -1) && (pointCoordsNdc.y <= 1)
  );
}

/**
 * Checks whether the given box is inside the viewport (screen).
 *
 * @param box          tested box (e.g. a box representing a DOM node)
 * @param viewportBox  viewport box (representing display window)
 */
export function isBoxInsideViewport (box: Box2, viewportBox: Box2)
{
  return box.intersectsBox (viewportBox);
}

/**
 * [DEV] Checks if the given buffer contains some non-zero value.
 * Useful for checking if some RenderTarget rendered properly or
 * it just contains nothing (i.e. just zeroes).
 *
 * @returns TRUE if at least one pixel has non-zero value
 */
export function _dev_findNonZeroPixelInBuffer (buffer: Uint8Array)
{
  for (let i = 0; i < buffer.length; i++)
  {
    if (buffer[i] !== 0)
    {
      console.log ("Non zero value at index " + i + ": " + buffer[i]);

      return true;
    }
  }

  return false;
}

////////////////////////////////////////////////////////////////////////////////
// PROJECTING/UNPROJECTING
////////////////////////////////////////////////////////////////////////////////

/**
 * Projects the point to the NDC (i.e. world -> NDC).
 *
 * @param   point   point to project
 * @param   camera  three.js camera used
 * @returns         projected point's coordinates in NDC space
 */
export function projectPointToNDC (point: Vector3, camera: Camera = MasterCamera._instance.getCameraThree()): Vector3
{
  const projectedPointNDC = point.clone().project (camera);

  return projectedPointNDC;
}

/**
 * Projects the point to the screen (i.e. world -> (NDC) -> screen).
 */
export function projectPointToScreen (point: Vector3, camera: Camera = MasterCamera._instance.getCameraThree(),
                                      screenWidth: number = ApplicationWindow._instance.displayWindowWidth,
                                      screenHeight: number = ApplicationWindow._instance.displayWindowHeight)
{
  const projected = projectPointToNDC (point, camera);

  return new Vector2 (
    screenWidth/2 + projected.x * screenWidth/2,
    screenHeight - (screenHeight/2 + projected.y * screenHeight/2),
  );
}

export function unprojectPoint (point: Vector3, camera: Camera = MasterCamera._instance.getCameraThree())
{
  return point.unproject (camera);
}

////////////////////////////////////////////////////////////////////////////////
// CONVERTING BETWEEN SPACES
////////////////////////////////////////////////////////////////////////////////

/**
 * Converts the coordinate from WebGL coordinate system to NDC coordinate
 * system. Inverse of .convertNdcCoordToGl().
 *
 * @see convertNdcCoordToGl
 *
 * @param   webGlCoord            coordinate in WebGL system
 * @param   renderScreenAreaSize  dimension of the area used for rendering (not necessarily a dimension of the browser screen! rendering area may be smaller than screen, but often it's the same)
 * @param   [target]              output vector; if not given, a new vector will be returned
 */
export function convertWebGlCoordToNdc (webGlCoord: Vector2, renderScreenAreaSize: Vector2, target = new Vector2()): Vector2
{
  // standard NDC computation
  target.copy (webGlCoord)
        .divide (renderScreenAreaSize)
        .multiplyScalar(2)
        .addScalar(-1);

  return target;
}

/**
 * Converts the coordinate from NDC coordinate system to WebGL coordinate
 * system. Inverse of .convertWebGlCoordToNdc().
 *
 * @see convertWebGlCoordToNdc
 *
 * @param   ndcCoord              coordinate in NDC system
 * @param   renderScreenAreaSize  dimension of the area used for rendering (not necessarily a dimension of the browser screen! rendering area may be smaller than screen, but often it's the same)
 * @param   [target]              output vector; if not given, a new vector will be returned
 */
export function convertNdcCoordToGl (ndcCoord: Vector2, renderScreenAreaSize: Vector2, target = new Vector2())
{
  target.copy (ndcCoord)
        .addScalar(1)
        .divideScalar(2)
        .multiply (renderScreenAreaSize);

  return target;
}

/**
 * Converts the coordinate from NDC coordinate system to screen (browser)
 * coordinate system.
 *
 * @param   webGlNdcCoord   coordinate in NDC system
 * @param   screenSize      dimension of the screen (i.e. browser window)
 * @param   [target]        output vector; if not given, a new vector will be returned
 */
export function convertNdcCoordToScreen (webGlNdcCoord: Vector2, screenSize: Vector2, target = new Vector2())
{
  return target.set (
    0.5 * screenSize.x * (1 + webGlNdcCoord.x),
    screenSize.y - 0.5 * screenSize.y * (1 + webGlNdcCoord.y),
  );
}

/**
 * Converts the coordinate from screen (browser) coordinate system to
 * NDC coordinate system.
 *
 * @param   screenCoord   coordinate in NDC system
 * @param   screenSize    dimension of the screen (i.e. browser window)
 * @param   [target]      output vector; if not given, a new vector will be returned
 */
export function convertScreenCoordToNdc (screenCoord: Vector2, screenSize: Vector2, target = new Vector2())
{
  return target.set (
    screenCoord.x / (0.5 * screenSize.x) - 1,
    (screenSize.y - screenCoord.y) / (0.5 * screenSize.y ) - 1,
  );
}
