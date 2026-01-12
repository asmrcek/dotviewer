import {NodeLoader} from "./NodeLoader.js";
import {LaszFileInfo} from "./LaszFileLoader.js";
import {ArrayBufferUtils} from "../utils/ArrayBufferUtils.js";
import {LasFileLoader} from "./LasFileLoader.js";
import {LazFileLoader} from "./LazFileLoader.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Abstract, we initialize child classes LasNodeLoader or LazNodeLoader.
 *
 * @abstract
 */
class LaszNodeLoader extends NodeLoader
{
  /**
   * @param {number}  version
   * @param {Picking} picking
   */
  constructor ({version, picking})
  {
    super ({version, picking});
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // LASZ FILE PARSING AND PREPARING FOR NODE CREATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Prepares input message (for web workers) with info that is necessary for
   * the correct parsing of the file buffer and creation of the node from it.
   *
   * @param   {OctreeGeometryNode}  node                  geometry node for which we will be preparing data
   * @param   {ArrayBuffer}         bufferWithNodeData    array buffer with las/laz file contents
   */
  async prepareInputDataForProcessing (node, bufferWithNodeData)
  {
    /////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////

    // I don't know why we don't read just EVERYTHING, but that's the way it is
    const cntPointsToReadFromLasz = 1000000;

    // usually, a point record in LAS/LAZ has 26B
    // (I think it's point format 2, but not sure)
    if (bufferWithNodeData.byteLength > cntPointsToReadFromLasz * 26)
    {
      console.error(`The LAS/LAZ file is very big (> ${bufferWithNodeData.byteLength/1000000} MB). 
      It's likely that not all points will be read, since 
      currently only ${cntPointsToReadFromLasz} points are being read. 
      Consider this an error and investigate if all points are being read. 
      In any case, it's probably better not to mess with this and just try 
      to make LAS/LAZ files smaller`);
    }

    /////////////////////////////////////////////////////
    // OPEN LAS/LAZ FILE, PARSE HEADER
    /////////////////////////////////////////////////////

    const laszFile = LaszNodeLoader.createLaszFileLoader (bufferWithNodeData);

    try
    {
      await laszFile.open ();

      laszFile.isOpen = true;
    }
    catch (err)
    {
      // open message was sent at this point, but then handler was not called
      // because the operation was cancelled, explicitly close the file
      await laszFile.close ();

      throw err;
    }

    let lasHeader;
    try
    {
      lasHeader = await laszFile.getHeader();
    }
    catch (err)
    {
      console.error("Error while reading LAS/LAZ header.");
      throw err;
    }

    /////////////////////////////////////////////////////
    // READ POINTS AND PREPARE FOR NODE CREATION
    /////////////////////////////////////////////////////

    const skip = 1;

    // (don't delete)
    // const cntTotalPointsToRead = (skip <= 1) ? lasHeader.pointsCount
    //                                          : lasHeader.pointsCount / skip;

    await this._parseLaszFile (
      {
        node: node,
        laszFile: laszFile,
        lasHeader: lasHeader,
        cntPointsToReadFromLasz: cntPointsToReadFromLasz,
        skip: skip,
      });

    // now we're done loading this file

    /////////////////////////////////////////////////////
    // CLOSE THE FILE
    /////////////////////////////////////////////////////

    // TODO maybe some callback function here, like progress (1) that indicates we're done

    try
    {
      await laszFile.close();
      laszFile.isOpen = false;
    }
    catch (err)
    {
      // if there was a cancellation, make sure the file is closed, if the file is open
      // close and then fail
      if (laszFile.isOpen)
      {
        await laszFile.close();
        laszFile.isOpen = false;

        throw err;
      }

      throw err;
    }

    // delay the end a little bit so that the user sees 100% completion
    // on progress bar (or any other indicator), otherwise progress indicator
    // may look weird since it rarely reaches 100% and instead starts to display
    // progress of next node
    const delay = time => new Promise ( resolve => setTimeout(() => resolve(),time) );
    await delay (200);
  }

  /**
   * Reads cntPointsToReadFromLasz points from the LAS/LAZ file (and takes
   * the skip parameter into the account while doing that) and then pushes
   * forwards the data along with header info to method that prepares it all
   * for the creation of the octree node from the LAS/LAZ file.
   *
   * @param {OctreeGeometryNode}  node                    geometry node for which we will be preparing data
   * @param {LaszFileLoader}      laszFile                loader which allows us to work (parse) LAS/LAZ files
   * @param {LasHeaderInfo}       lasHeader               header info of LAS/LAZ file
   * @param {number}              cntPointsToReadFromLasz how many points we will read from the LAS/LAZ file
   * @param {number}              skip                    only each skip-th point will be included in read, see docs elsewhere for this parameter
   * @private
   */
  async _parseLaszFile ({node, laszFile, lasHeader, cntPointsToReadFromLasz, skip})
  {
    let cntPointReadSoFar = 0;

    const data = await laszFile.readData (cntPointsToReadFromLasz, skip);
    cntPointReadSoFar += data.pointsCount;

    const lasFileInfo = new LaszFileInfo
    (
      {
        laszFileArrayBuffer: data.buffer,
        pointsFormatId: lasHeader.pointsFormatId,
        pointsStructSize: lasHeader.pointsStructSize,
        pointsCount: data.pointsCount,
        scale: lasHeader.scale,
        offset: lasHeader.offset,
        mins: lasHeader.mins,
        maxs: lasHeader.maxs,
      },
    );

    super.prepareInputDataForProcessing (node, lasFileInfo);

    // TODO maybe some callback function here, like progress (cntPointReadSoFar / cntTotalPointsToRead) that indicates how much is done loading

    if (data.hasMoreData)
    {
      // formerly, we would continue to read points from LAS/LAZ file
      // however, this would likely "overwrite" node created from previous
      // call to .prepareInputDataForProcessing()
      // so print error notification instead. If you encounter this, consider
      // increasing cntPointsToReadFromLasz
      //return readLaszFile();

      console.error ("The LAS/LAZ file is too big. Cannot read all points.");
    }
    else
    {
      lasHeader.cntPointReadSoFar = cntPointReadSoFar;
      lasHeader.versionAsString = laszFile.versionAsString;
      lasHeader.isCompressed = laszFile.isCompressed;
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // LOADER CREATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates either LAS or LAZ loader that is able to parse LAS/LAZ files.
   *
   * @param   {ArrayBuffer}     laszFileArrayBuffer   array buffer with las/laz file contents
   * @returns {LaszFileLoader}
   */
  static createLaszFileLoader (laszFileArrayBuffer)
  {
    const [version, versionAsString] = LaszNodeLoader.determineLaszFileVersion (laszFileArrayBuffer);
    const [formatId, isCompressed] = LaszNodeLoader.determineLaszFileFormat (laszFileArrayBuffer);

    const laszParameters =
      {
        laszFileArrayBuffer: laszFileArrayBuffer,
        version: version,
        versionAsString: versionAsString,
        formatId: formatId,
        isCompressed: isCompressed,
      };

    if (isCompressed)
    {
      return new LazFileLoader (laszParameters);
    }
    else
    {
      return new LasFileLoader (laszParameters);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // FORMAT/VERSION DETECTION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Finds out point storage format id of the file and whether the file
   * is compressed or not.
   *
   * @param   {ArrayBuffer} fileArrayBuffer   buffer with LAS/LAZ file contents
   * @returns {number[]}                      2-element number array, [0] = point format id, [1] = flag whether the file is compressed
   */
  static determineLaszFileFormat (fileArrayBuffer)
  {
    const inputFormatId = ArrayBufferUtils.readAs (fileArrayBuffer, Uint8Array, 32 * 3 + 8);

    // 0x80 is 128 in decimal
    const bit_7 = (inputFormatId & 0x80) >> 7;

    // 0x40 is 64 in decimal
    const bit_6 = (inputFormatId & 0x40) >> 6;

    if (bit_7 === 1 && bit_6 === 1)
    {
      throw new Error ("LAS/LAZ error: old style of the compression is not supported.");
    }

    // 0x3f is 63 in decimal
    const formatId = inputFormatId & 0x3f;
    const isCompressed = (bit_7 === 1 || bit_6 === 1);

    if (!LaszNodeLoader.supportedLasFormats.has (formatId))
    {
      throw new Error (`LAS/LAZ error: The point format ${formatId} is not supported.`);
    }

    return [formatId, isCompressed];
  }

  /**
   * Finds out LAS/LAZ file version.
   *
   * @param   {ArrayBuffer} fileArrayBuffer   buffer with LAS/LAZ file contents
   * @returns {number[]}                      2-element number array, [0] = version (e.g. 12), [1] = version in string form (e.g. "1.2")
   */
  static determineLaszFileVersion (fileArrayBuffer)
  {
    const inputVersion = new Int8Array (fileArrayBuffer, 24, 2);

    const version = inputVersion[0] * 10 + inputVersion[1];
    const versionAsString = inputVersion[0] + "." + inputVersion[1];

    if (version > 12)
    {
      throw new Error (`LAS/LAZ error: File version ${versionAsString} not supported. Only file versions <= 1.2 are supported at this time.`);
    }

    return [version, versionAsString];
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Set of supported LAS/LAZ formats. Currently we support formats 1.0 to 1.3
 *
 * @type {Set}
 */
LaszNodeLoader.supportedLasFormats = new Set([0,1,2,3]);

export {LaszNodeLoader};