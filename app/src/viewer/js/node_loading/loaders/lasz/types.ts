import {SVector3} from "../../../../../types/types";

////////////////////////////////////////////////////////////////////////////////

export type LaszLoader_readInfo =
  {
    /**
     * Buffer which contains points that have been read.
     */
    buffer: ArrayBuffer | SharedArrayBuffer,

    /**
     * Number of points which have been read.
     */
    pointsCount: number,

    /**
     * TRUE if there are some points in the LAZ file which has not yet
     * been read.
     */
    hasMoreData: boolean,
  };

////////////////////////////////////////////////////////////////////////////////
// INPUT MESSAGES
////////////////////////////////////////////////////////////////////////////////

export type LazFileLoader_InputMessage_Open =
  {
    type: "open",

    /**
     * Array buffer with LAZ file contents.
     */
    laszFileArrayBuffer: ArrayBuffer,
  };

export type LazFileLoader_InputMessage_Header =
  {
    type: "header",
  };

export type LazFileLoader_InputMessage_Read =
  {
    type: "read",

    /**
     * Total number of (pointsCount * skip) points will be read.
     */
    pointsCount: number,

    /**
     * Only every skip-th point from total of (pointsCount * skip)-th points
     * will be included in the returned result.
     */
    skip: number,
  };

export type LazFileLoader_InputMessage_Close =
  {
    type: "close",
  };

export type LazFileLoader_InputMessage =
  LazFileLoader_InputMessage_Open |
  LazFileLoader_InputMessage_Header |
  LazFileLoader_InputMessage_Read |
  LazFileLoader_InputMessage_Close;

////////////////////////////////////////////////////////////////////////////////
// OUTPUT MESSAGES
////////////////////////////////////////////////////////////////////////////////

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when an error occurs.
 */
export type LazWorker_OutputMessage_Error =
  {
    type: "error",

    /**
     * Worker success/error status.
     */
    status: number,

    /**
     * Contains error info.
     */
    details: string,
  };

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes open (of the file) action.
 */
export type LazWorker_OutputMessage_Open =
  {
    type: "open",

    /**
     * Worker success/error status.
     */
    status: number,

    /**
     * Only when an error occurred; contains error info.
     */
    details?: string,
  };

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes opening/retrieveing header action.
 */
export type LazWorker_OutputMessage_Header =
  {
    type: "header",

    /**
     * Worker success/error status.
     */
    status: number,

    /**
     * LAZ header.
     */
    header: LasHeaderInfo,
  };

export type LazWorker_OutputMessage_Read = LaszLoader_readInfo &
  {
    type: "read",

    /**
     * Worker success/error status.
     */
    status: number,
  };

/**
 * Message (object) that is sent from the web worker back to the main JS app
 * when worker finishes close (of the file) action.
 */
export type LazWorker_OutputMessage_Close =
  {
    type: "close",

    /**
     * Worker success/error status.
     */
    status: number,
  };

////////////////////////////////////////////////////////////////////////////////
// LAS/LAZ HEADER
////////////////////////////////////////////////////////////////////////////////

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
 */
export type LasHeaderInfo =
  {
    /**
     * Number of bytes from the beginning of the file to the first field of
     * the first point record data field.
     */
    pointsOffset: number,

    /**
     * Indicates the type of point data that point records contain in
     * the file (see the specification in link for more info).
     */
    pointFormatId: number,

    /**
     * Size of one point record in bytes.
     */
    pointsStructSize: number,

    /**
     * Number of points in the file.
     */
    pointsCount: number,

    /**
     * To get the real point coordinates, coordinates parsed from the LAS/LAZ
     * files must be multiplied by this number.
     */
    scale: SVector3,

    /**
     * 3D vector, overall offset for the point records; usually will be 0.
     */
    offset: SVector3,

    /**
     * 3D vector of maximal coordinate values along X, Y, Z.
     */
    maxs: SVector3,

    /**
     * 3D vector of minimal coordinate values along X, Y, Z.
     */
    mins: SVector3,

    /**
     * Total number of points that have been read so far from a LAS/LAZ file
     * that owns this header; not used currently, but could be used for some
     * progress info.
     */
    cntPointReadSoFar: number,

    /**
     * Version of the LAS/LAZ file, e.g. "1.3".
     */
    versionAsString?: string,

    /**
     * TRUE for LAZ, FALSE for LAS.
     */
    isCompressed?: boolean,
  }
