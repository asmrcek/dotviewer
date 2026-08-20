import {
  Vector3,
  Sprite,
  TextureLoader,
  SpriteMaterial, Vector2,
} from "three";
import {Glyph} from "./Glyph";
import {GraphNodeGlyphKind} from "./GraphNodeGlyphKind";

import cameraTargetImage from "../../../../assets/viewer/sprites/camera-target.svg";
import pointCrossImage from "../../../../assets/viewer/sprites/point-cross.svg";
import pointCrossHoverImage from "../../../../assets/viewer/sprites/point-cross-hover.svg";
import {GlyphScaleMode} from "../../../types/enums";

////////////////////////////////////////////////////////////////////////////////

/**
 * Glyph which displays an image (i.e. sprite).
 */
class SpriteGlyph extends Glyph
{
  protected CLASS_NAME = "[SpriteGlyph]";

  constructor (
    {
      ownerObject, placement, masterCamera, appControl, uiInterfaceForViewer,
      applicationWindow, store, options
    })
  {
    ///////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////

    // no material specified
    if (!options.glyphMaterial)
    {
      if (options.spriteImage)
      {
        // (we can modify the original options object, it won't cause problems)
        options.glyphMaterial = SpriteGlyph._createSpriteMaterial (options.spriteImage);

        // TODO do also for hover
        if (typeof options.depthFunc !== "undefined")
        {
          options.glyphMaterial.depthFunc = options.depthFunc;
        }
      }
      else
      {
        throw new Error("Neither SpriteGlyph material, nor image specified! Cannot create SpriteGlyph.");
      }
    }
    // material was specified, so we don't have to do anything extra,
    // but for safety reasons, check if the material is of the correct type
    else if (options.glyphMaterial.constructor !== SpriteMaterial)
    {
      throw new Error("SpriteGlyph material is not of THREE.SpriteMaterial type. Cannot create SpriteGlyph.");
    }

    // (same for hover material)
    if (!options.glyphHoverMaterial)
    {
      if (options.spriteHoverImage)
      {
        // (we can modify the original options object, it won't cause problems)
        options.glyphHoverMaterial = SpriteGlyph._createSpriteMaterial (options.spriteHoverImage);
      }
      else
      {
        console.warn("Neither SpriteGlyph hover material, nor hover image specified - using normal Sprite appearance for hover.");

        options.glyphHoverMaterial = options.glyphMaterial;
      }
    }
    else if (options.glyphMaterial.constructor !== SpriteMaterial)
    {
      throw new Error("SpriteGlyph material is not of THREE.SpriteMaterial type. Cannot create SpriteGlyph.");
    }

    ///////////////////////////////////////////
    // CONSTRUCTOR
    ///////////////////////////////////////////

    super ({...arguments[0]});

    // TODO debug
    SpriteGlyph.instances.push (this);
  }

