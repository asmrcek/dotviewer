import {
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  DataTexture,
} from "three";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {Canvas2dUtils} from "./Canvas2dUtils";
//import {Picking} from "../picking/Picking"; // TODO problematic import, will fuck up app, probably because of circular dependencies
//import {MasterCamera} from "../view/MasterCamera";

import {Picking} from "../picking/Picking";
import {MasterCamera} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around rendering.
 *
 * @namespace
 */
const RenderingUtils =
  {
    ////////////////////////////////////////////////////////////////////////////
    // RENDERER FEATURES DETECTION
    ////////////////////////////////////////////////////////////////////////////

    // TODO revise and use the results?
    /**
     * Collects list of supported rendering features (e.g. EDL).
     *
     * @param   {WebGLRenderer} renderer    three.js renderer
     * @returns {Object.<string,boolean>}
     */
    collectSupportedFeatures (renderer = MasterRenderer._instance.getRendererThree())
    {
      if (!renderer)
      {
        throw new Error("Cannot collect supported features - no WebGL renderer passed.");
      }

      const gl = renderer.getContext ();

      if (!gl)
      {
        throw new Error("Cannot collect supported features - no context available.");
      }

      const EXT_frag_depth = Boolean (gl.getExtension ("EXT_frag_depth"));

      // OES_texture_float extension
      const floatFragmentTextures = renderer.capabilities.floatFragmentTextures;

      const maxVaryings = renderer.capabilities.maxVaryings;

      const features =
        {
          EDL: ((maxVaryings >= 8) && EXT_frag_depth && floatFragmentTextures),
          SPLATS: ((maxVaryings >= 8) && EXT_frag_depth && floatFragmentTextures),
          INTERPOLATION: ((maxVaryings >= 8) && EXT_frag_depth),
        };

      return features;
    },

    /**
     * Detects if the browser is displaying WebGL using native GL driver or
     * ANGLE (Almost Native Graphics Layer Engine).
     *
     * @param   {WebGLRenderer} renderer    three.js renderer
     * @returns {boolean}
     */
    isUsedANGLE (renderer = MasterRenderer._instance.getRendererThree())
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
    },

    ////////////////////////////////////////////////////////////////////////////
    // IMAGE/TEXTURE/RENDER TARGET INSPECTION
    ////////////////////////////////////////////////////////////////////////////

    /**
     * [DEV] Displays content of the render target. Useful for inspecting e.g.
     * render targets for picking ("Did we manage to draw something, or is it
     * still fucked up?").
     *
     * @param {WebGLRenderTarget} renderTarget
     */
    viewRenderTarget (renderTarget)
    {
      // if height or width is 0, it usually means that something is fucked up
      if ((renderTarget.width === 0) || (renderTarget.height === 0))
      {
        console.warn (`Some texture dimension is 0. That's probably not right, 
        just so you know. Dimensions: `, renderTarget.width, renderTarget.height);
      }

      // 4 because it's RGBA
      const pixelBuffer = new Uint8Array (renderTarget.width * renderTarget.height * 4);

      RenderingUtils.saveRenderTargetDataToBuffer (renderTarget, pixelBuffer, MasterRenderer._instance.getRendererThree());

      RenderingUtils.createImageFromRGBdata (pixelBuffer, renderTarget.width, renderTarget.height);

      return pixelBuffer;
    },

    /**
     * Displays a Three.js texture-like object as an image.
     *
     * @param {DataTexture|*} threeTexture      some kind of Three.js texture object (e.g. DataTexture)
     */
    viewTexture (threeTexture)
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

      RenderingUtils.createImageFromRGBdata (threeTexture.image.data, threeTexture.image.width, threeTexture.image.height);
    },

    /**
     * Creates an image from given RGBA pixel data. Useful for inspecting
     * contents of buffers which, for example, contain pixels retrieved
     * by gl.readPixels().
     *
     * @param {Uint8Array}  rgbaData    buffer with pixel data
     * @param {number}      width       width of the image (should be known, usually screen width or something like that)
     * @param {number}      height      height of the image (should be known, usually screen height)
     */
    createImageFromRGBdata (rgbaData, width, height)
    {
      if ((typeof width === "undefined") || (typeof height === "undefined"))
      {
        throw new Error ("You need to provide width and height.");
      }

      // create <canvas> where we will output pixels from the buffer
      const ctx2d = Canvas2dUtils.createCanvas2d (width, height);
      const canvasForImage = ctx2d.canvas;

      // init empty data for pixels on <canvas>
      const outputImageData = ctx2d.createImageData (width, height);

      // conversion from IMAGE COORDINATE SYSTEM <-> WEBGL COORDINATE SYSTEM
      function getOtherCoordinateSystemCoord (x, y, width, height)
      {
        return (height - 1 - y) * 4 * width + x * 4;
      }

      // retrieves first address (contains Red portion) of the pixel at (x,y),
      // we need width information for that (pixels are stored row-by-row)
      function getCoord (x, y, width, height)
      {
        return y * 4 * width + x * 4;
      }

      // copy pixel data from buffer to the pixels on <canvas>, the trick is we
      // need to flip the Y coordinate when writing to the output image, since
      // buffer pixels are in WebGL coordinate system and image output
      // pixels (i.e. <canvas>) works in image coordinate system
      for (let x = 0; x < width; x++)
      {
        for (let y = 0; y < height; y++)
        {
          const firstBufferImageAddress = getCoord (x, y, width, height);
          const firstOutputImageAddress = getOtherCoordinateSystemCoord (x, y, width, height);

          outputImageData.data[firstOutputImageAddress + 0] = rgbaData[firstBufferImageAddress + 0];
          outputImageData.data[firstOutputImageAddress + 1] = rgbaData[firstBufferImageAddress + 1];
          outputImageData.data[firstOutputImageAddress + 2] = rgbaData[firstBufferImageAddress + 2];
          // alpha always same, otherwise it's fucked up
          outputImageData.data[firstOutputImageAddress + 3] = 255;
        }
      }

      ctx2d.putImageData (outputImageData, 0, 0);

      //canvasForImage.setAttribute('style', "width:"+width+"px; height:"+height+"px; border:solid 1px black");

      // make a base64 string of the image data (the array above)
      const imgDataUrl = canvasForImage.toDataURL ();

      window.open (imgDataUrl);
    },

    ////////////////////////////////////////////////////////////////////////////
    // PACKING/UNPACKING DEPTH (FLOAT <-> COLOR)
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Unpacks (decodes/reconstructs) depth from range [0,1] which was encoded
     * into 4D RGBA vector.
     * The packing function used all portions of RGBA, i.e. depth was
     * encoded in 32b.
     *
     * Currently used for unpacking colors from picking framebuffer.
     *
     * @param     {number[]|Uint8Array}   rgba_depth    4D vector containing encoded depth in its fields as colors (range [0,255])
     * @returns   {number}                              depth which was encoded in 4D vector, number is in range [0,1]
     */
    unpackDepth32 (rgba_depth)
    {
      //var bit_shift = new THREE.Vector4(1.0/(256.0*256.0*256.0), 1.0/(256.0*256.0), 1.0/256.0, 1.0);
      //return rgba_depth.dot(bit_shift);

      // more efficient version:
      // (we have to divide by 255, since the output is in [0,255] and we
      // want output in [0,1]
      return (  rgba_depth[0] * (1.0 / (256.0 * 256.0 * 256.0)) + rgba_depth[1] * (1.0 / (256.0 * 256.0)) + rgba_depth[2] * (1.0 / 256.0) + rgba_depth[3] * (1.0)  ) / 255;
    },

    /**
     * Packs (encodes) depth (range [0,1]) into the 4D vector, i.e. RGBA color.
     * It uses all portions for encoding (RGBA), i.e. full 32b.
     *
     * This function is not used, because we need to pack depth in shaders,
     * not in JS, but is is included as well.
     *
     * @param     {number}       depth   number between [0,1]
     * @returns   {number[]}             4D vector which contains encoded depth in its fields as color
     */
    packDepth32 (depth)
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
      return res.toArray ();
    },

    /**
     * Unpacks (decodes/reconstructs) depth from range [0,1] which was encoded
     * into 4D RGBA vector.
     * The packing function used only RGB portions, i.e. depth was
     * encoded in 24b.
     *
     * @param     {number[]} rgba_depth    4D vector containing encoded depth in its fields as colors (range [0,255])
     * @returns   {number}                 depth which was encoded in 4D vector, number is in range [0,1]
     */
    unpackDepth24 (rgba_depth)
    {
      // unoptimized version:
      //  const rgb_depth = new THREE.Vector3 (rgba_depth[0], rgba_depth[1], rgba_depth[2]);
      //  const scale = new THREE.Vector3 (65536.0 / 65793.0, 256.0 / 65793.0, 1.0 / 65793.0);
      //  return rgb_depth.dot (scale) / 255; // we get value in 0 to 255, but we want 0 to 1

      // the same as above, more efficient
      return (rgba_depth[0] * (65536.0 / 65793.0) + rgba_depth[1] * (256.0 / 65793.0) + rgba_depth[2] * (1.0 / 65793.0)) / 255;
    },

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
     * @param     {number}       depth   number between [0,1]
     * @returns   {number[]}             4D vector (color) which contains encoded depth in its fields
     */
    packDepth24 (depth)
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
        RenderingUtils.floatToRGB (color.x),
        RenderingUtils.floatToRGB (color.y),
        RenderingUtils.floatToRGB (color.z),
        RenderingUtils.floatToRGB (1.0)
      ).toArray ();
    },

    ////////////////////////////////////////////////////////////////////////////
    // CONVERTING FLOAT <-> RGB <-> GL COLOR
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Converts color in the float range [0,1] to RGB range [0,255].
     *
     * @param   {number} float0to1   floating point number between 0.0 and 1.0
     * @returns {number}             integer number between 0 and 255
     */
    floatToRGB (float0to1)
    {
      return Math.min (255, Math.round (float0to1 * 256));
    },

    /**
     * Inverse function to floatToRGB().
     * Converts color in the RGB range [0,255] to float range [0,1].
     *
     * @param   {number}  rgb0to255   integer number between 0 and 255
     * @returns {number}              floating point number between 0.0 and 1.0
     */
    RGBtoFloat (rgb0to255)
    {
      return (rgb0to255 / 255);
    },

    /**
     * Converts vector representing RGB color with integer values (range 0-255
     * on RGB, A is not taken into account and considered as 255) to the vector
     * with float values (range 0-1).
     *
     * @param   {Vector4}   rgba  4D RGBA color vector (values between 0-255)
     * @returns {Vector4}   rgba  modified 4D RGBA color vector (values between 0-1)
     */
    RGBAToGlColor (rgba)
    {
      rgba.x = RenderingUtils.RGBtoFloat (rgba.x);
      rgba.y = RenderingUtils.RGBtoFloat (rgba.y);
      rgba.z = RenderingUtils.RGBtoFloat (rgba.z);
      rgba.w = 1.0;

      return rgba;
    },

    ////////////////////////////////////////////////////////////////////////////
    // READING PIXEL COLOR
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Computes the address of the pixel at (x,y) at the buffer which has
     * specified width. Note that due to the manner how pixels are stored in
     * the buffer (image), we only need to supply width of the buffer, height
     * is not needed.
     *
     * However, if we would want to perform safety checks, we would need
     * height as well.
     *
     * @param   {number} width    width of the buffer (width of image)
     * @param   {number} x
     * @param   {number} y
     * @returns {number}
     */
    getPixelAddress (width, x, y)
    {
      return (y * 4 * width + x * 4);
    },

    /**
     * Checks if the pixel is defined, based on its color.
     *
     * @param   {number[]|Uint8Array} pixel
     * @returns {boolean}
     */
    isPixelDefined (pixel)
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
    },

    /**
     * Reads color of the pixel from the buffer at the given position.
     *
     * @param   {Uint8Array}  buffer    buffer (array) with pixels
     * @param   {number}      width     width of the buffer (width of framebuffer from which we have this values)
     * @param   {number}      height    height of the buffer
     * @param   {number}      x
     * @param   {number}      y
     * @returns {number[]}              color of the pixel as regular array (not THREE vector!)
     */
    readPixelColor (buffer, width, height, x, y)
    {
      if (x >= width || y >= height || x < 0 || y < 0)
      {
        // return color of background (nothing picked, since we are
        // out of canvas)
        return Picking.Settings.NOTHING_PICKED_COLOR_RGBA;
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
    },

    //////////////////////////////////////////////////////////////////////////////
    // SCREENSHOTS
    //////////////////////////////////////////////////////////////////////////////

    /**
     * Saves the framebuffer (contents of the rendering area) into an image
     * and opens it in a new window.
     *
     * @param {HTMLElement} [canvas]
     */
    makeScreenshot (canvas)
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
    },

    /**
     * Makes a screenshot of the auxiliary 2D canvas' contents.
     *
     * @param {HTMLCanvasElement} [canvas2dElement]
     */
    makeScreenshot2d (canvas2dElement)
    {
      if (!canvas2dElement)
      {
        throw new Error(`Cannot make a screenshot - no canvas element was 
          given`);
      }

      window.open (canvas2dElement.toDataURL ());
    },

    ////////////////////////////////////////////////////////////////////////////
    // LOADING IMAGE AS DATA INTO THE ARRAY
    ////////////////////////////////////////////////////////////////////////////

    // |Note: PIXEL STORAGE FORMAT
    // Take following image for example (letters are pixels):
    //
    // |A|B|C|D|
    // |E|F|G|H|
    // |I|J|K|L|
    //
    // order of pixel storage in the image data array will be:
    // I,J,K,L,E,F,G,H,A,B,C,D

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
     * @param {Image}                     image             input image
     * @param {Object}                    outObject         into which object will be pixel data saved
     * @param {String}                    outPropertyName   into which property of the outObject will be pixel data saved
     */
    loadImageAsData (image, outObject, outPropertyName)
    {
      // (note: don't do ctx.width = imageObj.width etc., will draw in
      // incorrect size)
      // in this case, we change only <canvas> element attributes .width and
      // .height, style.width or style.height!
      // the .createCanvas2d() takes care of setting .width and .height
      const ctx = Canvas2dUtils.createCanvas2d (image.width, image.height);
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
    },

    ////////////////////////////////////////////////////////////////////////////
    // MISC
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Saves contents of WebGLRenderTarget's texture to the given buffer.
     * Used e.g. during picking for saving result of the picking pass.
     *
     * @param   {WebGLRenderTarget} renderTarget  captured image whose pixels we want to save into the buffer
     * @param   {Uint8Array}        buffer        buffer where pixels of render target will be stored
     * @param   {WebGLRenderer}     renderer      three.js renderer
     */
    saveRenderTargetDataToBuffer (renderTarget, buffer, renderer)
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
    },

    ////////////////////////////////////////////////////////////////////////////
    //
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Checks whether the given point is inside viewport (screen).
     *
     * @param   {Vector3|Vector2} pointCoordsNdc    NDC coordinates of point (i.e. after projection, BEFORE viewport transformation)
     * @returns {boolean}
     */
    isPointInsideViewport (pointCoordsNdc)
    {
      return (
        (pointCoordsNdc.x >= -1) && (pointCoordsNdc.x <= 1) &&
        (pointCoordsNdc.y >= -1) && (pointCoordsNdc.y <= 1)
      );
    },

    /**
     * Checks whether the given box is inside the viewport (screen).
     *
     * @param {Box2} box          tested box (e.g. a box representing a DOM node)
     * @param {Box2} viewportBox  viewport box (representing display window)
     */
    isBoxInsideViewport (box, viewportBox)
    {
      return box.intersectsBox (viewportBox);
    },

    ////////////////////////////////////////////////////////////////////////////
    // PROJECTING/UNPROJECTING
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Projects the point to the NDC (i.e. world -> NDC).
     *
     * @param   {Vector3}   point   point to project
     * @param   {Camera}    camera  three.js camera used
     * @returns {Vector3}           projected point's coordinates in NDC space
     */
    projectPointToNDC (point, camera = MasterCamera._instance.getCameraThree())
    {
      const projectedPointNDC = point.clone().project (camera);

      return projectedPointNDC;
    },

    // TODO refactor, dev

    /**
     * Projects the point to the screen (i.e. world -> (NDC) -> screen).
     *
     * @param point
     * @param camera
     * @param screenWidth
     * @param screenHeight
     * @returns {Vector2}
     */
    projectPointToScreen (point, camera = MasterCamera._instance.getCameraThree(), screenWidth = ApplicationWindow._instance.displayWindowWidth, screenHeight = ApplicationWindow._instance.displayWindowHeight)
    {
      const projected = RenderingUtils.projectPointToNDC (point, camera);

      return new Vector2 (
        screenWidth/2 + projected.x * screenWidth/2,
        screenHeight - (screenHeight/2 + projected.y * screenHeight/2),
      );
    },

    unprojectPoint (point, camera = MasterCamera._instance.getCameraThree())
    {
      return point.unproject (camera);
    },

    ////////////////////////////////////////////////////////////////////////////
    // CONVERTING BETWEEN SPACES
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Converts the coordinate from WebGL coordinate system to NDC coordinate
     * system. Inverse of .convertNdcCoordToGl().
     *
     * @param   {Vector2} webGlCoord            coordinate in WebGL system
     * @param   {Vector2} renderScreenAreaSize  dimension of the area used for rendering (not necessarily a dimension of the browser screen! rendering area may be smaller than screen, but often it's the same)
     * @param   {Vector2} [target]
     * @returns {Vector2}
     */
    convertWebGlCoordToNdc (webGlCoord, renderScreenAreaSize, target)
    {
      if (!target)
      {
        target = new Vector2();
      }

      // standard NDC computation
      target.copy (webGlCoord)
        .divide (renderScreenAreaSize)
        .multiplyScalar(2)
        .addScalar(-1);

      return target;
    },

    /**
     * Converts the coordinate from NDC coordinate system to WebGL coordinate
     * system. Inverse of .convertWebGlCoordToNdc().
     *
     * @param   {Vector2} ndcCoord              coordinate in NDC system
     * @param   {Vector2} renderScreenAreaSize  dimension of the area used for rendering (not necessarily a dimension of the browser screen! rendering area may be smaller than screen, but often it's the same)
     * @param   {Vector2} [target]
     * @returns {Vector2}
     */
    convertNdcCoordToGl (ndcCoord, renderScreenAreaSize, target)
    {
      if (!target)
      {
        target = new Vector2();
      }

      target.copy (ndcCoord)
        .addScalar(1)
        .divideScalar(2)
        .multiply (renderScreenAreaSize);

      return target;
    },

    // TODO screenSize = displayed window size? probably
    /**
     * Converts the coordinate from NDC coordinate system to screen (browser)
     * coordinate system.
     *
     * @param   {Vector2} webGlNdcCoord   coordinate in NDC system
     * @param   {Vector2} screenSize      dimension of the screen (i.e. browser window)
     * @param   {Vector2} [target]
     * @returns {Vector2}
     */
    convertNdcCoordToScreen (webGlNdcCoord, screenSize, target)
    {
      if (!target)
      {
        target = new Vector2();
      }

      return target.set (
        0.5 * screenSize.x * (1 + webGlNdcCoord.x),
        screenSize.y - 0.5 * screenSize.y * (1 + webGlNdcCoord.y),
      );
    },

    /**
     * Converts the coordinate from screen (browser) coordinate system to
     * NDC coordinate system.
     *
     * @param   {Vector2} screenCoord   coordinate in NDC system
     * @param   {Vector2} screenSize    dimension of the screen (i.e. browser window)
     * @param   {Vector2} [target]
     * @returns {Vector2}
     */
    convertScreenCoordToNdc (screenCoord, screenSize, target)
    {
      if (!target)
      {
        target = new Vector2();
      }

      return target.set (
        screenCoord.x / (0.5 * screenSize.x) - 1,
        (screenSize.y - screenCoord.y) / (0.5 * screenSize.y ) - 1,
      );
    },

    ////////////////////////////////////////////////////////////////////////////
    // [DEV]
    ////////////////////////////////////////////////////////////////////////////

    /**
     * [DEV] Checks if the given buffer contains some non-zero value.
     * Useful for checking if some RenderTarget rendered properly or
     * it just contains nothing (i.e. just zeroes).
     *
     * @param   {Uint8Array} buffer
     * @returns {boolean}             TRUE if at least one pixel has non-zero value
     */
    _dev_findNonZeroPixelInBuffer (buffer)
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
    },
  };

////////////////////////////////////////////////////////////////////////////////

const convertWebGlCoordToNdc = RenderingUtils.convertWebGlCoordToNdc;

export {RenderingUtils,
  convertWebGlCoordToNdc,
};
