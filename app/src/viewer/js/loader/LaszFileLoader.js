"use strict";

////////////////////////////////////////////////////////////////////////////////

/**
 * Abstract class for loader that is able to parse LAS/LAZ files.
 *
 * @abstract
 */
class LaszFileLoader
{
  /**
   * @param {ArrayBuffer} laszFileArrayBuffer   array buffer with contents of LAS/LAZ file
   * @param {number}      version               LAS/LAZ file version as two-digit
   * @param {string}      versionAsString       LAS/LAZ file version in the usual format like "1.3"
   * @param {number}      formatId              storage format of points in the LAS/LAZ file
   * @param {boolean}     isCompressed          TRUE for LAZ files, FALSE for LAS
   */
  constructor ({laszFileArrayBuffer, version, versionAsString, formatId, isCompressed})
  {
    //////////////////////////////////////////
    // LAS/LAZ CONTENTS
    //////////////////////////////////////////

    /**
     * Array buffer with contents of LAS/LAZ file.
     *
     * @type {ArrayBuffer}
     */
    this.laszFileArrayBuffer = laszFileArrayBuffer;

    //////////////////////////////////////////
    // LAS/LAZ FILE VERSION
    //////////////////////////////////////////

    /**
     * LAS/LAZ file version as two-digit. For example, version 1.3 will be
     * stored as 13 in this variable.
     * @type {number}
     */
    this.version = version;

    /**
     * LAS/LAZ file version in the usual format like "1.3"
     *
     * @type {string}
     */
    this.versionAsString = versionAsString;

    //////////////////////////////////////////
    // LAS/LAZ POINT STORAGE FORMAT
    //////////////////////////////////////////

    /**
     * Storage format of points in the LAS/LAZ file.
     *
     * @type {number}
     */
    this.formatId = formatId;

    /**
     * Flag whether the file is compressed (it's LAZ) or
     * uncompressed (it's LAS).
     *
     * @type {boolean}
     */
    this.isCompressed = isCompressed;

    //////////////////////////////////////////

    /**
     * Object with information about LAS/LAZ file header.
     *
     * @type {LasHeaderInfo}
     */
    this.header = null;
  }

  /**
   * Opens the LAS/LAZ file.
   */
  open ()
  {
    throw new Error("LaszFileLoader error: You need to override the function.");
  }

  /**
   * Retrieves the header of the LAS/LAZ file.
   *
   * @returns {LasHeaderInfo}
   */
  getHeader ()
  {
    throw new Error("LaszFileLoader error: You need to override the function.");
  }

  /**
   *
   * @typedef   {Object}      LaszLoader_readInfo
   * @property  {ArrayBuffer} buffer          buffer which contains points that have been read
   * @property  {number}      pointsCount     number of points which have been read
   * @property  {boolean}     hasMoreData     TRUE if there are some points in the LAZ file which has not yet been read
   */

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
   * @property  {number}    pointsCount   total number of (pointsCount * skip) points will be read
   * @property  {number}    skip          only every skip-th point from total of (pointsCount * skip)-th points will be included in returned result
   * @returns   {LaszLoader_readInfo}
   */
  readData (pointsCount, skip)
  {
    throw new Error("LaszFileLoader error: You need to override the function.");
  }

  /**
   * Closes the LAS/LAZ file.
   */
  close ()
  {
    throw new Error("LaszFileLoader error: You need to override the function.");
  }
}

////////////////////////////////////////////////////////////////////////////////
// LAS/LAZ FILE INFO CONTAINER
////////////////////////////////////////////////////////////////////////////////

/**
 * Container which holds information about the LAS/LAZ file. Used by LAS/LAZ
 * file loaders.
 */
