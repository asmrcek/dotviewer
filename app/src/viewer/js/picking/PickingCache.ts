import {Vector2, Vector3} from "three";
import {PointInformation} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Cache that holds the information about the last picked point.
 * Since we may need an information about the point under the current mouse
 * coordinates multiple times at one moment, we use this cache to prevent
 * unnecessary computations.
 */
class PickingCache
{
  /**
   * Version of the picking map from which the last picked point info is
   * valid. We must keep track of this so we know that the cache contains
   * outdated info when picking map changes.
   */
  usedPickingMapVersion = -1;

  /**
   * Coordinates at which the last picked point was picked. Again, we must
   * keep track of this so we know that the cache contains the correct point.
   * We cannot return point info for different coordinates, can we :)?
   */
  coordinatesUsedForPicking = new Vector2 (-9999, -9999);

  /**
   * The (global) point id of the last picked point.
   */
  pickedPointId = -1;

  /**
   * The position of the last picked point. Should be in the world
   * coordinates.
   */
  pickedPointPosition = new Vector3 ();

  /**
   * Information about the last picked point.
   *
   * @type {PointInformation}
   */
  pickedPointInformation: PointInformation = null;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // (empty)
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getLastPickedPointInformation (): PointInformation | null
  {
    return this.pickedPointInformation;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // QUERYING CACHE STATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns TRUE if the last picked point exists (maybe we didn't pick any
   * point since the mouse clicked into empty space).
   */
  isSomePointPicked ()
  {
    return (this.pickedPointId !== 0);
  }

  /**
   * Verifies that we can use the info about the point from the cache, i.e.
   * if it's still actual.
   *
   * @param   curPickingMapVersion      version of the current picking map that is used by the application
   * @param   pointPickingCoordinates   coordinates for which we want to know if there is some point
   */
  isPointInCacheValid (curPickingMapVersion: number, pointPickingCoordinates: Vector2): boolean
  {
    // cache contains info relevant to different picking map than
    // the current one
    if (this.usedPickingMapVersion !== curPickingMapVersion)
    {
      return false;
    }

    // cache contains info relevant to different coordinates
    if (!this.coordinatesUsedForPicking.equals (pointPickingCoordinates))
    {
      return false;
    }

    return true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // LOOKUP INTO CACHE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Tries to retrieve point id of the point under the given mouse coordinates.
   *
   * @param   curPickingMapVersion      version of the current picking map that is used by the application
   * @param   pointPickingCoordinates   coordinates for which we want to know if there is some point
   * @returns                           point id of the last picked point, or -1 if the point id cannot have been retrieved (e.g. because the info related to last picked point in cache is no longer actual/valid)
   */
  lookForPickedPointId (curPickingMapVersion: number, pointPickingCoordinates: Vector2): number
  {
    if (!this.isPointInCacheValid (curPickingMapVersion, pointPickingCoordinates))
    {
      return -1;
    }

    // ok, the cache contains info for same picking map and same coordinates
    return this.pickedPointId;
  }

  /**
   * Updates the cache with the last picked point.
   * Should be called after each picking of points.
   *
   * @param curPickingMapVersion      version of the picking map that was used during the picking of the point (usually it's the current version of the picking map)
   * @param pointPickingCoordinates   mouse coordinates under which the picked point lie
   * @param pickedPointId             point id of the picked point
   * @param pickedPointPosition       position (in the world coordinates) of the picked point
   * @param pickedPointInformation    pickedPointInformation
   */
  updatePickingCache (curPickingMapVersion: number, pointPickingCoordinates: Vector2, pickedPointId: number, pickedPointPosition: Vector3, pickedPointInformation: PointInformation)
  {
    this.usedPickingMapVersion = curPickingMapVersion;

    this.coordinatesUsedForPicking.copy (pointPickingCoordinates);

    this.pickedPointId = pickedPointId;

    if (pickedPointPosition)
    {
      this.pickedPointPosition.copy (pickedPointPosition);
    }

    this.pickedPointInformation = pickedPointInformation;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PickingCache};
