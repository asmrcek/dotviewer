// TODO try adding const to enums (was throwing errors, probably Babel fucks up even though TS should allow it)

////////////////////////////////////////////////////////////////////////////////
// APP GENERAL ENUMS
////////////////////////////////////////////////////////////////////////////////

/**
 * Model displayed by the application may have different types, depending on
 * whether point cloud and/or CAD is available for it.
 */
export enum ModelType
{
  /**
   * The model is a point cloud. Most usual.
   */
  POINTCLOUD,

  /**
   * The model is a CAD model.
   */
  CAD,

  /**
   * The model has both point cloud and CAD model available.
   */
  POINTCLOUD_AND_CAD,
}

/**
 * "Audience" type of the application. We compile the application for
 * different audiences, since the app can be deployed in different ways -
 * it can be deployed on web, it can be deployed as a standalone app, it
 * can be deployed as a part of Dotconverter etc.
 *
 * The audience type mainly dictates how the app chooses which model to
 * load, but it may be also used to turn on/off some app features.
 */
export enum AppAudienceTypes
{
  DEVELOPER,
  CONVERTER,
  STANDALONE,
  WEB,
}

////////////////////////////////////////////////////////////////////////////////
// SETTINGS ENUMS
////////////////////////////////////////////////////////////////////////////////

export enum GlyphScaleMode
{
  KEEP_SAME_SIZE = "keep",
  ADAPT_TO_CAMERA_DISTANCE = "adapt",
  KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION = "keep_account_for_resolution",
}

export enum Axes
{
  // TODO stringify values?
  X, Y, Z
}

export enum CameraTypes
{
  PERSPECTIVE_CAMERA = "perspective",
  ORTHO_CAMERA = "ortho",
}

export enum DisplayQualityPresets
{
  HIDEOUS_QUALITY = "hideous",
  VERY_LOW_QUALITY = "very_low",
  LOW_QUALITY = "low",
  MEDIUM_QUALITY = "medium",
  HIGH_QUALITY = "high",
  VERY_HIGH_QUALITY = "very_high",
  BEAUTIFUL_QUALITY = "beautiful",
  CUSTOM_QUALITY = "custom",
}

export enum NavigationType
{
  ORBIT_NAVIGATION = "orbit",
  FLY_NAVIGATION = "fly",
  DRAG_NAVIGATION = "drag",
}

export enum PointShape
{
  CIRCLE = "CIRCLE",
  SQUARE = "SQUARE",
  PARABOLOID = "PARABOLOID",
  SPLAT = "SPLAT",
}

export enum PointSizeType
{
  FIXED = "FIXED",
  ADAPTIVE = "ADAPTIVE",
  ATTENUATED = "ATTENUATED",
}

export enum PointColorType
{
  // --- COLOR TYPES: OBTAINED FROM DATA / ATTRIBUTES ---

  // TODO rename to color?
  COLOR = "COLOR",
  POINT_INDEX = "POINT_INDEX",
  NORMAL = "NORMAL",
  INTENSITY = "INTENSITY",
  RETURN_NUMBER = "RETURN_NUMBER",
  // TODO NUMBER_OF_RETURNS (how to visualize?)
  // TODO SCAN_DIRECTION_FLAG (not implemented)
  // TODO EDGE_OF_FLIGHT_LINE (not implemented)
  CLASSIFICATION = "CLASSIFICATION",
  // TODO SCAN_ANGLE_RANK (not implemented)

  // TODO USER_DATA (not implemented)
  POINT_SOURCE_ID = "POINT_SOURCE_ID",

  // --- COLOR TYPES: OBTAINED BY COMPUTING ---

  OCTREE_DEPTH = "OCTREE_DEPTH",

  HEIGHT = "HEIGHT",

  DEPTH = "DEPTH",
  DEPTH_CLASSIC = "DEPTH_CLASSIC",
  DEPTH_DUMMY_COLOR = "DEPTH_DUMMY_COLOR",

  // --- COMPOSITE ---
  COMPOSITE = "COMPOSITE",
}

export enum ClipMode
{
  OUTSIDE = "OUTSIDE",
  DISABLED = "DISABLED",
  HIGHLIGHT_INSIDE = "HIGHLIGHT_INSIDE",
  INSIDE = "INSIDE",
}


