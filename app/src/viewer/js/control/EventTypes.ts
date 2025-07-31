
/**
 * Enums for method names of event handlers.
 */
import {EventInfo} from "./EventInfo";

// IMPORTANT: It's vital that keys are the same as values!
/**
 * Events that our application supports.
 */
export enum EventTypes
  {
    onMouseWheel =         "onMouseWheel",
    onMouseDown =          "onMouseDown",
    onMouseUp =            "onMouseUp",
    onMouseMove =          "onMouseMove",

    onMouseOver =          "onMouseOver",
    onMouseOut =           "onMouseOut",
    onMouseDrag =          "onMouseDrag",
    onMouseDragStart =     "onMouseDragStart",
    onMouseDragEnd =       "onMouseDragEnd",
    onMouseDragAbort =     "onMouseDragAbort",
    onMouseClick =         "onMouseClick",
    onMouseRightClick =    "onMouseRightClick",
    onMouseMiddleClick =   "onMouseMiddleClick",
    onMouseDoubleClick =   "onMouseDoubleClick",

    onTouchStart =         "onTouchStart",
    onTouchMove =          "onTouchMove",
    onTouchEnd =           "onTouchEnd",

    onKeyDown =            "onKeyDown",     // fires each 300ms or so when the key is pressed down for a longer time
    onKeyDownOnce =        "onKeyDownOnce", // fires only the first time when the key is pressed down for a longer time
    onKeyUp =              "onKeyUp",

    onCameraNavigationForceStart =   "onCameraNavigationForceStart",
    onCameraNavigationForceEnd =     "onCameraNavigationForceEnd", // after the camera force orbiting is finished (i.e. CTRL is released)
  }

// ("mirror" of EventTypes)
// IMPORTANT: The names of methods must match those in EventTypes!
/**
 * Class that use EventfulMixin may implement this interface. It lists possible
 * event handlers (they correspond to definition from EventTypes).
 */
export type EventfulEvents =
{
  onMouseWheel?(event?: EventInfo),
  onMouseDown?(event?: EventInfo),
  onMouseUp?(event?: EventInfo),
  onMouseMove?(event?: EventInfo),

  onMouseOver?(event?: EventInfo),
  onMouseOut?(event?: EventInfo),
  onMouseDrag?(event?: EventInfo),
  onMouseDragStart?(event?: EventInfo),
  onMouseDragEnd?(event?: EventInfo),
  onMouseDragAbort?(event?: EventInfo),
  onMouseClick?(event?: EventInfo),
  onMouseRightClick?(event?: EventInfo),
  onMouseMiddleClick?(event?: EventInfo),
  onMouseDoubleClick?(event?: EventInfo),

  onTouchStart?(event?: EventInfo),
  onTouchMove?(event?: EventInfo),
  onTouchEnd?(event?: EventInfo),

  onKeyDown?(event?: EventInfo),
  onKeyDownOnce?(event?: EventInfo),
  onKeyUp?(event?: EventInfo),

  onCameraNavigationForceStart?(event?: EventInfo),
  onCameraNavigationForceEnd?(event?: EventInfo),
}
