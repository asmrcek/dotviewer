
////////////////////////////////////////////////////////////////////////////////

// Contains all (or at least a vast majority) texts that appear
// in the application.

/**
 * Definition of a single text.
 *
 * Note that unlike ES6 interpolation, our strings do not use
 * the $ character to denote interpolated variables. We just use {} brackets.
 *
 * It's an object, but since we pass it around in the application in the form
 * of a bound function, we have also added function type so IDE won't complain.
 *
 * To retrieve a text from a definition object, just "call" it like a function,
 * e.g. .someLocalizationTextDefinition(). For more info, see class
 * documentation of Localization.js file.
 *
 * @typedef   {Object|function}   LocalizationTextDefinition
 * @property  {string}            mouseDevice                 text displayed when the device running the application has a mouse (it's a PC)
 * @property  {string}            touchDevice                 text displayed when the device running the application has touch input (it's a phone, tablet, ...)
 * @property  {Object}            info                        other info associated with the text (e.g. in case of help bar texts, there could be a definition of link where the user can get more information or something)
 */

/**
 * Note that unlike ES6 interpolation, our strings do not use
 * the $ character to denote interpolated variables.
 *
 * @typedef {Object.<string,LocalizationTextDefinition>}  LocalizationTextDefinitionEnum
 */

// note: the JSDoc @lends annotation will help IDE with the auto-completion
// (otherwise, it won't know that we assigned properties that are named
// same on the Localization instance)
/**
 * All texts appearing in the application.
 *
 * IMPORTANT:
 * Currently, it's necessary that object has a flat structure.
 *
 * @type {LocalizationTextDefinitionEnum}
 * @lends Localization#
 */
