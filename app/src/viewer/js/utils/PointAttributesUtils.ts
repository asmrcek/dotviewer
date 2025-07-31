import {BufferGeometry, TypedArray, Vector2, Vector3, Vector4,} from "three";
import {DataTypesToNativesMapping} from "../point/DataTypes";
import {
  NORMAL,
  NORMAL_OCT16,
  NORMAL_SPHEREMAPPED, PointAttribute, PointAttributeDefinition,
} from "../point/PointAttributesDefinitions";
import {Picking} from "../picking/Picking";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";

////////////////////////////////////////////////////////////////////////////////

/**
 * Computes how much memory is needed to store data for entire attribute
 * for given number of points (in the application).
 *
 * @param   pointAttributeDefinition  type of attribute of points for which we want to know memory requirements
 * @param   numPoints                 for how many points we want to know memory requirements
 * @returns                           number of bytes needed for storage numPoints of pointAttributeDefinition type (in the application)
 */
export function computeMemoryRequirementsBytes (pointAttributeDefinition: PointAttributeDefinition, numPoints: number)
{
  return (pointAttributeDefinition.byteSize * numPoints);
}

/**
 * Creates a whole new ArrayBuffer for the given point attribute,
 * which shall contain space for given number of points (of the attribute).
 *
 * @param   pointAttributeDefinition  for which point attribute we want to create a new buffer
 * @param   numPoints                 how many points will be stored in the buffer
 * @returns                           buffer with enough space to store numPoints of the given point attribute
 */
export function createArrayBufferForPointsOfAttribute (pointAttributeDefinition: PointAttributeDefinition, numPoints: number): ArrayBuffer
{
  return new ArrayBuffer (computeMemoryRequirementsBytes (pointAttributeDefinition, numPoints));
}

/**
 * Create a whole new typed array for storing the given point attribute,
 * which shall contain space for given number of points (of the attribute).
 * An extension of .createArrayBufferForPointsOfAttribute().
 *
 * @see createArrayBufferForPointsOfAttribute
 *
 * @param   pointAttributeDefinition  for which point attribute we want to create a new typed array
 * @param   numPoints       how many points will be stored in the array
 * @returns                 typed array with enough space to store numPoints of the given point attribute
 */
export function createApplicationBufferForPointsOfAttribute (pointAttributeDefinition: PointAttributeDefinition, numPoints: number): TypedArray
{
  // 1st part = retrieving of correct Float32Array, Uint8Array constructor etc.
  // 2nd part = to which size we shall allocate the underlying
  //            (Float32Array, Uint8Array, etc.) buffer
  return new DataTypesToNativesMapping[pointAttributeDefinition.type.typeName] (createArrayBufferForPointsOfAttribute (pointAttributeDefinition, numPoints));
}

// /**
//  * DO NOT USE.
//  *
//  * Retrieves data type of the array used for storing the given
//  * point attribute.
//  *
//  * UNFORTUNATELY, we cannot use this function, because returning JS data
//  * type without calling new altogether is forbidden.
//  * So we always have to write
//  *
//  * "DataTypes.mappingToTypedArrays[pointAttribute.type.typeName]"
//  *
//  * in the code whenever we need to retrieve JS data type.
//  *
//  * @param   {PointAttributeDefinition}  pointAttribute   which is the JS data type for this attribute?
//  * @returns {TypedArray}                                  JS data type of array which will be used for storing the point attribute in the application
//  */
// getArrayDataTypeForAttribute (pointAttribute)
// {
//   console.error (`This function won't work and you will se an error now.
//           See the source doc for explanation.`);
//
//   return DataTypesToNativesMapping[pointAttribute.type.typeName];
// }

