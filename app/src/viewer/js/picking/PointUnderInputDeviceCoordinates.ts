import {Picking} from "./Picking";
import {Controller} from "../control/Controller";
import {PointInformation} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility class that produces convenience object for picking the point that
 * is currently under the input device's (mouse/touch device) current
 * coordinates.
 */
class PointUnderInputDeviceCoordinates
{
  private readonly _appControl: Controller;
  private readonly _picking: Picking;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({appControl, picking})
  {
    this._appControl = appControl;
    this._picking = picking;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Convenience method for picking the point that is currently under
   * the input device coordinates.
   *
   * @see Picking#pickPointUnderCoordinates
   */
  getPointUnderCurrentCoordinates (applyPointCloudWorldMatrix?: boolean): PointInformation
  {
    return this._picking.pickPointUnderCoordinates (
      this._appControl.getActiveMovableInputDevice().getPointPickingCoordinates(),
      applyPointCloudWorldMatrix
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointUnderInputDeviceCoordinates};
