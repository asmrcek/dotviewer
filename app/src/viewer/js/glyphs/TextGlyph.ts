import * as THREE from "three";
import {Glyph} from "./Glyph";
import {
  Canvas2dUtils,
  createCanvas2d,
  drawRoundRectangle
} from "../utils/Canvas2dUtils";
import {ColorRGBA, MiscUtils} from "../utils/MiscUtils";
import {Graph} from "../graph/Graph"; // TODO depr?
import {BoxVolume} from "../volume/BoxVolume";
import {Limitbox} from "../volume/Limitbox";
import {Vector2} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Used for displaying text captions in the 3D world.
 */
class TextGlyph extends Glyph
{
  protected CLASS_NAME = "[TextGlyph]";

  /**
   * @param {Object} textOptions  options describing the text (font, color, ...)
   * @param {string} caption      what text will actually be displayed in the glyph
   */
  constructor (
    {
      ownerObject, placement, masterCamera, appControl, uiInterfaceForViewer,
      applicationWindow, store, options, textOptions, caption = "no text",
    })
  {
    /////////////////////////////////////////////////
    // TEXT SPRITE TEXTURE AND MATERIAL INIT
    /////////////////////////////////////////////////

    /**
     * Quad texture that contains the rendered text.
     *
     * @type {Texture}
     */
    const textureWithRenderedText = new THREE.Texture();
    textureWithRenderedText.minFilter = THREE.LinearFilter;
    textureWithRenderedText.magFilter = THREE.LinearFilter;

    /**
     * Material with text texture applied.
     *
     * @type {SpriteMaterial}
     */
    const textSpriteMaterial =
      new THREE.SpriteMaterial
               ({
                 map: textureWithRenderedText,

                 // IMPORTANT: hide at the start to prevent white blink until
                 // the texture is loaded for the first time!
                 opacity: 0,

                 // this causes all our sprites to be rendered on top of regular
                 // meshes in our draw-over-scene (where are auxiliary objects
                 // like glyphs, graph edges, angle arc meshes etc.)
                 depthTest: false,
               });

    // add properties characteristic to the text glyph to the glyph options
    options.glyphMesh = THREE.Sprite;
    // only the material in case of sprite
    options.glyphMaterial = textSpriteMaterial;

    /////////////////////////////////////////////////
    // CONSTRUCTOR
    /////////////////////////////////////////////////

    // now we have the material created, which is everything we have
    // needed and we can call the superclass constructor

    super ({...arguments[0]});

    /////////////////////////////////////////////////
    // REFERENCE TO CANVAS 2D CONTEXT
    /////////////////////////////////////////////////

    TextGlyph.instances.push (this);

    /**
     * Canvas 2D rendering context used for creating the text glyphs.
     *
     * @type {CanvasRenderingContext2D}
     * @private
     */
    this._ctx = TextGlyph._canvas2dContextTextGlyphCreation;

    /////////////////////////////////////////////////
    // TEXT SPRITE TEXTURE AND MATERIAL INIT
    /////////////////////////////////////////////////

    /**
     * This texture will contain snapshot of the 2D Canvas where the text have
     * been rendered using convenient 2D Canvas methods. We can use this
     * texture to display the text in WebGL.
     *
     * @type {Texture}
     * @private
     */
    this._textureWithRenderedText = textureWithRenderedText;

    /**
     * Material with the ._textureWithRenderedText
     *
     * @type {SpriteMaterial}
     * @private
     */
    this._textSpriteMaterial = textSpriteMaterial;

    /////////////////////////////////////////////////
    // TEXT OPTIONS
    /////////////////////////////////////////////////

    /**
     * Name of the used font, e.g. Arial, Verdana, monospace.
     *
     * @type {string}
     * @private
     */
    this._fontFamily = textOptions.fontFamily || TextGlyph.Options.DefaultTextGlyphFontOptions.fontFamily;

    /**
     * Font size in pixels, e.g. 12.
     *
     * @type {number}
     * @private
     */
    this._fontSize = textOptions.fontSize || TextGlyph.Options.DefaultTextGlyphFontOptions.fontSize;

    /**
     * Color used for text.
     *
     * @type {ColorRGBA}
     * @private
     */
    this._textColor = textOptions.textColor || TextGlyph.Options.DefaultTextGlyphFontOptions.textColor;

    /**
     * TRUE if the text outline should be drawn.
     *
     * @type {boolean}
     * @private
     */
    this._drawTextOutline = textOptions.drawTextOutline || TextGlyph.Options.DefaultTextGlyphFontOptions.drawTextOutline;

    /**
     * Color used for text outline.
     *
     * @type {ColorRGBA}
     * @private
     */
    this._textOutlineColor = textOptions.textOutlineColor || TextGlyph.Options.DefaultTextGlyphFontOptions.textOutlineColor;

    /**
     * Thickness of the text outline.
     *
     * @type {number}
     * @private
     */
    this._textOutlineWidth = (typeof textOptions.textOutlineWidth !== "undefined")
      ? textOptions.textOutlineWidth
      : TextGlyph.Options.DefaultTextGlyphFontOptions.textOutlineWidth;

    /**
     * TRUE if background rectangle behind the text should be drawn.
     *
     * @type {boolean}
     * @private
     */
    this._drawBackground = textOptions.drawBackground || TextGlyph.Options.DefaultTextGlyphFontOptions.drawBackground;

    /**
     * Color used for background behind the text.
     * Used only if .drawBackground is TRUE.
     *
     * @type {ColorRGBA}
     * @private
     */
    this._backgroundColor = textOptions.backgroundColor || TextGlyph.Options.DefaultTextGlyphFontOptions.backgroundColor;

    /**
     *
     * @type {number}
     * @private
     */
    this._backgroundBorderWidth = (typeof textOptions.backgroundBorderWidth !== "undefined")
                                 ? textOptions.backgroundBorderWidth
                                 : TextGlyph.Options.DefaultTextGlyphFontOptions.backgroundBorderWidth;

    /**
     * Color used for background outline behind the text.
     * Used only if .drawBackground is TRUE.
     *
     * @type {ColorRGBA}
     * @private
     */
    this._backgroundBorderColor = textOptions.backgroundBorderColor || TextGlyph.Options.DefaultTextGlyphFontOptions.backgroundBorderColor;

    /////////////////////////////////////////////////
    // TEXT CAPTION
    /////////////////////////////////////////////////

    /**
     * Displayed text.
     *
     * @type {string}
     * @private
     */
    this._caption = caption;

    /////////////////////////////////////////////////
    // SPRITE PROPERTIES
    /////////////////////////////////////////////////

    /**
     * Width of the sprite (i.e. width of the texture with rendered text).
     *
     * @type {number}
     * @private
     */
    this._spriteWidth = null;

    /**
     * Height of the sprite (i.e. height of the texture with rendered text).
     *
     * @type {number}
     * @private
     */
    this._spriteHeight = null;

    /////////////////////////////////////////////////

    this.updateText (this._caption, true);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING THE CAPTION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates caption of the text glyph.
   *
   * @param {string}    caption         new text content
   * @param {boolean}   [forceUpdate]   if TRUE, no safety checks and text content will be surely updated; default is FALSE
   */
  updateText (caption, forceUpdate)
  {
    // same captions = no reason to update
    if ((this._caption === caption) && !forceUpdate)
    {
      return;
    }

    // [DEV] for tuning long captions
    // const chars = Math.floor (Math.random() * 20);
    // let rndChars = "";
    // for (let i = 0; i < chars; i++)
    // {
    //   rndChars += String.fromCharCode( 96 + Math.floor(Math.random() * 26) );
    // }
    // this._caption = caption + " " + rndChars;

    // put space before and behind the caption so the text won't
    // touch the sprite edges
    this._caption = ` ${caption} `;

    ////////////////////////////////////////////
    // MEASURING WIDTH OF TEXT
    ////////////////////////////////////////////

    // have to set font before measuring
    this._setFontTypeAndSize ();

    const textWidth = this._ctx.measureText (this._caption).width;

    ////////////////////////////////////////////
    // COMPUTING SPRITE TEXTURE DIMENSIONS
    ////////////////////////////////////////////

    const spriteWidth = Math.ceil (textWidth + 2 * this._backgroundBorderWidth);

    // estimate height of the text
    const spriteHeight = Math.ceil (this._fontSize * 1.4 + 2 * this._backgroundBorderWidth);

    this._spriteWidth = spriteWidth;
    this._spriteHeight = spriteHeight;

    // we have to modify maximum scale limit,
    // it's proportional to text glyph's sprite width
    this._maxScaleLimit = this._spriteWidth * 0.001;

    // ! Extremely important so that the sprite with text will remain its aspect
    // ratio - without it, it would appear as squashed.
    // Note: an alternative would be to use `(1, spriteHeight / spriteWidth, 1)`,
    // but the current solution seems more appropriate.
    this.meshScale.set (spriteWidth / spriteHeight, 1, 1);

    this._ctx.canvas.width = spriteWidth;
    this._ctx.canvas.height = spriteHeight;

    // need to set again, since the setting of .width and .height on canvas
    // caused settings revert to default
    this._setFontTypeAndSize ();

    ////////////////////////////////////////////
    // DRAWING SPRITE
    ////////////////////////////////////////////

    //////////////////
    // BACKGROUND
    //////////////////

    if (this._drawBackground)
    {
      // outline style (border)
      this._setStyle ("strokeStyle", this._backgroundBorderColor);

      // background style
      this._setStyle ("fillStyle", this._backgroundColor);

      this._ctx.lineWidth = this._backgroundBorderWidth;

      drawRoundRectangle (
        this._ctx,
        this._backgroundBorderWidth / 2,
        this._backgroundBorderWidth / 2,
        textWidth + this._backgroundBorderWidth,
        this._fontSize * 1.4 + this._backgroundBorderWidth,
        6
      );
      // 1.4 is extra height factor for chars below baseline: g, j, p, q

    }

    //////////////////
    // CAPTION
    //////////////////

    // (it looks better when we draw the outline before the main text render)
    if (this._drawTextOutline)
    {
      this._ctx.lineWidth = this._textOutlineWidth;
      this._setStyle ("strokeStyle", this._textOutlineColor);

      this._ctx.strokeText (this._caption, this._backgroundBorderWidth, this._fontSize + this._backgroundBorderWidth);
    }

    // actual text style
    this._setStyle ("fillStyle", this._textColor);
    this._ctx.fillText (this._caption, this._backgroundBorderWidth, this._fontSize + this._backgroundBorderWidth);

    ///////////////////////////////////////////////
    // CREATING TEXTURE FOR WEBGL
    ///////////////////////////////////////////////

    // Note: unfortunately, we cannot just do
    // _textureWithRenderedText.image = canvas2d
    //
    // because when there are several text glyphs calling this update function,
    // then they all will have the same caption (the last one), i.e. they will
    // have same texture. It is because Three.js cannot "collect" content of
    // canvas2D between the calls, because the calls happen
    // all (roughly speaking) in one frame, and Three.js collects contents
    // of the canvas2D at the end of the frame (we say it collects, but we
    // mean by it that the assignment
    //
    // _textureWithRenderedText.image = canvas2d
    //
    // ... is actually somehow processed).
    //
    // Solution: Create brand new Image, immediately assign canvas content
    // (current canvas content can be retrieved using toDataURL()) and
    // then - the most important - wait for image to "load"
    // When the data is ready ("loaded") in the Image object, we can work
    // with them, so we normally update material.

    const imageWithCanvasContent = new Image ();
    imageWithCanvasContent.onload = () =>
    {
      // assign image to the texture
      this._textureWithRenderedText.image = imageWithCanvasContent;
      this._textureWithRenderedText.needsUpdate = true;

      // make sure the sprite material is visible
      this._textSpriteMaterial.opacity = 1;
      this._textSpriteMaterial.needsUpdate = true;
    };
    imageWithCanvasContent.src = this._ctx.canvas.toDataURL ();

    ///////////////////////////////////////////////

    // we have to force update, because the new caption could have changed
    // dimensions of the sprite which affects the rendering
    this.update (true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING THE FONT PROPERTIES
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets font on Canvas 2D context.
   *
   * @private
   */
  _setFontTypeAndSize ()
  {
    this._ctx.font = "Bold " + this._fontSize + "px " + this._fontFamily;
  }

  /**
   * Sets strokeStyle or fillStyle properties on Canvas 2D context.
   *
   * @param   {string}                styleProperty   either "strokeStyle" for outlines/borders, or "fillStyle" for background
   * @param   {ColorRGBA}   textColor       color information including opacity
   * @private
   */
  _setStyle (styleProperty, textColor)
  {
    this._ctx[styleProperty] = "rgba(" + textColor.r + "," + textColor.g + "," + textColor.b + "," + textColor.opacity + ")";
  }

  //////////////////////////////////////////////////////////////////////////////
  // POSITION COMPUTATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computation depends on the class of the ._sticksTo object.
   *
   * @returns {Vector3}
   * @private
   */
  _computeStickedPosition ()
  {
    // TODO watch out when you add rotation of the stuff, the we shall copy entire
    // matrices rather than position vectors...

    // !!! IMPORTANT !!!
    // if the ._sticksTo object has some translation/scale/rotation in its
    // scene graph root (case of BoxVolume, but not case of Graph), then watch out
    // when assigning value to _position!
    // The coordinate origin is shifted by that translation/scale/rotation.
    // You generally want to avoid that situation in the first place,
    // since when scene graph root (i.e. property with name like .sceneGraphRoot)
    // is transformed, the text glyph can be distorted

    // TODO the whole construct will be deprecated, it will be in parent class (Glyph) method
    if (this._sticksTo.getStickedPositionForGlyph)
    {

      this._position.copy (this._sticksTo.getStickedPositionForGlyph(this));
    }
    else
    {
      if (!this._sticksTo.position)
      {
        throw new Error("The object doesn't provide .getStickedPositionForGlyph() method and it also doesn't have .position attribute, so glyph cannot stick to it.");
      }

      this._position.copy (this._sticksTo.position);
    }

    // (note: we are returning the this._position purely from implementation
    // reasons, because in Glyph, it is expected that this method will return
    // vector, which is assigned to the this._position)
    return this._position;
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // TODO it works ok now it seems
  // // FIXME not fired when mouse is over
  // onMouseOver ()
  // {
  //   console.log("%c mouse over sprite", "color: lime");
  //   // TODO raycasting on sprites works bad, try replace sprite with PlaneGeometry someday
  // }
  //
  // // FIXME not fired when mouse is out
  // onMouseOut ()
  // {
  //   console.log("%c mouse out of sprite", "color: red");
  //   // TODO raycasting on sprites works bad, try replace sprite with PlaneGeometry someday
  // }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

// TODO [DEV]
TextGlyph.instances = [];

//////////////////////////////////////////////////////////////////////////////
// CANVAS FOR TEXT GLYPHS CREATION
//////////////////////////////////////////////////////////////////////////////

/**
 * Canvas 2D context used for creating (all) text glyphs.
 *
 * @type {CanvasRenderingContext2D}
 * @private
 */
TextGlyph._canvas2dContextTextGlyphCreation = createCanvas2d();

//////////////////////////////////////////////////////////////////////////////
// OPTIONS
//////////////////////////////////////////////////////////////////////////////

/**
 * Options that describe font that is rendered by the text glyph.
 *
 * @typedef   {Object}  TextGlyphFontOptions
 *
 * @property  {string}  [fontFamily]              type of font used
 * @property  {number}  [fontSize]                size of font in px
 *
 * @property  {Color}   [textColor]               color of the font
 *
 * @property  {boolean} [drawBackground]          the initial value of the flag which tells us whether the background should be rendered or not; default is FALSE
 * @property  {Color}   [backgroundColor]         color of the background rectangle behind the text
 * @property  {Color}   [backgroundBorderColor]   color of the background rectangle border
 * @property  {number}  [backgroundBorderWidth]   width of the background rectangle borders
 */

TextGlyph.Options =
  {
    //////////////////////////////////////
    // DEFAULT
    //////////////////////////////////////

    /**
     * These example options ARE used.
     */
    DefaultTextGlyphOptions:
      {
        glyphType: TextGlyph,

        minAdaptiveScaleCorrectionDistance: 0.001,
        maxAdaptiveScaleCorrectionDistance: 15,

        adaptiveScaleMultiplier: 50,
        adaptiveScaleDistanceExponent: 1/1.2,

        glyphSize: new THREE.Vector3(0.025,0.025,0.025),

        // desired width and height in pixels when the text glyph sprite is
        // rendered using an ortho camera and
        // either `GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` or
        // `GlyphScaleMode.KEEP_SAME_SIZE`
        //
        // note: it's a 2D vector, but the important number is its Y-field; X-field
        // should be same (actually, the sprite won't have pixel width set to
        // X-field since the size is dynamic; however, it will have pixel height
        // set to Y-field)
        //
        // note 2: beware that text doesn't cover the whole sprite, so even
        // though the sprite may have height of 32px, the actual text will be
        // somewhat around 16px
        orthoSpriteDesiredGlyphSizeInPx: new Vector2 (32, 32),
      },

    /**
     * These example options ARE used!
     * If some property is missing from the options object that is used to
     * instantiate the text glyph, the values of that property is inferred from
     * the default font options.
     */
    DefaultTextGlyphFontOptions:
      {
        fontFamily: "Arial",
        fontSize: 24,
        textColor: new ColorRGBA (new THREE.Color(255, 255, 255), 1.0),

        // the text outline is drawn - helps with text readability when
        // the point cloud isn't colored
        drawTextOutline: true,
        textOutlineColor: new ColorRGBA (new THREE.Color(0, 0, 0), 1.0),
        textOutlineWidth: 2,

        // the background is not drawn...
        drawBackground: false,
        // ... but it's defined, so if we later choose to draw the background,
        // we can!
        // (if we don't provide values for background in font options, the
        // following values will be used)
        backgroundColor: new ColorRGBA (new THREE.Color(40, 40, 40), 1.0),
        backgroundBorderColor: new ColorRGBA (new THREE.Color(200, 200, 200), 1.0),
        backgroundBorderWidth: 1,
      },

    //////////////////////////////////////
    // GRAPH NODES
    //////////////////////////////////////

    GraphNodeCaptionOptions:
      {
        glyphType: TextGlyph,

        minAdaptiveScaleCorrectionDistance: 0.001,
        maxAdaptiveScaleCorrectionDistance: 15,

        adaptiveScaleMultiplier: 50,
        adaptiveScaleDistanceExponent: 1/1.2,

        glyphSize: new THREE.Vector3(0.025,0.025,0.025),

        // desired width and height in pixels when the text glyph sprite is
        // rendered using an ortho camera and
        // either `GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` or
        // `GlyphScaleMode.KEEP_SAME_SIZE`
        //
        // note: it's a 2D vector, but the important number is its Y-field; X-field
        // should be same (actually, the sprite won't have pixel width set to
        // X-field since the size is dynamic; however, it will have pixel height
        // set to Y-field)
        //
        // note 2: beware that text doesn't cover the whole sprite, so even
        // though the sprite may have height of 32px, the actual text will be
        // somewhat around 16px
        orthoSpriteDesiredGlyphSizeInPx: new Vector2 (32, 32),
      },

    GraphNodeCaptionFontOptions:
      {
        fontFamily: "Arial",
        fontSize: 20,
        textColor: new ColorRGBA (new THREE.Color(255, 0, 0), 1.0),

        drawBackground: true,
        backgroundColor: new ColorRGBA (new THREE.Color(0, 0, 255), 0.2),
        backgroundBorderColor: new ColorRGBA (new THREE.Color(255, 255, 0), 0.7),
        backgroundBorderWidth: 1,
      },

    //////////////////////////////////////
    // ANGLE MEASUREMENT
    //////////////////////////////////////

    AngleMeasurementCaptionOptions:
      {
        glyphType: TextGlyph,

        minAdaptiveScaleCorrectionDistance: 0.001,
        maxAdaptiveScaleCorrectionDistance: 15,

        adaptiveScaleMultiplier: 50,
        adaptiveScaleDistanceExponent: 1/1.2,

        glyphSize: new THREE.Vector3(0.025,0.025,0.025),

        // desired width and height in pixels when the text glyph sprite is
        // rendered using an ortho camera and
        // either `GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` or
        // `GlyphScaleMode.KEEP_SAME_SIZE`
        //
        // note: it's a 2D vector, but the important number is its Y-field; X-field
        // should be same (actually, the sprite won't have pixel width set to
        // X-field since the size is dynamic; however, it will have pixel height
        // set to Y-field)
        orthoSpriteDesiredGlyphSizeInPx: new Vector2 (32, 32),
      },

    AngleMeasurementCaptionFontOptions:
      {
        fontFamily: "Arial",
        fontSize: 24,
        textColor: new ColorRGBA (new THREE.Color(170, 255, 170), 1.0),

        // slight dark outline makes it readable even against very light backgrounds
        drawTextOutline: true,
        textOutlineColor: new ColorRGBA (new THREE.Color(0, 0, 0), 1.0),
        textOutlineWidth: 2.0,
      },

    //////////////////////////////////////
    // AREA MEASUREMENT
    //////////////////////////////////////

    // (default text glyph options used)

    AreaMeasurementCaptionFontOptions:
      {
        fontFamily: "Arial",
        fontSize: 24,
        textColor: new ColorRGBA (new THREE.Color(255, 150, 203), 1.0),

        drawBackground: true,
        backgroundColor: new ColorRGBA (new THREE.Color(60, 70, 200), 0.8),
        backgroundBorderColor: new ColorRGBA (new THREE.Color(200, 200, 200), 1.0),
        backgroundBorderWidth: 1,
      },

    //////////////////////////////////////
    // VOLUME MEASUREMENT
    //////////////////////////////////////

    // (default text glyph options used)

    VolumeMeasurementCaptionFontOptions:
      {
        fontFamily: "Arial",
        fontSize: 24,
        textColor: new ColorRGBA (new THREE.Color(255, 255, 255), 1.0),

        drawBackground: true,
        backgroundColor: new ColorRGBA (new THREE.Color(128, 128, 128), 0.7),
        backgroundBorderColor: new ColorRGBA (new THREE.Color(64, 64, 64), 1.0),
        backgroundBorderWidth: 1,
      },
  };

export {TextGlyph};
