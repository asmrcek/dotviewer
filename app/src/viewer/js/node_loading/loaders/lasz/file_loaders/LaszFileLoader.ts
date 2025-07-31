import {LasHeaderInfo, LaszLoader_readInfo} from "../types";
import {WorkerPool} from "../../../../memory/worker_pool/WorkerPool";

////////////////////////////////////////////////////////////////////////////////

export type LaszFileLoaderOpts =
  {
    /**
     * Array buffer with contents of LAS/LAZ file.
     */
    laszFileArrayBuffer: LaszFileLoader["_laszFileArrayBuffer"],

    /**
     * LAS/LAZ file version as two-digit.
     */
    version: LaszFileLoader["_version"],

    /**
     * LAS/LAZ file version in the usual format like "1.3".
     */
    versionAsString: LaszFileLoader["_versionAsString"],

    /**
     * Storage format of points in the LAS/LAZ file.
     */
    pointFormatId: LaszFileLoader["_pointFormatId"],

    /**
     * TRUE for LAZ files, FALSE for LAS.
     */
    isCompressed: LaszFileLoader["_isCompressed"],
  };

export type LazFileLoaderOpts = LaszFileLoaderOpts &
  {
    lazDecompressorWorkerPool: WorkerPool,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Loader that is able to parse LAS/LAZ files. Instantiate it to read
 * a particular LAS/LAZ file.
 *
 * For information about LAS/LAZ format (which byte means what), refer to:
 *
 * "Making_LAS_an_Open_Standard_with_Compression.pdf"
 * (in "docs/" folder of the project, or search internet for this file)
 *
 * @link http://desktop.arcgis.com/en/arcmap/10.3/manage-data/las-dataset/lidar-point-classification.htm
 * @link http://www.asprs.org/wp-content/uploads/2010/12/LAS_Specification.pdf
 * @link http://www.asprs.org/wp-content/uploads/2010/12/LAS_1_4_r13.pdf
 */
abstract class LaszFileLoader
{
  //////////////////////////////////////////
  // LAS/LAZ CONTENTS
  //////////////////////////////////////////

  /**
   * Array buffer with contents of LAS/LAZ file.
   */
  protected _laszFileArrayBuffer: ArrayBuffer | null;

  //////////////////////////////////////////
  // LAS/LAZ FILE VERSION
  //////////////////////////////////////////

  /**
   * LAS/LAZ file version as two-digit. For example, version 1.3 will be
   * stored as 13 in this variable.
   */
  protected _version: number;

  /**
   * LAS/LAZ file version in the usual format like "1.3"
   */
  protected _versionAsString: string;

  //////////////////////////////////////////
  // LAS/LAZ POINT STORAGE FORMAT
  //////////////////////////////////////////

  /**
   * Storage format of points in the LAS/LAZ file (e.g. 2).
   */
  protected _pointFormatId: number;

  /**
   * Flag whether the file is compressed (it's LAZ) or uncompressed (it's LAS).
   */
  protected _isCompressed: boolean;

  //////////////////////////////////////////

  /**
   * Object with information about LAS/LAZ file header.
   */
  protected _header: LasHeaderInfo = null;

  /**
   * Indicates whether the file is currently opened. Actually takes affect only
   * in case of LAZ - which are processed by Web Workers, LAS files need not
   * to be decoded, so reading from them is a synchronous operation that happens
   * right away.
   */
  protected _isOpen: boolean = false;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor ({
                 laszFileArrayBuffer,
                 version,
                 versionAsString,
                 pointFormatId,
                 isCompressed,
  }: LaszFileLoaderOpts)
  {
    this._laszFileArrayBuffer = laszFileArrayBuffer;
    this._version = version;
    this._versionAsString = versionAsString;
    this._pointFormatId = pointFormatId;
    this._isCompressed = isCompressed;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isOpened()
  {
    return this._isOpen;
  }

  setOpenedToFalseAfterErrorWhileClosing()
  {
    this._isOpen = false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Opens the LAS/LAZ file.
   */
  abstract open (): Promise<boolean>;

  /**
   * Retrieves the header of the LAS/LAZ file.
   */
  abstract getHeader (): Promise<LasHeaderInfo>;

  /**
   * Reads (pointsCount * skip) points in total, but returned buffer will
   * contain only every skip-th point. Example:
   *
   * readData (3,2) ->
   *
   * reads point 0 - will be in returned buffer
   * reads point 1 - skipped
   * reads point 2 - will be in returned buffer
   * reads point 3 - skipped
   * reads point 4 - will be in returned buffer
   * reads point 5 - skipped
   *
   * If skip = 1, it's easy: it will read pointsCount-th points, and each of
   * those will be in the returned buffer.
   *
   * @property  pointsCount   total number of (pointsCount * skip) points will be read
   * @property  skip          only every skip-th point from total of (pointsCount * skip)-th points will be included in returned result
   */
  abstract readData (pointsCount: number, skip: number): Promise<LaszLoader_readInfo>;

  /**
   * Closes the LAS/LAZ file.
   */
  abstract close (): Promise<boolean>;

  protected _updateHeaderInfoAboutReadPoints (cntPointReadSoFar: number)
  {
    this._header.cntPointReadSoFar += cntPointReadSoFar;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LaszFileLoader};
