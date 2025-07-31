/**
 * This script is the main process of Electron app. The code comes from the
 * electron-quick-start example and was modified a little bit. The script
 * is very general, it just bootstraps the Electron window and such, and thus
 * can be used as the main script for "different" electron applications or
 * electron application targets; what really matters is the code of the
 * renderer process.
 *
 * Try to keep this script as simple as possible.
 *
 * @see https://github.com/electron/electron-quick-start
 */

// Note: Watch out when using console.log() in this main Electron thread. It may
// not work as expected (see https://stackoverflow.com/questions/31759367/using-console-log-in-electron-app)

// Also, if you encounter errors while executing Electron app (here in main
// thread), it's better if you execute the app manually via command line (and
// not via our start_app_script.ts or something) - that way, you'll see the
// full error stack in the command line (error stack displayed in Electron window
// is truncated and thus, often not very useful).

////////////////////////////////////////////////////////////////////////////////

// Modules to control application life and create native browser window
import electron, {app, BrowserView, BrowserWindow, ipcMain as ipc, dialog} from "electron";
import {DOTCONVERTER_OUTPUT_HTML_FILENAME,} from '../../../../config/config_variables';

import {lstatSync, readdirSync} from "fs";
import path from "path";
import {isRunningElectronAppViaExe} from "../../../../../../utils/ElectronUtils";
import {
  electronIpcDialogs,
  supportedCadFileFormats,
  supportedGeoOrthoPhotoFormats,
  supportedPointCloudFileFormats,
  supportedTiffWorldFileFormats,
  supportedWebAppFileFormats
} from "../../../other/constants";
import os from "os";

import fse from "fs-extra";
import {__CONVERTER_APP_INFO__} from "../../../globals";

declare var __dirname: string;

////////////////////////////////////////////////////////////////////////////////
// DEV TOOLS EXTENSIONS
////////////////////////////////////////////////////////////////////////////////

/**
 * An attempt to retrieve %LOCALAPPDATA% variable (Windows).
 *
 * %LOCALAPPDATA% on Windows is something like "C:\Users\antonin\AppData\Local"
 */
const localAppDataFolderWindows = process && process.env && process.env.LOCALAPPDATA;

/**
 * Path to extensions folder as seen from .localAppDataFolderWindows.
 */
const chromeExtensionsPathInLocalAppData = "Google/Chrome/User Data/Default/Extensions";

/**
 * Extension ID of React Dev Tools. See the link below on how to find out the
 * ID of React Dev Tools; however, this ID shouldn't probably change over time,
 * so you can (probably) leave it like this.
 *
 * @see https://electronjs.org/docs/tutorial/devtools-extension
 */
const reactDevToolsExtensionId = "fmkadmapgofadopljbjfkapdkoienihi";

/**
 * Extension ID of Redux Dev Tools.
 */
const reduxDevToolsExtensionId = "lmhkpmbekcpmknklioeibfkpmmfibljd";

/**
 * Path to React Dev Tools extension.
 *
 * All extensions are located (Windows) at the following folder:
 *
 * %LOCALAPPDATA%\Google\Chrome\User Data\Default\Extensions
 *
 * So, the path we're after may actually look like:
 *
 * C:\Users\antonin\AppData\Local\Google\Chrome\User Data\Default\Extensions\fmkadmapgofadopljbjfkapdkoienihi
 *
 * @see https://electronjs.org/docs/tutorial/devtools-extension
 */
const reactDevToolsExtensionPath = path.join (
  localAppDataFolderWindows,
  chromeExtensionsPathInLocalAppData,
  reactDevToolsExtensionId,
);

/**
 * Path to Redux Dev Tools extension.
 */
const reduxDevToolsExtensionPath = path.join (
  localAppDataFolderWindows,
  chromeExtensionsPathInLocalAppData,
  reduxDevToolsExtensionId,
);

/**
 * Initializes dev-tools extensions and open dev tools.
 *
 * Note:
 * This function must be called only after Electron API "ready" event was
 * already fired.
 */