const LocalizationTexts =
  {
    ////////////////////////////////////////////////////////////////////////////
    // DEFAULT
    ////////////////////////////////////////////////////////////////////////////

    nothingDisplayed:
      {
        mouseDevice: "",
      },

    ////////////////////////////////////////////////////////////////////////////
    // NOTIFICATIONS
    ////////////////////////////////////////////////////////////////////////////

    targetProximityWarningNotification:
      {
        mouseDevice: "Warning: Camera position is in immediate proximity of camera target. Zooming in further won't be possible.",
      },

    notYetImplementedNotification:
      {
        mouseDevice: "Sorry, this feature isn't yet implemented.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // HELP BAR
    ////////////////////////////////////////////////////////////////////////////

    helpBar__hide:
      {
        mouseDevice: "Turn off the help bar.",

        // note: this is how we can inject variables
        //mouseDevice: "Turn off the help bar. You have turned off the bar {cntTimes} times.",

        // note: if no .touchDevice variant is specified, it will default to .mouseDevice variant
        //touchDevice: "dummy",

        info:
          {
            moreLink: "TODO off more link",
          }
      },

    helpBar__barHidden:
      {
        mouseDevice: "The help bar has been turned off. You can turn it back on from the menu.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // VOLUME, LIMITBOX
    ////////////////////////////////////////////////////////////////////////////

    volume__handleManipulation:
      {
        mouseDevice: "Drag with LMB to change size, drag with RMB to move.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // NAVIGATION INSTRUCTIONS
    ////////////////////////////////////////////////////////////////////////////

    navigation__orbitInstructions:
      {
        mouseDevice: "Drag with LMB pressed to rotate, scroll with WHEEL to zoom, drag with RMB pressed to pan.",
      },

    navigation__flyInstructions:
      {
        mouseDevice: "Drag with LMB pressed to look around, press DOM_VK_UP DOM_VK_DOWN DOM_VK_LEFT DOM_VK_RIGHT to fly, scroll with WHEEL to change speed.",
      },

    navigation__dragInstructions:
      {
        mouseDevice: "Drag point from the point cloud further/nearer with LMB pressed to change view, drag with RMB pressed to rotate, scroll with WHEEL to zoom.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // MEASUREMENTS INSTRUCTIONS
    ////////////////////////////////////////////////////////////////////////////

    measurements__distanceInstructions:
      {
        mouseDevice: "Click on a point with LMB to add it into the measurement. Press DOM_VK_BACK_SPACE to delete the last added point. Press RMB to finish, or DOM_VK_ESCAPE to abort.",
      },

    measurements__angleInstructions:
      {
        mouseDevice: "Click on 3 points with LMB to measure the angle between them. Press DOM_VK_BACK_SPACE to delete the last added point. Press DOM_VK_ESCAPE to abort.",
      },

    measurements__volumeInstructions:
      {
        mouseDevice: "Change box volume position and size by dragging its orange handles with LMB or RMB.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // TARGET INSTRUCTIONS
    ////////////////////////////////////////////////////////////////////////////

    target__chooseTargetInstructions:
      {
        mouseDevice: "Click on a point from the point cloud with LMB to set it as the new target.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // STATUS INDICATOR
    ////////////////////////////////////////////////////////////////////////////

    statusIndicator__shareLink:
      {
        mouseDevice: "Generate a link for sharing the current view.",
      },

    statusIndicator__navigationOrbit:
      {
        mouseDevice: "Current navigation type is Orbit. Click to switch to Fly navigation.",
      },

    statusIndicator__navigationFly:
      {
        mouseDevice: "Current navigation type is Fly. Click to switch to Drag navigation.",
      },

    statusIndicator__navigationDrag:
      {
        mouseDevice: "Current navigation type is Drag. Click to switch to Orbit navigation.",
      },


    statusIndicator__cameraPerspective:
      {
        mouseDevice: "Camera currently uses perspective projection. Click to switch to orthographic projection.",
      },

    statusIndicator__cameraOrthographic:
      {
        mouseDevice: "Camera currently uses orthographic projection. Click to switch to perspective projection.",
      },


    statusIndicator__limitboxDeactivate:
      {
        mouseDevice: "Limitbox is deactivated. Click to activate (limitbox will start affecting point visibility).",
      },

    statusIndicator__limitboxActivate:
      {
        mouseDevice: "Limitbox is activated. Click to hide (limitbox will still affect point visibility).",
      },

    statusIndicator__limitboxHide:
      {
        mouseDevice: "Limitbox is activated, but hidden. Click to deactivate (limitbox will stop affecting point visibility).",
      },

    ////////////////////////////////////////////////////////////////////////////
    // TOOL MENU
    ////////////////////////////////////////////////////////////////////////////

    //////////////////////////////////////////////////////////
    // BRIEF TOOL BUTTONS
    //////////////////////////////////////////////////////////

    onscreenMenu__menu:
      {
        mouseDevice: "Open the main menu.",
      },

    onscreenMenu__tools:
      {
        mouseDevice: "Open the tool menu (tools for measuring, changing view, ...)",
      },

    //////////////////////////////////////////////////////////
    // TOOL BUTTONS
    //////////////////////////////////////////////////////////

    ////////////////////////////////////////////////
    // HIDING TOOL MENU
    ////////////////////////////////////////////////

    toolMenu__arrowLeft:
      {
        mouseDevice: "Hide the tool menu.",
      },

    ////////////////////////////////////////////////
    // LIMITBOX
    ////////////////////////////////////////////////

    toolMenu__limitbox:
      {
        mouseDevice: "Limit visibility of the point cloud by a box.",
      },

    toolMenu__subMenu_limitboxActivate:
      {
        mouseDevice: "Activate limiting visibility of the point cloud (a part of the point cloud can be made hidden).",
      },

    toolMenu__subMenu_limitboxDeactivate:
      {
        mouseDevice: "Deactivate limiting visibility of the point cloud (the entire point cloud will be visible).",
      },

    toolMenu__subMenu_limitboxReset:
      {
        mouseDevice: "Reset the box that limits visibility so it contains a major part of the currently visible part of the point cloud.",
      },

    toolMenu__subMenu_limitboxShow:
      {
        mouseDevice: "Visually show the box that limits visibility of the point cloud.",
      },

    toolMenu__subMenu_limitboxHide:
      {
        mouseDevice: "Visually hide the box that limits visibility of the point cloud (the point cloud visibility will be still limited by the box).",
      },

    ////////////////////////////////////////////////
    // MEASUREMENTS
    ////////////////////////////////////////////////

    toolMenu__measurements:
      {
        mouseDevice: "Measure distances between points, area of polygons, volume, ...",
      },

    toolMenu__subMenu_measurementsPoint:
      {
        mouseDevice: "Pick points to obtain information about them (position, color, intensity, ...)",
      },

    toolMenu__subMenu_measurementsDistance:
      {
        mouseDevice: "Measure distance between two and more points.",
      },

    toolMenu__subMenu_measurementsAngle:
      {
        mouseDevice: "Measure angle between three points.",
      },

    toolMenu__subMenu_measurementsArea:
      {
        mouseDevice: "Measure area of a polygon.",
      },

    toolMenu__subMenu_measurementsVolume:
      {
        mouseDevice: "Measure volume of a box.",
      },

    toolMenu__subMenu_measurementsDelete:
      {
        mouseDevice: "Delete all measurements.",
      },

    ////////////////////////////////////////////////
    // VIEW
    ////////////////////////////////////////////////

    toolMenu__view:
      {
        mouseDevice: "View the point cloud from a side, make the point cloud fit into the screen so it's entirely visible, ...",
      },

    toolMenu__subMenu_viewFit:
      {
        mouseDevice: "Change the view so the whole point cloud is visible on the screen.",
      },

    toolMenu__subMenu_viewReset:
      {
        mouseDevice: "Change the view back to the initial (the view active after the application has launched).",
      },

    toolMenu__subMenu_viewLeft:
      {
        mouseDevice: "View the point cloud from the left side.",
      },

    toolMenu__subMenu_viewRight:
      {
        mouseDevice: "View the point cloud from the right side.",
      },

    toolMenu__subMenu_viewTop:
      {
        mouseDevice: "View the point cloud from the top side.",
      },

    toolMenu__subMenu_viewBottom:
      {
        mouseDevice: "View the point cloud from the bottom side.",
      },

    toolMenu__subMenu_viewFront:
      {
        mouseDevice: "View the point cloud from the front side.",
      },

    toolMenu__subMenu_viewBack:
      {
        mouseDevice: "View the point cloud from the back side.",
      },

    ////////////////////////////////////////////////
    // CAMERA
    ////////////////////////////////////////////////

    toolMenu__camera:
      {
        mouseDevice: "Choose projection type of the camera.",
      },

    toolMenu__subMenu_cameraPerspective:
      {
        mouseDevice: "Change to perspective projection - distant points will be smaller.",
      },

    toolMenu__subMenu_cameraOrtho:
      {
        mouseDevice: "Change to orthographic projection - distant points will be just as big as closer ones, parallel lines will be preserved.",
      },

    ////////////////////////////////////////////////
    // NAVIGATION
    ////////////////////////////////////////////////

    toolMenu__navigation:
      {
        mouseDevice: "Change how you navigate (i.e. rotate, pan, ...) through the point cloud.",
      },

    toolMenu__subMenu_navigationOrbit:
      {
        mouseDevice: "The most usual navigation where you can rotate the view around an arbitrary target point (fixed to the center of the screen), pan to sides etc.",
      },

    toolMenu__subMenu_navigationFly:
      {
        mouseDevice: "First-person view navigation that allows fly-through the point cloud.",
      },

    toolMenu__subMenu_navigationDrag:
      {
        mouseDevice: "Navigation that allows quickly moving the view to a dragged point and can rotate around an arbitrary target point (positioned anywhere on the screen).",
      },

    ////////////////////////////////////////////////
    // TARGET
    ////////////////////////////////////////////////

    toolMenu__target:
      {
        mouseDevice: "Set the target point of the view (you can rotate the point cloud around this point).",
      },

    ////////////////////////////////////////////////
    // OTHER
    ////////////////////////////////////////////////

    toolMenu__other:
      {
        mouseDevice: "Other functionality - taking screenshot, ...",
      },

    toolMenu__subMenu_screenshot:
      {
        mouseDevice: "Capture a screenshot of the point cloud.",
      },

    toolMenu__subMenu_otherPointInfo:
      {
        mouseDevice: "Turn on/off displaying info about attributes of the point currently under the mouse.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // MAIN MENU
    ////////////////////////////////////////////////////////////////////////////

    mainMenu__applicationLogo:
      {
        mouseDevice: "",
      },

    mainMenu__hideMainMenu:
      {
        mouseDevice: "Close the menu.",
      },


    mainMenu__measurements:
      {
        mouseDevice: "Show details about performed measurements - points information, distances, export, ...",
      },

    mainMenu__measurements_all:
      {
        mouseDevice: "Show details about all performed measurements.",
      },

    mainMenu__measurements_point:
      {
        mouseDevice: "Show details about performed point measurements - contains points information (position, color and values of other attributes).",
      },

    mainMenu__measurements_distance:
      {
        mouseDevice: "Show details about performed distance measurements - distances between points, total distance of measurements, ...",
      },

    mainMenu__measurements_angle:
      {
        mouseDevice: "Show details about performed angle measurements.",
      },

    mainMenu__measurements_area:
      {
        mouseDevice: "Show details about performed area measurements.",
      },

    mainMenu__measurements_volume:
      {
        mouseDevice: "Show details about performed volume measurements.",
      },


    mainMenu__annotations:
      {
        mouseDevice: "Show details about annotations in the point cloud.",
      },


    mainMenu__coloring:
      {
        mouseDevice: "Highlight specific points from the point cloud.",
      },

    mainMenu__coloring_attributes:
      {
        mouseDevice: "Show or hide points of a specific point attribute (e.g. show points colored by their intensity value).",
      },

    mainMenu__coloring_filtering:
      {
        mouseDevice: "Advanced configuration for coloring - show points of multiple point attributes, filter them by range of values, ...",
      },


    mainMenu__settings:
      {
        mouseDevice: "Show settings of the application - graphical settings, behavior of the application, ...",
      },

    mainMenu__settings_other:
      {
        mouseDevice: "Change other settings that influence behavior of the application.",
      },

    mainMenu__settings_display:
      {
        mouseDevice: "Change graphical quality settings.",
      },

    // mainMenu__settings_limitbox:
    //   {
    //     mouseDevice: "Change behavior of limitbox - how it limits visibility, ...",
    //   },

    mainMenu__settings_camera:
      {
        mouseDevice: "Change camera parameters - field of view/zoom, near and far plane positions, ...",
      },

    // mainMenu__settings_measurements:
    //   {
    //     mouseDevice: "Change measurement units, symbols, ...",
    //   },

    mainMenu__settings_navigation:
      {
        mouseDevice: "Change how fast you navigate through the point cloud, speed of view rotation, ...",
      },


    mainMenu__help:
      {
        mouseDevice: "Open help with information how to control the application.",
      },

    ////////////////////////////////////////////////////////////////////////////
    // MAIN MENU - CONTENT WINDOWS
    ////////////////////////////////////////////////////////////////////////////

    ////////////////////////////////////////////////
    // OTHER SETTINGS WINDOW
    ////////////////////////////////////////////////

    settingsOtherWindow__showHelpBar:
      {
        mouseDevice: "Turn on/off this bar that displays help info.",
      },

    settingsOtherWindow__showStatusIndicator:
      {
        mouseDevice: "Turn on/off on-screen icons that indicate current navigation type, limitbox definition etc.",
      },

    settingsOtherWindow__limitboxClippingMode:
      {
        mouseDevice: "Change how limitbox will affect the visibility of point cloud. Outside will clip out (hide) everything outside of box, Inside will clip out everything inside the box.",
      },

    ////////////////////////////////////////////////
    // DISPLAY SETTINGS WINDOW
    ////////////////////////////////////////////////

    settingsDisplayWindow__qualityPreset:
      {
        mouseDevice: "Assign values for quality settings from selected preset.",
      },

    settingsDisplayWindow__maxVisiblePoints:
      {
        mouseDevice: "Set maximum number of points visible at once (in millions). More points = better quality, but more hardware-demanding.",
      },

    settingsDisplayWindow__pointShapeQuality:
      {
        mouseDevice: "Set quality of point shape. Higher-quality point shapes look better, but are more hardware-demanding.",
      },

    settingsDisplayWindow__pointSizingType:
      {
        mouseDevice: "Adaptive sizing automatically adjusts point size depending on distance (recommended). Constant sizing uses fixed point size, which is faster, but it's necessary to often change point size manually.",
      },

    settingsDisplayWindow__pointSize:
      {
        mouseDevice: "Adjust size of points. Increase the size if the point cloud contains too many holes, decrease if it looks too blocky.",
      },

    settingsDisplayWindow__levelOfDetail:
      {
        mouseDevice: "Adjust level of detail. More detail = better quality, but more hardware-demanding.",
      },

    settingsDisplayWindow__resolutionQuality:
      {
        mouseDevice: "Adjust resolution quality. 100% is normal resolution, smaller resolutions look worse, but are less hardware demanding and can speed up the application.",
      },

    settingsDisplayWindow__shading:
      {
        mouseDevice: "Turn on/off approximate shading. Note that this is a hardware-demanding feature.",
      },

    settingsDisplayWindow__shadingType:
      {
        mouseDevice: "Standard shading may better accentuate close features at the expense of distant ones. Balanced accentuates more uniformly, but certain closer features may not be accentuated as well.",
      },

    settingsDisplayWindow__shadingStrength:
      {
        mouseDevice: "Set strength of shading. Larger values produce darker contours and more surface accentuation.",
      },

    settingsDisplayWindow__shadingStrengthAmplify:
      {
        mouseDevice: "Toggle amplification of the shading strength. Useful for specific views where contours and surface accentuation is too subtle.",
      },

    settingsDisplayWindow__shadingThickness:
      {
        mouseDevice: "Set thickness of shading. Larger values produce thicker contours.",
      },

    settingsDisplayWindow__shadingQuality:
      {
        mouseDevice: "Set overall quality of shading.",
      },

    settingsDisplayWindow__backgroundColor:
      {
        mouseDevice: "Choose a background color of the application.",
      },

    ////////////////////////////////////////////////
    // CAMERA SETTINGS WINDOW
    ////////////////////////////////////////////////

    settingsCameraWindow__fieldOfView:
      {
        mouseDevice: "Extent of the observable 3D world. Typical value is between 40° - 100°. Beware that larger values lead to the image distortion.",
      },

    settingsCameraWindow__orthoCameraNearType:
      {
        mouseDevice: "Near clipping prevents projection of points behind the camera. When turned off, all points are projected (matches behavior of CAD software).",
      },

    settingsCameraWindow__zoom:
      {
        mouseDevice: "Adjust zoom amount of the orthographic camera.",
      },

    settingsCameraWindow__near:
      {
        mouseDevice: "Position of the camera's near plane. Points behind this plane won't be visible.",
      },

    settingsCameraWindow__far:
      {
        mouseDevice: "Position of the camera's far plane. Points beyond this plane won't be visible.",
      },

    settingsCameraWindow__targetProximityWarning:
      {
        mouseDevice: "Warns when the camera's position is in an immediate proximity of its target. In that case, it becomes impossible to zoom in.",
      },

    ////////////////////////////////////////////////
    // NAVIGATION SETTINGS WINDOW
    ////////////////////////////////////////////////

    settingsNavigationWindow__orbitNav_panSpeedMouse:
      {
        mouseDevice: "Adjust how fast the view is changed during pan (by mouse).",
      },

    settingsNavigationWindow__orbitNav_panSpeedKeyboard:
      {
        mouseDevice: "Adjust how fast the view is changed during pan (by keyboard).",
      },

    settingsNavigationWindow__orbitNav_rotationSpeed:
      {
        mouseDevice: "Adjust how fast the view is rotated around.",
      },

    settingsNavigationWindow__orbitNav_dollySpeed:
      {
        mouseDevice: "Adjust how fast is zoom in/out.",
      },


    settingsNavigationWindow__flyNav_panSpeedMouse:
      {
        mouseDevice: "Adjust how fast the view is changed during pan (by mouse).",
      },

    settingsNavigationWindow__flyNav_panSpeedKeyboard:
      {
        mouseDevice: "Adjust flying speed.",
      },

    settingsNavigationWindow__flyNav_rotationSpeed:
      {
        mouseDevice: "Adjust how fast the view is changed while looking around during flying.",
      },


    settingsNavigationWindow__dragNav_panSpeedKeyboard:
      {
        mouseDevice: "Adjust how fast the view is changed during pan (by keyboard).",
      },

    settingsNavigationWindow__dragNav_rotationSpeed:
      {
        mouseDevice: "Adjust how fast the view is rotated around.",
      },

    settingsNavigationWindow__dragNav_dollySpeed:
      {
        mouseDevice: "Adjust how fast is zoom in/out.",
      },

    ////////////////////////////////////////////////
    // COLORING BY ATTRIBUTES WINDOW
    ////////////////////////////////////////////////

    settingsColoringAttributesWindow__useCustomColor:
      {
        mouseDevice: "Turn on/off custom single color for all points in the point cloud.",
      },

    settingsColoringAttributesWindow__customColor:
      {
        mouseDevice: "Choose single color for all points.",
      },


  };

////////////////////////////////////////////////////////////////////////////////

export {LocalizationTexts};
