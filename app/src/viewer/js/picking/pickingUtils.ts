import {SColor} from "../../../types/types";
import {PointAttribute} from "../point/PointAttributesDefinitions";
import {PickInfoConfiguration} from "./types";
import {MAXIMUM_PICKING_ID} from "../app/constants/PickingSettings";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {SVector4} from "../../../types/types";
import {Object3D, OrthographicCamera, Raycaster, Scene} from "three";

//////////////////////////////////////////////////////////////////////////////
// MONKEY PATCHING
//////////////////////////////////////////////////////////////////////////////

const threeJsRaycaster_origSetFromCamera = Raycaster.prototype.setFromCamera;

/**
 * When our app is rendered using an ortho camera which has its near set to
 * negative far (i.e. we use {@link OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_FAR_OF_PERSPECTIVE_CAMERA}
 * or {@link OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE}),
 * then the original three.js {@link Raycaster.setFromCamera} doesn't
 * work – objects which are behind the camera are not being raycasted. Which is
 * a problem, because we DO see them and expect them to be raycasted (note that
 * this affects only objects that are being raycasted, which are application
 * objects like limitbox handles etc.; points of the pointcloud are not
 * raycasted – they are being picked by looking into a texture which contains
 * image where each point is rendered in a distinct color; we don't need to do
 * anything special for that regarding ortho camera and its near).
 *
 * This method is a wrapper around {@link Raycaster.setFromCamera} and detects
 * whether the passed camera is orthographic and its near is negative. If yes,
 * it correctly sets raycaster's ray origin and direction (actually, the problem
 * is only in the ray origin). If not, it forwards the call to the original
 * three.js {@link Raycaster.setFromCamera}.
 */
function raycaster_setFromCamera_supportsNegativeOrthoNearPlane(
  this: Raycaster,
  ...args: Parameters<Raycaster["setFromCamera"]>
)
{
  const [coords, camera] = args;

  if ((camera instanceof OrthographicCamera) && (camera.near < 0))
  {
    // This is how three.js originally handles origin of ray for ortho camera:
    //
    //this.ray.origin.set( coords.x, coords.y, ( camera.near + camera.far ) / ( camera.near - camera.far ) ).unproject( camera ); // set origin in plane of camera

    // In this original handling, origin is set so that it lands in the camera
    // plane (camera-space z = 0), i.e. plane which goes through camera's position
    // and is perpendicular to the camera view direction. Technically, this happens
    // because `( camera.near + camera.far ) / ( camera.near - camera.far )`
    // evaluates to 0.
    //
    // But in our case (when ortho camera has negative near, we need to set
    // the origin so that it lands in the camera near plane. To do that, we
    // explicitly set origin Z to -1 before unprojecting. If we don't do that,
    // then objects behind the camera would not be raycasted.
    //
    // Note: We assume that negative near is equal to -far. Not sure what would
    // happen if the value would be e.g. -far/2.
    this.ray.origin.set(coords.x, coords.y, -1).unproject(camera);

    // (this is the same as three.js originally handles direction of ray for
    // ortho camera)
    this.ray.direction.set( 0, 0, - 1 ).transformDirection( camera.matrixWorld );
  }
  else
  {
    threeJsRaycaster_origSetFromCamera.call(this, ...args);
  }
}

/**
 * Monkey-patches (wraps) three.js {@link Raycaster.setFromCamera} with our
 * {@link raycaster_setFromCamera_supportsNegativeOrthoNearPlane}.
 *
 * You need to call this function once in the app to perform the patch.
 */
export function monkeyPatch_ThreeJsRaycasterSetFromCameraForNegativeOrthoNearSupport()
{
  console.log("%cThree.js Raycaster.prototype.setFromCamera was monkey patched to support orthographic cameras with negative near plane.", "color: aqua");

  Raycaster.prototype.setFromCamera = raycaster_setFromCamera_supportsNegativeOrthoNearPlane;
}

monkeyPatch_ThreeJsRaycasterSetFromCameraForNegativeOrthoNearSupport();

//////////////////////////////////////////////////////////////////////////////
// MAPPING INTEGER POINT INDEX -> FLOAT POINT INDEX
//////////////////////////////////////////////////////////////////////////////

/**
 * Used picking algorithm for packing colors actually packs floats into
 * colors, not integers, so we have to convert out integer ids from
 * integer range [0,2^available bits for color packing] to the
 * float range [0,1].
 *
 * @param   integerPickingId    integer number in range [0,maxPickingId] (or maybe in maxPickingId-1)
 * @param   maxPickingId        integer number, maximum possible picking id (maybe it's maximum possible picking id minus 1...)
 * @returns                     float number in range [0,1] which corresponds to the given integer, this number will be used by color packing algorithm (shader)
 */
