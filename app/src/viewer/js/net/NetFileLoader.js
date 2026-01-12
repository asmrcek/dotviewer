import {
  FileLoader,
} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility object for downloading files.
 *
 * @namespace
 */
const NetFileLoader =
{
  //////////////////////////////////////////////////////////////////////////////
  // NODE LOADING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @type {FileLoader}
   */
  _binaryLoader: (function()
  {
    return new FileLoader().setResponseType ("arraybuffer");
  })(),

  /**
   * @type {FileLoader}
   */
  _jsonLoader: (function()
  {
    return new FileLoader().setResponseType ("json");
  })(),

  /**
   * @type {FileLoader}
   */
  _textLoader: (function()
  {
    return new FileLoader().setResponseType ("text");
  })(),

  /**
   * Downloads a file from the given path. Uses three.js XHR loaders.
   *
   * @param   {string}    path
   * @param   {string}    dataType    type of the downloaded data (text, json, binary)
   * @returns {Promise}
   */
  downloadFile (path, dataType = "text")
  {
    let loader;

    switch (dataType)
    {
      case "text":
      {
        loader = this._textLoader;
      }
      break;

      case "binary":
      {
        loader = this._binaryLoader;
      }
      break;

      case "json":
      {
        loader = this._jsonLoader;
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
  },

  //////////////////////////////////////////////////////////////////////////////
  // NORMAL LOADING
  //////////////////////////////////////////////////////////////////////////////

  // We could have used three.js loaders (i.e. .downloadFile() ), but I think
  // that using fetch for non-node stuff is cleaner. And I also wanted to try
  // out fetch.
  /**
   * Downloads a json using a Fetch API.
   *
   * @link https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
   *
   * @param   {string}  input
   * @param   {Object}  initObj
   * @returns {Promise}
   */
  async fetchAsyncJson (input, initObj = {})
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

    const response = await fetch (input, initObj);

    const jsonData = await response.json();

    return jsonData;
  }

};

////////////////////////////////////////////////////////////////////////////////

export {NetFileLoader};
