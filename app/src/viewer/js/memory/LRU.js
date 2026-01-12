import {PointCloudDataLoadSettings} from "../loader/NodeLoader";

////////////////////////////////////////////////////////////////////////////////

/**
 * A single item in the LRU list.
 *
 * @typedef   {Object}                        LRUItem
 * @property  {OctreeGeometryNode}  node
 * @property  {OctreeGeometryNode}  previous
 * @property  {OctreeGeometryNode}  next
 */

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
 */
class LRU
{
  /**
   *
   * @param {SettingsStore} store
   */
  constructor ({store})
  {
    ////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////

    /**
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    ////////////////////////////////////////
    // IMPLEMENTATION
    ////////////////////////////////////////

    /**
     * The least recently used item.
     *
     * @type {OctreeGeometryNode}
     */
    this.first = null;

    /**
     * The most recently used item.
     *
     * @type {OctreeGeometryNode}
     */
    this.last = null;

    /**
     * List of all items in the LRU list. Keys are node id's, values are
     * references to them.
     *
     * @type {Object.<number,LRUItem>}
     */
    this.items = {};

    /**
     * Number of nodes in the list, i.e. number of Objects in .items
     *
     * @type {number}
     */
    this.cntItems = 0;

    /**
     * Sum of number of points of all nodes inside the list.
     *
     * @type {number}
     */
    this.cntPointsInMemory = 0;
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
   *
   * @param {OctreeGeometryNode} node   geometry node
   */
  touch (node)
  {
    // the node is not in the memory, terminate
    if (!node.loaded)
    {
      return;
    }

    let item = this.items[node.id];

    // the node is not yet in the LRU list
    if (!item)
    {
      item =
        {
          node: node,
          previous: this.last,
        };

      // new item is, of course, the MOST recently used
      this.last = item;

      //if (item.previous !== null)
      // connect new -> previous last (previous MOST recently used)
      if (item.previous)
      {
        item.previous.next = item;
      }

      // save new item into the list
      this.items[node.id] = item;

      //if (this.first === null)
      // no front element yet? Make it the new one
      if (!this.first)
      {
        this.first = item;
      }

      // increase counters
      this.cntItems++;
      this.cntPointsInMemory += node.numPoints;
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
          this.first = formerFirst.next;
          this.first.previous = null;

          // Make the (now formerly) first element the new last:
          // (... something) -------------->|last|----> null
          // ... becomes
          // |last|<-------------->|formerFirst|----> null
          formerFirst.previous = this.last;
          formerFirst.next = null;
          this.last = formerFirst;
          // connect the (now formerly) last element -> to the new last
          formerFirst.previous.next = formerFirst;
        }
        // else: only 1 element in the LRU list (the node), so we don't do anything

      }
      // is the node the last element of the LRU list, i.e. the MOST recently used?
      else if (!item.next)
      //else if (item.next === null)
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

        item.previous = this.last;
        item.next = null;
        item.previous.next = item;

        this.last = item;
      }
    }
  }

  /**
   * Removes the given node from the LRU list.
   *
   * @param {OctreeGeometryNode}  node    node which shall be removed from the LRU list
   */
  remove (node)
  {
    const item = this.items[node.id];

    if (item)
    {
      // just a single element in the list?
      if (this.cntItems === 1)
      {
        this.first = null;
        this.last = null;
      }
      // at least 2 elements in the list
      else
      {
        // is the removed node the first element in the list?
        if (!item.previous)
        {
          // make the second node the new first one
          this.first = item.next;
          this.first.previous = null;
        }

        // is the removed node the last element in the list?
        if (!item.next)
        {
          // make the second-last element the new last one
          this.last = item.previous;
          this.last.next = null;
        }

        // the removed node is neither first, nor last element (it is inner element)
        if (item.previous && item.next)
        {
          // remove the node from its neighbors
          item.previous.next = item.next;
          item.next.previous = item.previous;
        }
      }

      // TODO set to null would suffice, no?
      delete this.items[node.id];

      // ensure the LRUItem object which was associated with node would be
      // surely garbage collected
      item.next = null;
      item.previous = null;
      item.node = null;

      // decrease counters
      this.cntItems--;
      this.cntPointsInMemory -= node.numPoints;
    }
    // else: the node is not present in the list, don't do anything

  }

  //////////////////////////////////////////////////////////////////////////////
  // FREEING THE MEMORY
  //////////////////////////////////////////////////////////////////////////////

  /**
   * If maximum limit of points loaded in memory has been exceeded, it tries
   * to free the memory by disposing of the geometry of the Least Recently Used
   * node and all its descendants.
   */
  freeMemory ()
  {
    if (this.cntItems <= 1)
    {
      return;
    }

    const loadCoeff = PointCloudDataLoadSettings.MAX_POINT_LOAD_LIMIT_COEFFICIENT;

    const maxVisiblePoints = this._store.getObservableStore().displaySettings.displayMaxVisiblePoints.getValue();

    const pointBudget = loadCoeff * maxVisiblePoints;

    // have we exceeded maximum limit of points we can hold in the memory?
    while (this.cntPointsInMemory > pointBudget)
      //while (this.cntPointsInMemory > 50000) // for debugging
    {
      this.disposeDescendants (this.first.node);
    }
  }

  /**
   * Disposes of geometries of the given node and all its descendants which are
   * currently loaded in the memory (i.e. we will dispose geometries of not just
   * immediate children, but also of children of children etc.)
   *
   * @param {OctreeGeometryNode}  node    node whose descendants (other nodes) that are in memory will be disposed of their geometry
   */
  disposeDescendants (node)
  {
    const stack = [];
    stack.push (node);

    while (stack.length > 0)
    {
      const curNode = stack.pop ();

      // dispose of the node's geometry
      curNode.dispose ();

      // remove node from the LRU list, since we have disposed of it
      this.remove (curNode);

      // we use Object.keys() rather than .values() because there may be
      // empty slots in the object
      for (let childIndex of Object.keys (curNode.children))
      {
        const child = curNode.children[childIndex];

        // the child is in the memory, add to stack so it could be
        // disposed of as well
        if (child.loaded)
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
   *
   * @returns {string}
   */
  toString ()
  {
    let string = "{";
    let curr = this.first;

    while (curr !== null)
    {
      string += curr.node.id;

      if (curr.next !== null)
      {
        string += ", ";
      }

      curr = curr.next;
    }

    string += "}";
    string += "(" + this.cntItems + ")";

    return string;
  }
}

export {LRU};
