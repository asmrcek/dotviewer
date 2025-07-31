import {
  FileLoader,
} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions for downloading files via AJAX/fetch.
 */

////////////////////////////////////////////////////////////////////////////////

export enum FileDownloadDataTypes
{
  TEXT = "text",
  BINARY = "binary",
  JSON = "json",
}

////////////////////////////////////////////////////////////////////////////////
// POINT CLOUD NODES LOADING
////////////////////////////////////////////////////////////////////////////////

// We use three.js loaders for loading point cloud data nodes.

const binaryLoader = new FileLoader().setResponseType ("arraybuffer");
const jsonLoader = new FileLoader().setResponseType ("json");
const textLoader = new FileLoader().setResponseType ("text");

/**
 * Downloads a file from the given path. Uses three.js XHR loaders.
 *
 * @param   {string}    path
 * @param   {string}    dataType    type of the downloaded data (text, json, binary)
 * @returns {Promise}
 */
export function downloadFile (path, dataType: FileDownloadDataTypes = FileDownloadDataTypes.TEXT)
{
  let loader;

  switch (dataType)
  {
    case FileDownloadDataTypes.TEXT:
    {
      loader = textLoader;
    }
      break;

    case FileDownloadDataTypes.BINARY:
    {
      loader = binaryLoader;
    }
      break;

    case FileDownloadDataTypes.JSON:
    {
      loader = jsonLoader;
    }
      break;

    default:
    {
      throw new Error("Unknown file data type. Cannot load.");
    }
      break;
  }

  return new Promise ((resolve, reject) =>
  {
    loader.load (path,
      function onFileDownloadSuccess (fileContents)
      {
        resolve (fileContents);
      },

      undefined, // onFileProgress callback

      function onFileDownloadError()
      {
        reject();
      },
    );
  });
}

//////////////////////////////////////////////////////////////////////////////
// NORMAL LOADING
//////////////////////////////////////////////////////////////////////////////

// We could have used three.js node_loaders (i.e. .downloadFile() ), but I think
// that using fetch for non-node stuff is cleaner.

/**
 * Downloads a file using a Fetch API.
 *
 * @param input     URL of the file to be downloaded
 * @param initObj   initialization object that will be passed to .fetch()
 * @param fileType  file type of the file, defaults to JSON
 *
 * @link https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
 */
export async function fetchFileAsync (input: Request | string, initObj: RequestInit = {}, fileType: FileDownloadDataTypes = FileDownloadDataTypes.JSON)
{
  if ((typeof initObj.credentials !== "undefined") && (initObj.credentials !== "same-origin"))
  {
    console.warn(`Credentials for fetch were specified as '${initObj.credentials}'. The fetch may not work unless initialized with 'same-origin' credentials.`);
  }
  else
  {
    // important so the app works on g4d server
    initObj.credentials = "same-origin";
  }

  let response;

  try
  {
    response = await fetch (input, initObj);
  }
  catch (err)
  {
    console.error (`Cannot download '${input}'.`);

    throw new Error (err);
  }

  // TODO: If the fetch fails, it throws NetworkError, so we can try/catch around it

  let data;
  switch (fileType)
  {
    case FileDownloadDataTypes.JSON:
    {
      data = await response.json();
    }
    break;

    case FileDownloadDataTypes.BINARY:
    {
      data = await response.arrayBuffer();
    }
      break;

    case FileDownloadDataTypes.TEXT:
    {
      data = await response.text();
    }
      break;

    default:
    {
      throw new Error("Unknown fetch file type, cannot parse response.");
    }
      break;
  }

  return data;
}