function initDevTools (window: BrowserWindow)
{
  // if we're not running on Windows, it's likely that reactDevToolsExtensionPath
  // is constructed wrongly, so warn about it (dev tools are turned on only in
  // development app mode, so the warning will be shown only to developer /us/
  // who isn't working on windows)
  if (os.platform() !== "win32")
  {
    dialog.showMessageBox (window,
      {
        type: "warning",
        message: "You're not on Windows, so initialization of developer tools may not (will probably not :) work. You'll need to edit code if that is the case.",
      });
  }


  BrowserWindow.addDevToolsExtension (findSpecificDevToolsExtensionsVersionFolder (reactDevToolsExtensionPath));

  // don't add Redux dev for now
  //BrowserWindow.addDevToolsExtension (findSpecificDevToolsExtensionsVersionFolder (reduxDevToolsExtensionPath));

  mainWindow.webContents.openDevTools();
}

/**
 * Usually, all dev tools are stored at path which looks like:
 * (the example shows directory for React Dev Tools)
 *
 * C:\Users\antonin\AppData\Local\Google\Chrome\User Data\Default\Extensions\fmkadmapgofadopljbjfkapdkoienihi\3.4.3_0
 *
 * However, the 3.4.3_0 directory is constantly changing (since the tools
 * are updating once in a while).
 * To avoid updating the path manually each time this happens, we search
 * the fmkadmapgofadopljbjfkapdkoienihi\ folder for a subfolder. We assume that
 * the only subfolder will be the 3.4.3_0 or something like that.
 *
 * @param   specificDevToolsExtensionDirectoryPath    path to the directory with dev tools extensions, i.e. for React Dev Tools something like C:\Users\antonin\AppData\Local\Google\Chrome\User Data\Default\Extensions\fmkadmapgofadopljbjfkapdkoienihi\
 * @returns                                           path to the concrete dev tools extension version, e.g. for React Dev Tools it may be something like C:\Users\antonin\AppData\Local\Google\Chrome\User Data\Default\Extensions\fmkadmapgofadopljbjfkapdkoienihi\3.4.3_0
 */
function findSpecificDevToolsExtensionsVersionFolder (specificDevToolsExtensionDirectoryPath): string
{
  // https://stackoverflow.com/questions/18112204/get-all-directories-within-directory-nodejs
  const isDirectory = (source: string) => lstatSync(source).isDirectory();
  const getDirectories = (source: string): string[] =>
  {
    return readdirSync(source).map(name => path.join(source, name)).filter(isDirectory);
  };

  const directories = getDirectories (specificDevToolsExtensionDirectoryPath);

  if (!directories || (directories.length === 0))
  {
    throw new Error(`Cannot find folder with current specific dev tools version. Please look at ${specificDevToolsExtensionDirectoryPath} yourself and verify the folder is here.`);
  }

  // assume that the current folder is the first (and only) directory in the specificDevToolsExtensionDirectoryPath
  return directories[0];
}

////////////////////////////////////////////////////////////////////////////////
// MAIN WINDOW CREATION
////////////////////////////////////////////////////////////////////////////////

// Keep a global reference of the window object, if you don't, the window will
// be closed automatically when the JavaScript object is garbage collected.
let mainWindow: BrowserWindow;

function createWindow ()
{
  // create the browser window
  mainWindow = new BrowserWindow (
    {
      // the dimensions don't matter, we'll maximize the window anyway
      width : 1027,
      height: 768,

      webPreferences:
        {
          // Turns off the annoying CORS, important so we can load e.g. dotviewer
          // web app through iframe if necessary. Since the app won't load any
          // external pages from web, turning this off shouldn't be a security
          // issue.
          webSecurity: false,

          // TODO is it necessary?
          nodeIntegration: true,
        },
    });

  if (__CONVERTER_APP_INFO__.isProductionBuild)
  {
    mainWindow.setMenuBarVisibility (false);
  }

  // TODO will it work in production with file protocol? (seems that it does)
  // load the HTML of the app
  //const htmlEntryPointPath = `file://${__dirname}/${DOTCONVERTER_OUTPUT_HTML_FILENAME}`;
  //mainWindow.loadURL(htmlEntryPointPath);
  const htmlEntryPointPath = `${DOTCONVERTER_OUTPUT_HTML_FILENAME}`;
  mainWindow.loadFile(htmlEntryPointPath);

  mainWindow.maximize();

  if (!isRunningElectronAppViaExe (electron))
  {
    initDevTools (mainWindow);
  }

  // (emitted when the window is closed)
  mainWindow.on('closed', function ()
  {
    // Dereference the window object, usually you would store windows
    // in an array if your app supports multi windows, this is the time
    // when you should delete the corresponding element.
    mainWindow = null;
  })
}

