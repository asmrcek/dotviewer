
////////////////////////////////////////////////////////////////////////////////
// WORKER DEFINITIONS AND SETTINGS
////////////////////////////////////////////////////////////////////////////////

import NodeFileDecoderWorker from "../workers/NodeFileDecoder.worker";
import LazNodeFileDecompressorWorker from "../workers/LazNodeFileDecompressor.worker";

/**
 * Keys are names of workers, values are their definitions.
 *
 * @typedef {Object.<string,WorkerDefinition>}  WorkerDefinitions
 */

/**
 * Describers a web worker. Used by constructor of the WorkerPool class.
 *
 * @typedef   {Object}  WorkerDefinition
 * @property  {string}  workerSource      the entire worker script code as a normal string
 * @property  {number}  maxWorkersInPool  maximum number of workers which are allowed to be created by this pool
 */

/**
 * @type {WorkerDefinitions}
 */
const WorkersDefinitions =
  {
    LazFileDecompressorWorker:
      {
        workerSource: LazNodeFileDecompressorWorker,

        maxWorkersInPool: 4,
      },

    DecoderWorker:
      {
        workerSource: NodeFileDecoderWorker,

        maxWorkersInPool: 4,
      }
  };

/**
 * Constant (!) settings associated with workers and WorkerPool.
 *
 * @type {Object}
 */
const WorkersSettings =
{
  // (not sure if we take this into account;
  // doesn't matter very much, will be always TRUE in production)
  WORKERS_ACTIVE: true,

  MAX_CREATED_WORKERS: 20,
};

////////////////////////////////////////////////////////////////////////////////

/**
 * Pool of WebWorkers for one script, i.e. each web worker
 * type (Decoder, Laz Decompressor) creates its own WorkerPool instance.
 * Once again: All workers in the pool have same code, perform same actions.
 *
 * Note: An actual WebWorker of a pool is NOT created at the moment a new
 * instance of WorkerPool is instantiated. It is created when it is requested
 * to run (if no previously created workers of the pool are available, and if we
 * have not exceeded limit of maximum createc workers of a pool).
 *
 * @param         {WorkerDefinitions}  params      definition of the worker
 * @param         {string}            workerName  name of the worker
 */
