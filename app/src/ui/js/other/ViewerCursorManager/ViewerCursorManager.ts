
////////////////////////////////////////////////////////////////////////////////

/**
 * Class that allows us to change mouse cursor. Used by 3D viewer.
 */
class ViewerCursorManager
{
  /**
   * @param {Ui}  uiInstance  reference to the main UI component (React)
   */
  constructor (uiInstance)
  {
    /**
     * Reference to the main UI component (React).
     *
     * @type {Ui}
     */
    this._uiInstance = uiInstance;

    /**
     * The last object (instance of the class, whatever) that has called the
     * .setCursor() method.
     *
     * @type {Object}
     * @private
     */
    this._lastCallerObject = null;

    /**
     * Currently active cursor.
     *
     * @type {CursorType}
     * @private
     */
    this._currentCursorType = CursorTypes.DEFAULT;
  }

//////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves the element used by 3D viewer for rendering (this may not
   * necessarily be the canvas element, it's likely it will be a wrapper
   * div around it).
   *
   * @returns {HTMLElement}
   * @private
   */
  _getViewerRenderingElement()
  {
    return this._uiInstance.getViewerInterfaceForUi().getViewerElement();
  }

  /**
   * Changes the cursor. Called in event handler functions of objects like
   * glyphs (e.g. limitbox handles, graph nodes) and such.
   *
   * @param {Object}      callerObject                            the object from which we call this method
   * @param {CursorType}  [cursorType]                            which cursor shall be set
   * @param {boolean}     [currentAndLastCallerMustBeSame=true]   if TRUE, then the cursor will be changed only if the callerObject and the last caller object (._lastCallerObject) are the same object
   */
  setCursor (callerObject, cursorType = ViewerCursorManager.CursorTypes.DEFAULT, currentAndLastCallerMustBeSame = true)
  {
    ///////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////

    // the current and last caller are different
    // and that's not allowed according to the passed options, don't change
    if (currentAndLastCallerMustBeSame && (this._lastCallerObject !== callerObject))
    {
      console.log("ret CUR 1" );
      return;
    }

    // the same cursor is already active, don't change it
    if (this._currentCursorType === cursorType)
    {
      console.log("ret CUR 2");
      return;
    }

    ///////////////////////////////////
    // CURSOR CHANGE
    ///////////////////////////////////

    this._lastCallerObject = callerObject;

    // remove CSS class of the old cursor
    if (this._currentCursorType)
    {
      console.log("REMOVE CUR");
      this._getViewerRenderingElement().classList.remove (this._currentCursorType.cssClass);
    }

    this._currentCursorType = cursorType;

    // add CSS class of the new cursor
    if (this._currentCursorType)
    {
      console.log("ADD CUR");
      this._getViewerRenderingElement().classList.add (this._currentCursorType.cssClass);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @typedef {Object.<string, CursorTypes>} CursorTypes
   */

  /**
   * Represents a type of a cursor.
   *
   * @typedef   {Object}  CursorType
   * @property  {string}  cssClass    CSS class that will set cursor
   */

  /**
   * @enum {CursorTypes}
   */
  static CursorTypes =
    {
      DEFAULT:
        {
          //cursor: "default",

          cssClass: "cursor-default",
        },

      /**
       *
       */
      HANDLE_HOVER:
        {
          //cursor: "grab",

          cssClass: "cursor-handle-hover",
        },

      HANDLE_DRAG_RESIZE:
        {
          //cursor: "grabbing",

          cssClass: "cursor-handle-drag-resize",
        },

      HANDLE_DRAG_MOVE:
        {
          //cursor: "move",

          cssClass: "cursor-handle-drag-move",
        },

      CAMERA_NAVIGATION_FORCE:
        {
          //cursor: "move",

          cssClass: "cursor-camera-navigation-force",
        },
    };
}

////////////////////////////////////////////////////////////////////////////////

const CursorTypes = ViewerCursorManager.CursorTypes;

export {ViewerCursorManager, CursorTypes};
