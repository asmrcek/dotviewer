import {PointCloudInfo} from "../../point/PointCloudInfo";
import {Picking} from "../../picking/Picking";
import {NodeLoader} from "../loaders/NodeLoader";
import {NodeFileProcessingWorker, LazFileDecompressorWorker} from "../../workers/WorkerDefinitions";
import {WorkerPool} from "../../memory/worker_pool/WorkerPool";
import {LasNodeLoader} from "../loaders/lasz/node_loaders/LasNodeLoader";
import {LazNodeLoader} from "../loaders/lasz/node_loaders/LazNodeLoader";
import {BinaryNodeLoader} from "../loaders/bin/BinaryNodeLoader";

////////////////////////////////////////////////////////////////////////////////

/**
 * Creates an appropriate NodeLoader for the point cloud, along with Web Worker
 * pools related to node loading.
 */
export async function createNodeLoaderForPointCloud (
  {
    pointCloudInfo,
    picking,
  }:
    {
      pointCloudInfo: PointCloudInfo,
      picking: Picking,
    }): Promise<NodeLoader>
{
  const pointCloudManifestFile = pointCloudInfo.cloudInfo;

  const attributesFileFormat = pointCloudInfo.pointCloudAttributesInfo.attributesFileFormat;

  ///////////////////////////////////////////////////////////////////
  // INIT WORKERS
  ///////////////////////////////////////////////////////////////////

  let loaderRelatedPromises: Promise<any>[] = [
    // worker for processing nodes will be always imported
    NodeFileProcessingWorker.importWorker (),

    // worker for LAZ decompressing will be imported only when point cloud is LAZ
    (attributesFileFormat === "LAZ") ? LazFileDecompressorWorker.importWorker () : Promise.resolve (),
  ];

  await Promise.all (loaderRelatedPromises);

  ///////////////////////////////////////////////////////////////////
  // INIT LOADERS
  ///////////////////////////////////////////////////////////////////

  const nodeProcessingWorkerPool = new WorkerPool (NodeFileProcessingWorker);

  switch (attributesFileFormat)
  {
    case "LAS":
    {
      return new LasNodeLoader
      ({
        version: pointCloudManifestFile.version,
        picking,
        nodeProcessingWorkerPool,
      });
    }

    case "LAZ":
    {
      const lazDecompressorWorkerPool = new WorkerPool (LazFileDecompressorWorker);

      return new LazNodeLoader
      ({
        version: pointCloudManifestFile.version,
        picking,
        nodeProcessingWorkerPool,
        lazDecompressorWorkerPool,
      });
    }

    case "BIN":
    {
      return new BinaryNodeLoader
      ({
        version: pointCloudManifestFile.version,
        picking,
        scale  : pointCloudManifestFile.scale,
        nodeProcessingWorkerPool,
      });
    }

    default:
    {
      throw new Error (`Cannot determine appropriate node loader for format '${attributesFileFormat}'.`);
    }
  }
}
