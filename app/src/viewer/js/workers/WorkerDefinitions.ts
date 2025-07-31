import {WorkerConstructor} from "../../../types/types";
import {MAX_SIMULTANEOUSLY_LOADING_NODES} from "../app/constants/PointCloudDataLoadSettings";
import {MAX_CREATED_WORKERS} from "../app/constants/WorkerSettings";
import {saveDynamicallyImportedWorker} from "./utils/workerUtils";

////////////////////////////////////////////////////////////////////////////////

export type WorkerDefinition =
  {
    /**
     * [DEV] Name of the worker.
     */
    workerName: string,

    // Note: actually, the more correct type is the second one, i.e. the more
    // correct way of instantiation would be just to call InstantiableWorker().
    // However, we can also do new InstantiableWorker(), which feels more natural
    // and it works, so we left the WorkerConstructor here as type annotation.
    /**
     * Constructor of a web worker. We can create a new web worker simply by
     * calling new InstantiableWorker().
     *
     * Implementation note:
     * We're currently using Webpack and its worker-loader to create those.
     */
    InstantiableWorker: WorkerConstructor | {(): Worker},


    /**
     * Maximum number of (this) worker's instances which are allowed to be
     * created by a pool.
     */
    maxWorkersInPool: number,

    /**
     * Dynamically imports the Web Worker (saves result into the .InstantiableWorker).
     */
    importWorker?(): Promise<void>;
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Maximum number of workers related to node processing. The limit is is for
 * each individual worker, not for their "sum" (beware that e.g. NodeFileProcessingWorker
 * will always run, but LazFileDecompressorWorker only when point cloud is
 * in LAZ format).
 */
const MAX_WORKERS_FOR_NODE_PROCESSING = 5;

const WorkersDefinitions: { [workerName: string]: WorkerDefinition } =
  {
    //////////////////////////////////////
    // NODE PROCESSING RELATED WORKERS
    //////////////////////////////////////

    NodeFileProcessingWorker:
      {
        workerName: "NodeFileProcessingWorker",

        InstantiableWorker: null,

        // it's not logical to have more workers than is the limit for
        // maximum simultaneously loading nodes, so account for that
        maxWorkersInPool: Math.min (MAX_WORKERS_FOR_NODE_PROCESSING, MAX_SIMULTANEOUSLY_LOADING_NODES),

        async importWorker ()
        {
          // (It's necessary that token with import is somewhere in the code,
          // and it's necessary that the path is defined statically, i.e.
          // we cannot generate it dynamically, otherwise Webpack wouldn't be
          // able to resolve it. So that's why we have the import here and we
          // don't have the path stored in some variable)

          // The "eager" option makes it so that the webpack won't make another
          // chunk from the imported file, which is what we want in our case
          return saveDynamicallyImportedWorker (this, import(/* webpackMode: "eager" */ "./node_processing/NodeFileProcessing.worker"));
        }
      },

    LazFileDecompressorWorker:
      {
        workerName: "LazFileDecompressorWorker",

        InstantiableWorker: null,

        maxWorkersInPool: Math.min (MAX_WORKERS_FOR_NODE_PROCESSING, MAX_SIMULTANEOUSLY_LOADING_NODES),

        async importWorker ()
        {
          return saveDynamicallyImportedWorker (this, import(/* webpackMode: "eager" */ "./laz/LazNodeFileDecompressor.worker"));
        }
      },
  };

export const {
  NodeFileProcessingWorker,
  LazFileDecompressorWorker
} = WorkersDefinitions;

////////////////////////////////////////////////////////////////////////////////

// safety checks
if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
{
  if (MAX_SIMULTANEOUSLY_LOADING_NODES > MAX_WORKERS_FOR_NODE_PROCESSING)
  {
    console.warn(`Maximum limit for simultaneously loading nodes (${MAX_SIMULTANEOUSLY_LOADING_NODES}) is higher than maximum limit for one worker related to node processing (${MAX_WORKERS_FOR_NODE_PROCESSING}). It should be less or equal.`);
  }

  // check that we won't exceed total maximum allowed workers for the entire app
  const cntAllMaxWorkerInstances = Object.values (WorkersDefinitions)
                                         .reduce ((total, workerDefinition) => total + workerDefinition.maxWorkersInPool, 0);

  // note: it's true that e.g. LazFileDecompressorWorker may never instantiate
  // any worker (i.e. when the point cloud isn't in LAZ) and thus shouldn't
  // always count against the limit, but whatever
  if (cntAllMaxWorkerInstances > MAX_CREATED_WORKERS)
  {
    console.error (`Maximum limit of potentially created workers (${MAX_CREATED_WORKERS}) exceeds sum of potential worker instances that can be created by all defined workers (${cntAllMaxWorkerInstances}). You should decrease maximum number of instances per worker in their definitions.`);
  }
}

////////////////////////////////////////////////////////////////////////////////
