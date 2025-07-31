import {WorkerPool} from "./WorkerPool";
import {Transferable} from "../../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Acts as a "handler" to the worker instance which will carry out
 * the work (script). Every time we want to execute the worker script, a new
 * instance of PoolWorker is created. This pool worker can then execute
 * the worker script when its .runWorker() method is called. Each instance
 * of PoolWorker typically execute the worker script only once, then it's
 * thrown away.
 *
 * The exceptions to the "only one execution" rule are worker scripts
 * that are stateful, for example worker that decompresses
 * LAZ files - typically, we perform multiple worker script executions
 * (e.g. the first execution will perform "open file" action, the second will
 * perform "read data" action, the last will perform "close file" action).
 *
 * You can think of this class as an abstraction over a (specific) Web Worker.
 * We cannot "throw" away raw Web Worker instances because we have only limited
 * amount of them and we have to reuse them. This class (along with the WorkerPool)
 * provides a way to make our life easier - when we need to run some Web Worker
 * script, we just instantiate a new Pool Worker (Pool Worker always belongs
 * to a specific WorkerPool, i.e. to a specific Web Worker) and then we work
 * with it almost like with normal Web Worker: we supply message + transferables,
 * provide a callback to be executed when worker finishes, and we're done!
 */
class PoolWorker
{
  // [DEV]
  readonly __name: string;

  /**
   * Worker pool that instantiated this pool worker. The pool worker will run
   * the worker script that is attached to the WorkerPool.
   */
  private readonly _workerPool: WorkerPool;

  /**
   * Reference to the raw WebWorker object. Will be assigned
   * after .runWorker() is called.
   */
  private _rawWorkerInstance: Worker;

  /**
   * Flag whether this pool worker is already present in the run queue,
   * i.e. does it wait for execution?
   */
  private _inRunQueue = false;

  /**
   * Container with properties that will be passed to the
   * raw worker's .postMessage()
   */
  private _message: any;

  /**
   * Objects whose ownerships will be transferred to worker context
   * using .postMessage()
   */
  private _transferables: Transferable[];

  /**
   * onmessage callback that will be registered on the raw worker.
   * It's executed AFTER the worker is finished, i.e. when it posts back the
   * results of its computation.
   */
  private _onmessageCallback: Worker["onmessage"];

  /**
   * Flag whether this poll worker already executed worker script or not.
   */
  private _workerTaskFinished = false;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      workerPool,
      workerName,
      id,
    }:
      {
        workerPool: WorkerPool,
        workerName: string,
        id: number,
      })
  {
    this._workerPool = workerPool;
    this.__name = `PoolWorker ${id} (from pool for '${workerName}')`;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isInRunQueue()
  {
    return this._inRunQueue;
  }

  setIsInRunQueue (value: boolean)
  {
    this._inRunQueue = value;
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
   * @see WorkerPool#request
   *
   * Mimics the native web worker's .postMessage() function, see the link below:
   * @link https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage
   *
   * @param message             input message for the worker
   * @param transferables       transferables for the worker
   * @param onmessageCallback   callback executed when the worker finishes
   */
  runWorker ({message, transferables, onmessageCallback}: {message: any, transferables?: Transferable[], onmessageCallback: PoolWorker["_onmessageCallback"]})
  {
    ////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////

    // don't allow using one worker pool more than once
    if (this._workerTaskFinished)
    {
      throw new Error("The pool worker has already finished. Use a new instance of pool worker to perform the task.");
    }

    ////////////////////////////////////////
    // WORKER TASK DATA ASSIGNMENTS
    ////////////////////////////////////////

    this._message = message;
    this._transferables = transferables;
    this._onmessageCallback = onmessageCallback;

    ////////////////////////////////////////

    this.tryPostMessageToWorker();
  }

  /**
   * Tries to execute the script of worker. If there's no worker instance from
   * the pool available to perform the task, it will be queued and when
   * an instance became available, the task will be performed.
   */
  tryPostMessageToWorker ()
  {
    this._rawWorkerInstance = this._rawWorkerInstance || this._workerPool.obtainFreeWorkerInstanceOrQueueTask (this);

    // if raw worker instance is available for the pool worker to use, we can
    // use it to execute the worker script
    if (this._rawWorkerInstance)
    {
      this._postMessageToWorker ();
    }
    // else the pool worker was queued by .obtainFreeWorkerInstanceOrQueueTask()
    // and will be executed automatically when a raw worker instance becomes
    // available
  }

  /**
   * Executes the worker script.
   */
  private _postMessageToWorker ()
  {
    this._rawWorkerInstance.onmessage = this._onmessageCallback;
    this._rawWorkerInstance.postMessage (this._message, this._transferables);
  }

  //////////////////////////////////////////////////////////////////////////////
  // CLEANUP
  //////////////////////////////////////////////////////////////////////////////

  /**
   * "Destroys" the pool worker. Called after the pool worker instance is
   * instructed to be released by its parent WorkerPool.
   */
  destroyPoolWorker()
  {
    const releasedRawWorkerInstance = this._rawWorkerInstance;

    this._workerTaskFinished = true;

    // clear references to be sure we don't keep (potentially big) objects
    // from garbage collecting
    this._rawWorkerInstance = null;
    this._message = null;
    this._transferables = null;
    this._onmessageCallback = null;

    return releasedRawWorkerInstance;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PoolWorker};
