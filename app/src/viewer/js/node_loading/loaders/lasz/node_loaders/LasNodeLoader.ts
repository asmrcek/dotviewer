import {LaszNodeLoader} from "./LaszNodeLoader";
import {PointCloudFileFormats} from "../../../../point/PointCloudFileFormats";
import {NodeLoaderImplementationOpts} from "../../NodeLoader";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that is used for loading (creating) nodes from LAS files.
 */
class LasNodeLoader extends LaszNodeLoader
{
  constructor (
    {
      version,
      picking,
      nodeProcessingWorkerPool,
    }: NodeLoaderImplementationOpts)
  {
    super ({
      version,
      picking,
      nodeProcessingWorkerPool,
      dataType: PointCloudFileFormats.LAS,
    });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LasNodeLoader};
