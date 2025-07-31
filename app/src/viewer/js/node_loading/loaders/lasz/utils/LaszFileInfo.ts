import {SVector3} from "../../../../../../types/types";

////////////////////////////////////////////////////////////////////////////////

export type LaszFileInfoOpts =
  {
    laszFileArrayBuffer: LaszFileInfo["laszFileArrayBuffer"],
    pointFormatId: LaszFileInfo["pointFormatId"],
    pointsStructSize: LaszFileInfo["pointsStructSize"],
    pointsCount: LaszFileInfo["pointsCount"],
    scale: LaszFileInfo["scale"],
    offset: LaszFileInfo["offset"],
    mins: LaszFileInfo["mins"],
    maxs: LaszFileInfo["maxs"],
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Container which holds information about the LAS/LAZ file. Used by LAS/LAZ
 * file loaders.
 */
class LaszFileInfo
{
  /**
   * Buffer with contents of LAS/LAZ file.
   */
  laszFileArrayBuffer: ArrayBuffer | SharedArrayBuffer;

  /**
   * Point format of LAS/LAZ file.
   */
  pointFormatId: number;

  /**
   * Size of one point record in bytes.
   */
  pointsStructSize: number;

  /**
   * Number of points in the LAS/LAZ file.
   */
  pointsCount: number;

  /**
   * Scale which shall be applied to coordinates stored in LAS/LAZ
   * to obtain real coordinates.
   */
  scale: SVector3;

  /**
   * Offset of points. Usually zero 3D vector.
   */
  offset: SVector3;

  /**
   * 3D vector of minimal X, Y, Z coordinates (unscaled).
   */
  mins: SVector3;

  /**
   * 3D vector of maximal X, Y, Z coordinates (unscaled).
   */
  maxs: SVector3;

  /**
   * [DEV]
   */
  private readonly _decoder: LasPointFormatReader;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      laszFileArrayBuffer,
      pointFormatId,
      pointsStructSize,
      pointsCount,
      scale,
      offset,
      mins,
      maxs
    }: LaszFileInfoOpts)
  {
    this.laszFileArrayBuffer = laszFileArrayBuffer;
    this.pointFormatId = pointFormatId;
    this.pointsStructSize = pointsStructSize;
    this.pointsCount = pointsCount;
    this.scale = scale;
    this.offset = offset;
    this.mins = mins;
    this.maxs = maxs;

    this._decoder = LaszFileInfo._dev_pointFormatReaders[pointFormatId];
  }

  /**
   * [DEV] Retrieves information about the index-th LAS/LAZ point.
   * The function is actually not used, it's only for potential debugging.
   * We do more efficient parsing in NodeProcessing.js
   *
   * @param   index   index of point for which we want to know info (such as position, color, ...)
   */
  getPoint (index: number): LasPointInfo
  {
    if (index < 0 || index >= this.pointsCount)
    {
      throw new Error (`LAS/LAZ error: Point index ${index} is out of range. Allowed range is ${0} to ${this.pointsCount}.`);
    }

    const dataViewForPoint = new DataView (this.laszFileArrayBuffer, index * this.pointsStructSize, this.pointsStructSize);
    return this._decoder (dataViewForPoint);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] Functions for different LAS/LAZ point storage formats that are able
   * to retrieve information about the point from the LAS/LAZ file. Currently
   * used only for debugging/development if we want info about a specific point.
   * We do more efficient parsing in NodeProcessing.
   */
  private static _dev_pointFormatReaders: { [pointStorageFormat: number]: LasPointFormatReader } =
    {
      0: (dataView: DataView) =>
      {
        return {
          position      : [
            dataView.getInt32 (0, true),
            dataView.getInt32 (4, true),
            dataView.getInt32 (8, true)
          ],
          intensity     : dataView.getUint16 (12, true),
          classification: dataView.getUint8 (16),
        };
      },

      1: (dataView: DataView) =>
      {
        return {
          position      : [
            dataView.getInt32 (0, true),
            dataView.getInt32 (4, true),
            dataView.getInt32 (8, true)
          ],
          intensity     : dataView.getUint16 (12, true),
          classification: dataView.getUint8 (16),
        };
      },

      2: (dataView: DataView) =>
      {
        return {
          position      : [
            dataView.getInt32 (0, true),
            dataView.getInt32 (4, true),
            dataView.getInt32 (8, true)
          ],
          intensity     : dataView.getUint16 (12, true),
          classification: dataView.getUint8 (16),
          color         : [
            dataView.getUint16 (20, true),
            dataView.getUint16 (22, true),
            dataView.getUint16 (24, true)
          ]
        };
      },

      3: (dataView: DataView) =>
      {
        return {
          position      : [
            dataView.getInt32 (0, true),
            dataView.getInt32 (4, true),
            dataView.getInt32 (8, true)
          ],
          intensity     : dataView.getUint16 (12, true),
          classification: dataView.getUint8 (16),
          color         : [
            dataView.getUint16 (28, true),
            dataView.getUint16 (30, true),
            dataView.getUint16 (32, true)
          ]
        };
      }
    };
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Function for retrieving information about the point to which the provided
 * data view points to.
 */
type LasPointFormatReader =
  {
    /**
     * @param dataView  data view (into LAS/LAZ file array buffer) for the desired point record (view starts at the first attribute for the point)
     */
    (dataView: DataView): LasPointInfo,
  };

/**
 * Information about a LAS/LAZ point such as position, color etc.
 */
type LasPointInfo =
  {
    position: SVector3,
    intensity: number,
    classification: number,

    // color isn't defined in some LAS/LAZ point formats
    color?: SVector3,
  };

////////////////////////////////////////////////////////////////////////////////

export {LaszFileInfo};