class LaszFileInfo
{
  constructor ({laszFileArrayBuffer, pointsFormatId, pointsStructSize, pointsCount, scale, offset, mins, maxs})
  {
    /**
     * Buffer with contents of LAS/LAZ file.
     *
     * @type {ArrayBuffer}
     */
    this.laszFileArrayBuffer = laszFileArrayBuffer;

    /**
     * [DEV]
     *
     * @type {LasPointFormatReader}
     */
    this._decoder = LaszFileInfo._dev_pointFormatReaders[pointsFormatId];

    /**
     * Size of one point record in bytes.
     *
     * @type {number}
     */
    this.pointsStructSize = pointsStructSize;

    /**
     * Number of points in the LAS/LAZ file.
     *
     * @type {number}
     */
    this.pointsCount = pointsCount;

    /**
     * Scale which shall be applied to coordinates stored in LAS/LAZ
     * to obtain real coordinates.
     *
     * @type {number}
     */
    this.scale = scale;

    /**
     * Offset of points. Usually zero 3D vector.
     *
     * @type {number[]}
     */
    this.offset = offset;

    /**
     * 3D vector of minimal X, Y, Z coordinates (unscaled).
     *
     * @type {number[]}
     */
    this.mins = mins;

    /**
     * 3D vector of maximal X, Y, Z coordinates (unscaled).
     *
     * @type {number[]}
     */
    this.maxs = maxs;
  }

  /**
   * [DEV] Retrieves information about the index-th LAS/LAZ point.
   * The function is actually not used, it's only for potential debugging.
   * We do more efficient parsing in NodeProcessing.js
   *
   * @param   {number}        index   index of point for which we want to know info (such as position, color, ...)
   * @returns {LasPointInfo}
   */
  getPoint (index)
  {
    if (index < 0 || index >= this.pointsCount)
    {
      throw new Error (`LAS/LAZ error: Point index ${index} is out of range. Allowed range is ${0} to ${this.pointsCount}.`);
    }

    const dataViewForPoint = new DataView (this.laszFileArrayBuffer, index * this.pointsStructSize, this.pointsStructSize);
    return this._decoder (dataViewForPoint);
  }
}

/**
 * Function for retrieving information about the point to which the provided
 * data view points to.
 *
 * @typedef {function}      LasPointFormatReader
 * @param   {DataView}      dataView  data view (into LAS/LAZ file array buffer) for the desired point record (view starts at the first attribute for the point)
 * @returns {LasPointInfo}
 */

/**
 * Information about a LAS/LAZ point such as position, color etc.
 *
 * Possible string keys: "position", "intensity", "classification", "color".
 *
 * @typedef   {Object.<string, number>}  LasPointInfo
 */

/**
 * [DEV] Functions for different LAS/LAZ point storage formats that are able
 * to  retrieve information about the point from the LAS/LAZ file. Currently
 * used only for debugging/development if we want info about a specific point.
 * We do more efficient parsing in NodeProcessing.js.
 *
 * Keys = point storage formats, values = functions for retrieving point info.
 *
 * @type    {Object.<number,LasPointFormatReader>}
 * @private
 */

LaszFileInfo._dev_pointFormatReaders =
  {
    0: function (dataView)
    {
      return {
        "position": [ dataView.getInt32(0, true), dataView.getInt32(4, true), dataView.getInt32(8, true)],
        "intensity": dataView.getUint16(12, true),
        "classification": dataView.getUint8(16, true)
      };
    },

    1: function (dataView)
    {
      return {
        "position": [ dataView.getInt32(0, true), dataView.getInt32(4, true), dataView.getInt32(8, true)],
        "intensity": dataView.getUint16(12, true),
        "classification": dataView.getUint8(16, true)
      };
    },

    2: function (dataView)
    {
      return {
        "position": [ dataView.getInt32(0, true), dataView.getInt32(4, true), dataView.getInt32(8, true)],
        "intensity": dataView.getUint16(12, true),
        "classification": dataView.getUint8(16, true),
        "color": [dataView.getUint16(20, true), dataView.getUint16(22, true), dataView.getUint16(24, true)]
      };
    },

    3: function (dataView)
    {
      return {
        "position": [ dataView.getInt32(0, true), dataView.getInt32(4, true), dataView.getInt32(8, true)],
        "intensity": dataView.getUint16(12, true),
        "classification": dataView.getUint8(16, true),
        "color": [dataView.getUint16(28, true), dataView.getUint16(30, true), dataView.getUint16(32, true)]
      };
    }
  };

export {LaszFileLoader};
export {LaszFileInfo as LaszFileInfo};