/**
 * Names of supported data definition.
 */
import {Omit, TypedArrayConstructor} from "../../../types/types";

export type DataTypesNames =
  "DATA_TYPE_DOUBLE" |
  "DATA_TYPE_FLOAT" |
  "DATA_TYPE_INT8" |
  "DATA_TYPE_UINT8" |
  "DATA_TYPE_UINT8_BIT_0_TO_2" |
  "DATA_TYPE_UINT8_BIT_3_TO_5" |
  "DATA_TYPE_UINT8_BIT_6" |
  "DATA_TYPE_UINT8_BIT_7" |
  "DATA_TYPE_INT16" |
  "DATA_TYPE_UINT16" |
  "DATA_TYPE_INT32" |
  "DATA_TYPE_UINT32";

/**
 * Enum-like type representing possible data definition of point attributes.
 * It actually mimics definition available for TypedArrays in JavaScript, see the
 * table at provided link below.
 *
 * @link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypedArray.
 */
export type DataType =
  {
    /**
     * String name of the data type variable.
     */
    typeName: DataTypesNames,

    /**
     * Size in bytes.
     */
    size: number,

    /**
     * Which range of values does the data type holds in OUR APPLICATION(!);
     * be aware this is not always the same as the "real" data type range,
     * for example float isn't of course just between -1 and 1;
     * used for visualization purposes (filtering settings)
     */
    range:
      {
        min: number,
        max: number,
      },

    // IMPORTANT: Do not add references to any functions to these definition, otherwise
    //            we cannot transfer the definitions into Web Workers.
  };

const DataTypes: {[dataTypeName in DataTypesNames]: DataType} =
  {
    DATA_TYPE_DOUBLE:
      {
        typeName: "DATA_TYPE_DOUBLE",
        size    : 8,
        range   :
          {
            min: -1,
            max: 1,
          },
      },

    DATA_TYPE_FLOAT:
      {
        typeName: "DATA_TYPE_FLOAT",
        size    : 4,
        range   :
          {
            min: -1,
            max: 1,
          },
      },

    DATA_TYPE_INT8:
      {
        typeName: "DATA_TYPE_INT8",
        size    : 1,
        range   :
          {
            min: -128,
            max: 127,
          },
      },

    DATA_TYPE_UINT8:
      {
        typeName: "DATA_TYPE_UINT8",
        size    : 1,
        range   :
          {
            min: 0,
            max: 255,
          },
      },

    DATA_TYPE_UINT8_BIT_0_TO_2:
      {
        typeName: "DATA_TYPE_UINT8_BIT_0_TO_2",
        size    : 1,
        range   :
          {
            min: 0,
            max: 7,
          },
      },

    DATA_TYPE_UINT8_BIT_3_TO_5:
      {
        typeName: "DATA_TYPE_UINT8_BIT_3_TO_5",
        size    : 1,
        range   :
          {
            min: 0,
            max: 7,
          },
      },

    DATA_TYPE_UINT8_BIT_6:
      {
        typeName: "DATA_TYPE_UINT8_BIT_6",
        size    : 1,
        range   :
          {
            min: 0,
            max: 1,
          },
      },

    DATA_TYPE_UINT8_BIT_7:
      {
        typeName: "DATA_TYPE_UINT8_BIT_7",
        size    : 1,
        range   :
          {
            min: 0,
            max: 1,
          },
      },

    DATA_TYPE_INT16:
      {
        typeName: "DATA_TYPE_INT16",
        size    : 2,
        range   :
          {
            min: -32768,
            max: 32767,
          },
      },

    DATA_TYPE_UINT16:
      {
        typeName: "DATA_TYPE_UINT16",
        size    : 2,
        range   :
          {
            min: 0,
            max: 65535,
          },
      },

    DATA_TYPE_INT32:
      {
        typeName: "DATA_TYPE_INT32",
        size    : 4,
        range   :
          {
            min: -2147483648,
            max: 2147483647,
          },
      },

    DATA_TYPE_UINT32:
      {
        typeName: "DATA_TYPE_UINT32",
        size    : 4,
        range   :
          {
            min: 0,
            max: 4294967295,
          },
      },
  };

export const {
  DATA_TYPE_DOUBLE,
  DATA_TYPE_FLOAT,
  DATA_TYPE_INT8,
  DATA_TYPE_UINT8,
  DATA_TYPE_UINT8_BIT_0_TO_2,
  DATA_TYPE_UINT8_BIT_3_TO_5,
  DATA_TYPE_UINT8_BIT_6,
  DATA_TYPE_UINT8_BIT_7,
  DATA_TYPE_INT16,
  DATA_TYPE_UINT16,
  DATA_TYPE_INT32,
  DATA_TYPE_UINT32,
} = DataTypes;

/**
 * We cannot put any reference to a TypedArray (Float32Array,
 * Uint32Array etc.) into the DataType definitions because DataType objects
 * are passed into Web Workers - those references are
 * constructors (functions), and they cannot be copied by the structure cloning
 * algorithm that workers use to copy stuff from the main app to the workers.
 *
 * So we have to do this workaround, and include this object (file) into each
 * Web Worker which needs to find out what native type corresponds to the given
 * data type.
 */
export const DataTypesToNativesMapping: {[dataTypename in DataTypesNames]: TypedArrayConstructor} =
  {
    DATA_TYPE_DOUBLE: Float64Array,
    DATA_TYPE_FLOAT : Float32Array,
    DATA_TYPE_INT8  : Int8Array,
    DATA_TYPE_UINT8 : Uint8Array,
    DATA_TYPE_INT16 : Int16Array,
    DATA_TYPE_UINT16: Uint16Array,
    DATA_TYPE_INT32 : Int32Array,
    DATA_TYPE_UINT32: Uint32Array,

    DATA_TYPE_UINT8_BIT_0_TO_2: null,
    DATA_TYPE_UINT8_BIT_3_TO_5: null,
    DATA_TYPE_UINT8_BIT_6: null,
    DATA_TYPE_UINT8_BIT_7: null,
  };
