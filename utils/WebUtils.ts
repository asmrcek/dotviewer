import queryString from "query-string";
import path from "path";
import portscanner from "portscanner";
import os from "os";
import util from "util";

const exec = util.promisify (require('child_process').exec);

import opener from "opener";

////////////////////////////////////////////////////////////////////////////////
// WEB PAGE OPENING
////////////////////////////////////////////////////////////////////////////////

/**
 * Opens a web page. The page will be opened by the default OS browser. This may
 * ne used e.g. to open pages that can access local filesystem - we actually
 * launch a simple HTTP server (so it's not necessary to adjust your browser's
 * settings like CORS and all this shit to force it to be able to load local
 * files).
 *
 * Note:
 * If you just want to display a web page in a desktop Electron app during dev,
 * consider instantiating BrowserWindow (in main electron process) with
 * webPreferences: { webSecurity: false }, and loading such page in an iframe
 * element that is inserted to the document. Iframe and main window can access
 * each other, so it's even possible to interchange data.
 */
export async function openWebPage (
  {
    serverRoot,
    pathToHtml,
    addressToUse = "127.0.0.1", // aka "localhost"
    portToUse = 1234,
    urlQueryParams,
  }:
    {
      /**
       * File path which will became the launched server's root. The opened web
       * page (and possibly all files fetched by that page) must be from the
       * root or its subdirectories.
       */
      serverRoot: string,

      /**
       * Path to the HTML of the web page that will be opened.
       */
      pathToHtml: string,

      /**
       * Address on which the server will run, e.g. "127.0.0.1".
       *
       * Default is 127.0.0.1 (localhost).
       */
      addressToUse?: string,

      /**
       * Port on which the server will run.
       *
       * Default is 1234.
       */
      portToUse?: number,

      /**
       * URL parameters with which will be the opened web page invoked, e.g. if
       * the web page is "page.html" and params look like this:
       *
       * {
       *   someParam: 9,
       *   otherParam: "hi",
       * }
       *
       * ... then the actual page opened (i.e. what will show in the browser's
       * address bar) will be something like "path.html?someParam=9&otherParam=hi".
       *
       * URL params can be used to pass variables and useful data to the page
       * (of course, the page must contain logic that parses and uses this data).
       */
      urlQueryParams?: {[queryParam: string]: any},
    })
{

  const serverRootAbsolute: string = path.resolve (serverRoot);
  const pathToHtmlAbsolute: string = path.resolve (pathToHtml);

  const pathToHtmlAtServer: string = path.relative (serverRootAbsolute, pathToHtmlAbsolute);

  //console.log("serverRootAbsolute: ", serverRootAbsolute);
  //console.log("pathToHtmlAbsolute: ", pathToHtmlAbsolute);
  //console.log("pathToHtmlAtServer: ", pathToHtmlAtServer);

  const queryParamsStringified: string = queryString.stringify (urlQueryParams);

  //console.log("urlQueryParams: ", urlQueryParams);
  //console.log("queryParamsStringified: ", queryParamsStringified);

  const fullHtmlPath = `http://${addressToUse}:${portToUse}/${pathToHtmlAtServer}?${queryParamsStringified}`;

  // If we kill the script that called this function (e.g. in the command line
  // with CTRL+C combo), the http-server will be killed as well. However, it may
  // happen we don't do that (i.e. we only close the browser window), so in that
  // case, the server is still running.
  // We have 2 options now:
  // 1) Kill process that occupies the port (most likely the "old" http-server that is still running) and launch http-server at the port again.
  // 2) Don't launch the http-server again, just open the web page.
  // We will use the second option.

  // await ensureFreePortAtAddress (portToUse, addressToUse); // option 1 - kill old http-server, launch new http-server

  // port is available, which means http-server is not running, so we have to
  // launch it
  if (await isPortAvailable (portToUse, addressToUse))
  {
    // example of how to invoke http server from cmd:
    // http-server C:\projects\web\job\dotviewer\application\browser -a localhost -p 1234 -o http://localhost:1234\test.html?curak=true

    // TODO use local http-server npm package?
    const execCommand = `http-server ${serverRootAbsolute} -a ${addressToUse} -p ${portToUse} -c-1 -o "${fullHtmlPath}"`;

    try
    {
      console.log(`We will now try launch a server and open the web page at '${fullHtmlPath}'.`);
      console.log(`The server will run at address '${addressToUse}' on port '${portToUse}'. It will continue to run even if you close the opened web page.`);
      console.log(`You can hit CTRL+C to kill the server.`);

      await exec (execCommand);
    }
    catch (err)
    {
      // If the process of http-server was killed (from cmd or via script, most
      // usually from another instance of this script because of
      // calling .ensureFreePortAtAddress()), we end up here.
      // We end up here if the exec errors as well. I don't know how to
      // differentiate between those two.

      console.error(`\nThe http-server was just killed (from command line or via script) or attempt to open web page has failed. Detailed error info: ${err}`);

      //console.log(JSON.parse(JSON.stringify(err)));

      throw new Error (err);
    }
  }
  // port isn't available, which means that the http-server is (probably) still
  // running - we can just open the web page in that case
  else
  {
    console.log(`The server at address '${addressToUse}' on port '${portToUse}' is probably running, so we will try to open the requested web page on it now.`);
    console.log(`... attempting to open page at '${fullHtmlPath}'.`);

    opener (fullHtmlPath);
  }
}

