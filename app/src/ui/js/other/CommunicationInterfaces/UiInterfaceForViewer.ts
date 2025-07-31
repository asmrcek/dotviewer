import {ViewerCursorManager} from "../ViewerCursorManager/ViewerCursorManager";
import {HelpBar} from "../../components/HelpBar/HelpBar";
import {Notification} from "../../components/Notification/Notification";

////////////////////////////////////////////////////////////////////////////////

/**
 * Interface used for accessing the user interface. Used by the 3D viewer.
 */
class UiInterfaceForViewer
{
  constructor ({uiInstance, rootHtmlElement, viewerInterfaceForUi})
  {
    /**
     * Reference to the main UI component.
     *
     * @type {Ui}
     */
    this._uiInstance = uiInstance;

    /**
     * HTML element that contain both UI and rendering area.
     *
     * @returns {HTMLElement}
     */
    this._rootHtmlElement = rootHtmlElement;

    /**
     * Allows changing cursors.
     *
     * @type {ViewerCursorManager}
     * @private
     */
    this._viewerCursorManager = new ViewerCursorManager (uiInstance);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  displayHelpText = HelpBar.displayHelpText;

  displayNotification = Notification.displayNotification;

  getUiInstance ()
  {
    return this._uiInstance;
  }

  /**
   *
   * @returns {HTMLElement}
   */
  getRootHtmlElement ()
  {
    return this._rootHtmlElement;
  }

  /**
   * @returns {ViewerCursorManager}
   */
  getCursorManager ()
  {
    return this._viewerCursorManager;
  }

  /**
   * @returns {PointInfoManager}
   */
  getPointInfoManager()
  {
    const manager = this._uiInstance.getPointInfoRef().current;

    if (!manager)
    {
      throw new Error("Cannot retrieve point info manager.");
    }

    return manager;
  }

  /**
   * Sets visibility for notification that warns about camera target being
   * too near camera position.
   *
   * @param {boolean} visible
   */
  setTargetProximityWarningNotificationVisibility (visible)
  {
    this._uiInstance.setTargetProximityWarningNotificationVisibility (visible);
  }

  setMouseInUi (isMouseInUi)
  {
    this._uiInstance.setMouseInUi (isMouseInUi);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {UiInterfaceForViewer};
