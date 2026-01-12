"use strict";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around data types.
 *
 * @namespace
 */
var DataTypesUtils =
  {
    byteViewGetter:
      {
        DATA_TYPE_DOUBLE: CustomView.todoImplement,
        DATA_TYPE_FLOAT: CustomView.getFloat,
        DATA_TYPE_INT8: CustomView.getInt8,
        DATA_TYPE_UINT8: CustomView.getUint8,
        DATA_TYPE_INT16: CustomView.todoImplement,
        DATA_TYPE_UINT16: CustomView.getUint16,
        DATA_TYPE_INT32: CustomView.getInt32,
        DATA_TYPE_UINT32: CustomView.getUint32,

        DATA_TYPE_UINT8_BIT_0_TO_2: CustomView.getValueEncodedInByteAtBit_0to2,
        DATA_TYPE_UINT8_BIT_3_TO_5: CustomView.getValueEncodedInByteAtBit_3to5,
        DATA_TYPE_UINT8_BIT_6: CustomView.getValueEncodedInByteAtBit_6,
        DATA_TYPE_UINT8_BIT_7: CustomView.getValueEncodedInByteAtBit_7,
      },

    getDataTypeRange()
    {

    },

    // mappingToTypedArrays:
    //   {
    //     DATA_TYPE_DOUBLE: Float64Array,
    //     DATA_TYPE_FLOAT: Float32Array,
    //     DATA_TYPE_INT8: Int8Array,
    //     DATA_TYPE_UINT8: Uint8Array,
    //     DATA_TYPE_INT16: Int16Array,
    //     DATA_TYPE_UINT16: Uint16Array,
    //     DATA_TYPE_INT32: Int32Array,
    //     DATA_TYPE_UINT32: Uint32Array,
    //   },
  };

export {DataTypesUtils};