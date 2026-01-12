import {ArrayBufferUtils} from "./ArrayBufferUtils.js";

////////////////////////////////////////////////////////////////////////////////

var LaszUtils =
  {

    /**
     * Header information of the LAS/LAZ file.
     *
     * Some additional info about variables:
     *
     * scale:
     *   The scale factor fields contain a double floating point value that is
     *   used to scale the corresponding X, Y, and Z long values within the
     *   point records. The  corresponding X, Y, and Z scale factor must be
     *   multiplied by the X, Y, or Z point record value to get the
     *   actual X, Y, or Z coordinate. For example, if the X, Y, and Z
     *   coordinates are intended to have two decimal digits, then each
     *   scale factor will contain the number 0.01
     *   (note: this is being done because the coordinates can be stored in
     *   files as integers, thus with bigger precision)
     *
     * offset:
     *   The offset fields should be used to set the overall offset for the
     *   point records. In general these numbers will be zero, but for
     *   certain cases the resolution of the point data may not be large
     *   enough for a given projection system. However, it should always be
     *   assumed that these numbers are used. So to scale a given X from
     *   the point record, take the point record X multiplied by the
     *   X scale factor, and then add the X offset.
     *
     * Source:
     * @link https://www.asprs.org/a/society/committees/standards/LAS_1_4_r13.pdf
     *
     * @typedef   {Object}    LasHeaderInfo
     * @property  {number}    pointsOffset        number of bytes from the beginning of the file to the first field of the first point record data field
     * @property  {number}    pointsFormatId      indicates the type of point data that point records contain in the file (see the specification in link for more info)
     * @property  {number}    pointsStructSize    size of one point record in bytes
     * @property  {number}    pointsCount         number of points in the file
     * @property  {number}    scale               to get the real point coordinates, coordinates parsed from the LAS/LAZ files must be multiplied by this number
     * @property  {number[]}  offset              3D vector, overall offset for the point records; usually will be 0
     * @property  {number[]}  maxs                3D vector of maximal coordinate values along X, Y, Z
     * @property  {number[]}  mins                3D vector of minimal coordinate values along X, Y, Z
     * @property  {number}    [cntPointReadSoFar] total number of points that have been read so far; not used currently, but could be used for some progress info
     * @property  {string}    [versionAsString]   version of the LAS/LAZ file, e.g. "1.3"
     * @property  {boolean}   [isCompressed]      TRUE for LAZ, FALSE for LAS
     */

    /**
     * Parses header of a LAS file for info.
     *
     * @param   {ArrayBuffer}   arrayBuffer
     * @returns {LasHeaderInfo}
     */
    parseLASHeader (arrayBuffer)
    {
      /**
       * @type {LasHeaderInfo}
       */
      const headerObject = {};

      headerObject.pointsOffset = ArrayBufferUtils.readAs (arrayBuffer, Uint32Array, 32 * 3);
      headerObject.pointsFormatId = ArrayBufferUtils.readAs (arrayBuffer, Uint8Array, 32 * 3 + 8);
      headerObject.pointsStructSize = ArrayBufferUtils.readAs (arrayBuffer, Uint16Array, 32 * 3 + 8 + 1);
      headerObject.pointsCount = ArrayBufferUtils.readAs (arrayBuffer, Uint32Array, 32 * 3 + 11);

      let start = 32 * 3 + 35;

      headerObject.scale = ArrayBufferUtils.readAs (arrayBuffer, Float64Array, start, 3);
      start += 24; // 8*3

      headerObject.offset = ArrayBufferUtils.readAs (arrayBuffer, Float64Array, start, 3);
      start += 24;

      const boundingBox = ArrayBufferUtils.readAs (arrayBuffer, Float64Array, start, 6);
      start += 48; // 8*6;

      headerObject.maxs = [boundingBox[0], boundingBox[2], boundingBox[4]];
      headerObject.mins = [boundingBox[1], boundingBox[3], boundingBox[5]];

      return headerObject;
    },
  };

export {LaszUtils};