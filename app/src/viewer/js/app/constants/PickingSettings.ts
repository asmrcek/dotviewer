import {SColor} from "../../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Our picking algorithm uses packing into RGBA color, so we
 * have 2^32 possible picking ids. However!!! Due to the precision errors,
 * it sometimes happens that two IDs map to the same color, which is
 * a problem. This happens even with 24-bit depth packing, so I suspect that
 * shader packing functions are not a problem, and the problem is actually
 * the input float depths that are going to the shaders? Who knows.
 * Anyway, that's why we don't use 32 bit range for picking ids, but only
 * 31 bit range. That one bit we don't use helps with the precision errors.
 */
export const MAXIMUM_PICKING_ID = Math.pow (2, 31);

/**
 * Color returned when we try to read outside of the picking map. It's a safety
 * measure. Since it's all zeroes, when we try to convert it to some point
 * picking id, it will be converted to 0, and 0 is reserved for "no point", so
 * we correctly get information that nothing was picked.
 */
export const NOTHING_PICKED_COLOR_RGBA: SColor = [0, 0, 0, 0];

export const DEFAULT_PICKING_RAYCASTER_LINE_PRECISION = 0.1;