  /*onMouseOver (event)
  {
    console.log("sprite glyph onmouseover");
  }*/

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UTILITY FUNCTIONS FOR CREATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a sprite material with the given image.
   *
   * @param   {string}                spriteImage    path to image which shall be used as a texture in the new sprite material
   * @returns {SpriteMaterial}
   * @private
   */
  static _createSpriteMaterial (spriteImage)
  {
    // note: Three.js internally caches image, so if we have already requested
    // the same image in the past, it will just be grabbed from the cache
    const map = new TextureLoader().load (spriteImage, function onSpriteImageLoad (loadedSpriteImage)
    {
      // assign loaded image
      material.map = loadedSpriteImage;

      // make the sprite visible again (we hide it until it's loaded, see below)
      material.visible = true;
      material.needsUpdate = true;
    });

    const material = new SpriteMaterial
                            (
                              {
                                map: map,
                                color: 0xffffff,
                              }
                            );

    // just to be sure that the sprite won't be rendered until the map is loaded
    material.visible = false;

    return material;
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

// TODO [DEV] debug
SpriteGlyph.instances = [];

//////////////////////////////////////////////////////////////////////////////
// OPTIONS
//////////////////////////////////////////////////////////////////////////////

/**
 * Usually, options for creating a sprite will specify sprite normal image, and
 * sprite image for hover situation. Then when creating the SpriteGlyph, the
 * static SpriteGlyph._createSpriteMaterial() method will be called for both
 * images and it will create .glyphMaterial and .glyphHoverMaterial from them.
 *
 * However, it's not necessary for the options to contain sprite images. It can
 * already contain materials (created from images), and the whole calling of
 * the SpriteGlyph._createSpriteMaterial() is then skipped.
 *
 * @typedef   {Object}      SpriteGlyphOptions
 * @property  {string}      [spriteImage]         path to the sprite image; however, if .glyphMaterial is specified, then this is ignored
 * @property  {string}      [spriteHoverImage]    path to the sprite image which is displayed on mouse hover; however, if .glyphHoverMaterial is specified, then this is ignored
 */

SpriteGlyph.Options =
  {
    /**
     * Example of default options for creating glyph
     * displaying an image (sprite). These are actually never used.
     */
    DefaultSpriteGlyphOptions:
      {
        glyphType: SpriteGlyph,
        glyphMesh: Sprite,

        // note: .glyphMaterial and .glyphHoverMaterial materials have to be of
        // THREE.SpriteMaterial type
        //glyphMaterial: VisualizationAppearance.YELLOW_BASIC_MATERIAL,
        //glyphHoverMaterial: VisualizationAppearance.GREEN_BASIC_MATERIAL,

        // if you don't specify material (or glyphHoverMaterial),
        // then new material with specified image will be created

        // (so if you specify material, then spriteImage is ignored, same for hover)
        spriteImage: pointCrossImage,
        spriteHoverImage: pointCrossHoverImage,
        // spriteImage: MiscUtils.getAssetPath ("sprites/point-cross.svg"),
        // spriteHoverImage: MiscUtils.getAssetPath ("sprites/point-cross-hover.svg"),
      },

    /**
     * Options for creating sprite glyphs used to visualize graph nodes.
     */
    GraphNodeOptions:
      {
        glyphType: SpriteGlyph,
        glyphMixinKind: GraphNodeGlyphKind,

        glyphMesh: Sprite,

        spriteImage: pointCrossImage,
        spriteHoverImage: pointCrossHoverImage,
        // spriteImage: MiscUtils.getAssetPath ("sprites/point-cross.svg"),
        // spriteHoverImage: MiscUtils.getAssetPath ("sprites/point-cross-hover.svg"),

        glyphMaterialAdditionalSettings:
          {
            // maybe we can set to true... however, when I had some debug half-transparent
            // objects in scene, sprites rendered "badly" over it, so I set it to false for now
            //depthTest: false,

            _dbg_isGraphNode: true,
            name: "graphnode"
          },

        glyphHoverMaterialAdditionalSettings:
          {
            //depthTest: false,
          },

        minAdaptiveScaleCorrectionDistance: 0.1,
        maxAdaptiveScaleCorrectionDistance: 15,

        adaptiveScaleDistanceExponent: 1/1.6,

        glyphSize: new Vector3 (0.05,0.05,0.05).multiplyScalar(1.75),

        // desired width and height in pixels when the graph node sprite is
        // rendered using an ortho camera and
        // either `GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` or
        // `GlyphScaleMode.KEEP_SAME_SIZE`
        // note: the actual cross drawn in `pointCrossImage` does not cover
        // the whole image (i.e. there's an empty space around image edges),
        // so don't be surprised that the cross will not visually appear
        // as 60x60 (it will appear roughly as 45x45 - but the sprite itself WILL
        // be exactly 60x60px)
        orthoSpriteDesiredGlyphSizeInPx: new Vector2 (60, 60),
      },

    /**
     * Options used for creating sprite glyph used to visualize the camera target.
     */
    CameraTargetOptions:
      {
        glyphType: SpriteGlyph,
        glyphMesh: Sprite,

        glyphMaterialAdditionalSettings:
          {
            // camera target should be always visible
            depthTest: false,
          },
        // [?] define the same additional settings for hover material? seems it's not needed

        //spriteImage: MiscUtils.getAssetPath ("sprites/camera-target.svg"),
        spriteImage: cameraTargetImage,
        //spriteImage: "assets/viewer/sprites/camera-target.svg",

        // FIXME delete :)
        curak: cameraTargetImage,

        // assets/viewer/sprites/camera-target.svg

        // we don't want to have hover image on camera target...
        spriteHoverImage: cameraTargetImage,

        //spriteHoverImage: "assets/viewer/sprites/camera-target.svg",

        glyphSize: new Vector3 (0.055, 0.055, 0.055),

        // desired width and height in pixels when the camera target sprite is
        // rendered using an ortho camera and
        // either `GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` or
        // `GlyphScaleMode.KEEP_SAME_SIZE`
        orthoSpriteDesiredGlyphSizeInPx: new Vector2 (32, 32),

        //

        // the glyph will retain it's size regardless of the distance to the camera
        glyphScaleMode: GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION,
      },
  };

////////////////////////////////////////////////////////////////////////////////

export {SpriteGlyph};
