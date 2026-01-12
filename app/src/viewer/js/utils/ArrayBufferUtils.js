"use strict";

////////////////////////////////////////////////////////////////////////////////

var ArrayBufferUtils =
  {
    /**
     * Reads count elements from given arrayBuffer as specified DataType,
     * from offset-th position.
     *
     * @param   {ArrayBuffer} arrayBuffer
     * @param   {TypedArray}  DataType          can be Uint8Array, Uint32Array, Float32Array etc.
     * @param   {number}      offset
     * @param   {number}      [count]
     * @returns {*}
     */
    readAs (arrayBuffer, DataType, offset, count)
    {
      // no count or 0 -> read 1 element
      count = (count === undefined || count === 0) ? 1 : count;

      const subBuffer = arrayBuffer.slice (offset, offset + DataType.BYTES_PER_ELEMENT * count);

      const subBufferView = new DataType (subBuffer);
      if (count === undefined || count === 1)
      {
        return subBufferView[0];
      }

      const elements = [];
      for (let i = 0; i < count; i++)
      {
        elements.push (subBufferView[i]);
      }

      return elements;
    },
  };

export {ArrayBufferUtils};