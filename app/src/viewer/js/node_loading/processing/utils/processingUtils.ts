import {
  PointCloudFileFormat,
  PointCloudFileFormats
} from "../../../point/PointCloudFileFormats";
import {BinaryNodeProcessing} from "../BinaryNodeProcessing";
import {LaszNodeProcessing} from "../LaszNodeProcessing";

////////////////////////////////////////////////////////////////////////////////

/**
 * Creates an appropriate instance of NodeFileProcessing implementation that
 * is able to process the given data type.
 */
export function createNodeProcessingForDataType (dataType: PointCloudFileFormat)
{
  switch (dataType.formatName)
  {
    ////////////////////////////////////////////////////////////////////////////
    // BINARY FORMAT
    ////////////////////////////////////////////////////////////////////////////

    // (note: we cannot switch just on e.g. PointCloudInfo.FileFormats.BIN,
    // since we are inside a WebWorker -> object passed into worker is
    // actually not THE PointCloudInfo.FileFormats.BIN, but
    // its copy -> neither === or == comparison would work, so we have to
    // compare by name
    case PointCloudFileFormats.BIN.formatName:
    {
      return new BinaryNodeProcessing();
    }

    ////////////////////////////////////////////////////////////////////////////
    // LAS/LAZ FORMAT
    ////////////////////////////////////////////////////////////////////////////

    case PointCloudFileFormats.LAS.formatName:
    case PointCloudFileFormats.LAZ.formatName:
    {
      return new LaszNodeProcessing();
    }

    ////////////////////////////////////////////////////////////////////////
    // (SAFETY CHECKS)
    ////////////////////////////////////////////////////////////////////////

    default:
    {
      throw new Error (`Unknown file format '${dataType.formatName}' - cannot create node processing instance for node file.`);
    }
  }
}