/**
 * Converts 3 numbers in the buffer (underlying buffer provided by
 * the given buffer view) from float [-1,1] to INT8 [-127,128].
 *
 * @param x           1st number to convert, will be written into the underlying buffer at offset+0 position
 * @param y           2nd number to convert, will be written into the underlying buffer at offset+1 position
 * @param z           3rd number to convert, will be written into the underlying buffer at offset+2 position
 * @param bufferView  view for the buffer where we will write data (MUST be Int8 view!!!); it's also an output parameter of this function
 * @param offset      starting position in the buffer view where we will write converted numbers
 */
export function convert3FloatsToInt8 (x: number, y: number, z: number, bufferView: Int8Array, offset: number): void
{
  // IMPORTANT: The numbers (128 and 127 here) shall be consistent
  // with PointAttributeDefinition of this
  // normal type (DATA_TYPE_INT8 here, which ranges from -128 to 127)

  // TODO I think the equations x * 128, y * 128 etc. are not precise,
  // (try encode value 1, you will get 0.992 when you decode back), we
  // should probably think of better way. But since normals aren't that
  // important, we leave it like this for now. Don't forget to update
  // .convertInt8ToFloat() if we ever change the implementation.
  // Note 2: The decimal parts are probably automatically chopped off after
  // saving onto the buffer view, so we don't need to round (floor).

  bufferView[offset] = x * 128;
  if (bufferView[offset] > 127)
  {
    bufferView[offset] = 127;
  }
  if (bufferView[offset] < -128)
  {
    bufferView[offset] = -128;
  }
  offset++;

  bufferView[offset] = y * 128;
  if (bufferView[offset] > 127)
  {
    bufferView[offset] = 127;
  }
  if (bufferView[offset] < -128)
  {
    bufferView[offset] = -128;
  }
  offset++;

  bufferView[offset] = z * 128;
  if (bufferView[offset] > 127)
  {
    bufferView[offset] = 127;
  }
  if (bufferView[offset] < -128)
  {
    bufferView[offset] = -128;
  }
}

/**
 * Similar to .convert3FloatsToInt8(), converts integer in range [-128,127]
 * to float in range [-1,1].
 *
 * @see convert3FloatsToInt8
 *
 * @param   int8    [-128,127] number
 * @returns         [-1,1] number
 */
export function convertInt8ToFloat (int8: number)
{
  return (int8 / 128);
}

////////////////////////////////////////////////////////////////////////////////
// POINT ATTRIBUTE DATA RETRIEVAL
////////////////////////////////////////////////////////////////////////////////

// Used by Picking.

/**
 * Computes starting index of the passed attribute in its buffer.
 *
 * @example
 * Example:
 *
 * Consider some OctreeGeometryNode that has a following position buffer:
 *
 * |x0 y0 z0 x1 y1 z1 x2 y2 z3 x3 y3 z3|
 * ... where x0 is a number representing x position of point with local index 0,
 * ... y0 is y position of point with local index 0, etc.
 *
 * If we want to extract position for third point stored in the node, we
 * pass localPointIndexInNode = 2, and the method returns 6 as the result,
 * because 6 is the index in the buffer where position data for third point
 * starts.
 *
 * @param   pointAttribute          attribute whose value we want to know
 * @param   localPointIndexInNode   this actually tells us how many points are in the node's buffer stored before this point, we use this to compute the returned index
 * @returns                         index into the node's buffer where the data for pointAttribute starts
 */
function computeAttributeDataStartInBuffer (pointAttribute: PointAttribute, localPointIndexInNode: number)
{
  return localPointIndexInNode * pointAttribute.attributeDefinition.itemSize;
}

/**
 * Retrieves information about the given attribute of the given point.
 *
 * Local point index - explanation:
 * Each point has a global index assigned. This assignment happens in
 * NodeFileProcessing.
 * Each OctreeGeometryNode has an information that tells us the global index of
 * the first point stored in that node (._firstPointIndex).
 *  - If OctreeGeometryNode's global index point of the first point is e.g. 155
 *    (so ._firstPointIndex = 155), then the first point stored in the node
 *    will have global index 155, second point stored in the node will have
 *    global index 156, third point will have global index 157 etc.
 * Knowing a global index of the point, we're able to find a node where the
 * point is stored. Then, since we know ._firstPointIndex of that node, we're
 * able to compute the local index of the point within the node. Then, we know
 * exactly where the data for the given point starts in the node (to be more
 * precisely, where it starts in the node's buffer).
 */