export function getPickingIdInRange0to1 (integerPickingId: number, maxPickingId = MAXIMUM_PICKING_ID)
{
  // we have to divide by maximum picking id so we can
  // map the point index to the float range [0,1] (range needed for shaders)
  return (integerPickingId / maxPickingId);
}

/**
 * Used for converting picked point id in float range [0,1] -> int point index.
 * Unlike its counterpart ._getPickingIdInRange0to1(), this
 * function SHALL BE USED in the code.
 *
 * @param   floatPickingId0to1    float between [0,1] representing picked point index, the value usually comes from decoding pixel color found in picking framebuffer
 * @param   maxPickingId          integer number, maximum possible picking id (maybe it's maximum possible picking id minus 1...)
 */
function getPickingIdInIntegerFullRange (floatPickingId0to1: number, maxPickingId = MAXIMUM_PICKING_ID)
{
  // round because sometimes we get stuff like 200.000456
  return Math.round (floatPickingId0to1 * maxPickingId);
}

//////////////////////////////////////////////////////////////////////////////
// MAPPING FUNCTION COLOR <-> ID
//////////////////////////////////////////////////////////////////////////////

/**
 * We cannot include RenderingUtils where unpackDepth32() is defined because
 * then we get a runtime error upon application load (Reference Error about
 * window not being defined). It's probably because:
 *
 * 1) Web Worker NodeFileProcessing uses method from this file.
 * 2) Thus, this file is included in Web Worker.
 * 3) This file uses unpackDepth32(), which is in RenderingUtils.
 *    So RenderingUtils are also included in Web Worker. RenderingUtils
 *    contain a lot of methods where .window is accessed.
 * 3) Webpack/babel compilation probably evals web worker source inside worker.
 * 4) There's no window defined in worker -> error.
 *
 * So, to fix it, we made a copy of the unpackDepth32, thus don't need
 * RenderingUtils anymore, so we're ok.
 *
 * @see unpackDepth32
 */
function __pickingUtils_unpackDepth32 (rgba_depth: Uint8Array | SVector4): number
{
  return (  rgba_depth[0] * (1.0 / (256.0 * 256.0 * 256.0)) + rgba_depth[1] * (1.0 / (256.0 * 256.0)) + rgba_depth[2] * (1.0 / 256.0) + rgba_depth[3] * (1.0)  ) / 255;
}

/**
 * Used when reading pick draw information and determining what object was
 * under the mouse cursor. Since we use same algorithm and principle as for
 * depth encoding, we just call the appropriate method of renderer.
 *
 * Inverse function to ._computeColorFromId().
 *
 * @param   color   RGBA color vector (range of colors is 0-255)
 * @returns         integer identificator which was encoded into color
 */
export function computeIdFromColor (color: SColor)
{
  return getPickingIdInIntegerFullRange (__pickingUtils_unpackDepth32 (color));
}

//////////////////////////////////////////////////////////////////////////////
// POINT RETRIEVAL (RELATED TO PICKING)
//////////////////////////////////////////////////////////////////////////////

/**
 * @param {PointAttribute[]} pointAttributesToInclude
 * @returns {PickInfoConfiguration}
 */
export function createPickInfoConfiguration (pointAttributesToInclude: PointAttribute[]): PickInfoConfiguration
{
  const bufferInfos = pointAttributesToInclude
    .map (pointAttribute => pointAttribute.attributeDefinition.bufferToUse);

  // throw out duplicates (because multiple point attribute can map to
  // the same buffer, e.g. COLOR_PACKED and COLOR_LASZ map both
  // to color buffer)
  const uniqueBufferInfos = [...new Set (bufferInfos)];

  const pickInfoConfiguration: PickInfoConfiguration =
    {
      bufferInfosOfAttributesToInclude: uniqueBufferInfos,
    };

  return pickInfoConfiguration;
}

//////////////////////////////////////////////////////////////////////////////
// MISC
//////////////////////////////////////////////////////////////////////////////

/**
 * @returns three.js {@link Scene} to which the given object belongs to, or `null` if it doesn't belong to any scene
 */
export function getSceneOfObject (threeObject?: Object3D): Scene | null
{
  if (!threeObject) return null;

  let curObject = threeObject;
  while (curObject.parent != null)
  {
    curObject = curObject.parent;
  }

  return (curObject instanceof Scene ? curObject : null);
}
