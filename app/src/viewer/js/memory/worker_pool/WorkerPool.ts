import {MAX_CREATED_WORKERS} from "../../app/constants/WorkerSettings";
import {WorkerConstructor} from "../../../../types/types";
import {PoolWorker} from "./PoolWorker";
import {WorkerDefinition} from "../../workers/WorkerDefinitions";

////////////////////////////////////////////////////////////////////////////////

/**
 * Pool of WebWorkers for one script, i.e. each web worker
 * type (Node File Processing, LAZ File Decompressor) creates its own WorkerPool
 * instance. Once again: All workers in the pool have same code, perform
 * same actions.
 *
 * Note: An actual WebWorker of a pool is NOT created at the moment a new
 * instance of WorkerPool is instantiated. It's created when it's requested
 * to run (if no previously created workers of the pool are available, and if we
 * have not exceeded limit of maximum created workers of a pool).
 *
 * @see [documentation] worker_pool.md
 */
class WorkerPool
{
  /**
   * [DEV] Name of the worker, e.g. "NodeFileProcessingWorker".
   * Used for debugging.
   *
   * @see WorkerDefinition.workerName
   */
  private readonly _workerName: string;

  /**
   * Web worker constructor (i.e. we can instantiate the worker by calling
   * the new InstantiableWorker() ).
   *
   * @see WorkerDefinition.InstantiableWorker
   */
  private readonly _InstantiableWorker: WorkerConstructor;

  /**
   * Maximum number of Worker instances that can be created (and thus used)
   * by this pool.
   *
   * @see WorkerDefinition.maxWorkersInPool
   */
  private readonly _maxWorkersInPool: number;

  /**
   * List of all Web Worker instances created by this pool.
   */
  private _workerInstances: Worker[] = [];

  /**
   * Web Worker instances of this pool that are available for pool workers.
   */
  private _freeWorkerInstances: Worker[] = [];

  /**
   * List of all created pool workers in this pool.
   */
  private _poolWorkers: PoolWorker[] = [];

