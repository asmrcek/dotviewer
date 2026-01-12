"use strict";

////////////////////////////////////////////////////////////////////////////////

/**
 * Mixin that exposes convenience methods for picking.
 *
 * @param {Picking} picking
 * @param {Control} appControl
 * @mixin
 */
function PointUnderMouse ({appControl, picking})
{
  if (typeof this._picking !== "undefined")
  {
    this._picking = picking;
  }

  if (typeof this._appControl !== "undefined")
  {
    this._appControl = appControl;
  }
}

PointUnderMouse.prototype =
  {
    /**
     * Convenience method for picking the point that is currently under
     * the mouse coordinates.
     *
     * @see Picking#pickPointUnderCoordinates
     * @protected
     * @returns {PointInformation}
     */
    _pickPointUnderMouse()
    {
      return this._picking.pickPointUnderCoordinates (
        this._appControl.mouse.getPointPickingCoordinates()
      );
    },
  };

export {PointUnderMouse};
