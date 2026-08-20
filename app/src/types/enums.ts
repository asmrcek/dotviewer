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

/**
 * - `KEEP_SAME_SIZE` = the glyph will always retain its original size in world units (in practice, this means that the visual size of the glyph scales with the proportion to the pointcloud)
 * - `ADAPT_TO_CAMERA_DISTANCE` = the glyph will scale based on the distance to the camera (useful for measurements and such so that in practice, they won't occlude the point cloud too much when the camera is zoomed out a lot)
 * - `KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` = similar to `KEEP_SAME_SIZE`, but we ensure that the visual size of the glyph is exactly the same in all resolutions (for example, in practice this means that a visual size of a sprite glyph will be always e.g. 40x40px - in other words, it will NOT scale with the proportion to the pointcloud; useful e.g. for a camera target glyph)
 * - `NO_SCALING` = the glyph won't be scaled at all (useful for debugging)
 */
export enum GlyphScaleMode
{
  KEEP_SAME_SIZE = "keep",
  ADAPT_TO_CAMERA_DISTANCE = "adapt",
  KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION = "keep_account_for_resolution",
  NO_SCALING = "no_scaling",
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

/**
 * Specifies how near plane of orthographic camera is set.
 *
 * `SAME_NEAR_AS_PERSPECTIVE_CAMERA`:
 * - ortho near = perspective near
 * - allows us to properly "see through" the model when in ortho, i.e. ortho
 * view is then just like perspective, but with different projection
 *
 * `NEAR_SET_TO_NEGATIVE_FAR_OF_PERSPECTIVE_CAMERA`:
 * - ortho near = negative perspective far
 * - will cause the view to always have "full projection", i.e. even things
 * behind the camera
 * - this is like most (all?) CAD software behaves
 * - possible to "zoom in" way more, but only to the "first" thing in front
 * of the camera; anything behind cannot be ever seen – that makes viewing
 * dense pointclouds like factories more difficult, since we cannot see
 * anything inside the factory except its outer points; however, this can be
 * solved by using limitbox to cut off parts occluding the view (it's
 * a standard thing to do and CAD users are accustomed to this)
 * - performance is substantially worse than `SAME_NEAR_AS_PERSPECTIVE_CAMERA`
 * - has precision problems in new EDL algorithm passes (which shift linear depth
 * by near plane value) for larger pointclouds (near/far of around `33000`, which
 * translates to pointcloud whose size is around `2700`) and brightness problems
 * even for small pointclouds
 * - **don't use this if you don't have a good reason to**, prefer `NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE`
 * - if you decide to use this against the warning, you probably should adjust {@link MasterCamera.ORTHO_CAMERA_NEAR_TYPE_WHEN_NOT_CLIPPED}
 *
 * `NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE`:
 * - ortho near = negative size of the pointcloud (pointcloud size = length of its
 * tight bounding box diagonal), multiplied by a small factor to be
 * safe (currently `1.2`)
 * - in practice, achieves the same behavior as `NEAR_SET_TO_NEGATIVE_FAR_OF_PERSPECTIVE_CAMERA`,
 * though technically, for certain views it will not produce the expected orthographic
 * view (sine the near plane won't be large enough); such views do not occur in
 * practice
 * - improves precision for new EDL algorithm passes by a factor of 10x, reduces
 * problems with brightness significantly
 */
export enum OrthoCameraNearType
{
  SAME_NEAR_AS_PERSPECTIVE_CAMERA = "same_near_as_perspective",
  NEAR_SET_TO_NEGATIVE_FAR_OF_PERSPECTIVE_CAMERA = "negative_far_of_perspective",
  NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE = "negative_pointcloud_size",
}

export enum DisplayQualityPresets
{
  HIDEOUS_QUALITY = "hideous",
  VERY_LOW_QUALITY = "very_low",
  LOW_QUALITY = "low",
  MEDIUM_QUALITY = "medium",
  HIGH_QUALITY = "high",
  HIGH_QUALITY_EDL_ON_IN_CONVERTER = "high_edl_on_in_converter",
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

/**
 * `ORIGINAL`:
 * - original Potree EDL pass
 * - cannot handle cameras with negative nears (i.e. orthographic)
 *
 `* STANDARD`:
 * - solution based on Signed absolute linear depth
 * - works for cameras with negative nears
 * - advantages: visually almost the same as `ORIGINAL`, also not depending
 *   on camera near (or far) values, so it's a safe bet
 * - disadvantages: suffers from sharp transition for points with linear depths
 *   near `0` (black halo)
 *
 * `BALANCED`:
 * - solution based on Shifted linear depth (shifted by near plane value)
 * - works for cameras with negative nears
 * - advantages: no sharp transition near `0`, shading is usually balanced across
 *   the view (unlike `ORIGINAL` or `STANDARD`, which could be rather unbalanced)
 *   and typically accentuates features better
 * - disadvantages: shading in certain views (mainly some closeups) doesn't
 *   accentuate features as good as `ORIGINAL` or `STANDARD`, shading brightness
 *   depends on camera near value and the solution generally suffers from darkening
 *   when zoomed out – we counter this darkening with a specific formula and results
 *   are satisfactory, but it's not exact and we also haven't tested very much
 *   on point clouds which are larger than 1000 units (camera far and near is
 *   typically derived from point cloud size)
 *
 * More info in `docs/text/edl-orthographic/edl.md`.
 */
export enum EdlPassType
{
  ORIGINAL = "ORIGINAL",
  STANDARD = "STANDARD",
  BALANCED = "BALANCED",
}

/**
 * - `DEPTH` = packs linear depth into red, exponential into green (note that unless the view is very close to some points, the image will look like a single color)
 *
 * <img alt="DEPTH example 1 - points far away" src="data:image/webp;base64,UklGRjQEAABXRUJQVlA4ICgEAADwFwCdASo/AEIAPm0uk0akIiGhLnHLoIANiWwAzXxV/Ae8fkdy6OmnlfKP+k6WPicdLPzAfrzvgH62db36AH7d+mL7D37Kft97RuYNdpv89rlv7x+PGiW/vmOf/SXvANa/+5eANMH/n/+b/R39o/on/P/9l/Tfwr9l/yH7Af8g/k/+99YD1Aegp+wY79ZxgmfufhG1YwtuFiTvy0cWBMsxrqEpUCan0GbvN5GkR5hNNpeYP9t1rMEdU829OZHCrrCAfdIIhLxAAAD+9HS+y/707e6g8SvXdzPlQpMqHys/JMJR/xnI8S9x19FlKcwZkScHeSf/lL/++CT8hXvuBdH4xK/nLiR95ArXfZeBNPNstqZDCacb/8Z+T8u66Hj4La/NzxsL1UyMFkLH7Szbdct0PoVvo9yqdBD//xg9YTVnSq/g6FCWAmsScRT3MrPytnNXGH/cx8wzNPP//VIz1dRP2RLSQUEx5+LN2Y5nuTWyGfHxUdxL+HhpalFYwXp/a9/5IH8tOEpH0aPbNST6QYuP8THiOSH0kZh8T5XX2JJMfsiO6jcU1PAtE03/1nXmU1J9EGYe3bqJ0u0QZP4i6E14dG0fVbN0sB/UzvKOQ04h07j3XYl1oMUYWiTIYUSh/ufjXjbM5bb9LRf/goIG95T+0vtHbuNe+84Yokc47P/jgdf/vQxg2o/x22NXt6pTo283YLC0lfdYUN+ljHYafnUH7eF/iF7VxWX/NLU2gXfREGMiV8e3Nja8rTAt4GOJtWj54IIR275hcl+qkr2/cu578+nK6U5mxa/UDYibQWjlIy+8rzmphJ9jp0z/vAfnYovL9IKcQYV3/naEkUH6yVSMz/8iYs/qpxtz3qUakjYZ5v+bY/r/ieaaUVP+rgBrfXcHeEIfRwFB8nOWf9VBSPEsWB+QHNnePSgvlke8S7CM6OCruGjP2uOBOiDab/WOEwrDg/wxHamfs//CHLRtiLtbXhknPXnlHemqoI46oEICx+v8uPLG0Bl/CqlZRxLJ6wFJGtCMQdJXSfbmGsLH8EbryRYfIhwKn5V/Ur3lF2xrOMMsH6TXn/Cg7sg0+GEMtL6qwtAWujTBlCiRJTW+E4/q8oYmW2jp7oX+6K7qE1KNPHDsUMklrJIUrmp3s6E0wc/zu4PXSVuzQIJXTvIabmLF8b5ciiuPgKZ2CDK0OYvRqD/g9H2neNKI2hwZkuD1a5mpE/rF0wh52SM4uQnxP//Vw14/8g/lMdrSfMsJ0JkJJOOElHwBZb1cCcyxMWth6hlmJJ/W1weWJnlaIMww/F8NOdRB+JM0HuoxMqpV7HIzyPm3mX+cP4S2+3AmtiN/2cqcGrakqS1aMEQoABO8/MSXbz3iXkSZdFk3x+9B4IgmVNE9J34gBZgovzxXjameX54rqzN+QNwAAA==" />
 *
 * <img alt="DEPTH example 2 - points very near" src="data:image/webp;base64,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" />
 *
 *
 * - `DEPTH_CLASSIC` = packs `gl_FragCoord.z` float value into RGBA color
 *
 * <img alt="DEPTH_CLASSIC example" src="data:image/webp;base64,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" />
 */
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


