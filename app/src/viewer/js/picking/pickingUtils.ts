import {SColor} from "../../../types/types";
import {PointAttribute} from "../point/PointAttributesDefinitions";
import {PickInfoConfiguration} from "./types";
import {MAXIMUM_PICKING_ID} from "../app/constants/PickingSettings";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {SVector4} from "../../../types/types";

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


