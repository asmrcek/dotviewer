//"use strict";

import {DataTypes} from "../point/PointAttributesDefinitions.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Provides an efficient alternative to reading bytes as various data types
 * from ArrayBuffer. There is DataView which can be used for that, but it's
 * really slow. This is way faster.
 *
 * Source:
 * @see http://jsperf.com/uint8array-vs-dataview3/3
 */
class CustomView
{
  /**
   * @param {ArrayBuffer} buffer    buffer with contents we want to read
   */
  constructor (buffer)
  {
    /**
     * Uint8 view into the buffer with contents.
     *
     * @type {Uint8Array}
     */
    this.bufferView_uint8 = new Uint8Array (buffer);

    /////////////////////////////////////////////////////
    // TEMPORARY BUFFERS
    /////////////////////////////////////////////////////

    /**
     * @type {ArrayBuffer}
     * @private
     */
    this._tmpBuffer = new ArrayBuffer (4);

    /**
     * @type {Float32Array}
     */
    this.tmp_float = new Float32Array (this._tmpBuffer);

    /**
     * @type {Uint8Array}
     */
    this.tmp_uint8 = new Uint8Array (this._tmpBuffer);

    /**
     * @type {Int32Array}
     */
    this.tmp_int32 = new Int32Array (this._tmpBuffer);

    /**
     * @type {Uint16Array}
     */
    this.tmp_uint16 = new Uint16Array (this._tmpBuffer);
  }

  //////////////////////////////////////////////////////////////////////////////
  // --- STATIC METHODS ---
  //////////////////////////////////////////////////////////////////////////////

  ///////////////////////////////////////////////////////
  // BITS IN BYTE READING
  ///////////////////////////////////////////////////////

