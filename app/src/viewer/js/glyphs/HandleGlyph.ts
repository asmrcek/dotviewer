import {
  Vector3,
} from "three";
import {Glyph} from "./Glyph";
import {
  GREEN_BASIC_MATERIAL,
  GREEN_TRANS_MATERIAL,
  BOX_HANDLER_RESIZE_AND_MOVE_MESH,
  UNIT_POINT_GEOMETRY,
  VisualizationAppearance,
  YELLOW_BASIC_MATERIAL,
  VERY_LIGHT_BLUE_TRANS_MATERIAL,
  LIGHT_BLUE_TRANS_MATERIAL, PLAIN_BOX_VOLUME_HANDLER_RESIZE_AND_MOVE_MESH
} from "../other/VisualizationAppearance";
import {Axes, GlyphScaleMode} from "../../../types/enums";

////////////////////////////////////////////////////////////////////////////////

/**
 * Glyph used for draggable "handles" of limitbox and similar.
 */
class HandleGlyph extends Glyph
{
  protected CLASS_NAME = "[HandleGlyph]";

  constructor ({
                 ownerObject, placement, masterCamera, appControl,
                 uiInterfaceForViewer, applicationWindow, options, store,
  })
  {
    super ({...arguments[0]});

    //////////////////////////////////////////////////////////

    /**
     * Information container with handler area and surface. It's guaranteed
     * that this container has up-to-date values.
     *
     * @type {BoxGeometricStats}
     * @private
     */
    this._handlerBoxGeometricStats = ownerObject.getGeometricStats();

    /**
     * Information container with area and surface of volume which owns the
     * handler. For example, if handler glyph belongs to the limitbox, then
     * this will contain a reference to the limitbox volume geometric stats.
     *
     * @type {BoxGeometricStats}
     * @private
     */
    this._handlerParentBoxGeometricStats = ownerObject.getParentBoxVolume().getGeometricStats();

    /**
     * To which side of the handler (handler is box) this handler
     * belongs - either X, Y or Z.
     *
     * @type {Axes}
     * @private
     */
    this._handlerSideAxis = ownerObject.getManipulationAxis();

    /**
     * How much size of parent volume box size can handler have (if 0.5,
     * and volume has dimensions 5x5x5, then it means handler can have
     * dimensions at most 2.5 x 2.5 x 2.5).
     * Currently it's same for each dimension, but can be easily extended.
     *
     * @type {number}   number in range [0,1], 0.2 means 20% size of parent volume side etc.
     * @private
     */
    this._maxHandlerSizeInDimensions = options.maxHandlerSizeInDimensions;

    /**
     * How much has to be handle mesh scaled in order for it to have sides
     * which are not too big, i.e. each side has
     * at most _maxHandlerSizeInDimensions size of the parent volume.
     * Computed dynamically.
     *
     * @type {Vector3}
     * @private
     */
    this._tooBigSideAvoidanceScale = new Vector3();

    /**
     * Ratio between x, y, z sizes of handler box and parent volume
     * box (i.e. handler.x / parent.x etc.).
     * Computed dynamically.
     *
     * @type {Vector3}
     * @private
     */
    this._handlerSideToParentBoxFraction = new Vector3();

    /**
     * Scale of the handle mesh with no correction applied for too big sides.
     *
     * @type {Vector3}
     */
    this.meshScaleWithoutTooBigSideAvoidanceScale = new Vector3 (1,1,1);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * The difference against the superclass method is that we save into the
   * .meshScaleWithoutTooBigSideAvoidanceScale.
   */
  _composeMeshScale ()
  {
    // this check must be there, because when the instance of HandleGlyph is
    // being created, ._composeMeshScale() is called from the Glyph
    // constructor; however, the .meshScaleWithoutTooBigSideAvoidanceScale hasn't
    // yet been created since the constructor of HandleGlyph haven't yet returned
    // from the call to super (i.e. from the call to Glyph constructor)
    // ... can't think of better way to avoid the issue (I should have followed
    // the "favor composition over inheritance" rule, but too late for it now)
    if (this.meshScaleWithoutTooBigSideAvoidanceScale)
    {
      this.meshScaleWithoutTooBigSideAvoidanceScale
          .copy (this.meshScale)
          .multiply (this._meshBaseScale)
          .multiplyScalar (this._glyphScaleModifier);
    }
  }

  /**
   * Modifies scale of the handler glyph such that it has "correct" size, which
   * in our case means that it maintains its square shape at all times, even
   * when e.g. the face of box on which it's placed is a thin rectangle.
   */
  ensureCorrectHandlerSize()
  {
    // perform only if camera distance has been recomputed
    // note that if handler is moved, camera distance is forced
    // to be recomputed, which means that this branch will be performed when:
    // - either handler is moved, or
    // - when it was not moved but the view was zoomed or something like that
    //
    // it will NOT be performed if view has not changed!
    if (this._lastDistanceRecomputationFrame === this._masterCamera.getCurrentFrame())
    {
      // compare size of handler box VS parent volume box, in each dimension
      this._handlerSideToParentBoxFraction.copy (this._handlerBoxGeometricStats.boxSize)
          .divide (this._handlerParentBoxGeometricStats.boxSize);

      // for each dimension, compute scale which ensures that the handler
      // occupies exactly MAX_HANDLER_SIZE_IN_DIMENSION size of the parent
      // volume box side (i.e. it is not too big)
      // (note: for derivation of the formula, see BoxGeometrixStats.js at
      // the bottom, the commented out parts with computeSurfaceScaleWhichEqualsTo())
      this._tooBigSideAvoidanceScale
          .set (
            1 / this._handlerSideToParentBoxFraction.x,
            1 / this._handlerSideToParentBoxFraction.y,
            1 / this._handlerSideToParentBoxFraction.z
          )
          .multiplyScalar (this._maxHandlerSizeInDimensions);

      // copy mesh scale which has not been corrected for too big sides
      this.glyphMesh.scale
          .copy (this.meshScaleWithoutTooBigSideAvoidanceScale);

      ////////////////////////////////////////////
      // CORRECTION OF TOO BIG SIDES OF HANDLER
      ////////////////////////////////////////////

      //// OPTION 1: each dimension will scale independently
      //// (handler can thus became prolonged, i.e. rectangular)
      //
      //if (this._tooBigSideAvoidanceScale.x < 1)
      //{
      //  this.mesh.scale.x *= this._tooBigSideAvoidanceScale.x;
      //}
      //
      //if (this._tooBigSideAvoidanceScale.y < 1)
      //{
      //  this.mesh.scale.y *= this._tooBigSideAvoidanceScale.y;
      //}
      //
      //if (this._tooBigSideAvoidanceScale.z < 1)
      //{
      //  this.mesh.scale.z *= this._tooBigSideAvoidanceScale.z;
      //}

      // OPTION 2: we will scale uniformly by the smallest dimension scale
      // (handler will retain it original squarish size,
      // but can became very small)
      // (note: we can write it nicely using Math.min, since we care only
      // about scales < 1)
      let smallestDimesionScale;

      // we have to leave out side on which the handler belongs - otherwise,
      // when that parent box's side is very small (e.g. 0.01),
      // the smallestDimensionScale would be also such small,
      // but we don't want that!
      switch (this._handlerSideAxis)
      {
        case Axes.X:
        {
          smallestDimesionScale = Math.min (1, this._tooBigSideAvoidanceScale.y, this._tooBigSideAvoidanceScale.z);
        }
          break;

        case Axes.Y:
        {
          smallestDimesionScale = Math.min (1, this._tooBigSideAvoidanceScale.x, this._tooBigSideAvoidanceScale.z);
        }
          break;

        case Axes.Z:
        {
          smallestDimesionScale = Math.min (1, this._tooBigSideAvoidanceScale.x, this._tooBigSideAvoidanceScale.y);
        }
          break;
      }

      // ok, we chose the smallestDimensionScale, but we actually haven't
      // checked if the scale is "legit" and we shall apply it
      // (scales > 1 are not legit, because in that case,
      // the sides are NOT too big)
      if (smallestDimesionScale < 1)
      {
        this.glyphMesh.scale.multiplyScalar (smallestDimesionScale);
      }
    }
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

///////////////////////////////////////////////////////////////////////////
// OPTIONS
///////////////////////////////////////////////////////////////////////////

/**
 * Default options for a Handler Glyph. Almost the same as default options for
 * the Glyph with a few exceptions:
 *
 * maxHandlerSizeInDimensions is used instead of maxAdaptiveScaleCorrectionDistance.
 *
 *
 * @typedef   {Object}  HandlerGlyphOptions
 * @property  {number}  maxHandlerSizeInDimensions]    number between [0,1] that makes sure that if the camera is too far from the glyph, the glyph will not be bigger than handler's parent volume, but it will e.g. occupy at most 50% of its size
 */

HandleGlyph.Options =
  {
    /**
     * Just and example how default options for a handler glyph could look.
     * This options object is actually never used.
     */
    DefaultHandlerGlyphOptions:
      {
        glyphType: HandleGlyph,

        glyphGeometry: UNIT_POINT_GEOMETRY,
        glyphMaterial: YELLOW_BASIC_MATERIAL,

        glyphHoverMaterial: GREEN_BASIC_MATERIAL,

        // this makes sure that if the camera is too far from the glyph,
        // the glyph will not be bigger than handler's parent volume, but it
        // will e.g. occupy at most 50% of its size
        maxHandlerSizeInDimensions: 0.5,

        glyphScaleMode: GlyphScaleMode.KEEP_SAME_SIZE,
      },

    /**
     * Options used to create handler glyphs for the limitbox.
     */
    LimitboxHandleOptions:
      {
        glyphType: HandleGlyph,

        // TODO deprecated
        //glyphMixinKind: LimitboxHandleGlyphKind,

        glyphMesh: BOX_HANDLER_RESIZE_AND_MOVE_MESH,

        glyphHoverMaterial: GREEN_TRANS_MATERIAL,

        maxHandlerSizeInDimensions: 0.5,

        glyphSize: new Vector3 (0.15, 0.15, 0.15),

        glyphScaleMode: GlyphScaleMode.KEEP_SAME_SIZE,
      },

    /**
     * Options used to create handler glyphs for plain box volumes.
     */
    PlainBoxVolumeHandleOptions:
      {
        glyphType: HandleGlyph,

        // TODO deprecated
        //glyphMixinKind: LimitboxHandleGlyphKind,

        glyphMesh: PLAIN_BOX_VOLUME_HANDLER_RESIZE_AND_MOVE_MESH,

        //glyphMaterial: LIGHT_BLUE_TRANS_MATERIAL,

        glyphHoverMaterial: VERY_LIGHT_BLUE_TRANS_MATERIAL,

        maxHandlerSizeInDimensions: 0.5,

        glyphSize: new Vector3 (0.15, 0.15, 0.15),

        glyphScaleMode: GlyphScaleMode.KEEP_SAME_SIZE,
      },
  };

////////////////////////////////////////////////////////////////////////////////

export {HandleGlyph};