  /**
   * Pool workers that are waiting to be executed. They were inserted into
   * the queue because no free worker instances were available at the time they
   * were requesting free web worker instance.
   *
   * @see PoolWorker#tryPostMessageToWorker
   */
  private _poolWorkerRunQueue: PoolWorker[] = [];

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      workerName,
      InstantiableWorker,
      maxWorkersInPool
    }: WorkerDefinition)
  {
    // safety check
    if (typeof InstantiableWorker === "undefined")
    {
      throw new Error(`The passed worker definition doesn't have Instantiable worker (i.e. source code) assigned. Maybe you forgot to import it, either statically or dynamically?`);
    }

    this._workerName = workerName;
    this._InstantiableWorker = InstantiableWorker as WorkerConstructor;
    this._maxWorkersInPool = maxWorkersInPool;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // GETTING A HANDLER TO POOL WORKER (OBTAINING A WORKER INSTANCE)
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns a unique "handler" to the task (script) that should be performed
   * by the Web Worker(s) in this pool. We post message to the Web Worker
   * through the obtained handler (we call this handler a "pool worker").
   * This method must be called every time (before) we want to execute
   * the worker task. For each .request(), there must also be .release() after
   * the worker is done.
   *
   * @see WorkerPool#release
   */
  request()
  {
    const poolWorker = new PoolWorker ({
      workerPool: this,
      workerName: this._workerName,
      id: this._poolWorkers.length,
    });

    this._poolWorkers.push (poolWorker);

    return poolWorker;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RELEASING WORKER INSTANCE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Releases the Web Worker instance used by the passed pool worker back to
   * the lists of free instances.
   */
  release (releasedPoolWorker: PoolWorker)
  {
    const releasedRawWorkerInstance = releasedPoolWorker.destroyPoolWorker();

    this._freeWorkerInstances.push (releasedRawWorkerInstance);

    this._runQueuedPoolWorkers ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // WORKER INSTANCES MANAGEMENT
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Typically called when a pool worker wanted to execute a worker, but no
   * raw Web Worker instance for it (that could carry out the work) was
   * available, so we need to add the pool worker to queue.
   */
  _addPoolWorkerToQueue (poolWorker: PoolWorker)
  {
    if (!poolWorker.isInRunQueue())
    {
      this._poolWorkerRunQueue.push (poolWorker);

      poolWorker.setIsInRunQueue (true);
    }
    else
    {
      if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
      {
        console.warn("The pool worker that was instructed to be added to the queue is already there. It won't be added again.");
      }
    }
  }

  /**
   * Typically called when a pool worker that has been waiting for
   * a raw Web Worker instance to be available obtained an available instance.
   * Thus, it should no longer be in a queue.
   */
  _removePoolWorkerFromQueue (poolWorker: PoolWorker)
  {
    if (poolWorker.isInRunQueue())
    {
      // note: passed pool worker is the same object which will be
      // removed from the queue by calling .shift()
      this._poolWorkerRunQueue.shift ();

      poolWorker.setIsInRunQueue (false);
    }
    else
    {
      if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
      {
        console.warn("The pool worker that was instructed to be removed from the queue isn't there. So it couldn't be removed.");
      }
    }
  }

  /**
   * Tries to grab a free Web Worker and return it (to the PoolWorker that
   * calls this method). If no Web Worker is free, we will try to create a new
   * one; if the new one cannot be created because of max limit of created
   * Web Workers for this pool, we'll "queue" the PoolWorker (which means that
   * it will, in the future, obtain worker instance when it becomes available).
   *
   * @returns Web Worker instance (if it was available), or NULL if it wasn't
   */
  obtainFreeWorkerInstanceOrQueueTask (workerPoolObject: PoolWorker): Worker
  {
    // some worker is free, return it
    if (this._freeWorkerInstances.length > 0)
    {
      const freeWorkerInstance = this._freeWorkerInstances.pop ();

      // remove from the queue if it was there
      if (workerPoolObject.isInRunQueue())
      {
        this._removePoolWorkerFromQueue (workerPoolObject);
      }

      return freeWorkerInstance;
    }
    // no free worker
    else
    {
      // ... but we still can create a new worker in this pool, so we do that
      if (this._workerInstances.length < this._maxWorkersInPool)
      {
        const worker = WorkerPool._createWorker (this._InstantiableWorker, this._workerName);

        this._workerInstances.push (worker);

        // safety check
        WorkerPool.cntCreatedWorkers++;
        if (WorkerPool.cntCreatedWorkers > MAX_CREATED_WORKERS)
        {
          console.error (`
          You have exceeded maximum safe number of created 
          workers (max is ${MAX_CREATED_WORKERS}, current
          number of workers is ${WorkerPool.cntCreatedWorkers}). 
          It is highly probable that the next worker, whatever it is, 
          won't work properly, since it couldn't be created.`);
        }

        return worker;
      }
      else
      {
        // no free worker, and we cannot create a new worker, thus we cannot run
        // any worker right now... so we try inserting worker task into the queue
        if (!workerPoolObject.isInRunQueue())
        {
          this._addPoolWorkerToQueue (workerPoolObject);
        }

        return null;
      }
    }
  }

  /**
   * Tries to execute the first worker task in the queue. Called every time
   * whenever some PoolWorker finishes.
   */
  private _runQueuedPoolWorkers ()
  {
    if (this._poolWorkerRunQueue.length > 0)
    {
      this._poolWorkerRunQueue[0].tryPostMessageToWorker();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a new Web Worker instance.
   *
   * @param InstantiableWorker
   * @param workerName          name of the WorkerDefinition from which we pulled InstantiableWorker (optional)
   */
  private static _createWorker (InstantiableWorker: WorkerConstructor, workerName = "unknown")
  {
    const worker = new InstantiableWorker();

    worker.onerror = function workerError (err)
    {
      console.error ("Error in worker: ", err);
    };

    if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
    {
      // @ts-ignore just for dev purposes
      worker.__name = `Web Worker (${WorkerPool.cntCreatedWorkers}), of '${workerName}' worker definition.`;
    }

    return worker;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Total number of created (raw) Workers. Used for safety checks.
   */
  static cntCreatedWorkers = 0;
}

////////////////////////////////////////////////////////////////////////////////

export {WorkerPool};
