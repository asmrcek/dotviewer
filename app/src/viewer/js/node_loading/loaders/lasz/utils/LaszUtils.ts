import {
  readSingleNumberFromBufferAs, readNumbersFromBufferAs
} from "../../../../utils/ArrayBufferUtils";
import {LasHeaderInfo} from "../types";
import {SVector3} from "../../../../../../types/types";

////////////////////////////////////////////////////////////////////////////////
// LAS/LAZ HEADER
////////////////////////////////////////////////////////////////////////////////

/**
 * Parses header of a LAS file for info. For info about the data layout of
 * a header, see the specification in the link below.
 *
 * @link https://www.asprs.org/a/society/committees/standards/LAS_1_4_r13.pdf
 */
export function parseLASHeader (arrayBuffer: ArrayBuffer): LasHeaderInfo
{
  const headerObject: Partial<LasHeaderInfo> = {};

  headerObject.versionAsString = determineLaszFileVersion (arrayBuffer).versionAsString;
  headerObject.pointsOffset = readSingleNumberFromBufferAs (arrayBuffer, Uint32Array, 32 * 3);

  const formatInfo = determineLaszFileFormat (arrayBuffer);
  headerObject.pointFormatId = formatInfo.pointFormatId;
  headerObject.isCompressed = formatInfo.isCompressed;

  headerObject.pointsStructSize = readSingleNumberFromBufferAs (arrayBuffer, Uint16Array, 32 * 3 + 8 + 1);
  headerObject.pointsCount = readSingleNumberFromBufferAs (arrayBuffer, Uint32Array, 32 * 3 + 11);

  let start = 32 * 3 + 35;

  headerObject.scale = readNumbersFromBufferAs (arrayBuffer, Float64Array, start, 3) as SVector3;
  start += 24; // 8*3

  headerObject.offset = readNumbersFromBufferAs (arrayBuffer, Float64Array, start, 3) as SVector3;
  start += 24;

  const boundingBox = readNumbersFromBufferAs (arrayBuffer, Float64Array, start, 6);
  start += 48; // 8*6

  headerObject.maxs = [boundingBox[0], boundingBox[2], boundingBox[4]];
  headerObject.mins = [boundingBox[1], boundingBox[3], boundingBox[5]];

  headerObject.cntPointReadSoFar = 0;

  return headerObject as LasHeaderInfo;
}

//////////////////////////////////////////////////////////////////////////////
// LAS/LAZ FORMAT AND VERSION DETECTION
//////////////////////////////////////////////////////////////////////////////

/**
 * Set of supported LAS/LAZ point formats.
 * Currently we support formats 1.0 to 1.3
 */
const supportedLasFormats = new Set([0, 1, 2, 3]);

/**
 * Finds out point storage format id of the file and whether the file
 * is compressed or not.
 *
 * @link @link https://www.asprs.org/a/society/committees/standards/LAS_1_4_r13.pdf
 *
 * @param   fileArrayBuffer   buffer with LAS/LAZ file contents
 */
export function determineLaszFileFormat (fileArrayBuffer: ArrayBuffer)
{
  const inputFormatId = readSingleNumberFromBufferAs (fileArrayBuffer, Uint8Array, 32 * 3 + 8);

  // 0x80 is 128 in decimal
  const bit_7 = (inputFormatId & 0x80) >> 7;

  // 0x40 is 64 in decimal
  const bit_6 = (inputFormatId & 0x40) >> 6;

  if ((bit_7 === 1) && (bit_6 === 1))
  {
    throw new Error ("LAS/LAZ error: old style of the compression is not supported.");
  }

  // (this probably converts to decimal, e.g. this value is often 130 and after
  // we perform the &, it's 2)
  // 0x3f is 63 in decimal
  const pointFormatId = inputFormatId & 0x3f;

  const isCompressed = ((bit_7 === 1) || (bit_6 === 1));

  if (!supportedLasFormats.has (pointFormatId))
  {
    throw new Error (`LAS/LAZ error: The point format ${pointFormatId} is not supported.`);
  }

  return {
    pointFormatId,
    isCompressed,
  };
}

/**
 * Finds out LAS/LAZ file version (as number, e.g. 12 and in string form,
 * e.g. "1.2").
 *
 * @link @link https://www.asprs.org/a/society/committees/standards/LAS_1_4_r13.pdf
 *
 * @param   fileArrayBuffer   buffer with LAS/LAZ file contents
 */
export function determineLaszFileVersion (fileArrayBuffer: ArrayBuffer)
{
  const inputVersion = readNumbersFromBufferAs (fileArrayBuffer, Int8Array, 24, 2);

  const version = inputVersion[0] * 10 + inputVersion[1];
  const versionAsString = `${inputVersion[0]}.${inputVersion[1]}`;

  if (version > 12)
  {
    throw new Error (`LAS/LAZ error: File version ${versionAsString} not supported. Only file versions <= 1.2 are supported at this time.`);
  }

  return {
    version,
    versionAsString,
  };
}
