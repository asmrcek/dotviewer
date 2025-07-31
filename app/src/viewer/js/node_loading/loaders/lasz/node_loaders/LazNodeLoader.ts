import {LaszNodeLoader} from "./LaszNodeLoader";
import {PointCloudFileFormats} from "../../../../point/PointCloudFileFormats";
import {NodeLoaderImplementationOpts} from "../../NodeLoader";
import {WorkerPool} from "../../../../memory/worker_pool/WorkerPool";

////////////////////////////////////////////////////////////////////////////////

type LazNodeLoaderOpts = NodeLoaderImplementationOpts &
  {
    lazDecompressorWorkerPool: WorkerPool,
  };

/**
 * Class that is used for loading (creating) nodes from LAZ files.
 */
class LazNodeLoader extends LaszNodeLoader
{
  lazDecompressorWorkerPool: WorkerPool;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      version,
      picking,
      nodeProcessingWorkerPool,
      lazDecompressorWorkerPool,
    }: LazNodeLoaderOpts)
  {
    super (
      {
        version,
        picking,
        nodeProcessingWorkerPool,
        dataType: PointCloudFileFormats.LAZ,
      });

    this.lazDecompressorWorkerPool = lazDecompressorWorkerPool;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LazNodeLoader};
