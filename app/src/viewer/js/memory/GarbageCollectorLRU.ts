import {displayMaxVisiblePointsSelector} from "../../../store/selectors";
import {MAX_POINT_LOAD_LIMIT_COEFFICIENT} from "../app/constants/PointCloudDataLoadSettings";
import {Store} from "redux";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";

////////////////////////////////////////////////////////////////////////////////

/**
 * A single item in the LRU list.
 */
type LRUItem =
  {
    node: OctreeGeometryNode,
    previous?: LRUItem,
    next?: LRUItem,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Double-connected linked list of the Least Recently Used nodes WHICH ARE
 * CURRENTLY LOADED IN THE MEMORY, i.e. files with their point data have been
 * parsed and their points can be displayed.
 *
 * The linked list is quite uncomfortable stuff (compared to simpler structures
 * like stacks, queues), but it's necessary, because multiple nodes can be
 * removed from different positions in the list, which is a situation that
 * cannot be handled efficiently with arrays.
 *
 * Node is considered to be used when it is rendered during a frame.
 *
 * We call the class a garbage collector, since it unloads/disposes of nodes
 * that haven't been needed for a long time.
 */
class GarbageCollectorLRU
{
  ////////////////////////////////////////
  // APP REFERENCES
  ////////////////////////////////////////

  private readonly _store: Store;

  ////////////////////////////////////////
  // IMPLEMENTATION
  ////////////////////////////////////////

  /**
   * The least recently used item.
   */
  private _first: LRUItem;

  /**
   * The most recently used item.
   */
  private _last: LRUItem;

  /**
   * List of all items in the LRU list. Keys are node id's, values are
   * references to them.
   */
  private _lruItems: {[nodeName: string]: LRUItem} = {};

  /**
   * Number of nodes in the list, i.e. number of objects in ._lruItems
   *
   * @see GarbageCollectorLRU#_lruItems
   */
  private _cntItems = 0;

  /**
   * Sum of number of points of all nodes inside the list.
   */
  private _cntPointsInMemory = 0;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////
  
  constructor ({
                 store,
               }:
                 {
                   store: Store,
                 })
  {
    ////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////

    this._store = store;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ADDING/TOUCHING, REMOVING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Makes the node the MOST recently used item. If the list doesn't contain the
   * node, it will be added.
   */
  markNodeAsRecentlyUsed (node: OctreeGeometryNode)
  {
    // the node is not in the memory, terminate
    if (!node.isLoaded())
    {
      return;
    }

    let item = this._lruItems[node.getName()];

    // the node is not yet in the LRU list
    if (!item)
    {
      item =
        {
          node: node,
          previous: this._last,
        };

      // new item is, of course, the MOST recently used
      this._last = item;

      // connect new -> previous last (previous MOST recently used)
      if (item.previous)
      {
        item.previous.next = item;
      }

      // save new item into the list
      this._lruItems[node.getName()] = item;

      // no front element yet? Make it the new one
      if (!this._first)
      {
        this._first = item;
      }

      // increase counters
      this._cntItems++;
      this._cntPointsInMemory += node.getNumPoints();
    }
    // the node is already present in the LRU list - we have to update the list
    else
    {
      // is the node the first element of the LRU list, i.e. the LEAST recently used?
      if (!item.previous)
      {
        const formerFirst = item;

        if (formerFirst.next)
        {
          // Make the second element the new first:
          //           null <---|formerFirst|<-------------->|formerFirst.next|<--------------> (...)
          // ... becomes
          //           null <---|formerFirst.next|<--------------> (...)
          this._first = formerFirst.next;
          this._first.previous = null;

          // Make the (now formerly) first element the new last:
          // (... something) -------------->|last|----> null
          // ... becomes
          // |last|<-------------->|formerFirst|----> null
          formerFirst.previous = this._last;
          formerFirst.next = null;
          this._last = formerFirst;
          // connect the (now formerly) last element -> to the new last
          formerFirst.previous.next = formerFirst;
        }
        // else: only 1 element in the LRU list (the node), so we don't do anything

      }
      // is the node the last element of the LRU list, i.e. the MOST recently used?
      else if (!item.next)
      {
        // We don't need to update anything, the touched node is already last.
      }
      // node is neither first, nor last element
      else
      {

        // Remove the touched element from between its "neighbors":
        //           |item.prev|<--------------|item|-------------->|item.next|
        // ... becomes
        //           |item.prev|----------------------------------->|item.next|
        //           |item.prev|<-----------------------------------|item.next|
        item.previous.next = item.next;
        item.next.previous = item.previous;

        // Insert the touched element to the end of the list:
        //           (... something)-------------->|last|----> null
        // ... becomes
        //           |last|<--------------|item|----> null
        //           |last|-------------->|item|

        item.previous = this._last;
        item.next = null;
        item.previous.next = item;

        this._last = item;
      }
    }
  }

  /**
   * Removes the given node from the LRU list.
   *
   * @param node    node which shall be removed from the LRU list
   */
  private _removeNode (node: OctreeGeometryNode)
  {
    const item = this._lruItems[node.getName()];

    if (item)
    {
      // just a single element in the list?
      if (this._cntItems === 1)
      {
        this._first = null;
        this._last = null;
      }
      // at least 2 elements in the list
      else
      {
        // is the removed node the first element in the list?
        if (!item.previous)
        {
          // make the second node the new first one
          this._first = item.next;
          this._first.previous = null;
        }

        // is the removed node the last element in the list?
        if (!item.next)
        {
          // make the second-last element the new last one
          this._last = item.previous;
          this._last.next = null;
        }

        // the removed node is neither first, nor last element (it is inner element)
        if (item.previous && item.next)
        {
          // remove the node from its neighbors
          item.previous.next = item.next;
          item.next.previous = item.previous;
        }
      }

      delete this._lruItems[node.getName()];

      // reset to be sure
      item.next = null;
      item.previous = null;
      item.node = null;

      // decrease counters
      this._cntItems--;
      this._cntPointsInMemory -= node.getNumPoints();
    }
    // else: the node is not present in the list, don't do anything

  }

  //////////////////////////////////////////////////////////////////////////////
  // FREEING THE MEMORY
  //////////////////////////////////////////////////////////////////////////////

  /**
   * If the maximum limit of points loaded in memory has been exceeded, it tries
   * to free the memory by disposing of the geometry of the Least Recently Used
   * node and all its descendants.
   */
  freeMemory ()
  {
    if (this._cntItems <= 1)
    {
      return;
    }

    const loadCoeff = MAX_POINT_LOAD_LIMIT_COEFFICIENT;

    const maxVisiblePoints = displayMaxVisiblePointsSelector (this._store.getState());

    const pointBudget = loadCoeff * maxVisiblePoints;

    // have we exceeded maximum limit of points we can hold in the memory?
    while (this._cntPointsInMemory > pointBudget)
      //while (this._cntPointsInMemory > 50000) // for debugging
    {
      this._disposeNodeDescendants (this._first.node);
    }
  }

  /**
   * Disposes of geometries of the given node and all its descendants which are
   * currently loaded in the memory (i.e. we will dispose geometries of not just
   * immediate children, but also of children of children etc.)
   *
   * @param node    node whose descendants (other nodes) that are in memory will be disposed of their geometry
   */
  private _disposeNodeDescendants (node: OctreeGeometryNode)
  {
    const stack = [node];

    while (stack.length > 0)
    {
      const curNode: OctreeGeometryNode = stack.pop ();

      // dispose of the node's geometry
      curNode.dispose ();

      // remove node from the LRU list, since we have disposed of it
      this._removeNode (curNode);

      // we use Object.keys() rather than .values() because there may be
      // empty slots in the object
      for (let childIndex of Object.keys (curNode.getChildren()))
      {
        const child: OctreeGeometryNode = curNode.getChildren()[childIndex];

        // the child is in the memory, add to stack so it could be
        // disposed of as well
        if (child.isLoaded())
        {
          stack.push (child);
        }
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Prints list of node id's, sorted by the usage.
   */
  toString ()
  {
    let str = "{";
    let curr = this._first;

    while (curr)
    {
      str += curr.node.getName();

      if (curr.next)
      {
        str += ", ";
      }

      curr = curr.next;
    }

    str += "}";
    str += " (" + this._cntItems + ")";

    return str;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {GarbageCollectorLRU};
