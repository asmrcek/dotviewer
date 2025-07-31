import {OctreeRenderingNode} from "./OctreeRenderingNode";

////////////////////////////////////////////////////////////////////////////////
// POINT CLOUD NODES SORTING
////////////////////////////////////////////////////////////////////////////////

/**
 * Sorts by level and index, e.g. r,r0,r1,r2,r3,r4,r6,r00,r01,r02,r03,r04
 * Used as a compare function in sortNodesByLevelAndIndex().
 *
 * @see sortNodesByLevelAndIndex
 *
 * @link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
 */
function sortLevelAndIndexIncreasingly (first: OctreeRenderingNode, second: OctreeRenderingNode)
{
  // note: we cannot do just (return first.name.length - second.name.length),
  //       it will NOT sort correctly names with same length

  const firstName = first.getName();
  const secondName = second.getName();

  // TODO we should be able to delete the rest of this method and just write
  //  -> return sortOctreeNodeLevelAndIndexIncreasinglyBasedOnName (firstName, secondName);

  if (firstName.length !== secondName.length)
  {
    return (firstName.length - secondName.length);
  }

  // lexicographic comparisons
  if (firstName < secondName)
  {
    return -1;
  }
  if (firstName > secondName)
  {
    return 1;
  }

  return 0;
}

/**
 * Comparator for Array.sort() function. Sorts by level and index,
 * e.g. result may be something like: r,r0,r1,r2,r3,r4,r6,r00,r01,r02,r03,r04.
 *
 * @param firstName
 * @param secondName
 */
export function sortOctreeNodeLevelAndIndexIncreasinglyBasedOnName (firstName: string, secondName: string)
{
  if (firstName.length !== secondName.length)
  {
    return (firstName.length - secondName.length);
  }

  // lexicographic comparisons
  if (firstName < secondName)
  {
    return -1;
  }
  if (firstName > secondName)
  {
    return 1;
  }

  return 0;
}

/**
 * Sorts given nodes by level and index, e.g.:
 * r,r0,r1,r2,r3,r4,r6,r00,r01,r02,r03,r04
 *
 * @see sortOctreeNodeLevelAndIndexIncreasingly
 */
export function sortNodesByLevelAndIndex (nodes: OctreeRenderingNode[])
{
  const nodesSorted = nodes.slice().sort(sortLevelAndIndexIncreasingly);

  return nodesSorted;
}

////////////////////////////////////////////////////////////////////////////////

