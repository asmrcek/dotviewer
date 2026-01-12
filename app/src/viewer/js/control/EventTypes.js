
////////////////////////////////////////////////////////////////////////////////

// TODO event registration for keyboard events is probably wrong, the stuff with _onKeyDown and etc., revise

/**
 * Enums for event handlers. We need to define it like this because of
 * the function callEventHandler() which does safety checks before
 * calling an event handler.
 *
 * @enum
 */
const EventTypes =
  {
    // TODO if slow, switch to numbers and make a switch in the callEventHandler() for each case
    onMouseWheel:         "onMouseWheel",
    onMouseDown:          "onMouseDown",
    onMouseUp:            "onMouseUp",
    onMouseMove:          "onMouseMove",

    onMouseOver:          "onMouseOver",
    onMouseOut:           "onMouseOut",
    onMouseDrag:          "onMouseDrag",
    onMouseDragStart:     "onMouseDragStart",
    onMouseDragEnd:       "onMouseDragEnd",
    onMouseDragAbort:     "onMouseDragAbort",
    onMouseClick:         "onMouseClick",
    onMouseRightClick:    "onMouseRightClick",
    onMouseMiddleClick:   "onMouseMiddleClick",

    onTouchStart:         "onTouchStart",
    onTouchMove:          "onTouchMove",
    onTouchEnd:           "onTouchEnd",

    onKeyDown:            "onKeyDown",     // fires each 300ms or so when the key is pressed down for a longer time
    onKeyDownOnce:        "onKeyDownOnce", // fires only the first time when the key is pressed down for a longer time
    onKeyUp:              "onKeyUp",

    onCameraForceStart:   "onCameraForceStart",
    onCameraForceEnd:     "onCameraForceEnd", // after the camera force orbiting is finished (i.e. CTRL is released)

    // TODO deprecate these?
    onStart:              "onStart", // executed when the mode starts
    onExit:               "onExit",   // exits from a mode (or from something other) peacefully
    onAbort:              "onAbort",   // terminates a mode forcefully
  };

////////////////////////////////////////////////////////////////////////////////

export {EventTypes};

/*
no reverse map:

for each EventType, is in prototype?

 */