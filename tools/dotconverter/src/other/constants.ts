import path from "path";
import {CAD_ARCHIVE_EXTENSION} from "../converter/cad/converter/constants";

////////////////////////////////////////////////////////////////////////////////

// Note: make sure that when you use these paths, you first pass them to the
// getAbsolutePathInElectronApp(), otherwise the paths may be (will be) different
// in dev vs production.

export const CONVERTER_DATA_DIR = "data";

const CONVERTER_STATE_FILENAME = "state.json";
export const CONVERTER_STATE_FILEPATH = path.join (CONVERTER_DATA_DIR, CONVERTER_STATE_FILENAME);

export const CONVERTER_LOG_FOLDER_DIR: string = path.join (CONVERTER_DATA_DIR, "logs");

export const TIFF_WORLD_FILE_EXTENSION = "tfw";

////////////////////////////////////////////////////////////////////////////////

export const supportedPointCloudFileFormats = ["txt", "las", "laz", "ply", ];

export const supportedCadFileFormats = [CAD_ARCHIVE_EXTENSION, ];

export const supportedGeoOrthoPhotoFormats = ["tif", "tiff", ];

export const supportedTiffWorldFileFormats = [TIFF_WORLD_FILE_EXTENSION, ];

export const supportedWebAppFileFormats = ["html"];

/**
 * Holds names of event listeners used for Electron dialogs, e.g. for open file
 * dialog. It's kinda hard to explain by words, so we'll just a provide a little
 * bit simplified example of how we work with Electron dialogs in our app:
 *
 * const fileDialog = {
 *   showDialogEventName: "open-pointcloud-file-dialog",
 *   dialogResultEventName: "selected-pointcloud-file",
 * }
 *
 * // in main Electron thread (wiring up dialog)
 * ipc.on (fileDialog.showDialogEventName, (event) =>
 * {
 *   ... electron stuff - actually invoke the appropriate dialog ...
 *   ... we'll obtain selected file in .file ...
 *
 *   event.sender.send (fileDialog.dialogResultEventName, file);
 * }
 *
 * // somewhere in UI (invoking dialog, i.e. after clicking a certain button)
 * ipc.send (fileDialog.showDialogEventName);
 *
 * // somewhere in UI /usually in a component's constructor/ (creating handler for displaying results)
 * ipc.on (fileDialog.dialogResultEventName, (file) =>
 * {
 *   ... do something with selected file ...
 * }
 */
export type ElectronDialogListenerNames =
  {
    /**
     * Name of event listener for opening the dialog.
     */
    showDialogEventName: string,

    /**
     * Name of event listener for receiving result from the dialog.
     */
    dialogResultEventName: string,
  };

/**
 * Object which holds information about dialogs that we may "open" inside our
 * Electron desktop application, such as titles of those dialogs and event names
 * that will be responding to opening/closing of such dialogs.
 */
export const electronIpcDialogs =
  {
    OPEN_POINTCLOUD_FILE_DIALOG:
      {
        showDialogEventName: "open-pointcloud-file-dialog",
        dialogResultEventName: "selected-pointcloud-file",
      } as ElectronDialogListenerNames,

    OPEN_CAD_FILE_DIALOG:
      {
        showDialogEventName: "open-cad-file-dialog",
        dialogResultEventName: "selected-cad-file",
      } as ElectronDialogListenerNames,

    OPEN_GEO_ORTOPHOTO_FILE_DIALOG:
      {
        showDialogEventName: "open-geo-orthophoto-file-dialog",
        dialogResultEventName: "selected-geo-orthophoto-file",
      } as ElectronDialogListenerNames,

    OPEN_TIFF_WORLD_FILE_DIALOG:
      {
        showDialogEventName: "open-tiff-world-file-dialog",
        dialogResultEventName: "selected-tiff-world-file",
      } as ElectronDialogListenerNames,

    OPEN_HTML_FILE_DIALOG:
      {
        showDialogEventName: "open-html-file-dialog",
        dialogResultEventName: "selected-html-file",
      } as ElectronDialogListenerNames,

    OPEN_DIRECTORY_DIALOG:
      {
        showDialogEventName: "open-directory-dialog",
        dialogResultEventName: "selected-directory",
      } as ElectronDialogListenerNames,

    OPEN_VIEWER_PREVIEW:
      {
        showDialogEventName: "open-viewer-preview",
        dialogResultEventName: "open-viewer-preview--result",
      } as ElectronDialogListenerNames,

    // TODO probably delete
    GET_VIEWER_PREVIEW_WINDOW:
      {
        showDialogEventName: "get-viewer-preview-window",
        dialogResultEventName: "get-viewer-preview--result",
      } as ElectronDialogListenerNames,
  };
