# Worker Pool

## Why use pooling for workers?

We use Web Workers for loading point cloud octree nodes. Browsers limit number of Web Workers. In past, it was around 16-20, today it's around 512 (Firefox, Chrome).

We shall be certain that our entire application won't exceed the limit, otherwise we won't be able run workers anymore. It's unclear to me whether the limit is actually a limit of total number of created workers, or limit of total number of currently running workers. I think in past it was limit of created workers and now it's limit of running workers. I will assume it's the limit of created workers, since that's the worst-case scenario.  

Since number of point cloud nodes could be very well above 512, we cannot afford to create a new web worker every time we need to load a node, since we may run into the situation where the browser would refuse to create a worker for us (and won't even print an error!). Not to mention that creating a new worker has an overhead. So we need to recycle workers.  

## Workers in our app

Currently, we use 2 workers in the application:

 1. Node Processing Worker
	- reads the node file and creates a node in the application from it
 2. LAZ Decompressor Worker
	 - decompresses LAZ files
	 - The decompressed file can then (and will) be passed to the Node Processing Worker

We need only few workers at once, since we never load more than like 5 nodes at the same time. This means that only 5 workers of one type need to be created.  

Even when a worker finishes its work (i.e. posts message back to the main app thread), it's still considered as running by the browser. The only way to kill it is to call `.terminate()` on it. However, we don't do that, because then the worker can no longer be used (recycled). We keep track of running workers manually and if we get a request to run a worker when there's no instance of worker in the pool, the request will simply be queued and when an instance became available, the request (worker) will automatically run.

## Related source code files:
    WorkerPool.ts
    PoolWorker.ts
    NodeFileProcessing.worker.ts
    LazNodeFileDecompressor.worker.ts

