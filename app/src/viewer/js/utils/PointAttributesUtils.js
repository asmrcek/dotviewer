import {BufferGeometry, Vector2, Vector3, Vector4,} from "three";

import {DataTypesToNativesMapping} from "../workers/DataTypesToNativesMapping.js";
import {PointAttributesDefinitions} from "../point/PointAttributesDefinitions";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around point attributes, such as computing
 * memory requirements for point attributes, creating their buffers for
 * given number of points etc.
 *
 * @namespace
 */
const PointAttributesUtils =
  {
    /**
     * Computes how much memory is needed to store data for entire attribute
     * for given number of points (in the application).
     *
     * @param   {PointAttributesDefinition}   pointAttribute    type of attribute of points for which we want to know memory requirements
     * @param   {number}                      numPoints         for how many points we want to know memory requirements
     * @returns {number}                                        number of bytes needed for storage numPoints of pointAttribute type (in the application)
     */
    computeMemoryRequirementsBytes (pointAttribute, numPoints)
    {
      return (pointAttribute.byteSize * numPoints);
    },

    /**
     * Creates a whole new ArrayBuffer for the given point attribute,
     * which shall contain space for given number of points (of the attribute).
     *
     * @param   {PointAttributesDefinition}   pointAttribute  for which point attribute we want to create a new buffer
     * @param   {number}                      numPoints       how many points will be stored in the buffer
     * @returns {ArrayBuffer}                                 buffer with enough space to store numPoints of the given point attribute
     */
    createArrayBufferForPointsOfAttribute (pointAttribute, numPoints)
    {
      return new ArrayBuffer (PointAttributesUtils.computeMemoryRequirementsBytes (pointAttribute, numPoints));
    },

    /**
     * Create a whole new typed array for storing the given point attribute,
     * which shall contain space for given number of points (of the attribute).
     * An extension of
     * PointAttributesDefinitions.createArrayBufferForPointsOfAttribute().
     *
     * @param   {PointAttributesDefinition}  pointAttribute     for which point attribute we want to create a new typed array
     * @param   {number}                      numPoints         how many points will be stored in the array
     * @returns {TypedArray}                                    typed array with enough space to store numPoints of the given point attribute
     */
    createApplicationBufferForPointsOfAttribute (pointAttribute, numPoints)
    {
      // 1st part = retrieving of correct Float32Array, Uint8Array constructor etc.
      // 2nd part = to which size we shall allocate the underlying
      //            (Float32Array, Uint8Array, etc.) buffer
      return new DataTypesToNativesMapping[pointAttribute.type._enumName] (PointAttributesUtils.createArrayBufferForPointsOfAttribute (pointAttribute, numPoints));
    },

    /**
     * DO NOT USE.
     *
     * Retrieves data type of the array used for storing the given
     * point attribute.
     *
     * UNFORTUNATELY, we cannot use this function, because returning JS data
     * type without calling new altogether is forbidden.
     * So we always have to write
     *
     * "DataTypes.mappingToTypedArrays[pointAttribute.type._enumName]"
     *
     * in the code whenever we need to retrieve JS data type.
     *
     * @param   {PointAttributesDefinition}  pointAttribute   which is the JS data type for this attribute?
     * @returns {TypedArray}                                  JS data type of array which will be used for storing the point attribute in the application
     */
    getArrayDataTypeForAttribute (pointAttribute)
    {
      console.error (`This function won't work and you will se an error now. 
          See the source doc for explanation.`);

      return DataTypesToNativesMapping[pointAttribute.type._enumName];
    },

    /**
     * Converts 3 numbers in the buffer (underlying buffer provided by
     * the given buffer view) from float [-1,1] to INT8 [-127,128].
     *
     * @param {number}      x           1st number to convert, will be written into the underlying buffer at offset+0 position
     * @param {number}      y           2nd number to convert, will be written into the underlying buffer at offset+1 position
     * @param {number}      z           3rd number to convert, will be written into the underlying buffer at offset+2 position
     * @param {Int8Array}   bufferView  view for the buffer where we will write data (MUST be Int8 view!!!)
     * @param {number}      offset      starting position in the buffer view where we will write converted numbers
     */
    convert3FloatsToInt8 (x, y, z, bufferView, offset)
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
    },

    /**
     * Similar to .convert3FloatsToInt8(), converts integer in range [-128,127]
     * to float in range [-1,1].
     *
     * @param   {number} int8   [-128,127] number
     * @returns {number}        [-1,1] number
     */
    convertInt8ToFloat (int8)
    {
      return (int8 / 128);
    },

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
     * @param   {PointAttributesDefinition}   pointAttribute              point attribute whose single value (can be a number, but also a vector etc.) we want to retrieve
     * @param   {BufferGeometry}              nodeGeometryWithPoint       node where the point (whose attribute we want to retrieve) is located
     * @param   {number}                      dataStartFloatIdxInBuffer   (float) index into the node's buffer where the data for pointAttribute starts
     * @returns {*}
     */
    getAttributeInfoObjectForPoint (pointAttribute, nodeGeometryWithPoint, dataStartFloatIdxInBuffer)
    {
      if (!nodeGeometryWithPoint)
      {
        console.error(`Cannot retrieve node where point should be stored.`);
        return null;
      }

      const attributeBuffer = nodeGeometryWithPoint.attributes[pointAttribute.bufferName._enumName].array;

      if (pointAttribute.itemSize === 1)
      {
        return attributeBuffer[dataStartFloatIdxInBuffer];
      }
      else
      {
        const infoObjectReturnData = [];

        // grab vector data from the buffer
        for (let i = 0; i < pointAttribute.itemSize; i++)
        {
          infoObjectReturnData[i] = attributeBuffer[dataStartFloatIdxInBuffer + i];
        }

        // if the attribute is a normal, we convert them to float, since
        // all normal types are stored as int8
        if (
          (pointAttribute === PointAttributesDefinitions.NORMAL) ||
          (pointAttribute === PointAttributesDefinitions.NORMAL_OCT16) ||
          (pointAttribute === PointAttributesDefinitions.NORMAL_SPHEREMAPPED)
        )
        {
          for (let i = 0; i < pointAttribute.itemSize; i++)
          {
            infoObjectReturnData[i] = PointAttributesUtils.convertInt8ToFloat (infoObjectReturnData[i]);
          }
        }

        switch (pointAttribute.itemSize)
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
    },
  };

////////////////////////////////////////////////////////////////////////////////

export {PointAttributesUtils};