////////////////////////////////////////////////////////////////////////////////
// PORT AVAILABILITY CHECKING, PROCESS KILLING
////////////////////////////////////////////////////////////////////////////////

/**
 * Checks if the port at address is currently available (free) or not (it's
 * being used).
 *
 * @returns promise resolving to TRUE if the port is free, or to FALSE if it's being used
 */
export function isPortAvailable (port: number, address = "127.0.0.1"): Promise<boolean>
{
  return new Promise ((resolve, reject) =>
  {
    // check if port is currently in use or not
    portscanner.checkPortStatus (port, address, (error, status) =>
    {
      if (status === "open")
      {
        resolve (false);
      }
      else if (status === "closed")
      {
        resolve (true);
      }
      else
      {
        console.error(`Failed to check if port '${port}' at address '${address}' is available.`);

        reject (error);
      }
    })
  });
}

/**
 * Kills the process with the given PID.
 *
 * IMPORTANT: Works only on Windows.
 *
 * @param pid   number PID of the process to kill
 */
export async function killProcessWithPid (pid: number)
{
  ensureWindowsEnvironment ();

  const execCommand = `taskkill /PID ${pid} /F`;

  try
  {
    await exec (execCommand);
  }
  catch (err)
  {
    console.error (`Failed to kill process with PID '${pid}'.`);

    throw new Error (err);
  }
}

// TODO shouldn't we also pass address?
/**
 * Finds PID of the process that occupies the given port.
 *
 * @param {number} port
 * @returns {Promise<any>}
 */