export function getAttributeInfoForPoint (pointAttribute: PointAttribute, octreeNodeWithPoint: OctreeGeometryNode, localPointIndexInNode: number)
{
  const attributeDataStartInBuffer = computeAttributeDataStartInBuffer (pointAttribute, localPointIndexInNode);

  const attributeData = pullAttributeInfoForPointFromBuffer (pointAttribute, octreeNodeWithPoint.getGeometry(), attributeDataStartInBuffer);

  return attributeData;
}

/**
 * Retrieves single value of the given attribute for a point. The point is
 * actually not specified by its index or similar, that has been already
 * done by some other methods, now we receive the position in the buffer
 * from which we shall read the value. All we have to do is to read the
 * right number of numbers and return the correct object that represents
 * the single value (we keep talking about single value, but we don't
 * necessarily mean a single number by that, it may be a 2D,
 * 3D vector etc. as well).
 *
 * @param   pointAttribute          point attribute whose single value (can be a number, but also a vector etc.) we want to retrieve
 * @param   nodeGeometryWithPoint   node where the point (whose attribute we want to retrieve) is located
 * @param   dataStartIdxInBuffer    index into the node's buffer where the data for pointAttribute starts
 * @returns                         three.js vector with values of an attribute, e.g. if we query position attribute, we get something like Vector3 (12.647, -268.7897, 26.789)
 */
function pullAttributeInfoForPointFromBuffer (pointAttribute: PointAttribute, nodeGeometryWithPoint: BufferGeometry, dataStartIdxInBuffer: number): Vector2 | Vector3 | Vector4
{
  if (!nodeGeometryWithPoint)
  {
    console.error(`Cannot retrieve node where point should be stored.`);
    return null;
  }

  const pointAttributeDefinition = pointAttribute.attributeDefinition;
  const attributeBuffer = nodeGeometryWithPoint.attributes[pointAttributeDefinition.bufferToUse.threeJsBufferName].array;

  if (pointAttributeDefinition.itemSize === 1)
  {
    return attributeBuffer[dataStartIdxInBuffer];
  }
  else
  {
    const infoObjectReturnData = [];

    // grab vector data from the buffer
    for (let i = 0; i < pointAttributeDefinition.itemSize; i++)
    {
      infoObjectReturnData[i] = attributeBuffer[dataStartIdxInBuffer + i];
    }

    // if the attribute is a normal, we convert them to float, since
    // all normal definition are stored as INT8
    if (
      (pointAttributeDefinition.attributeName === NORMAL.attributeName) ||
      (pointAttributeDefinition.attributeName === NORMAL_OCT16.attributeName) ||
      (pointAttributeDefinition.attributeName === NORMAL_SPHEREMAPPED.attributeName)
    )
    {
      for (let i = 0; i < pointAttributeDefinition.itemSize; i++)
      {
        infoObjectReturnData[i] = convertInt8ToFloat (infoObjectReturnData[i]);
      }
    }

    switch (pointAttributeDefinition.itemSize)
    {
      case 2:
      {
        return new Vector2 ().fromArray (infoObjectReturnData);
      }
        break;

      case 3:
      {
        return new Vector3 ().fromArray (infoObjectReturnData);
      }
        break;

      case 4:
      {
        return new Vector4 ().fromArray (infoObjectReturnData);
      }
        break;

      default:
      {
        throw new Error ("Unexpected number of item size for the attribute. Cannot return info for it.");
      }
        break;
    }
  }
}