  /**
   * Reads 3-bit value stored at bits 0 to 2 of a byte.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the byte
   * @returns {number}                      3-bit integer (0 to 7) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_0to2 (customView, indexPointer)
  {
    // 10001100 ... input byte

    // 10001|100 ... just a visualization thing, | is inserted after byte 2 (third byte)
    // 00000|111 ... we will use AND mask (decadic 7, since we need such decadic number whose bit representation has 1 at bits we want to extract)
    // ---------
    // 00000|100 ... everything before | is killed, leaving us with bytes 0, 1, 2 which is what we want

    // note: since our bits are at the start of the byte, we don't have to do
    //       bit shift (see getValueEncodedInByteAtBits_3to5() )

    return (customView.bufferView_uint8[indexPointer.ptr] & 7);
  }

  /**
   * Reads 3-bit value stored at bits 3 to 5 of a byte.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the byte
   * @returns {number}                      3-bit integer (0 to 7) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_3to5 (customView, indexPointer)
  {
    // 01110101 ... input byte

    // now we will write a little table for our explanation:
    // bit:                                               7  6  5  4 3 2 1 0
    // corresponding power of two when bit is set to 1: 128 64 32 16 8 4 2 1
    // input byte:                                        0  1  1  1 0 1 0 1
    // input type with visualization delimiter:           0  1 |1  1 0|1 0 1

    // by applying AND mask 56 (= 32+16+8, corresponds to bits 5, 4, 3) we get desired bits
    // now don't forget that since the range is 3 bits, the range of values is 2^3 = 8 values, i.e. the value is in range [0,7]
    // but after applying mask, we have 00|110|000, which is decadic 48; to get correct decadic result, we have to shift the bits to the start, i.e. by 3 places to the right (kill the three zeros in this case)

    return (customView.bufferView_uint8[indexPointer.ptr] & 56) >> 3; // can also do division by 8 ("/8") instead of bit shift
  }

  /**
   * Reads 1-bit value stored at 6-th bit of a byte.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the byte
   * @returns {number}                      1-bit integer (0 to 1) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_6 (customView, indexPointer)
  {
    return (customView.bufferView_uint8[indexPointer.ptr] & 64) >> 6;
  }

  /**
   * Reads 1-bit value stored at 7-th (last) bit of a byte.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the byte
   * @returns {number}                      1-bit integer (0 to 1) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_7 (customView, indexPointer)
  {
    return (customView.bufferView_uint8[indexPointer.ptr] & 128) >> 7;
  }

  ///////////////////////////////////////////////////////
  // DATA TYPES READING
  ///////////////////////////////////////////////////////

  /**
   * Reads 8-bit integer from the given (custom)view at the position specified
   * by the passed pointer object.
   *
   * @see http://blog.vjeux.com/2013/javascript/conversion-from-uint8-to-int8-x-24.html
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      signed 8-bit integer (-127 to 128) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getInt8 (customView, indexPointer)
  {
    const res = customView.bufferView_uint8[indexPointer.ptr] << 24 >> 24;

    indexPointer.ptr += DataTypes.DATA_TYPE_INT8.size;

    return res;
  }

  /**
   * Reads unsigned 8-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      unsigned 8-bit integer (0 to 255) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint8 (customView, indexPointer)
  {
    const res = customView.bufferView_uint8[indexPointer.ptr];

    indexPointer.ptr += DataTypes.DATA_TYPE_UINT8.size;

    return res;
  }

  /**
   * Reads unsigned 16-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      unsigned 16-bit integer (0 to 65535) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint16 (customView, indexPointer)
  {
    const res = (customView.bufferView_uint8[indexPointer.ptr + 1] << 8) | customView.bufferView_uint8[indexPointer.ptr];

    indexPointer.ptr += DataTypes.DATA_TYPE_UINT16.size;

    return res;
  }

  /**
   * (second implementation)
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      unsigned 16-bit integer (0 to 65535) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint16_2 (customView, indexPointer)
  {
    customView.tmp_uint8[0] = customView.bufferView_uint8[indexPointer.ptr++];
    customView.tmp_uint8[1] = customView.bufferView_uint8[indexPointer.ptr++];

    return customView.tmp_uint16[0];
  }

  /**
   * Reads unsigned 32-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      unsigned 32-bit integer (0 to 4294967296) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint32 (customView, indexPointer)
  {
    const res = (customView.bufferView_uint8[indexPointer.ptr + 3] << 24) | (customView.bufferView_uint8[indexPointer.ptr + 2] << 16) | (customView.bufferView_uint8[indexPointer.ptr + 1] << 8) | customView.bufferView_uint8[indexPointer.ptr];

    // increment the index address so we can call this function again from some main script without worrying about incrementing the index ourselves
    // (this is useful when parsing attribute: we just call this method e.g. 3 consecutive times and get 3 correct numbers; don't forget to reset the pointer after you get those 3 numbers though)
    indexPointer.ptr += DataTypes.DATA_TYPE_UINT32.size;

    return res;
  }

  /**
   * Reads signed 32-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      signed 32-bit integer (-2147483648 to 2147483647) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getInt32 (customView, indexPointer)
  {
    customView.tmp_uint8[0] = customView.bufferView_uint8[indexPointer.ptr++];
    customView.tmp_uint8[1] = customView.bufferView_uint8[indexPointer.ptr++];
    customView.tmp_uint8[2] = customView.bufferView_uint8[indexPointer.ptr++];
    customView.tmp_uint8[3] = customView.bufferView_uint8[indexPointer.ptr++];

    return customView.tmp_int32[0];
  }

  /**
   * Reads (probably signed 32-bit) float from the given (custom)view at the
   * position specified by the passed pointer object.
   *
   * @param   {CustomView}  customView      contains buffer from which we will read
   * @param   {JsPointer}   indexPointer    pointer which points to the index in the underlying buffer of passed customView from which we want to read the value; it will be modified after reading from the buffer (pointer will be moved further, right after the read value)
   * @returns {number}                      float which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getFloat (customView, indexPointer)
  {
    customView.tmp_uint8[0] = customView.bufferView_uint8[indexPointer.ptr + 0];
    customView.tmp_uint8[1] = customView.bufferView_uint8[indexPointer.ptr + 1];
    customView.tmp_uint8[2] = customView.bufferView_uint8[indexPointer.ptr + 2];
    customView.tmp_uint8[3] = customView.bufferView_uint8[indexPointer.ptr + 3];

    const res = customView.tmp_float[0];

    indexPointer.ptr += DataTypes.DATA_TYPE_FLOAT.size;

    return res;
  }

  //////////////////////////////////////////////////////////////////////////////

  static todoImplement ()
  {
    throw new Error ("The get method for this data type has not been yet implemented.");
  }

  // TODO implement rest of the get* methods (for Int16, Int32 etc.)
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Mapping from DataType to the function that is able to read from the
 * buffer view of that DataType.
 *
 * @type {Object.<string,function>}
 */
CustomView.byteViewGetter =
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
};

export {CustomView};