export async function findPidOfProcessListeningToPort (port: number)
{
  ensureWindowsEnvironment ();

  const execCommand = `netstat -ano`;

  try
  {
    const {stdout} = await exec (execCommand);

    // Now we need to parse out PID of the process that occupies the port from
    // the stdout output. Suppose the port argument was 8080. Then, in the
    // following example, we need to extract "8592".
    // IMPORTANT: The following code applies only to Windows!!!

    // The output may look like this:
    // Active Connections
    //
    // Proto  Local Address          Foreign Address        State           PID
    // TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       844
    // TCP    0.0.0.0:445            0.0.0.0:0              LISTENING       4
    // TCP    0.0.0.0:5357           0.0.0.0:0              LISTENING       4
    // TCP    0.0.0.0:8080           0.0.0.0:0              LISTENING       8952
    // TCP    127.0.0.1:56068        127.0.0.1:8080         TIME_WAIT       0
    // TCP    127.0.0.1:56069        127.0.0.1:8080         TIME_WAIT       0
    // TCP    0.0.0.0:49664          0.0.0.0:0              LISTENING       532
    // TCP    0.0.0.0:49665          0.0.0.0:0              LISTENING       360
    // TCP    0.0.0.0:49666          0.0.0.0:0              LISTENING       1748
    // TCP    0.0.0.0:49667          0.0.0.0:0              LISTENING       1168
    // TCP    0.0.0.0:49674          0.0.0.0:0              LISTENING       668
    // TCP    0.0.0.0:49702          0.0.0.0:0              LISTENING       676
    // TCP    127.0.0.1:3001         0.0.0.0:0              LISTENING       8884
    // TCP    127.0.0.1:3002         0.0.0.0:0              LISTENING       10852
    // TCP    127.0.0.1:3306         0.0.0.0:0              LISTENING       5840
    // TCP    127.0.0.1:3306         127.0.0.1:64872        ESTABLISHED     5840

    // split output into lines
    const cmdOutputSplitted = stdout.split (os.EOL);

    const linesWithPort = cmdOutputSplitted.filter (line => line.includes(`:${port}`));

    // the port doesn't appear in the output at all, so no process can be
    // listening at the given port, terminate
    if (linesWithPort.length === 0)
    {
      return -1;
    }

    // find line that interests us (it should have "LISTENING" string in it)
    // (we use find rather than filter - that will get the first occurrence,
    // but since only one process may listen at any port, it should be okay)
    const lineWithPid = linesWithPort.find (line => line.includes ("LISTENING"));

    // no process listening at the given port, terminate
    if (!lineWithPid)
    {
      return -1;
    }

    // replace multiple whitespace chars by single spaces
    const lineWithPidDelimeteredBySingleSpace = lineWithPid.replace(/\s+/g," ");

    // split by space and throw out empty-char tokens
    const lineWithPidTokens = lineWithPidDelimeteredBySingleSpace.split (" ").filter (token => token);

    // the pid should be the 5th token
    const pid = Number (lineWithPidTokens[4]);

    return pid;
  }
  catch (err)
  {
    console.error(`Failed to find PID of process listening to port ${port}.`);

    throw new Error (err);
  }
}

/**
 * Ensures that the port is free at the given address. If the port isn't free,
 * then we'll attempt to kill the process that's listening on that port to make
 * that port free.
 */
export async function ensureFreePortAtAddress (port: number, address = "127.0.0.1")
{
  let portAvailable: boolean;
  try
  {
    portAvailable = await isPortAvailable (port, address);
  }
  catch (err)
  {
    throw new Error (err);
  }

  if (!portAvailable)
  {
    // Some process is listening to the given port. We want to shut that
    // process down. We need to find out PID of that process in order to shut it
    // down.

    //////////////////////////////////////////////
    // FIND PROCESS PID
    //////////////////////////////////////////////

    let pidOfProccesAtPort: number;
    try
    {
      pidOfProccesAtPort = await findPidOfProcessListeningToPort (port);

      if (pidOfProccesAtPort === -1)
      {
        console.warn(`No process listening to port ${port}.`);
        return;
      }
    }
    catch (err)
    {
      console.error(`Failed to find PID of process listening to port ${port}. Detailed error info: ${err}`);
    }

    //////////////////////////////////////////////
    // KILL THE PROCESS
    //////////////////////////////////////////////

    try
    {
      await killProcessWithPid (pidOfProccesAtPort);
    }
    catch (err)
    {
      console.error(`Failed to kill process with PID '${pidOfProccesAtPort}' that is listening to port ${port}. Detailed error info: ${err}`);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Checks that the application that is currently running runs on the Windows.
 *
 * @returns TRUE if we're on Windows, FALSE if not
 */
export function ensureWindowsEnvironment ()
{
  const platform = os.platform();
  if (platform !== "win32")
  {
    throw new Error(`Cannot execute the function - the function is implemented only for Windows (win32), sorry. Edit the code to add support for the current platform ('${platform}').`);
  }
}

////////////////////////////////////////////////////////////////////////////////

// uncomment to test opening webpage
// openWebPage ({
//   serverRoot: "C:/projects/web/job/dotviewer/application/",
//   //pathToHtml: "C:/projects/web/job/dotviewer/application/browser/test.html",
//   pathToHtml: "test.html",
//   urlQueryParams:
//     {
//       kokot: "jsem fakt kokot",
//       delkaKokotaCentimetry: 19,
//       pathToKokot: "../../velkyKokot.json",
//     },
// }).catch (err =>
// {
//   console.error("Cannot open web page.");
// });
