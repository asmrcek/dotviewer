////////////////////////////////////////////////////////////////////////////////
// SEARCH
////////////////////////////////////////////////////////////////////////////////

// /**
//  * Almost the same as standard Array#indexOf, but with the option to specify
//  * transformation callback for the value in the array.
//  *
//  * @param   arrayToSearchIn             in which array we'll be searching
//  * @param   arrayElementTransformation  how each array element will be transformed before comparing with the searchElement
//  * @param   searchElement               for which value we'll be searching
//  * @param   searchFromIndex             from which array element we'll be searching
//  * @returns index of the occurrence, or -1 if not found
//  */
// export function indexOfCustom<T> (
//   arrayToSearchIn: Array<T>,
//   arrayElementTransformation: (arrayElement: T) => T,
//   searchElement: T,
//   searchFromIndex?: number)
// {
//   for (let i = searchFromIndex; i < arrayToSearchIn.length; i++)
//   {
//     const curArrayElementTransformed = arrayElementTransformation(arrayToSearchIn[i]);
//
//     if (curArrayElementTransformed === searchElement)
//     {
//       return i;
//     }
//   }
//
//   return -1;
// }

////////////////////////////////////////////////////////////////////////////////
// COMPARATORS
////////////////////////////////////////////////////////////////////////////////

export function sortNumbersIncreasingly (a: number, b: number)
{
  return (a - b);
}

////////////////////////////////////////////////////////////////////////////////
// SORTED ARRAYS
////////////////////////////////////////////////////////////////////////////////

/**
 * Inserts the given object into the array of objects that is sorted
 * increasingly by their values.
 *
 * @example
 * For example, we have an array of OctreeGeometryNode sorted by their
 * ._firstPointIndex value. The value function will be something like:
 *
 * valueFunction = (node) => node._firstPointIndex
 *
 * This array is then used during picking to find out to which node the
 * picked point belongs.
 *
 * To understand the concept better, imagine the sorted array with nodes
 * like this:
 *
 * (the sorted array actually contains node objects, we can pass those as argument
 * into the valueFunction to obtain their values, but for the sake of clarity,
 * we wrote example values to the array directly)
 *
 * arr = [0, 2, 3571, 7896, 16579]
 *
 * insert node with ._firstPointIndex = 2600
 * -> arr = [0, 2, 2600, 3571, 7896, 16579]
 *
 * insert node with ._firstPointIndex = 17800
 * -> arr = [0, 2, 2600, 3571, 7896, 16579, 17800]
 *
 * insert node with ._firstPointIndex = 2
 * -> arr = [0, 2, 2600, 3571, 7896, 16579], i.e. no change!
 *
 * @param arr             array with objects sorted by their values
 * @param obj             object which we want to insert into the sorted array of objects by their values
 * @param valueFunction   function for computing object value
 */
export function insertObjectToSortedArray<T> (arr: T[], obj: T, valueFunction: (T) => number)
{
  // Note: The comments refer to the example where sorted array contain OctreeGeometryNodes.

  if (arr.length === 0)
  {
    arr.push (obj);

    return;
  }

  // this is where global point indices start for the inserted node
  const objValue = valueFunction (obj);

  // find where into the sorted array we should insert the node, depending
  // on the global point indices start
  const foundNodePos = findIndexInSortedArrayForValue (arr, objValue, valueFunction);

  // insert the node to the sorted array
  if (valueFunction (arr[foundNodePos]) !== objValue)
  {
    arr.splice (foundNodePos + 1, 0, obj);
  }
  // else: if the node at found position is starting at
  // the objValue, we actually won't do anything,
  // because we don't need to! The node is already in the array
}

/**
 * Finds the index (in the array of objects sorted by their values) where the
 * objValue should be inserted to keep the array sorted. It's basically a binary
 * search, so O(log n) time complexity .
 *
 * Example with sorted array of OctreeGeometryNode:
 * Finds the position of node in the array of nodes sorted by their start
 * indices where the pointIndex belongs. Used during picking to determine to
 * which node the picked point belongs.
 *
 * To understand it better, refer to the example in .insertObjectToSortedArray(),
 * and imagine the sorted array with nodes like this:
 *
 * arr = [0, 2, 3571, 7896, 16579]
 *
 * pointIndex = 2000
 * -> method would return 1, since point index 2000 belongs to the node
 * at the [1] (such node contains indices from 2 to 3570)
 *
 * pointIndex = 7896
 * -> method would return 3, since point index 7896 belongs to the node
 * at the [3] (such node contains indices from 7896 to 16578)
 *
 * pointIndex = 99000
 * -> method would return 4, since point index 99000 belongs to the node
 * at the [4] (such node contains indices from 16579 to ... well, it doesn't
 * matter for us now which is the last index in the node).
 *
 * @param arr             array with objects sorted by their values
 * @param objValue        value of object which we want to insert into the sorted array (e.g. global point index for which we search the node where it belongs)
 * @param valueFunction   function for computing object value
 * @returns               `-1` if the array is empty; in case of example with sorted array of OctreeGeometryNode: position/index (!!!) of the node in the sorted array where the given pointIndex belongs to
 */
export function findIndexInSortedArrayForValue<T> (arr: T[], objValue: number, valueFunction: (T) => number)
{
  // Note: The comments refer to the example where sorted array contain OctreeGeometryNodes.

  if (arr.length === 0)
  {
    return -1;
  }

  let low = 0;
  let high = arr.length - 1;
  let med: number;

  while (low < high)
  {
    // note: since we could only get picing id values up to 2^32 - 1, we shouldn't hit
    // overflow with low + high (the famous bug known e.g. from Java binary
    // search implementation)
    med = (low + high) >> 1;

    if (objValue < valueFunction (arr[med]))
    {
      high = med - 1;
      continue;
    }

    // if the indices are equal, we can return the position right away,
    // because the node at med position is the node where the given point
    // index belongs to
    if (objValue === valueFunction (arr[med]))
    {
      return med;
    }

    if (objValue > valueFunction (arr[med]))
    {
      low = med + 1;
      continue;
    }
  }

  // (now, we are examining sub-array with just 1 element)

  if (objValue >= valueFunction (arr[low]))
  {
    return low;
  }

  if (objValue < valueFunction (arr[low]))
  {
    return (low - 1);
  }
}

////////////////////////////////////////////////////////////////////////////////
