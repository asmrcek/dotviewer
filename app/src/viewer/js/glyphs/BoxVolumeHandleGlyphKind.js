import {EventTypes} from "../control/EventTypes";
import {Enums} from "../enums/Enums";
import {CursorTypes} from "../../../ui/js/other/ViewerCursorManager/ViewerCursorManager";
import {BoxVolume} from "../volume/BoxVolume";

////////////////////////////////////////////////////////////////////////////////

// TODO deprecate

/**
 * Contains utility methods for box volume glyphs.
 *
 * @see GraphNodeGlyphKind
 *
 * @mixin
 * @abstract
 */
function BoxVolumeHandleGlyphKind()
{
  // Don't write anything here.
}

BoxVolumeHandleGlyphKind.prototype =
  {
    // //////////////////////////////////////////////////////////////////////////////
    //
    // // IMPORTANT: don't define constructor!!!
    //
    // //////////////////////////////////////////////////////////////////////////////
    //
    // /**
    //  * Sets the appropriate mouse cursor either for moving or resizing of the
    //  * box volume.
    //  *
    //  * @private
    //  */
    // _setCorrectCursorForBoxVolumeManipulation()
    // {
    //   const manipulationType = this.ownerObject.parentBoxVolume.boxVolumeManipulation.findOutManipulationType();
    //
    //   switch (manipulationType)
    //   {
    //     case BoxVolume.ManipulationType.MOVE:
    //     {
    //       this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.HANDLE_DRAG_MOVE);
    //     }
    //       break;
    //
    //     case BoxVolume.ManipulationType.RESIZE:
    //     {
    //       this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.HANDLE_DRAG_RESIZE);
    //     }
    //       break;
    //   }
    // },
    //
    // _canParentBoxVolumeReceiveEvents ()
    // {
    //   return (
    //     this.ownerObject.parentBoxVolume &&
    //     this.ownerObject.parentBoxVolume.canReceiveEvents
    //   );
    // },
    //
    // _isParentBoxVolumeBeingManipulated ()
    // {
    //   return (
    //     this.ownerObject.parentBoxVolume &&
    //     this.ownerObject.parentBoxVolume.isVolumeBeingManipulated ()
    //   );
    // },
    //
    // //////////////////////////////////////////////////////////////////////////////
    // // EVENTS
    // //////////////////////////////////////////////////////////////////////////////
    //
    // // We're actually changing cursors in onMouseDown and onMouseUp events rather
    // // than drag events - it's better to indicate to the user the type of action
    // // right at the time when he presses a mouse button down.
    //
    // [EventTypes.onMouseDown] (event)
    // {
    //   if (this._canParentBoxVolumeReceiveEvents ())
    //   {
    //     // display different cursors based on how we're manipulating with the box
    //     // (note: we could have set this in event handlers for limitbox handles,
    //     // but we do it here... I forgot why... it's cleaner that way?)
    //     this._setCorrectCursorForBoxVolumeManipulation();
    //   }
    //
    //   this.callSuperEvent (EventTypes.onMouseDown, event);
    // },
    //
    // [EventTypes.onMouseUp] (event)
    // {
    //   if (this._canParentBoxVolumeReceiveEvents ())
    //   {
    //     this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.DEFAULT);
    //   }
    //
    //   this.callSuperEvent (EventTypes.onMouseUp, event);
    // },
    //
    // [EventTypes.onMouseOver] (event)
    // {
    //   if (this._canParentBoxVolumeReceiveEvents())
    //   {
    //     this.highlight ();
    //
    //     // Notice the third argument - that is necessary! Otherwise, the cursor
    //     // wouldn't be ever changed.
    //     this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.HANDLE_HOVER, false);
    //   }
    //
    //   this.callSuperEvent (EventTypes.onMouseOver, event);
    // },
    //
    // [EventTypes.onMouseOut] (event)
    // {
    //   if (this._canParentBoxVolumeReceiveEvents())
    //   {
    //     this.unhighlight ();
    //
    //     // restore the default cursor
    //     this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.DEFAULT);
    //   }
    //
    //   this.callSuperEvent (EventTypes.onMouseOut, event);
    // },
    //
    // [EventTypes.onMouseDrag] (event)
    // {
    //   // don't continue if we're not currently not manipulating with the limitbox
    //   if (!this._isParentBoxVolumeBeingManipulated())
    //   {
    //     return;
    //   }
    //
    //   // (previously, we have been setting correct cursors here, but we have moved
    //   // this into onMouseDown event)
    //
    //   this.callSuperEvent (EventTypes.onMouseDrag, event);
    // },
    //
    //
    // [EventTypes.onMouseDragEnd] (event)
    // {
    //   if (!this._isParentBoxVolumeBeingManipulated())
    //   {
    //     return;
    //   }
    //
    //   // (previously, we have been setting default cursor here, but we have moved
    //   // this into onMouseUp event)
    //
    //   this.callSuperEvent (EventTypes.onMouseDragEnd, event);
    // },
  };

////////////////////////////////////////////////////////////////////////////////

export {BoxVolumeHandleGlyphKind};
