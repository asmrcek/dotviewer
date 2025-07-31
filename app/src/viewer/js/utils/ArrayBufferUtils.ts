import {TypedArrayConstructor} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Reads count-th elements from given arrayBuffer as specified DataType,
 * from offset-th position.
 *
 * (this method is probably not very efficient, so don't use on large data)
 */
function readFromBufferAs (arrayBuffer: ArrayBuffer, DataType: TypedArrayConstructor, offset: number, count = 1): number | number[]
{
  const subBuffer = arrayBuffer.slice (offset, offset + DataType.BYTES_PER_ELEMENT * count);
  const subBufferView = new DataType (subBuffer);

  if (count === 1)
  {
    return subBufferView[0];
  }
  else
  {
    const elements = [];
    for (let i = 0; i < count; i++)
    {
      elements.push (subBufferView[i]);
    }

    return elements;
  }
}

/**
 * @see readFromBufferAs
 */
export function readSingleNumberFromBufferAs (arrayBuffer: ArrayBuffer, DataType: TypedArrayConstructor, offset: number)
{
  return readFromBufferAs (arrayBuffer, DataType, offset, 1) as number;
}

/**
 * @see readFromBufferAs
 */
export function readNumbersFromBufferAs (arrayBuffer: ArrayBuffer, DataType: TypedArrayConstructor, offset: number, count: number)
{
  return readFromBufferAs (arrayBuffer, DataType, offset, count) as number[];
}
