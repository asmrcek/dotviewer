
/*
 * Constant (!) settings associated with workers and WorkerPool.
 */

/**
 * If TRUE, node data files will be processed inside web workers. Should be
 * always TRUE, only turn to FALSE for debugging when you want to rule out
 * that an error is caused by web workers.
 */
export const WORKERS_MODE_ACTIVE = true;

/**
 * Maximum total number of workers used (created) by our application.
 */
export const MAX_CREATED_WORKERS = 20;
