import {NetFileLoader} from "../net/NetFileLoader.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around Web Workers.
 *
 * @namespace
 */
const WorkerUtils =
  {
    // (not used anymore)
    /**
     * [DEV] Prepares web workers for creation - for each worker, it downloads all
     * its script files and concatenates them.
     *
     * The method is no longer used, not even in development.
     *
     * @param   {WorkerDefinitionsJson} allWorkersDefinitions
     * @returns {Promise.<{}>}
     */
    async retrieveAndConcatWorkers (allWorkersDefinitions)
    {
      const allWorkersSources = {};

      for (let [workerName, workerDef] of Object.entries(allWorkersDefinitions))
      {
        // copy all properties from the definition to the new object
        const curWorkerSources = allWorkersSources[workerName] = Object.assign ({}, workerDef);

        // delete .workerScripts (shouldn't be in the output object)
        // (this way, we keep all other properties)
        delete curWorkerSources.workerScripts;

        // create download promise for each worker file
        const workerFilesPromises = workerDef.workerScripts.map (scriptFilepath => NetFileLoader.downloadFile (scriptFilepath));

        try
        {
          // download sources concurrently (not that it matters since we do this
          // only in development/compilation...)
          const workerFilesAsStrings = await Promise.all (workerFilesPromises);

          // the regex will look like: /import .*|export .*/g
          // we define it weirdly like this because in development, when we
          // compose workers, we search for import and export statements and
          // uncomment them (since workers cannot have them, at least at the
          // time of the writing). However, since this file itself is also
          // included in workers, then the line with .replace and regex becomes
          // fucked up because regex matches "itself". This prevents it.
          const esImportExportRegex = new RegExp(`im${"port"} .*|ex${"port"} .*`, "g");

          // concatenate the worker file strings, delimit by 2 newlines
          // and save into the output object
          curWorkerSources.workerSource = workerFilesAsStrings
            .join("\n\n")
            // comment out ES6 import and exports, cannot use that in workers
            // and it fucks everything up
            .replace(esImportExportRegex, (val) => {return "// " + val});
        }
        catch (err)
        {
          console.error(`Unable to download worker files for worker '${workerName}'.
          Maybe you forgot to define some used worker file in the worker definition file, or you specified path to it incorrectly?`);

          throw new Error (err);
        }
      }

      /**
       * @type {Object.<string,WorkerDefinitions>}
       */
      return allWorkersSources;
    },

    ////////////////////////////////////////////////////////////////////////////
    // --- ENUMS ---
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Enum used for representing whether the worker performed the action
     * successfully or not.
     *
     * @typedef {Object.<string,number>} WorkerMessageStatus
     */

    /**
     * @enum {WorkerMessageStatus}
     */
    WorkerMessageStatus:
      {
        ERROR: 0,
        OK:    1,
      },
  };

export {WorkerUtils};