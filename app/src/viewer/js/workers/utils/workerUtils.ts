import {WorkerDefinition} from "../WorkerDefinitions";

////////////////////////////////////////////////////////////////////////////////

/**
 * Enum used for representing whether the worker performed the action
 * successfully or not.
 */
export enum WorkerMessageStatus
  {
    ERROR,
    OK,
  }

/**
 * Utility function for saving dynamically imported worker source code into
 * its definition.
 *
 * @param workerDefinition      reference to the definition object of worker for which we're importing source code
 * @param dynamicImportPromise  dynamic import promise that actually imports the worker
 */
export async function saveDynamicallyImportedWorker (workerDefinition: WorkerDefinition, dynamicImportPromise: Promise<{ default (): Worker }>)
{
  // safety check
  if (workerDefinition.InstantiableWorker)
  {
    console.warn (`The source code for worker '${workerDefinition.workerName}' was already imported. Won't do anything now.`);

    return Promise.resolve ();
  }
  else
  {
    return dynamicImportPromise.then (workerAsModule =>
    {
      workerDefinition.InstantiableWorker = workerAsModule.default;
    });

    // note: I tried to attach a try block for catching file not found error,
    // but cannot get it to work...
  }
}
