import {
  Vector2,
  Vector3,
} from "three";
import {
  InputDevice,
  InputDeviceEventsToNativeMap,
  InputDeviceOpts
} from "./InputDevice";
import {convertWebGlCoordToNdc} from "../utils/RenderingUtils";
import {EventInfo} from "./EventInfo";

////////////////////////////////////////////////////////////////////////////////

abstract class MovableInputDevice extends InputDevice
{
  ////////////////////////////////////////////////////////////
  // MOUSE POSITION
  ////////////////////////////////////////////////////////////

  /**
   * Mouse coordinates in window coordinate system, obtained
   * by event.clientX and event.clientY.
   */
  positionBrowserCoord = new Vector2();

  /**
   * Mouse coordinates in WebGL coordinate system (i.e. left-bottom is [0,0],
   * X increases to the right, Y increases to the up).
   *
   * Used for picking purposes, because we have framebuffers stored
   * in gl coordinate system as well (since they come from WebGL, duh).
   *
   * The difference against .positionBrowserCoord is that Y coordinate
   * is "flipped", since bottom "border" of screen has Y = 0 in GL,
   * but Y = screen height in px in .positionBrowserCoord
   */
  positionGlCoord = new Vector2();

  /**
   * Current mouse coordinates in (WebGL's) Normalized Device Coordinates.
   *
   * WebGL coordinates = [0,0] is at the bottom-left corner, X increases as we
   * go "right", Y increases as we go "up".
   *
   * NDC coordinates = the X is normalized from [0,pxWidth] to [-1,1] range,
   * similarly the Y from [0,pxHeight] to [-1,1]. This means that [0,0] is
   * right at the center of the screen (window).
   */
  positionGlNdcCoord = new Vector2();

  /**
   * Last (previous) mouse coordinates in NDC.
   */
  positionGlNdcCoordLast = new Vector2();

  /**
   * Vector pointing from previous mouse position to current mouse position.
   *
   * In other words:
   * Last mouse coordinates in NDC + this vector = current mouse coordinates in NDC.
   */
  diffVectorFromLastGlNdcPosition = new Vector2();

  ////////////////////////////////////////////////////////////

  /**
   * If FALSE, then the device is suspended and doesn't react to events.
   */
  active = true;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////
  
  protected constructor (
    inputDeviceOpts: InputDeviceOpts,
    inputDeviceEventsMap: InputDeviceEventsToNativeMap,
  )
  {
    super (inputDeviceOpts, inputDeviceEventsMap);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Returns coordinates which shall be used for picking of points.
   */
  getPointPickingCoordinates()
  {
    return this.positionGlCoord;
  }

  /**
   * Returns coordinates which shall be used for picking of application objects
   * like glyphs, graph nodes etc.
   */
  getObjectPickingCoordinates()
  {
    return this.positionGlNdcCoord;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // DEVICE COORDINATES COMPUTATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves and computes various device (usually it's mouse) coordinates
   * (browser coordinates, WebGL coordinates, WebGL NDC coordinates).
   */
  abstract findCurrentInputDeviceCoordinates (event: EventInfo);

  /**
   * Computes device (mouse) coordinates in the WebGL coordinate system,
   * where [0,0] is at the bottom-left corner of the CANVAS element.
   *
   * Coordinates are scaled by ratio between application WebGL window
   * (the "true" resolution) and CSS size of the CANVAS element (the "fake"
   * resolution, possibly smaller, but more often bigger; imagine turning
   * small youtube video to full-screen), so they remain in the bounds of
   * WebGL window resolution. This is important, because application picking
   * logic depends on those coordinates.
   */
  protected _computeWebGlInputDeviceCoordinates()
  {
    [this.positionGlCoord.x, this.positionGlCoord.y] =
      this._applicationWindow.transformCoordinatesFromDisplayToRenderWindow (this.positionBrowserCoord.x, this.positionBrowserCoord.y);
  }

  /**
   * Computes NDC coordinates for current WebGL coordinates, and also computes
   * difference vector from previous NDC to current NDC.
   *
   * IMPORTANT: The device must have the most current gl coordinates computed.
   * This in practice means that ._computeWebGlInputDeviceCoordinates() must be
   * called before this method.
   */
  protected _computeWebGlNdcInputDeviceCoordinates()
  {
    this.positionGlNdcCoordLast.copy (this.positionGlNdcCoord);

    convertWebGlCoordToNdc (this.positionGlCoord, this._applicationWindow.getRenderWindowSize(), this.positionGlNdcCoord);

    this.diffVectorFromLastGlNdcPosition.subVectors (this.positionGlNdcCoord, this.positionGlNdcCoordLast);
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] Finds to which 3D point (line) does the current point under
   * the device unprojects to.
   */
  _dev_findUnprojected3dPointUnderCurrentCoordinates ()
  {
    // Z is often set to 0 when unprojecting
    const screenCoords = new Vector3().copy(this.getPointPickingCoordinates()).setZ (0);

    return this._picking.convertAppCoordsToOriginal(
      screenCoords.unproject (this._masterCamera.getCameraThree())
    );
  }

  /**
   * [DEV] Prints current device coordinates.
   */
  _dev_printCurrentCoords()
  {
    const browser = DotviewerAppMain._instance.appControl.mouse.positionBrowserCoord;
    const ndc = DotviewerAppMain._instance.appControl.mouse.positionGlNdcCoord;
    const gl = DotviewerAppMain._instance.appControl.mouse.positionGlCoord;

    console.log(`
  ---
  BRS: ${browser.toArray ().toString ()} \n
  NDC: ${ndc.toArray().toString()} \n
  WGL: ${gl.toArray ().toString ()} \n
  ---\n
  `);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {MovableInputDevice};