let viewerPreviewWindow: BrowserWindow;

function getViewerPreviewWindow()
{
  return viewerPreviewWindow;
}

function openViewerPreview (dotviewerHtmlFilePath)
{
  // if (!fse.existsSync(dotviewerHtmlFilePath))
  // {
  //   console.error("html file does not exists: ", dotviewerHtmlFilePath);
  //
  //   return `'${dotviewerHtmlFilePath}' does not exists`;
  // }

  if (viewerPreviewWindow)
  {
    viewerPreviewWindow.focus();

    return viewerPreviewWindow;
  }

  viewerPreviewWindow = new BrowserWindow ({
    // the dimensions don't matter, we'll maximize the window anyway
    width : 1027,
    height: 768,

    webPreferences:
      {
        // TODO is it necessary?
        nodeIntegration: true,

        webSecurity: false,
      },

    //title: "Preview",
  });

  // @ts-ignore
  global.viewerPreviewWindow = viewerPreviewWindow;

  viewerPreviewWindow.loadURL (dotviewerHtmlFilePath);

  viewerPreviewWindow.maximize();

  viewerPreviewWindow.on('closed', function()
  {
    viewerPreviewWindow = null;
  });

  return viewerPreviewWindow;
}

// TODO
// https://medium.freecodecamp.org/how-i-integrated-css-modules-with-scss-into-my-react-application-32f473e1bb51
// https://stackoverflow.com/questions/47879866/how-to-let-css-modules-import-files-globally-by-default
// https://github.com/gajus/babel-plugin-react-css-modules
// https://www.jjinux.com/2018/04/javascript-porting-from-react-css.html

// global css reset:
// https://gist.github.com/master-atul/a419d5a96b8fd6a4655ccc379db92dc6

// css reset with css modules explained:
// https://engineeringblog.yelp.com/2018/03/css-in-the-age-of-react.html

// Css modules vs Styled Components
// https://medium.com/@perezpriego7/css-evolution-from-css-sass-bem-css-modules-to-styled-components-d4c1da3a659b

// TypeStyle CSS:
// https://github.com/typestyle/typestyle

// https://reacttraining.com/react-router/web/example/basic
// https://blog.logrocket.com/how-why-a-guide-to-using-typescript-with-react-fffb76c61614

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', createWindow);

// Quit when all windows are closed.
app.on('window-all-closed', function ()
{
  // On OS X it is common for applications and their menu bar
  // to stay active until the user quits explicitly with Cmd + Q
  if (process.platform !== 'darwin')
  {
    app.quit()
  }
});

app.on('activate', function ()
{
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (mainWindow === null)
  {
    createWindow()
  }
});

////////////////////////////////////////////////////////////////////////////////
// EVENTS
////////////////////////////////////////////////////////////////////////////////

// TODO probably delete
ipc.on (electronIpcDialogs.OPEN_VIEWER_PREVIEW.showDialogEventName, (event, arg) =>
{
  //console.log("electronIpcDialogs.OPEN_VIEWER_PREVIEW");
  //alert("electronIpcDialogs");

  const openedWindow = openViewerPreview (arg.dotviewerAppHtmlPath);

  //event.sender.send (electronIpcDialogs.OPEN_VIEWER_PREVIEW.dialogResultEventName, openedWindow);
  //event.sender.send (electronIpcDialogs.OPEN_VIEWER_PREVIEW.dialogResultEventName, "curak", "debil", openedWindow);
  event.sender.send (electronIpcDialogs.OPEN_VIEWER_PREVIEW.dialogResultEventName, "curak", "debil", mainWindow);
});

// listen to an open-file-dialog command and sending back selected information
ipc.on (electronIpcDialogs.OPEN_POINTCLOUD_FILE_DIALOG.showDialogEventName, (event) =>
{
  dialog.showOpenDialog (
    {
      title: "Select point cloud file",
      buttonLabel: "Select File",
      filters:
        [
          {
            name      : "Point clouds",
            extensions: supportedPointCloudFileFormats,
          },
        ],
      properties: ["openFile"],
    }, (filePaths: string[]) =>
    {
      if (filePaths)
      {
        const file: string = filePaths[0];

        event.sender.send (electronIpcDialogs.OPEN_POINTCLOUD_FILE_DIALOG.dialogResultEventName, file);
      }
    })
});

ipc.on (electronIpcDialogs.OPEN_CAD_FILE_DIALOG.showDialogEventName, (event) =>
{
  dialog.showOpenDialog (
    {
      title: "Select CAD file exported from Dotconverter Revit add-in",
      buttonLabel: "Select File",
      filters:
        [
          {
            name      : "Exported CADs",
            extensions: supportedCadFileFormats,
          },
        ],
      properties: ["openFile"],
    }, (filePaths: string[]) =>
    {
      if (filePaths)
      {
        const file: string = filePaths[0];

        event.sender.send (electronIpcDialogs.OPEN_CAD_FILE_DIALOG.dialogResultEventName, file);
      }
    })
});

ipc.on (electronIpcDialogs.OPEN_GEO_ORTOPHOTO_FILE_DIALOG.showDialogEventName, (event) =>
{
  dialog.showOpenDialog (
    {
      title: "Select geo-tagged image file",
      buttonLabel: "Select File",
      filters:
        [
          {
            name      : "GeoTIFF or TIFF files",
            extensions: supportedGeoOrthoPhotoFormats,
          },
        ],
      properties: ["openFile"],
    }, (filePaths: string[]) =>
    {
      if (filePaths)
      {
        const file: string = filePaths[0];

        event.sender.send (electronIpcDialogs.OPEN_GEO_ORTOPHOTO_FILE_DIALOG.dialogResultEventName, file);
      }
    })
});

ipc.on (electronIpcDialogs.OPEN_TIFF_WORLD_FILE_DIALOG.showDialogEventName, (event) =>
{
  dialog.showOpenDialog (
    {
      title: "Select TIFF World File",
      buttonLabel: "Select File",
      filters:
        [
          {
            name      : "TIFF World Files",
            extensions: supportedTiffWorldFileFormats,
          },
        ],
      properties: ["openFile"],
    }, (filePaths: string[]) =>
    {
      if (filePaths)
      {
        const file: string = filePaths[0];

        event.sender.send (electronIpcDialogs.OPEN_TIFF_WORLD_FILE_DIALOG.dialogResultEventName, file);
      }
    })
});

ipc.on (electronIpcDialogs.OPEN_HTML_FILE_DIALOG.showDialogEventName, (event) =>
{
  dialog.showOpenDialog (
    {
      title: "Select HTML file of web application",
      buttonLabel: "Select File",
      filters:
        [
          {
            name      : "HTML files",
            extensions: supportedWebAppFileFormats,
          },
        ],
      properties: ["openFile"],
    }, (filePaths: string[]) =>
    {
      if (filePaths)
      {
        const file: string = filePaths[0];

        event.sender.send (electronIpcDialogs.OPEN_HTML_FILE_DIALOG.dialogResultEventName, file);
      }
    })
});

ipc.on (electronIpcDialogs.OPEN_DIRECTORY_DIALOG.showDialogEventName, (event) =>
{
  dialog.showOpenDialog (
    {
      properties: ["openDirectory"],
    }, (filePaths: string[]) =>
    {
      if (filePaths)
      {
        const directory: string = filePaths[0];

        event.sender.send (electronIpcDialogs.OPEN_DIRECTORY_DIALOG.dialogResultEventName, directory);
      }
    });
});

// @ts-ignore
global.app = app;



// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
