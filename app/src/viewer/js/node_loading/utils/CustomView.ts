import {
  DATA_TYPE_FLOAT,
  DATA_TYPE_INT8,
  DATA_TYPE_UINT16,
  DATA_TYPE_UINT32,
  DATA_TYPE_UINT8, DataTypesNames,
} from "../../point/DataTypes";
import {NumberPointer} from "./NumberPointer";

////////////////////////////////////////////////////////////////////////////////

/**
 * Provides an efficient alternative to reading bytes as various data definition
 * from ArrayBuffer. There is DataView which can be used for that, but it's
 * really slow. This is way faster.
 *
 * Source:
 * @link http://jsperf.com/uint8array-vs-dataview3/3
 */
class CustomView
{
  /**
   * Uint8 view into the buffer with contents.
   */
  private readonly _bufferView_uint8: Uint8Array;

  /////////////////////////////////////////////////////
  // TEMPORARY BUFFERS
  /////////////////////////////////////////////////////

  private readonly _tmpBuffer = new ArrayBuffer (4);

  private readonly _tmp_float: Float32Array;
  private readonly _tmp_uint8: Uint8Array;
  private readonly _tmp_int32: Int32Array;
  private readonly _tmp_uint16: Uint16Array;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @param buffer    buffer with contents we want to read
   */
  constructor (buffer: ArrayBuffer)
  {
    this._bufferView_uint8 = new Uint8Array (buffer);

    this._tmp_float = new Float32Array (this._tmpBuffer);
    this._tmp_uint8 = new Uint8Array (this._tmpBuffer);
    this._tmp_int32 = new Int32Array (this._tmpBuffer);
    this._tmp_uint16 = new Uint16Array (this._tmpBuffer);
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
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns 3-bit integer (0 to 7) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_0to2 (customView: CustomView, indexPointer: NumberPointer)
  {
    // 10001100 ... input byte

    // 10001|100 ... just a visualization thing, | is inserted after byte 2 (third byte)
    // 00000|111 ... we will use AND mask (decadic 7, since we need such decadic number whose bit representation has 1 at bits we want to extract)
    // ---------
    // 00000|100 ... everything before | is killed, leaving us with bytes 0, 1, 2 which is what we want

    // note: since our bits are at the start of the byte, we don't have to do
    //       bit shift (see getValueEncodedInByteAtBits_3to5() )

    return (customView._bufferView_uint8[indexPointer.ptr] & 7);
  }

  /**
   * Reads 3-bit value stored at bits 3 to 5 of a byte.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns 3-bit integer (0 to 7) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_3to5 (customView: CustomView, indexPointer: NumberPointer)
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

    return (customView._bufferView_uint8[indexPointer.ptr] & 56) >> 3; // can also do division by 8 ("/8") instead of bit shift
  }

  /**
   * Reads 1-bit value stored at 6-th bit of a byte.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns 1-bit integer (0 to 1) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_6 (customView, indexPointer: NumberPointer)
  {
    return (customView._bufferView_uint8[indexPointer.ptr] & 64) >> 6;
  }

  /**
   * Reads 1-bit value stored at 7-th (last) bit of a byte.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns 1-bit integer (0 to 1) which starts at the current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getValueEncodedInByteAtBit_7 (customView: CustomView, indexPointer: NumberPointer)
  {
    return (customView._bufferView_uint8[indexPointer.ptr] & 128) >> 7;
  }

  ///////////////////////////////////////////////////////
  // DATA TYPES READING
  ///////////////////////////////////////////////////////

  /**
   * Reads 8-bit integer from the given (custom)view at the position specified
   * by the passed pointer object.
   *
   * @link http://blog.vjeux.com/2013/javascript/conversion-from-uint8-to-int8-x-24.html
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns signed 8-bit integer (-127 to 128) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getInt8 (customView: CustomView, indexPointer: NumberPointer)
  {
    const res = customView._bufferView_uint8[indexPointer.ptr] << 24 >> 24;

    indexPointer.ptr += DATA_TYPE_INT8.size;

    return res;
  }

  /**
   * Reads unsigned 8-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns unsigned 8-bit integer (0 to 255) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint8 (customView: CustomView, indexPointer: NumberPointer)
  {
    const res = customView._bufferView_uint8[indexPointer.ptr];

    indexPointer.ptr += DATA_TYPE_UINT8.size;

    return res;
  }

  /**
   * Reads unsigned 16-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns unsigned 16-bit integer (0 to 65535) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint16 (customView: CustomView, indexPointer: NumberPointer)
  {
    const res = (customView._bufferView_uint8[indexPointer.ptr + 1] << 8) | customView._bufferView_uint8[indexPointer.ptr];

    indexPointer.ptr += DATA_TYPE_UINT16.size;

    return res;
  }

  /**
   * (second implementation of .getUint16())
   *
   * @see CustomView.getUint16
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns unsigned 16-bit integer (0 to 65535) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint16_2 (customView: CustomView, indexPointer: NumberPointer)
  {
    customView._tmp_uint8[0] = customView._bufferView_uint8[indexPointer.ptr++];
    customView._tmp_uint8[1] = customView._bufferView_uint8[indexPointer.ptr++];

    return customView._tmp_uint16[0];
  }

  /**
   * Reads unsigned 32-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns unsigned 32-bit integer (0 to 4294967296) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getUint32 (customView: CustomView, indexPointer: NumberPointer)
  {
    const res = (customView._bufferView_uint8[indexPointer.ptr + 3] << 24) | (customView._bufferView_uint8[indexPointer.ptr + 2] << 16) | (customView._bufferView_uint8[indexPointer.ptr + 1] << 8) | customView._bufferView_uint8[indexPointer.ptr];

    // increment the index address so we can call this function again from some main script without worrying about incrementing the index ourselves
    // (this is useful when parsing attribute: we just call this method e.g. 3 consecutive times and get 3 correct numbers; don't forget to reset the pointer after you get those 3 numbers though)
    indexPointer.ptr += DATA_TYPE_UINT32.size;

    return res;
  }

  /**
   * Reads signed 32-bit integer from the given (custom)view at the position
   * specified by the passed pointer object.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns signed 32-bit integer (-2147483648 to 2147483647) which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getInt32 (customView: CustomView, indexPointer: NumberPointer)
  {
    customView._tmp_uint8[0] = customView._bufferView_uint8[indexPointer.ptr++];
    customView._tmp_uint8[1] = customView._bufferView_uint8[indexPointer.ptr++];
    customView._tmp_uint8[2] = customView._bufferView_uint8[indexPointer.ptr++];
    customView._tmp_uint8[3] = customView._bufferView_uint8[indexPointer.ptr++];

    return customView._tmp_int32[0];
  }

  /**
   * Reads (probably signed 32-bit) float from the given (custom)view at the
   * position specified by the passed pointer object.
   *
   * @type    {ByteViewGetterFunctionForDataType}
   * @returns float which starts at current index (= indexPointer.ptr at the time of the entering into the function) in the customView's buffer
   */
  static getFloat (customView: CustomView, indexPointer: NumberPointer)
  {
    customView._tmp_uint8[0] = customView._bufferView_uint8[indexPointer.ptr + 0];
    customView._tmp_uint8[1] = customView._bufferView_uint8[indexPointer.ptr + 1];
    customView._tmp_uint8[2] = customView._bufferView_uint8[indexPointer.ptr + 2];
    customView._tmp_uint8[3] = customView._bufferView_uint8[indexPointer.ptr + 3];

    const res = customView._tmp_float[0];

    indexPointer.ptr += DATA_TYPE_FLOAT.size;

    return res;
  }

  //////////////////////////////////////////////////////////////////////////////

  static todoImplement ()
  {
    throw new Error ("The get method for this data type has not been yet implemented.");

    // (we write this here just to shut TypeScript from complaining about
    // having .todoImplement() referenced in .byteViewGetter)
    return 7777;
  }

  // TODO implement rest of the get* methods (for Int16, Int32 etc.)

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Mapping from DataType name to the function that is able to read from the
   * buffer view of that DataType.
   */
  static byteViewGetter: {[dataTypeName in DataTypesNames]: ByteViewGetterFunctionForDataType} =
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
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Interprets N bytes (that are stored starting from indexPointer-th byte in
 * custom view) in custom view as an appropriate data type.
 */
export type ByteViewGetterFunctionForDataType =
  {
    /**
     * @param   customView    contains buffer from which we will read
     * @param   indexPointer  pointer which points to the index in the underlying buffer of passed customView from which we want to read the byte
     * @returns               number in appropriate data type
     */
    (customView: CustomView, indexPointer: NumberPointer): number
  };

////////////////////////////////////////////////////////////////////////////////

export {CustomView};
