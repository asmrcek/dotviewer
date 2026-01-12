import * as THREE from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Holds information about various geometry statistics of the box,
 * i.e. surface, volume.
 */
class BoxGeometricStats
{
  /**
   *
   * @param         {Object3D}  [boxInfo]   reference to the vector that determines box size; creates its own vector if not defined
   */
  constructor (boxInfo)
  {
    /**
     *
     * @type {number}
     */
    this.id = BoxGeometricStats._cntInstances++;

    /**
     * Vector that determines box size (usually a .scale property of some
     * object - note that this object does not have to be an actual box,
     * it can be some type of scene graph root).
     *
     * @type {Vector3}
     */
    this.boxSize = boxInfo || new THREE.Vector3();

    /**
     * Total volume of the box.
     *
     * @type {number}
     */
    this.boxVolume = 0;

    /**
     * Total surface of the box (sum of surfaces of all 6 faces).
     *
     * @type {number}
     */
    this.boxSurface = 0;

    /**
     * Surface of the box faces. Note that although box has always 6 faces,
     * there are always two faces (across each other) which have same size,
     * thus there are only 3 unique faces.
     *
     * @type {Vector3}
     */
    this.surfaceOfFaces = new THREE.Vector3();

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
   *
   * @private
   */
  _computeSurface ()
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
   *
   * @private
   */
  _computeVolume ()
  {
    this.boxVolume = this.boxSize.x * this.boxSize.y * this.boxSize.z;
  }

  //////////////////////////////////////////////////////////////////////////////
  // STATS UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // TODO it seems it's actually not used?
  /**
   * Scales the box by given (uniform) amount and recomputes all stats
   * accordingly. This is used e.g. in case of _glyphScaleModifier, which
   * is used to scale size of the handlers on limitbox.
   *
   * @param {number}  uniformScaleFactor    size of each box side will be scaled (= multiplied) by this number
   */
  scale (uniformScaleFactor)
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
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * @type {number}
 * @private
 */
BoxGeometricStats._cntInstances = 0;

////////////////////////////////////////////////////////////////////////////////

export {BoxGeometricStats};