class WorkerPool
{
  constructor ({workerSource, maxWorkersInPool}, workerName)
  {
    /**
     * [DEV] Name of the worker, e.g. "DecoderWorker". Used for debugging.
     *
     * @type {string}
     */
    this._workerName = workerName;

    /**
     * Tasks that are waiting to be performed. They were inserted into
     * the queue because no free worker instances were available.
     *
     * @type {WorkerPool.PoolWorker[]}
     */
    this.taskRunQueue = [];

    // TODO not a string anymore, instead an instantiable worker
    /**
     * Web worker source code as a string.
     *
     * @type {string}
     */
    this.workerSource = workerSource;

    /**
     * Worker instances created by this pool.
     *
     * @type {Worker[]}
     */
    this.workerInstances = [];

    /**
     * Worker instances of this pool that are available for tasks, i.e. can be
     * assigned to some pool object.
     *
     * @type {Worker[]}
     */
    this.freeWorkerInstances = [];

    /**
     * Maximum number of Worker instances that can be created (and thus used)
     * by this pool.
     *
     * @type {number}
     */
    this.maxWorkersInPool = maxWorkersInPool;

    /**
     * List of all created pool workers in this pool.
     *
     * @type {WorkerPool.PoolWorker[]}
     */
    this.poolWorkers = [];
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // GETTING A HANDLER TO POOL WORKER (OBTAINING WORKER INSTANCE)
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns a unique "handler" to the worker task.
   * We post message to the worker through the obtained handler. Must be
   * called every time (before) we want to use the worker. For each .request(),
   * there must also be .release() after the worker is done.
   *
   * @returns {WorkerPool.PoolWorker}
   */
  request (keepSameWebWorkerInstance)
  {
    const workerPoolObject = new this.PoolWorker (this, keepSameWebWorkerInstance);

    this.poolWorkers.push (workerPoolObject);

    return workerPoolObject;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RELEASING WORKER INSTANCE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Releases the worker instance attached to the passed pool worker back to
   * the lists of free instances.
   *
   * @param {WorkerPool.PoolWorker} releasedWorkerPoolObject
   */
  release (releasedWorkerPoolObject)
  {
    this.freeWorkerInstances.push (releasedWorkerPoolObject.rawWorkerInstance);

    releasedWorkerPoolObject._markAsFinished();

    this._runQueuedWorkers ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // WORKER INSTANCES MANAGEMENT
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Tries to grab a free WebWorker and assigns it to the given pool worker.
   * If no worker is free, we will try to create a new one (if we're allowed
   * to, i.e. we have not yet reached the limit of max workers per this pool).
   *
   * @returns {boolean}   TRUE if a worker instance has been assigned to the pool worker, or false if not
   * @private
   */
  _assignFreeWorkerInstance (workerPoolObject)
  {
    // some worker is free, ok
    if (this.freeWorkerInstances.length > 0)
    {
      workerPoolObject.rawWorkerInstance = this.freeWorkerInstances.pop ();

      // remove from the queue if it was there
      if (workerPoolObject.inRunQueue)
      {
        // passed workerPoolObject is the same object which will be
        // removed from the queue by calling .shift()
        this.taskRunQueue.shift ();
        workerPoolObject.inRunQueue = false;
      }

      return true;
    }
    // no free worker
    else
    {
      // ... but we still can create a new worker in this pool, so we do that
      if (this.workerInstances.length < this.maxWorkersInPool)
      {
        //const worker = WorkerPool._createWorkerFromString (this.workerSource, this._workerName);
        const worker = WorkerPool._createWorker (this.workerSource, this._workerName);

        this.workerInstances.push (worker);

        workerPoolObject.rawWorkerInstance = worker;

        WorkerPool.cntCreatedWorkers++;

        if (WorkerPool.cntCreatedWorkers > WorkersSettings.MAX_CREATED_WORKERS)
        {
          console.error (`
          You have exceeded maximum safe number of created 
          workers (max is ${WorkersSettings.MAX_CREATED_WORKERS}, current
          number of workers is ${WorkerPool.cntCreatedWorkers}). 
          It is highly probable that the next worker, whatever it is, 
          won't function, since it couldn't be created.`);
        }

        return true;
      }
      else
      {
        // no free worker, and we cannot create a new worker, thus we cannot run
        // any worker right now.. so we insert worker task into the queue
        if (!workerPoolObject.inRunQueue)
        {
          this.taskRunQueue.push (workerPoolObject);

          workerPoolObject.inRunQueue = true;
        }

        return false;
      }
    }
  }

  /**
   * Tries to execute the first worker task in the queue. Called every time
   * when some pool worker finishes.
   *
   * @private
   */
  _runQueuedWorkers ()
  {
    if (this.taskRunQueue.length > 0)
    {
      this.taskRunQueue[0]._tryPostMessageToWorker();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Initializes workers based on the given worker definition JSON.
   *
   * Shall be called once to initialize worker pools.
   *
   * @param {Object.<string,WorkerDefinitions>} workerDefinitions    definition of workers (keys = names of workers, values = definitions)
   * @private
   */
  static _initWorkerPoolsFromSourceDefinitions (workerDefinitions)
  {
    for (let [workerName, workerDef] of Object.entries (workerDefinitions))
    {
      WorkerPool.workerPools[workerName] = new WorkerPool (workerDef, workerName);
    }

    ///////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////

    const sumWorkersInAllPoolsSoFar = Object.values (WorkerPool.workerPools)
                                            .reduce ((acc, pool) => acc + pool.maxWorkersInPool, 0);

    if (sumWorkersInAllPoolsSoFar > WorkersSettings.MAX_CREATED_WORKERS)
    {
      console.error(`The sum of allowed workers instances from all worker 
      pools (sum = ${sumWorkersInAllPoolsSoFar}) has exceeded maximum allowed
      number of created workers (max = ${WorkersSettings.MAX_CREATED_WORKERS}).
      The application probably won't function properly. Consider decreasing
      number of worker instances in worker definition file.`);

      // Since the web workers are created lazily (when they're actually needed),
      // we may not run into the error. However, it's highly possible.
    }
  }

  /**
   * Creates a web worker from supplied string that contains source code of
   * the web worker (i.e. full content of some *.js file).
   *
   * Source:
   * @link http://stackoverflow.com/questions/10343913/how-to-create-a-web-worker-from-a-string
   *
   * @param     {string} code           string of the worker source code
   * @param     {string} [workerName]   name of the worker (as written in the worker JSON definition file; for debug purposes)
   * @returns   {Worker}
   * @private
   */
  static _createWorkerFromString (code, workerName = "unnamed")
  {
    const blob = new Blob
    (
      [code],
      {
        type: "application/javascript",
      },
    );

    const worker = new Worker (URL.createObjectURL (blob));

    worker.onerror = function workerError (err)
    {
      console.error ("Error in worker: ", err);
    };

    worker._dev_id = workerName + " (id=" + WorkerPool.cntCreatedWorkers + ")";

    return worker;
  }

  // TODO doc
  static _createWorker (InstantiableWorker, workerName = "unnamed")
  {
    const worker = new InstantiableWorker();

    worker.onerror = function workerError (err)
    {
      console.error ("Error in worker: ", err);
    };

    worker._dev_id = workerName + " (id=" + WorkerPool.cntCreatedWorkers + ")";

    return worker;
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Dictionary of created worker pools, keyed by worker names.
 *
 * @type {Object.<string, WorkerPool>}
 */
WorkerPool.workerPools = {};

/**
 * Total number of created (raw) Workers. Used for safety checks.
 *
 * @type {number}
 */
WorkerPool.cntCreatedWorkers = 0;

////////////////////////////////////////////////////////////////////////////////
// --- INNER CLASSES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Acts as a handler to the worker instance. Every time we want to execute the
 * worker script, a new instance of PoolWorker is created. This pool worker
 * can then execute the worker script when its .runWorker() method is called.
 * Each instance of PoolWorker execute the worker script only once, then it's
 * thrown away.
 *
 * The exceptions to the "only one execution" rule are worker scripts
 * that are stateful, for example worker that decompresses
 * LAZ files - typically, we perform multiple worker script executions
 * (e.g. the first execution will perform "open file" action, the second will
 * perform "read data" action, the last will perform "close file" action).
 *
 * @type {WorkerPool.PoolWorker}
 */
WorkerPool.prototype.PoolWorker = class PoolWorker
{
  /**
   * @param {WorkerPool} workerPool   worker pool that instantiated this pool worker
   */
  constructor (workerPool)
  {
    /**
     * Worker pool that instantiated this pool worker.
     *
     * @type {WorkerPool}
     */
    this._workerPool = workerPool;

    /**
     * [DEV] ID of this pool worker. For debug purposes.
     *
     * @type {Number}
     */
    this.id = workerPool.poolWorkers.length;

    /**
     * Reference to the raw WebWorker object. Will be assigned
     * after .runWorker() is called.
     *
     * @type {Worker}
     */
    this.rawWorkerInstance = null;

    /**
     * Flag whether this pool worker is already present in the run queue,
     * i.e. does it wait for execution?
     *
     * @type {boolean}
     */
    this.inRunQueue = false;

    /**
     * Container with properties that will be passed to the
     * raw worker's .postMessage()
     *
     * @type {Object}
     */
    this.message = null;

    /**
     * Objects whose ownerships will be transferred to worker context
     * using .postMessage()
     *
     * @type {*[]}
     */
    this.transferables = null;

    /**
     * onmessage callback that will be registered on the raw worker.
     * It's executed AFTER the worker is finished, i.e. when it posts back the
     * results of its computation.
     *
     * @type {function}
     */
    this.onmessageCallback = null;

    /**
     * Flag whether this poll worker already executed worker script or not.
     *
     * @type {boolean}
     * @private
     */
    this._workerTaskFinished = false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EXECUTING WORKER TASK
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Executes the worker (specified by the given identificator which must have
   * been obtained earlier by .request() ) with supplied message and
   * transferables. Note that the method doesn't guarantee that the worker
   * will be executed right away - if there are no worker instances available
   * in the pool, it will be queued.
   *
   * Mimics the native web worker's .postMessage() function, see the link below:
   * @link https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage
   *
   * @param {Object}    message             input message for the worker
   * @param {*[]}       [transferables]     transferables for the worker
   * @param {function}  onmessageCallback   callback executed when the worker finishes
   */
  runWorker ({message, transferables, onmessageCallback})
  {
    ////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////

    // don't allow using one worker pool more than once
    if (this._workerTaskFinished)
    {
      throw new Error("The pool worker has already finished. Use a new instance of pool worker to perform the task.");
    }

    if ((typeof transferables !== "undefined") && !(transferables instanceof Array))
    {
      console.warn("Transferables passed to pool worker is not an array, which is probably a mistake.");
    }

    ////////////////////////////////////////
    // WORKER TASK DATA ASSIGNMENTS
    ////////////////////////////////////////

    if (typeof message !== "undefined")
    {
      this.message = message;
    }

    if (typeof transferables !== "undefined")
    {
      this.transferables = transferables;
    }

    if (typeof onmessageCallback !== "undefined")
    {
      this.onmessageCallback = onmessageCallback;
    }

    ////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////

    if (!this.onmessageCallback)
    {
      console.warn(`Worker pool object has no onmessagecallback assigned. 
      This is probably a mistake.`);
    }

    if (!this.message)
    {
      console.warn(`Worker pool object has no message assigned. 
      This is probably a mistake.`);
    }

    ////////////////////////////////////////

    this._tryPostMessageToWorker();
  }

  /**
   * Tries to executes the worker. If there's no worker instance from the pool
   * available to perform the task, it will be queued and when an instance
   * became available, the task will be performed.
   *
   * IMPORTANT: It's assumed that the message and transferables have been
   * already set.
   *
   * @private
   */
  _tryPostMessageToWorker ()
  {
    ////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////

    if (!this.message)
    {
      console.warn(`Worker pool object has no message assigned. 
      This is probably a mistake.`);
    }

    ////////////////////////////////////////
    // DO WE HAVE A FREE WORKER INSTANCE?
    ////////////////////////////////////////

    // flag indicating whether poll worker has a free worker instance assigned
    let canRunWorkerNow = this.rawWorkerInstance;

    // if the pool worker has no raw worker instance assigned yet, try
    // to assign one if it's available
    if (!this.rawWorkerInstance)
    {
      canRunWorkerNow = this._workerPool._assignFreeWorkerInstance (this);
    }

    // if raw worker instance has been assigned to the pool worker, we can
    // execute the worker script
    if (canRunWorkerNow)
    {
      // FIXME why we pass this as an argument?
      this._postMessageToWorker (this);
    }
  }

  /**
   * Executes the worker script.
   *
   * @private
   */
  _postMessageToWorker ()
  {
    ////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////

    if (!this.rawWorkerInstance)
    {
      console.error("Worker pool object doesn't have a worker instance assigned.", this);
      throw new Error("Worker object doesn't have a worker instance assigned.");
    }

    if (!this.onmessageCallback)
    {
      console.error ("You forgot to define onmessage callback for worker.");
    }

    ////////////////////////////////////////
    // EXECUTING THE WORKER SCRIPT
    ////////////////////////////////////////

    this.rawWorkerInstance.onmessage = this.onmessageCallback;

    if (this.transferables)
    {
      this.rawWorkerInstance.postMessage (this.message, this.transferables);
    }
    else
    {
      this.rawWorkerInstance.postMessage (this.message);
    }
  }


  //////////////////////////////////////////////////////////////////////////////
  // CLEANUP
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Marks the pool worker as finished. Called after the pool worker instance
   * is released.
   *
   * @private
   */
  _markAsFinished()
  {
    this._workerTaskFinished = true;

    // clear references to be sure we don't keep (potentially big) objects
    // from garbage collecting
    this.rawWorkerInstance = null;
    this.message = null;
    this.transferables = null;
    this.onmessageCallback = null;
  }
};

////////////////////////////////////////////////////////////////////////////////
// INITIALIZE WORKER POOLS
////////////////////////////////////////////////////////////////////////////////

WorkerPool._initWorkerPoolsFromSourceDefinitions (WorkersDefinitions);

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*
---------------
Motivation:
---------------

We use Web Workers for loading point cloud octree nodes. Browsers limit
number of Web Workers. In past, it was around 16-20, today it's
around 512 (Firefox, Chrome).

We shall be certain that our entire application won't exceed the limit,
otherwise we won't be able run workers anymore. It's unclear to me whether
the limit is actually a limit of total number of created workers, or limit of
total number of currently running workers. I think in past it was limit of
created workers and now it's limit of running workers. I will assume it's the
limit of created workers, since that's the worse scenario.

Since number point cloud nodes could be very well above 512, we cannot afford
to create a new web worker every time we need to load a node, since we could
run into the situation where the browser would refuse to create a worker for
us (and won't even print an error!). Not to mention that creating a new worker
has an overhead. So we need to recycle workers.

---------------
Implementation:
---------------

We use 2 workers types:

1) Decoder Worker:
- Worker that reads the node file and creates a node in the application from it.

2) LAZ Uncompressor Worker:
- Worker that uncompresses LAZ files.
- The uncompressed file can then (and will) be passed to the Decoder Worker.

We need only few workers at once, since we never load more than like 5 nodes
at once. This means that only 5 workers of one type need to be created.

When a worker finishes its work (i.e. posts message back to the main JS app),
it's still considered as running. The only way to kill it is to
call .terminate() on it. However, we don't do that, because then the worker
can no longer be used. We keep track of running workers manually and if
we get a request to run a worker when there's no instance of worker in the pool,
the request will simply be queued and when an instance became available,
the request (worker) will automatically run.

---------------
Usage:
---------------

All worker pools are initialized from the worker definition JSON using static
method WorkerPool._initWorkerPoolsFromSourceDefinitions(). Created Worker Pools
are stored in WorkerPool.workerPools under their names from JSON.

Suppose we have a worker that sorts a number array, and posts its results back
in a message that looks like this:

{
  sortedArray: [1, 2, 6, 9, 36, 39]
}

When we want to execute the worker script of the worker pool (remember, all
workers in one pool have same code), we call .request():

const sortWorkerPool = WorkerPool.workerPools.sortWorker;

const sortWorkerHandler = sortWorkerPool.request();

Then, we prepare input message for the worker, optionally transferables, and
onmessage callback that will be execute when worker finishes. We can define all
of these and execute the worker in a single call to .runWorker():

sortWorkerHandler.runWorker (
{
  message:
  {
    arrayToSort: [1, 9, 2, 36, 6, 69],
  },

  onmessageCallback: (event) =>
  {
    sortWorkerPool.release (sortWorkerHandler);

    console.log (event.data.sortedArray);
  }
});

Since this is just a number sorting worker, we didn't need to pass any
transferables (they're usually ArrayBuffers etc.). When the worker finishes,
it posts back the message that contains the sorted array (the actual message
is stored in event.data - that's just how posting messages from Workers work).
We print the data, and - what is extremely important - we call .release() which
will signalize to our app that worker instance (which our handler holds) that
has been performing the sorting has finished and can be returned back to the
list of free worker instances.

If there are no free worker instances when we call .runWorker(), the "task" is
queued and when some worker instance became available (because other task
finishes), it will be executed.

*/

////////////////////////////////////////////////////////////////////////////////

export {WorkerPool, WorkersSettings};
