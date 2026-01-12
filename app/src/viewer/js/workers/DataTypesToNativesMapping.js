"use strict";

////////////////////////////////////////////////////////////////////////////////

/**
 * We cannot put any reference to a TypedArray (Float32Array,
 * Uint32Array etc.) into the DataTypes.js definitions because DataType objects
 * are passed into Web Workers - those references are
 * constructors (functions), and they cannot be copied by the structure cloning
 * algorithm that workers use to copy stuff from the main JS app to the workers.
 *
 * So we have to do this workaround, and include this object (file) into each
 * Web Worker which needs to find out what native type corresponds to the given
 * data type.
 *
 * @type {Object.<string,TypedArray>}
 */
var DataTypesToNativesMapping =
  {
    DATA_TYPE_DOUBLE: Float64Array,
    DATA_TYPE_FLOAT: Float32Array,
    DATA_TYPE_INT8: Int8Array,
    DATA_TYPE_UINT8: Uint8Array,
    DATA_TYPE_INT16: Int16Array,
    DATA_TYPE_UINT16: Uint16Array,
    DATA_TYPE_INT32: Int32Array,
    DATA_TYPE_UINT32: Uint32Array,
  };

export {DataTypesToNativesMapping};
