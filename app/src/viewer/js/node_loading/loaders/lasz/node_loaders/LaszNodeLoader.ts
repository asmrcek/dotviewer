import {
  NodeLoader,
  NodeLoaderOpts
} from "../../NodeLoader";
import {LaszFileInfo} from "../utils/LaszFileInfo";
import {LasFileLoader} from "../file_loaders/LasFileLoader";
import {LazFileLoader} from "../file_loaders/LazFileLoader";
import {OctreeGeometryNode} from "../../../../pointcloud/OctreeGeometryNode";
import {
  LaszFileLoader,
  LaszFileLoaderOpts,
  LazFileLoaderOpts
} from "../file_loaders/LaszFileLoader";
import {LasHeaderInfo} from "../types";
import {
  determineLaszFileFormat,
  determineLaszFileVersion
} from "../utils/LaszUtils";
import {WorkerPool} from "../../../../memory/worker_pool/WorkerPool";
import {LazNodeLoader} from "./LazNodeLoader";
import {MessageInputSpecificForProcessingDataFromLaszNode} from "../../../types";

////////////////////////////////////////////////////////////////////////////////

type ParseLaszFileOpts =
  {
    /**
     * Geometry node for which we will be preparing data.
     */
    node: OctreeGeometryNode,

    /**
     * Loader which allows us to work (parse) LAS/LAZ files.
     */
    laszFile: LaszFileLoader,

    /**
     * Header info of LAS/LAZ file.
     */
    lasHeader: LasHeaderInfo,

    /**
     * How many points we will read from the LAS/LAZ file.
     */
    cntPointsToReadFromLasz: number,

    /**
     * Only each skip-th point will be included in read.
     */
    skip: number,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Abstract, we initialize child classes LasNodeLoader or LazNodeLoader.
 */
abstract class LaszNodeLoader extends NodeLoader
{
  /**
   * Worker pool that allows us to instantiate Web Workers that decompress
   * LAZ files. Is actually available only in LazNodeLoader.
   *
   * @see LazNodeLoader#lazDecompressorWorkerPool
   */
  lazDecompressorWorkerPool: WorkerPool;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor (nodeLoaderOpts: NodeLoaderOpts)
  {
    super (nodeLoaderOpts);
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
   * @param   node                  geometry node for which we will be preparing data
   * @param   bufferWithNodeData    array buffer with las/laz file contents
   */
  async _prepareInputDataForProcessing (node: OctreeGeometryNode, bufferWithNodeData: ArrayBuffer)
  {
    /////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////

    // I don't know why we don't read just EVERYTHING, but that's the way it is
    const cntPointsToReadFromLasz = 1000000;

    // usually, a point record in LAS/LAZ has 26B
    // (I think that's a point format 2, but not sure)
    if (bufferWithNodeData.byteLength > cntPointsToReadFromLasz * 26)
    {
      // TODO It seems that currently we support reading only up to 1 million
      //      points from a single LAS/LAZ, so beware of bigger ones.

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

    const laszFile = this.createLaszFileLoader (bufferWithNodeData);

    try
    {
      await laszFile.open ();
    }
    catch (err)
    {
      // open message was sent at this point, but then handler was not called
      // because the operation was cancelled -> explicitly close the file
      await laszFile.close ();

      throw err;
    }

    let lasHeader: LasHeaderInfo;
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

    // Now we're done loading this file.

    /////////////////////////////////////////////////////
    // CLOSE THE FILE
    /////////////////////////////////////////////////////

    try
    {
      await laszFile.close();
    }
    catch (err)
    {
      // if there was a cancellation, make sure the file is closed, if the file is open
      // close and then fail
      if (laszFile.isOpened())
      {
        await laszFile.close();

        laszFile.setOpenedToFalseAfterErrorWhileClosing();

        throw err;
      }

      throw err;
    }

    // delay the end a little bit so that the user sees 100% completion
    // on progress bar (or any other indicator), otherwise progress indicator
    // may look weird since it rarely reaches 100% and instead starts to display
    // progress of next node
    const delay = time => new Promise ( resolve => setTimeout(() => resolve(), time) );

    await delay (200);
  }


////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  _prepareMessageInputForProcessingDataFromNode({
                                                  node,
                                                  nodeData,
                                                  pointCloudAttributesInfo,
                                                }): MessageInputSpecificForProcessingDataFromLaszNode
  {

    const lasBuffer = nodeData as LaszFileInfo;

    const messageWithInput: MessageInputSpecificForProcessingDataFromLaszNode =
      {
        numPoints         : lasBuffer.pointsCount,
        bufferWithNodeData: lasBuffer.laszFileArrayBuffer as ArrayBuffer,
        pointsStructSize  :   lasBuffer.pointsStructSize,
        pointFormatId     :      lasBuffer.pointFormatId,

        scale:              lasBuffer.scale,
        offset:             lasBuffer.offset,
        boundingBoxOffset: node.getOctreeInfo().getOffset().toArray(),
      };

    return messageWithInput;
  }

  /**
   * Reads cntPointsToReadFromLasz points from the LAS/LAZ file (and takes
   * the skip parameter into the account while doing that) and then pushes
   * forwards the data along with header info to method that prepares it all
   * for the creation of the octree node from the LAS/LAZ file.
   */
  protected async _parseLaszFile (
    {
      node,
      laszFile,
      lasHeader,
      cntPointsToReadFromLasz,
      skip,
    } : ParseLaszFileOpts)
  {
    const data = await laszFile.readData (cntPointsToReadFromLasz, skip);

    const laszFileInfo = new LaszFileInfo ({
        laszFileArrayBuffer: data.buffer,
        pointFormatId      : lasHeader.pointFormatId,
        pointsStructSize   : lasHeader.pointsStructSize,
        pointsCount        : data.pointsCount,
        scale              : lasHeader.scale,
        offset             : lasHeader.offset,
        mins               : lasHeader.mins,
        maxs               : lasHeader.maxs,
      },
    );

    super._prepareInputDataForProcessing (node, laszFileInfo);

    if (data.hasMoreData)
    {
      // Formerly, we would continue to read points from LAS/LAZ file;
      // however, this would likely "overwrite" node created from previous
      // call to .prepareInputDataForProcessing()
      // so print error notification instead. If you encounter this, consider
      // increasing cntPointsToReadFromLasz
      //return readLaszFile();

      console.error ("The LAS/LAZ file is too big. Cannot read all points.");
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
   * @param   laszFileArrayBuffer   array buffer with las/laz file contents
   */
  createLaszFileLoader (laszFileArrayBuffer: ArrayBuffer)
  {
    const {version, versionAsString} = determineLaszFileVersion (laszFileArrayBuffer);
    const {pointFormatId, isCompressed} = determineLaszFileFormat (laszFileArrayBuffer);

    const laszFileLoaderOpts: LaszFileLoaderOpts =
      {
        laszFileArrayBuffer: laszFileArrayBuffer,
        version: version,
        versionAsString: versionAsString,

        pointFormatId: pointFormatId,
        isCompressed : isCompressed,
      };

    if (isCompressed)
    {
      const lazFileLoaderOpts: LazFileLoaderOpts =
        {
          ...laszFileLoaderOpts,
          lazDecompressorWorkerPool: this.lazDecompressorWorkerPool,
        };

      return new LazFileLoader (lazFileLoaderOpts);
    }
    else
    {
      return new LasFileLoader (laszFileLoaderOpts);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LaszNodeLoader};
