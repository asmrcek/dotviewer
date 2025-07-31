import {Vector3} from "three";

////////////////////////////////////////////////////////////////////////////////

// TODO privatize variables? or not?

/**
 * Holds information about various geometry statistics of the box,
 * i.e. surface, volume.
 */
class BoxGeometricStats
{
  /**
   * [DEV]
   */
  id = BoxGeometricStats._cntId++;

  /**
   * Vector that determines box size (usually a .scale property of some
   * object - note that this object does not have to be an actual box,
   * it can be some type of scene graph root).
   */
  boxSize: Vector3;

  /**
   * Total volume of the box.
   */
  boxVolume = 0;

  /**
   * Total surface of the box (sum of surfaces of all 6 faces).
   */
  boxSurface = 0;

  /**
   * Surface of the box faces. Note that although box has always 6 faces,
   * there are always two faces (across each other) which have same size,
   * thus there are only 3 unique faces.
   */
  surfaceOfFaces = new Vector3();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////
  
  /**
   * @param boxInfo   reference to the vector that determines box size; creates its own vector if not defined
   */
  constructor (boxInfo?: Vector3)
  {
    this.boxSize = boxInfo || new Vector3();

    ///////////////////////////////////////////////////
    // COMPUTE INITIAL VALUES
    ///////////////////////////////////////////////////

    this.computeAllStats();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // STATS COMPUTATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes all statistics (volume, surface, ...) for the box.
   */
  computeAllStats ()
  {
    this._computeSurface ();
    this._computeVolume ();
  }

  /**
   * Computes surface of the entire box. As a side effect, we also obtain
   * surfaces of box faces.
   */
  private _computeSurface ()
  {
    // first get surfaces of box faces (just 3 faces, the other 3 are same)
    this.surfaceOfFaces.set
    (
      this.boxSize.y * this.boxSize.z,
      this.boxSize.x * this.boxSize.z,
      this.boxSize.x * this.boxSize.y,
    );

    // total surface = sum surface of 3 unique faces and just multiply by 2,
    // since the other 3 are same
    this.boxSurface = 2 * (this.surfaceOfFaces.x + this.surfaceOfFaces.y + this.surfaceOfFaces.z);
  }

  /**
   * Computes volume of the box.
   */
  private _computeVolume ()
  {
    this.boxVolume = this.boxSize.x * this.boxSize.y * this.boxSize.z;
  }

  //////////////////////////////////////////////////////////////////////////////
  // STATS UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // FIXME it seems it's actually not used? Don't delete yet, potentially delete after glyphs refactor.
  /**
   * Scales the box by given (uniform) amount and recomputes all stats
   * accordingly. This is used e.g. in case of _glyphScaleModifier, which
   * is used to scale size of the handlers on limitbox.
   *
   * @param {number}  uniformScaleFactor    size of each box side will be scaled (= multiplied) by this number
   */
  scale_notUsed_but_dont_delete_yet (uniformScaleFactor)
  {
    // (just so we have correct values in all variables, but we won't be
    // recomputing stats classically using boxSize)
    this.boxSize.multiplyScalar (uniformScaleFactor);

    ///////////////////////
    // SURFACE UPDATE
    ///////////////////////

    const scaleFactorPow2 = uniformScaleFactor * uniformScaleFactor;

    // (note: to be fair, this saves multiply operations only if boxSize is
    // not scaled, so now we are not saving anything now)
    this.surfaceOfFaces.multiplyScalar (scaleFactorPow2);

    // both saves some ops
    this.boxSurface *= scaleFactorPow2;

    ///////////////////////
    // VOLUME UPDATE
    ///////////////////////

    this.boxVolume *= (scaleFactorPow2 * uniformScaleFactor);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  private static _cntId = 0;
}

////////////////////////////////////////////////////////////////////////////////

export {BoxGeometricStats};
