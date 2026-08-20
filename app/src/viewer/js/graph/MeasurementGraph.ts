import {
  Vector3,
  Matrix4,
  Material,
  CircleBufferGeometry,
  MeshBasicMaterial,
  Mesh,
  Math as _Math,
  DoubleSide,
} from "three";

import {GlyphManagerMixin} from "../glyphs/GlyphManagerMixin";
//import {EventReceiver} from "../control/EventReceiver";
import {EventsForMeasurementGraph} from "./EventsForMeasurementGraph";
import {EventfulEvents, EventTypes} from "../control/EventTypes";
import {GraphManipulation} from "./GraphManipulation";
import {TextGlyph} from "../glyphs/TextGlyph";
import {LineSegmentGlyph} from "../glyphs/LineSegmentGlyph";
import {
  computeOrientation2,
  computePlaneNormalFromCoplanarPoints, computePlaneToPlaneRotationMatrix,
  GeometricUtils, pointToLineDistance, VertexOrientation
} from "../utils/GeometricUtils";

import {MasterCamera} from "../view/MasterCamera";
import {Picking} from "../picking/Picking";
import {Controller} from "../control/Controller";

import {SpriteGlyph} from "../glyphs/SpriteGlyph";

import {ObjectDeletionInterface} from "../other/ObjectDeletionInterface";
import {DebugText} from "../other/DebugText";
import {EventfulMixin} from "../control/EventfulMixin";
import {EventInfo} from "../control/EventInfo";

// Note: don't import child classes here (for distance, area graph etc.),
// it would throw out an error due to the cyclical dependency.

////////////////////////////////////////////////////////////////////////////////

// TODO append getter/setter on MeasurementGraph which sets .canReceiveEvent for nodes, like we do in BoxVolume.ts?

/**
 * Class used to create, edit and visualize measurements in the
 * point cloud. It's actually a kind-of graph data structure.
 *
 * We assume the following:
 * - the graph is either a tree where each node has a maximum degree of 2, or
 *   it's a cycle where each node has a maximum degree of 2
 *   (in other words, it's either a polyline or "closed" polyline aka polygon)
 * - each node has a reference to previous edge (coming from previous node) and
 *   next edge (outgoing that leads to next node)
 * - the nodes are stored in internal array, and consecutive nodes are
 *   connected with edges (i.e. node at [0] is connected with node at [1], node
 *   at [1] is connected with node at [2] etc.).
 *   - since we store references to edges in nodes, such array isn't
 *   necessarily needed at the first sight; it's mainly for better clarity
 * - the edges are not oriented
 *
 * @mixes   {GlyphManager}
 * @mixes   {EventsForMeasurementGraph}
 * @mixes   {EventReceiver}
 */
class MeasurementGraph extends GlyphManagerMixin(EventfulMixin()) implements EventfulEvents
{
  // TODO ensureFirstAndLastNodeAreConnected
  // TODO appControl, picking
  // TODO displayNodeCaptions options doesnt work
  /**
   * @param {Controller}               appControl
   * @param {Picking}               picking
   * @param {MasterCamera}          masterCamera          reference to the master camera instance
   * @param {SceneGraphNode}        scene                 reference to the scene node where glyphs and meshes that belong to this graph (and its nodes, edge etc.) will be placed and rendered
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer  reference to the interface through which we can access UI
   * @param {ApplicationWindow}     applicationWindow     reference to the app window
   * @param {SettingsStore}         store
   * @param {boolean}               allowDragging         flag indicating possibility of drag events on the graph
   * @param {boolean}               allowMouseOverAndOut  flag indicating possibility of mouser over and mouse out events on the graph
   * @param {boolean}               displayCaption        flag indicating whether we shall display caption of the graph
   * @param {boolean}               displayNodeCaptions   flag indicating whether we shall display caption of graph nodes
   */
  constructor({
                appControl, picking, masterCamera, scene, uiInterfaceForViewer,
                applicationWindow, store, graphType, objectManager,
                captionGlyphOptions =
                  {
                    options: TextGlyph.Options.DefaultTextGlyphOptions,
                    textOptions: TextGlyph.Options.DefaultTextGlyphFontOptions,
                  },
                allowDragging = true,
                allowMouseOverAndOut = true, displayCaption = true,
                displayNodeCaptions = true, ensureFirstAndLastNodeAreConnected = false
  })
  {
    super();

    ///////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////

    if (this.constructor === MeasurementGraph)
    {
      console.error(`The MeasurementGraph class is abstract class, don't instantiate it directly.`);
      throw new Error("Cannot instantiate abstract class.");
    }

    ///////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @protected
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Controller}
     * @protected
     */
    this._appControl = appControl;

    /**
     * @type {Picking}
     * @protected
     */
    this._picking = picking;

    /**
     * @type {ObjectManager}
     * @protected
     */
    this._objectManager = objectManager;

    this._applicationWindow = applicationWindow;

    ///////////////////////////////////////////////
    // GENERAL
    ///////////////////////////////////////////////

    /**
     * [DEV] Unique id of the graph. For internal purposes.
     *
     * @type {number}
     */
    this.id = MeasurementGraph._cntInstances++;

    /**
     * Type of the graph (i.e. distance, angle, ...)
     *
     * @type {GraphType}
     */
    this.graphType = graphType;

    /**
     * [DEV] Internal name of the object. Useful for debugging.
     *
     * @type {string}
     * @private
     */
    this.___name = `MeasurementGraph (${this.id}) (type ${this.graphType})`;

    ///////////////////////////////////////////////
    // GRAPH VARIABLES
    ///////////////////////////////////////////////

    /**
     * Ordered(!!!) array of nodes that belong to this graph.
     * It's assumed that consecutive nodes are connected by an edge, e.g.
     * if we have 3 nodes (node 0, node 1, node 2) and .firstAndLastNodeConnected
     * is set to FALSE, then the graph looks like this:
     *
     * node0-node1-node2
     *
     * If the .firstAndLastNodeConnected is set to TRUE,
     * the graph looks like this:
     *
     * node0-node1-node2
     *   |          |
     *   |----------|
     *
     * @type {MeasurementNode[]}
     */
    this.measurementNodes = [];

    // TODO not used???
    /**
     * Flag indicating whether the first and last node in the graph are
     * connected with an edge. For example, it's false for distance
     * measurement graph, and true for area measurement graph.
     *
     * @type {boolean}
     */
    this.firstAndLastNodeConnected = false;

    this._ensureFirstAndLastNodeAreConnected = ensureFirstAndLastNodeAreConnected;

    // TODO deprecate?
    this._shouldUpdate = false;

    // (edges not stored in the graph, are stored in the nodes itself)

    ///////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////

    // EventReceiver.call (this, appControl,
    //   {
    //     alwaysTestForPickableEvents: true,
    //     addToReceiversList: true,
    //   });
    //

    this.initEventfulMixin(appControl,
      {
        alwaysTestForPickableEvents: true,
        addToReceiversList: true,
      });

    EventsForMeasurementGraph.call (this,
      {
        appControl: appControl,
        picking: picking,
        graphManipulation: new GraphManipulation (
          {
            masterCamera: masterCamera,
            picking: picking,
            appControl: appControl,
            scene: scene,
            uiInterfaceForViewer: uiInterfaceForViewer,
            applicationWindow: applicationWindow,
            store: store,
          }
        ),
      });

    ObjectDeletionInterface.call (this,
      {
        objectManager: objectManager,
      });

    ///////////////////////////////////////////////

    /**
     * TRUE if nodes of the graph will be draggable.
     *
     * @type {boolean}
     */
    this.allowDragging = allowDragging;

    /**
     * TRUE if graph elements (nodes, edges) will react to the mouse over and
     * mouse out events.
     *
     * @type {boolean}
     */
    this.allowMouseOverAndOut = allowMouseOverAndOut;

    ////////////////////////////////////////////////////////
    // GLYPHS
    ////////////////////////////////////////////////////////

    /**
     *
     * @type {TextGlyph}
     */
    const captionGlyph = new TextGlyph (
        {
          ownerObject: this,
          placement: this,
          masterCamera: masterCamera,
          appControl: appControl,
          uiInterfaceForViewer: uiInterfaceForViewer,
          applicationWindow: applicationWindow,
          store: store,
          caption: "-x-",
          ...captionGlyphOptions,
        });

    this.initGlyphManagerMixin(      {
        sceneNodeForGlyphs: scene,

        caption: "|graph " + this.id + "|",
        displayCaption: displayCaption,
        captionGlyph: captionGlyph,
      });

    // TODO should be true for point queires, but leave it to false for now
    this.displayNodeCaptions = displayNodeCaptions;

    ////////////////////////////////////////////////////////

    // TODO depr
    MeasurementGraph._instances.push (this);
  }

  ////////////////////////////////////////////////////////////////////////////////
  // --- ACCESSORS ---
  ////////////////////////////////////////////////////////////////////////////////

  /**
   * Returns scene node which holds all glyphs of this graph (i.e. glyphs of
   * the graph itself, glyphs /or scene nodes with glyphs/ of its nodes,
   * edges, etc.).
   *
   * @returns {SceneGraphNode}
   */
  getGraphScene()
  {
    return this.allGlyphsNode;
  }

  /**
   * Returns number of nodes in the graph.
   *
   * @returns {Number}
   */
  getNodesCount()
  {
    return this.measurementNodes.length;
  }

  ///////////////////

  /**
   * Checks if the node with given index is first in the graph.
   *
   * @param   {number}  nodeIndex   index under which the node is stored in the graph (in the .measurementNodes array)
   * @returns {boolean}
   */
  isNodeFirst (nodeIndex)
  {
    return (nodeIndex === 0);
  }

  /**
   * Checks if the node with given index is last in the graph.
   *
   * @param   {number}  nodeIndex   index under which the node is stored in the graph (in the .measurementNodes array)
   * @returns {boolean}
   */
  isNodeLast (nodeIndex)
  {
    return (nodeIndex === this.getNodesCount() - 1);
  }

  /**
   * Checks if the node with given index is "inner" node of the graph, i.e.
   * it's not first or last.
   *
   * @param   {number}  nodeIndex   index under which the node is stored in the graph (in the .measurementNodes array)
   * @returns {boolean}
   */
  isNodeInside (nodeIndex)
  {
    return (!this.isNodeFirst(nodeIndex) && !this.isNodeLast(nodeIndex));
  }

  ///////////////////

  /**
   * Retrieves graph node by its index in the graph.
   *
   * @param   {number}                            nodeIndex   index under which the node is stored in the graph (in the .measurementNodes array)
   * @returns {MeasurementNode}
   */
  getNodeByIndex (nodeIndex)
  {
    if ((nodeIndex < 0) || (nodeIndex >= this.getNodesCount()))
    {
      console.error(`Invalid node index ${nodeIndex}. Only nodes with index 0 to ${nodeIndex-1} exist.`);
      throw new Error("Invalid node nodeIndex, the requested node doesn't exist.")
    }

    return this.measurementNodes[nodeIndex];
  }

  getFirstNode()
  {
    return this.measurementNodes[0];
  }

  // TODO not sure if these will be used, but leave here for now
  /**
   *
   * @returns {?MeasurementNode}   either last added node into the graph, or NULL if graph contains no nodes
   */
  getLastNode ()
  {
    if (this.getNodesCount() === 0)
    {
      return null;
    }
    else
    {
      return this.measurementNodes[this.measurementNodes.length - 1];
    }
  }

  /**
   *
   * @returns {?MeasurementNode}   either second last added node into the graph, or NULL if graph contains 0 or just 1 node
   */
  getSecondLastNode ()
  {
    if (this.getNodesCount() < 2)
    {
      return null;
    }
    else
    {
      return this.measurementNodes[this.measurementNodes.length - 2];
    }
  }

  /**
   *
   * @returns {boolean}   TRUE if the graph contains 2 and more nodes, FALSE if it contains 0 or 1 nodes
   */
  hasMoreThanOneNode ()
  {
    return (this.getNodesCount() > 1);
  }

  ////////////////////////////////////////////////////////////////////////////////
  // --- MEMBER METHODS ---
  ////////////////////////////////////////////////////////////////////////////////

  /**
   * @abstract
   * @returns {boolean}
   */
  canInsertMoreNodes()
  {
    throw new Error("You need to override canInsertMoreNodes()");
  }

  // TODO move to GraphManipulation mixin?
  isGraphBeingManipulated()
  {
    if (this.graphManipulation.canReceiveEvents && (this.graphManipulation._activeGraph === this))
    {
      return true;
    }

    return false;
  }

  getStickedPositionForGlyph (glyph)
  {
    // no nodes - return zero vector as position for sticked glyph
    if (this.getNodesCount() === 0)
    {
      return new Vector3 (0,0,0);
    }
    // TODO otherwise, return displaced position of the first node (this is temp solution)
    else
    {
      return new Vector3 (0.5, 0.5, 0.5).add(this.getNodeByIndex(0));
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @abstract
   */
  updateGraph ()
  {

  }

  canInsertMoreNodes()
  {
    // we can always insert new nodes into distance graph
    return true;
  }

  /**
   * Executes callback for each node and edge in the graph.
   *
   * Important: Assumes that the graph is a connected tree with maximum degree
   * of 2, or it's a cycle where each node has degree of 2.
   *
   * @param   {Function} callback
   * @private
   */
  _forEachNodeAndEdge (callback)
  {
    for (let node of this.measurementNodes)
    {
      // process node
      callback (node);

      // process outgoing edge
      if (node.edgeToNextNode)
      {
        callback (node.edgeToNextNode);
      }
    }
  }

  /**
   * Performs update computations for the graph. (called every frame)
   */
  update(force = false)
  {
    // TODO look to other classes if we also do this kind of check.
    // TODO However, watch out: maybe it would be better to test if object is hidden, rather than if it can receive events?
    if (!force && !this.canReceiveEvents)
    {
      return;
    }

    this._forEachNodeAndEdge (nodeOrEdge => nodeOrEdge.update(force));
  }

  //////////////////////////////////////////////////////////////////////////////
  // GRAPH FUNCTIONALITY
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Used to update storage indices of nodes into their parent graph (this graph).
   * Each consecutive node will have its storage index incremented. Example:
   *
   * Example of typical usage:
   *
   * .measurementNodes = [node0, node1, node2, node3, node4]
   *
   * storage indices:
   * node0.indexInParentGraph = 0
   * node1.indexInParentGraph = 1
   * node2.indexInParentGraph = 2
   * node3.indexInParentGraph = 3
   * node4.indexInParentGraph = 4
   *
   * Now imagine that a node2 has been deleted from the array, so it looks
   * like this:
   *
   * .measurementNodes = [node0, node1, node3, node4]
   *
   * We will then call: _updateParentGraphIndicesOfNodes (2, 2)
   *
   * ->
   * storage indices:
   * node0.indexInParentGraph = 0
   * node1.indexInParentGraph = 1
   * node3.indexInParentGraph = 2 (= 2+0)
   * node4.indexInParentGraph = 3 (= 2+1)
   *
   * We started at index 2 (first argument), the node which is now at
   * index 2 (node3) obtained value of storage index = 2 (second argument).
   * The node at index 3 obtained value of storage index incremented by one,
   * i.e. 2+1 = 3.
   *
   * @param   {number}  indexOfFirstUpdatedNode             from which node in the measurement nodes array we will start to update indices
   * @param   {number}  [indexInParentOfFirstUpdatedNode]   the index that will be assigned as storage index to the node specified by indexOfFirstUpdatedNode; if not specified, the current storage index of first updated node will be used
   * @private
   */
  _updateParentGraphIndicesOfNodes (indexOfFirstUpdatedNode, indexInParentOfFirstUpdatedNode = this.measurementNodes[indexOfFirstUpdatedNode].indexInParentGraph)
  {
    for (let i = indexOfFirstUpdatedNode, curIdx = indexInParentOfFirstUpdatedNode; i < this.measurementNodes.length; i++, curIdx++)
    {
      this.measurementNodes[i].indexInParentGraph = curIdx;
    }
  }

  // TODO watch out that we pass correct ensureFirstAndLastNodeAreConnected flag value in case of different measure graphs
  /**
   * Adds a node to the graph.
   *
   * @param {MeasurementNode} measurementNode                      node that will be inserted to the graph
   * @param {number}                          [insertPosition]                      at which index in the node array will the node be inserted
   * @param {boolean}                         [ensureFirstAndLastNodeAreConnected]  if TRUE, then we'll make sure that first and last node of the graph are connected (i.e. they will still be, or become) after the addition of the node
   */
  addMeasurementNode (measurementNode,
                      insertPosition = this.measurementNodes.length,
                      ensureFirstAndLastNodeAreConnected = this._ensureFirstAndLastNodeAreConnected
  )
  {


    measurementNode.addNodeToGraph (this, insertPosition);

    // inserts the node to the insertPosition-th position
    // and shift existing nodes to the right
    this.measurementNodes.splice (insertPosition, 0, measurementNode);
    // since we have modified the nodes array inside the graph,
    // we have to update indices of (affected) nodes into the array
    // (only nodes that are stored after the inserted one are affected)
    this._updateParentGraphIndicesOfNodes (insertPosition + 1, insertPosition + 1);

    if (ensureFirstAndLastNodeAreConnected)
    {
      // connect with next node, but only if the measurement node is
      // actually the last one, and if there are more than 2 nodes in total
      // (it's a special case when there are less than 2 nodes, the graph
      // looks like a line segment, the nodes are thus already connected)
      if (measurementNode.isLastNode() && (this.getNodesCount () > 2))
      {
        const previousLastNode = this.getSecondLastNode();

        // if the previous last node is connected to the first node, we
        // have to delete that edge (since previous last node is not the last
        // node anymore)
        if (previousLastNode.edgeToNextNode &&
          previousLastNode.edgeToNextNode.endNode === this.getFirstNode())
        {
          previousLastNode.deleteNextEdgeToNode (this.getFirstNode());
        }

        measurementNode.createEdgeToNode (this.getFirstNode());
      }
    }
    // we shouldn't connect the first and last nodes...
    else
    {
      // ... so we connect to the next node only if this isn't the last one
      if (!measurementNode.isLastNode ())
      {
        measurementNode.createEdgeToNode (this.measurementNodes[insertPosition + 1]);
      }
    }

    if (!measurementNode.isFirstNode ())
    {
      // connect with the previous node
      this.measurementNodes[insertPosition - 1].createEdgeToNode (measurementNode);

      // note: the code here is simpler than it will be below for connecting
      // to the next node because we don't have to account for the case when
      // we shall connect first and last node;
      // that's because the nodes are inserted to the graph
      // in order, thus the newly inserted node can never have its previous
      // edge going into the first node (the only exception is when the
      // newly inserted node is the second node in the graph, but that's
      // handled correctly by the line above)
    }

    // TODO move before the if branch above?
    measurementNode.updateNode();

    this._onMeasurementNodeAddOrRemove();

    // recompute shit?
    // emit change event (for UI?)

    // TODO call this.updateGraph (); right now or wait for .update()?
    //this._shouldUpdate = true;
    this.updateGraph ();
  }


  // TODO: think about the graph implementation. We assume that nodes with successive id are connected, like
  //        0-1-2-3-4 etc., but is that right? Can it happen that other nodes can be connected?
  // TODO !!! (there is also problem with the fact that edges are not yet created at some point, but accessing to nodes via ids is possible)
  // TODO yes, it seems that assumption that ids are connected like 0-1-2-3  is not ideal.
  // TODO think about method insertNodeBetweenNodes (prevNode, nextNode)
  // TODO if the nextNode is null, then it will insert node to the end of the graph

  /**
   * Removes the node from the graph.
   *
   * @param {MeasurementNode}  measurementNode                       node that will be removed from the graph
   * @param {boolean}                           [ensureFirstAndLastNodeAreConnected]  if TRUE, then we'll make sure that if the first and last node of the graph are connected, they will still be after the removal of the node
   */
  removeMeasurementNode (measurementNode, ensureFirstAndLastNodeAreConnected = this._ensureFirstAndLastNodeAreConnected)
  {
    console.log("removing measurement node: ", measurementNode);

    // TODO problems with connecting-reconnecting and last nodes, unhide all edges in angle graph to see

    const isInsideNode = measurementNode.isInsideNode();

    const isLastNode = measurementNode.isLastNode();

    const deletePosition = measurementNode.indexInParentGraph;

    measurementNode.removeNodeFromGraph (this);

    this.measurementNodes.splice (deletePosition, 1);
    this._updateParentGraphIndicesOfNodes (deletePosition, deletePosition);

    let prevNode;
    if (measurementNode.edgeToPrevNode)
    {
      prevNode = measurementNode.edgeToPrevNode.startNode;

      console.log("will delete edge from measurement node to prevNode, which is: ", prevNode);
      measurementNode.deleteEdgeToNode (prevNode);
    }

    console.log("Does it have next edge?:", measurementNode.edgeToNextNode);

    let nextNode;
    if (measurementNode.edgeToNextNode)
    {
      nextNode = measurementNode.edgeToNextNode.endNode;
      console.log(nextNode);

      measurementNode.deleteEdgeToNode (nextNode);
    }

    // in order for graph to be still connected, we need to create a new edge
    // between the preceding and succeeding node
    if (isInsideNode || (ensureFirstAndLastNodeAreConnected && isLastNode))
    {
      prevNode.createEdgeToNode (nextNode);
    }

    // we call this after edge deleting
    //measurementNode.removeNodeFromGraph (this);

    measurementNode.destroy();

    if (prevNode)
    {
      prevNode.updateNode();
    }

    if (nextNode)
    {
      nextNode.updateNode();
    }

    this._onMeasurementNodeAddOrRemove();

    // TODO just like when adding node: call this.updateGraph (); right now or wait for .update()?
    this._shouldUpdate = true;
    //this.updateGraph ();
  }

  /**
   * Executed when a new node has been added to the graph, or removed.
   *
   * @private
   */
  _onMeasurementNodeAddOrRemove ()
  {
    // the position of graph caption may have changed when we added/removed a node
    // TODO maybe even caption could have changed (e.g. when we display number of nodes in graph caption)
    this.captionGlyph.updatePosition();

    this.updateGraph ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // GRAPH FUNCTIONALITY 2
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Deletes last node that was inserted into the graph.
   *
   * @returns {boolean}   TRUE if deletion was successful, FALSE if the graph is empty
   */
  deleteLastNode ()
  {
    const lastNode = this.getLastNode ();

    if (lastNode)
    {
      lastNode.removeNode ();

      return true;
    }
    else
    {
      return false;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  raycast (raycaster, intersects)
  {
    // TODO we're raycasting nodes and edges, but not glyphs of the graph itself, so it seems that graph caption wouldn't be interactible this way

    this._forEachNodeAndEdge (nodeOrEdge => nodeOrEdge.raycast (raycaster, intersects));
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

   // (via EventsForMeasurementGraph.ts mixin)

  //////////////////////////////////////////////////////////////////////////////
  // DESTROYING
  //////////////////////////////////////////////////////////////////////////////

  // /**
  //  * Hides all glyphs associated with the graph, i.e. makes the graph
  //  * invisible (thus it also won't react to events).
  //  *
  //  * It's a kind of delete operation that can be undone.
  //  */
  // discard ()
  // {
  //   // (same as in BoxVolume.ts)
  //   this.removeAllGlyphs();
  //
  //   // TODO is this necessary when we removed all glyphs with the command above?
  //   // (the hide method probably sets .canReceiveEvents and other stuff to false, so probably necessary)
  //   this.hide ();
  // }
  //
  // /**
  //  * Deletes the graph. Unlike .discard(), this operation is irreversible!
  //  */
  // destroy ()
  // {
  //   this.discard();
  //
  //   this._removeFromEventsReceivers();
  //
  //   MeasurementGraph._instances.splice (MeasurementGraph._instances.indexOf (this), 1);
  // }

  // old destroy implementation for graph, revive if something is fucked up
  // destroy ()
  // {
  //   // (same as in BoxVolume.ts)
  //
  //   this.removeAllGlyphs();
  //
  //   // TODO is this necessary when we removed all glyphs with the command above?
  //   // (the hide method probably sets .canReceiveEvents and other stuff to false, so probably necessary)
  //   this.hide ();
  //
  //   this._removeFromEventsReceivers();
  // }

  //////////////////////////////////////////////////////////////////////////////
  // SERIALIZATION, INFO
  //////////////////////////////////////////////////////////////////////////////

  getNodesPositionsAsArray()
  {
    return this.measurementNodes.map (node => node.position.clone());
  }

  ////////////////////////////////////////////////////////////////////////////////
  // --- STATIC METHODS ---
  ////////////////////////////////////////////////////////////////////////////////

  // /**
  //  * Object that is used to retrieve options that can(*) be passed to the
  //  * MeasurementGraph constructor. Since we want to keep the graphs as similar
  //  * as possible, MeasurementGraph constructor actually does all
  //  * constructing-related stuff, and child classes' constructors just call it
  //  * via super.
  //  *
  //  * (*) IMPORTANT:
  //  * The returned object contains only options that are specific for a graph
  //  * class (type) on which this method were invoked. This object itself cannot
  //  * be used to instantiate MeasurementGraph (or any of its child classes)!
  //  * We need also other stuff, namely references to application objects
  //  * like master camera, picking module etc.
  //  *
  //  * @abstract
  //  * @returns {Object}
  //  */
  // static getNewGraphOptionsObject()
  // {
  //   throw new Error(`getNewGraphOptionsObject() must be overridden in child classes.`);
  // }
  //
  // static updateAllInstances()
  // {
  //   for (let graph of MeasurementGraph._instances)
  //   {
  //     graph.update();
  //   }
  // }
}

Object.assign (MeasurementGraph.prototype,
  //GlyphManager.prototype,
  EventsForMeasurementGraph.prototype,
  //EventReceiver.prototype,
  ObjectDeletionInterface.prototype,
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

// TODO depr
/**
 * List of all created graph instances.
 *
 * @type {MeasurementGraph[]}
 * @private
 */
MeasurementGraph._instances = [];

/**
 * [DEV] Used for assinging internal ids to instances.
 *
 * @type {number}
 * @private
 */
MeasurementGraph._cntInstances = 0;

/**
 * @typedef {number} GraphType
 */

/**
 * @typedef {Object.<string,GraphType>} GraphTypes
 */

/**
 * Possible graph type. Each graph type corresponds to some child class
 * of the MeasurementGraph. We need this enum to be able to identify to which
 * class the current graph belongs, since we cannot use references to child
 * class constructors (we would have to import them, but since the child
 * classes extend the MeasurementGraph, that would make a circular dependency,
 * which would break stuff). So in constructors of each child class, we pass
 * the correct graph type into the super constructor.
 *
 * @type {GraphTypes}
 */
MeasurementGraph.GraphTypes =
  {
    POINT_GRAPH: 0,
    DISTANCE_GRAPH: 1,
    ANGLE_GRAPH: 2,
    AREA_GRAPH: 3,
  };

const GraphTypes = MeasurementGraph.GraphTypes;


////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////


// TODO privatize variables
/**
 * Node (vertex) in a graph. Usually picked by the user from the point cloud,
 * but not necessarily.
 *
 * Node should generally belong to some MeasurementGraph (however, this isn't
 * known at the instantiation time). Furthermore, if the node is stored under
 * index idx in its parent graph, it's currently assumed that nodes at idx-1
 * and idx+1 are connected to this node with edges (if they exist).
 *
 * @mixes   {GlyphManager}
 * @mixes   {EventReceiver}
 */
class MeasurementNode extends GlyphManagerMixin(EventfulMixin()) implements EventfulEvents
{
  /**
   * Since a new node will be in 99% picked from the point cloud, the argument
   * is PointInformation object that is returned by picking routines.
   *
   * However, nothing can stop us from constructing "fake" PointInformation
   * objects, e.g. with points that doesn't exist in point cloud.
   *
   * @param {PointInformation}      pointInformation        container with information about the point which this node "represents"
   * @param {boolean}               displayCaption          flag indicating whether node caption shall be visible
   * @param {Material}              material                material used for the glyph that visualizes the node
   * @param {Picking}               picking                 reference to the picking instance
   * @param {Controller}               appControl              reference to the control instance
   * @param {MasterCamera}          masterCamera            reference to the master camera instance
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer    reference to the interface through which we can access UI
   * @param {ApplicationWindow}     applicationWindow       reference to the app window
   * @param {SettingsStore}         store
   */
  constructor ({pointInformation = {position: new Vector3()}, displayCaption = false,
                 material = SpriteGlyph.Options.GraphNodeOptions,
                 //material = GraphNodeGlyphKind.Options.ExpGraphNodeOptions, // [experimental graph glyph]
                 picking, appControl, uiInterfaceForViewer, applicationWindow,
                 masterCamera, store,
  })
  {
    super();

    ////////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////////

    /**
     * @type {Picking}
     */
    this.picking = picking;

    /**
     * @type {Controller}
     */
    this._appControl = appControl;

    /**
     * @type {MasterCamera}
     */
    this._masterCamera = masterCamera;

    // TODO maybe we dont need to store those two refs? we just need them in ctor?
    /**
     *
     * @type {UiInterfaceForViewer}
     * @private
     */
    this._uiInterfaceForViewer = uiInterfaceForViewer;

    /**
     * @type {ApplicationWindow}
     * @private
     */
    this._applicationWindow = applicationWindow;

    /**
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    ////////////////////////////////////////////////
    // GENERAL
    ////////////////////////////////////////////////

    /**
     * [DEV] Unique node id.
     *
     * @type {number}
     */
    this.id = MeasurementNode._cntInstances++;

    /**
     * [DEV] Internal name of the object. Useful for debugging.
     *
     * @type {string}
     * @private
     */
    this.___name = `MeasurementGraphNode (${this.id})`;

    /**
     * Container with information about the point which this node "represents".
     * Important for UI, since we can access all the info about the point
     * from the point cloud.
     *
     * @type {PointInformation}
     */
    this.pointInformation = pointInformation;

    // TODO watch out for correct position - maybe point cloud matrix must be applied
    // TODO also watch for name, I think we must name it .position so glyphs can stick to it
    /**
     * Position of the node. It's initialized to the position that is written
     * in the point cloud information container passed to the constructor.
     *
     * @type {Vector3}
     */
    this.position = new Vector3().copy (pointInformation.position);

    // TODO keep this or not?
    /**
     *
     * @type {boolean}
     * @private
     */
    this._shouldComputeAngle = true; // TODO set to false initially, now for debug true; update: no, will be true initially

    this._angleComputationType = MeasurementNode.AngleComputationTypes.FULL_ANGLE;
    //this._angleComputationType = MeasurementNode.AngleComputationTypes.POLYGON_INSIDE_ANGLES;

    ///////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////

    //EventReceiver.call (this, appControl);

    this.initEventfulMixin (appControl);

    ///////////////////////////////////////////////
    // GRAPH VARIABLES
    ///////////////////////////////////////////////

    // Variables important for the graph functionality.

    /**
     * Reference to the graph to which this node belongs.
     *
     * @type {MeasurementGraph}
     */
    this.parentGraph = null; // (will be set if the node is added to the graph)

    /**
     * Index where this node is stored in .measurementNodes in the .parentGraph
     *
     * @type {number}
     */
    this.indexInParentGraph = -1; // (will be set if the node is added to the graph)

    /**
     * Edge that goes into the previous node.
     *
     * Can be null (in case of the first node of a graph).
     *
     * @type {?MeasurementEdge}
     */
    this.edgeToPrevNode = null; // (will be set if the node is connected to other node in the graph)

    /**
     * Edge that goes into the next node.
     *
     * Can be null (in case of the last node of a graph that doesn't have first
     * and last node connected).
     *
     * @type {?MeasurementEdge}
     */
    this.edgeToNextNode = null; // (will be set if the node is connected to other node in the graph)

    /////////////////////////////////////////////////////////////
    // NODE PLANE AND TRANFORMATION MATRICES, VERTEX ORIENTATION
    /////////////////////////////////////////////////////////////

    /**
     * Normal vector of the plane where the current node and its neighbor (prev
     * and next) nodes lie. Its length is 0 if the nodes are coplanar or if
     * the plane hasn't yet been computed.
     *
     * @type {Vector3}
     */
    this.nodePlaneNormal = new Vector3();

    /**
     * Transformation (rotation) matrix from the plane where nodes lie to the
     * XY plane. We need this matrix to transform node coordinates to the
     * XY plane where a lot of computations happen.
     *
     * Inverse to the .xyPlaneToNodePlaneRotationMatrix
     *
     * @type {Matrix4}
     */
    this.nodePlaneToXyPlaneRotationMatrix = new Matrix4();

    /**
     * Transformation (rotation) matrix from the XY plane to the plane where
     * nodes lie. We need this matrix to transform node coordinates from the
     * XY plane (where a lot of computations happen) to the node plane.
     *
     * Inverse to the .nodePlaneToXyPlaneRotationMatrix
     *
     * @type {Matrix4}
     */
    this.xyPlaneToNodePlaneRotationMatrix = new Matrix4();

    /**
     * Node vertex orientation, i.e. vertex turn.
     *
     * @type {number}
     */
    this.orientation = VertexOrientation.UNKNOWN;

    /////////////////////////////////////////////////////////////
    // MISC
    /////////////////////////////////////////////////////////////

    /**
     * Position of the node when we have starting its dragging. If we abort
     * dragging, node will restore its position using this data.
     *
     * @type {Vector3}
     * @private
     */
    this._dragStartPosition = new Vector3 ();

    /**
     * Edge (vector) which slices the angle in two halves. Essentially, it
     * is vector addition of the first and second edge. Used for computing
     * position of the angle glyph caption.
     *
     * @type {Vector3}
     */
    this.bisectionVector = new Vector3 ();

    /////////////////////////////////////////////////////////////
    // GLYPHS
    /////////////////////////////////////////////////////////////

    ////////////////////////////////////////////////
    // GENERAL GLYPHS
    ////////////////////////////////////////////////

    this.initGlyphManagerMixin (
      {
        // temporary: caption of node will be its id
        // TODO maybe internal id within the graph would be better (parentGraph.indexInParentGraph) ?
        caption: "|node " + this.id + "|",

        displayCaption: displayCaption,
        // note: no sceneNodeForGlyphs specified, it will be set when the node is added to a graph
        captionGlyph: new TextGlyph (
          {
            ownerObject: this,
            placement: this,
            masterCamera: masterCamera,
            appControl: appControl,
            uiInterfaceForViewer: uiInterfaceForViewer,
            applicationWindow: applicationWindow,
            store: store,
            options: TextGlyph.Options.GraphNodeCaptionOptions,
            textOptions: TextGlyph.Options.GraphNodeCaptionFontOptions,
            caption: "-xx-",
          }),
        visualizationGlyph: new material.glyphType (
          {
            ownerObject: this,
            placement: this,
            masterCamera: masterCamera,
            appControl: appControl,
            applicationWindow: applicationWindow,
            store: store,
            uiInterfaceForViewer: uiInterfaceForViewer,
            options: material,
          })
      });

    // [experimental graph glyph]
    //this.visualizationGlyph2 = new material.glyphType (this, this, masterCamera, GraphNodeGlyphKind.Options.ExpGraphNodeOccludedOptions);
    //this.addGlyph (this.visualizationGlyph2);

    ////////////////////////////////////////////////
    // ANGLE GLYPHS
    ////////////////////////////////////////////////

    /////////////////////////////
    // ANGLE CAPTION
    /////////////////////////////

    /**
     * The value of the angle at the node (in radians).
     *
     * Make sure it's always in the range [0, 2PI]!!! We don't take the cyclic
     * nature of the angles into the account when checking/comparing.
     *
     * @type {number}
     */
    this.angleValue = 0;

    /**
     * The text glyph positioned near the node, displays value of the angle.
     *
     * @type {TextGlyph}
     */
    this.angleCaptionGlyph = new TextGlyph (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: appControl,
        uiInterfaceForViewer: uiInterfaceForViewer,
        applicationWindow: applicationWindow,
        store: store,
        options: TextGlyph.Options.AngleMeasurementCaptionOptions,
        textOptions: TextGlyph.Options.AngleMeasurementCaptionFontOptions,
        caption: "---",
      });

    this.addGlyph (this.angleCaptionGlyph);

    /**
     * Position of the angle caption.
     *
     * @type {Vector3}
     */
    this.angleCaptionPosition = new Vector3 ();

    /////////////////////////////
    // ANGLE VISUALIZATION GLYPH
    /////////////////////////////

    /**
     * Arc mesh used for visualizing extent of the node angle.
     *
     * @type {CircleBufferGeometry}
     */
    this.angleVisualizationArcMesh = null;
  }

  ///////////////////////////////

  getStickedPositionForGlyph (glyph)
  {
    // TODO optimize (store the new vector as tmp private variable)
    // displace it a little so it won't clash with other captions which are
    // near the node's position
    return new Vector3 (0.03, 0.05, 0.03).add(this.position);
  }

  ///////////////////

  /**
   * Retrieves edge opposite to the node. Applies only for triangular graphs,
   * i.e. graphs with 3 vertices.
   *
   * @returns {MeasurementEdge}
   */
  getOppositeEdge()
  {
    // opposite edge can be retrieved only for triangular graphs
    if (this.parentGraph.getNodesCount() === 3)
    {
      const oppositeEdge = this.getNextNode().edgeToNextNode;

      if (oppositeEdge)
      {
        return oppositeEdge;
      }
      else
      {
        // console.warn(`The opposite edge exists, but it hasn't yet been created
        // internally. This is due to implementation of the method that adds
        // new nodes to the graph and creates edges to its neighbors.
        // This shouldn't be a problem, since when edges will be created,
        // update methods for node will fire again and this method will be
        // invoked again.`);

        return null;
      }
    }
    else
    {
      return null;
    }
  }

  ///////////////////

  /**
   * TRUE if the node is stored as first in its graph.
   *
   * @returns {boolean}
   */
  isFirstNode()
  {
    if (!this.parentGraph)
    {
      throw new Error("This node doesn't belong to any graph.");
    }

    return this.parentGraph.isNodeFirst (this.indexInParentGraph);
  }

  /**
   * TRUE if the node is stored as last in its graph.
   *
   * @returns {boolean}
   */
  isLastNode()
  {
    if (!this.parentGraph)
    {
      throw new Error(`This node (id = ${this.id}) doesn't belong to any graph.`);
    }

    return this.parentGraph.isNodeLast (this.indexInParentGraph);
  }

  /**
   * TRUE if the node is "inner" node in its graph, i.e. it's neither first, nor
   * last.
   *
   * @returns {boolean}
   */
  isInsideNode()
  {
    if (!this.parentGraph)
    {
      throw new Error("This node doesn't belong to any graph.");
    }

    return this.parentGraph.isNodeInside (this.indexInParentGraph);
  }

  // probably equivalent to .isInsideNode()

  /**
   * TRUE if there are bot edges (prev and next) going from the node.
   *
   * @returns {boolean}
   */
  hasPrevAndNextEdges()
  {
    return Boolean (this.edgeToPrevNode && this.edgeToNextNode);
  }

  ///////////////////

  /**
   * Retrieves node that is stored before this node in the parent graph.
   * The previous node is connected to this node with an edge.
   *
   * @returns {MeasurementNode}
   */
  getPrevNode()
  {
    if (!this.parentGraph)
    {
      throw new Error("Cannot get previous node. This node doesn't belong to any graph.");
    }

    // note: we could have used this.edgeToPrevNode.startNode to retrieve the
    // node, but we don't do that, because the edge may not exist yet at this
    // time (can happen during the addition of the node to the graph)

    // note 2: Notice we add node count to the equation before we perform modulo.
    // That's a classic "trick" which ensures that the modulo will work even
    // if the equation 'this.indexInParentGraph - 1' evaluates to -1.
    // Without it, we would get result of -1 for the -1.
    // With the trick, we get the last index, e.g. 2 if the node count is 3.
    return this.parentGraph.getNodeByIndex ((this.indexInParentGraph - 1 + this.parentGraph.getNodesCount()) % this.parentGraph.getNodesCount());
  }

  /**
   * Retrieves node that is stored after this node in the parent graph.
   * The next node is connected to this node with an edge.
   *
   * @returns {MeasurementNode}
   */
  getNextNode()
  {
    if (!this.parentGraph)
    {
      throw new Error("Cannot get previous node. This node doesn't belong to any graph.");
    }

    return this.parentGraph.getNodeByIndex ((this.indexInParentGraph + 1) % this.parentGraph.getNodesCount());
  }

  ///////////////////

  /**
   * Updates that should be done when either previous or next edge of the node
   * has been updated.
   */
  onConnectedEdgeUpdate()
  {
    this._computeNodeCharacteristics();

    this.updateNodeAngle();
  }

  /**
   * Computes various characteristic of the node, e.g. orientation, plane
   * where the node belongs etc.
   *
   * @private
   */
  _computeNodeCharacteristics()
  {
    this._computeNodeVertexOrientationAndPlanes();
  }

  /**
   * Computes vertex orientation of the node, plane where the node and its
   * previous and next node lies, transformation matrix from that node plane
   * to the XY plane etc.
   *
   * @private
   */
  _computeNodeVertexOrientationAndPlanes()
  {
    if (this.parentGraph.getNodesCount() >= 3)
    {
      //////////////////////////////////////////////////////////////////
      // PLANE NORMAL, TRANSFORMATION MATRICES, NODE VERTEX ORIENTATION
      //////////////////////////////////////////////////////////////////

      // TODO we need orientation with respect to the view plane, not xy plane
      // TODO --> retain computations, but plug something like nodePlaneToCamPlaneRotationMatrix instead of nodePlaneToXyPlaneRotationMatrix to GeometricUtils.computeOrientation2

      const prevNodePosition = this.getPrevNode().position;
      const nodePosition = this.position;
      const nextNodePosition = this.getNextNode().position;

      this.nodePlaneNormal = computePlaneNormalFromCoplanarPoints (
        prevNodePosition, nodePosition, nextNodePosition, this.nodePlaneNormal
      );

      // if the plane normal length (or its squared length) is not 0, the
      // points are not collinear
      if (this.nodePlaneNormal.lengthSq() !== 0)
      {

        // app.masterCamera._cameraThree.getWorldDirection(new THREE.Vector3()).cross(new THREE.Vector3(0,1,0))

        this.nodePlaneToXyPlaneRotationMatrix = computePlaneToPlaneRotationMatrix (
          this.nodePlaneNormal, new Vector3 (0,0,1), this.nodePlaneToXyPlaneRotationMatrix
        );

        // this.nodePlaneToXyPlaneRotationMatrix = GeometricUtils.computePlaneToPlaneRotationMatrix (
        //   this.nodePlaneNormal, app.masterCamera._cameraThree.getWorldDirection(new Vector3()).cross(new Vector3(0,-1,0)), this.nodePlaneToXyPlaneRotationMatrix
        // );

        this.xyPlaneToNodePlaneRotationMatrix = this.xyPlaneToNodePlaneRotationMatrix.getInverse (this.nodePlaneToXyPlaneRotationMatrix);

        // TODO update: HEY! It seems that implementation is OK. It always computes angle 0-1-2! It just looks weird because the points are in 3D. But whenever you inspect closely, its ok!
        // TODO revise, not entirely true. By keeping computed orientation, we always measure e.g. angle 0-1-2, which may be more desirable than inner angle (inner angle will be always < 180)
        // We don't compute actual node orientation. We were doing it when we
        // were trying to implement node angles for graphs with more than 3
        // nodes, but since we decided not to pursue it anymore, it's not
        // desirable. We assign a fixed orientation instead, regardless of
        // the actual orientation; this way, we always measure "the same" angle,
        // in our case, the inner angle that is given by two edges of the angle
        // graph. If we kept the computation of the actual orientation, our
        // measured angle would be "flipping" at times from inner angle to outer
        // angle, which is certainly not what we want.

         this.orientation = computeOrientation2 (prevNodePosition, nodePosition, nextNodePosition,
           this.nodePlaneToXyPlaneRotationMatrix);

         //DebugText.print("ori: " + this.orientation, "orien");

        // (we always want to measure inner angle)
        //this.orientation = GeometricUtils.Enums.VertexOrientation.CCW_TURN;
      }
      // points are collinear
      else
      {
        this.nodePlaneToXyPlaneRotationMatrix = this.nodePlaneToXyPlaneRotationMatrix.identity();
        this.xyPlaneToNodePlaneRotationMatrix = this.xyPlaneToNodePlaneRotationMatrix.identity();

        this.orientation = VertexOrientation.COLLINEAR;
      }
    }
    // not enough points in the graph,
    // cannot compute neither planes, nor orientation
    else
    {
      this.nodePlaneToXyPlaneRotationMatrix = this.nodePlaneToXyPlaneRotationMatrix.identity();
      this.xyPlaneToNodePlaneRotationMatrix = this.xyPlaneToNodePlaneRotationMatrix.identity();

      this.orientation = VertexOrientation.UNKNOWN;
    }
  }

  ///////////////////

  // should we make method like when deleting, something like createNextEdgeToNode?
  /**
   * Creates an edge from this node to the given node.
   *
   * @param {MeasurementNode} connectedNode    the node which will become connected with an edge to the current node
   */
  createEdgeToNode (connectedNode)
  {
    // The implementation assumes graph that is a tree, with maximum node
    // degree = 2, and nodes are connected in order of their indices, i.e.
    // 0-1-2-3-4, 0-1-2. First and last node can be connected as well, so
    // also trees like 0-1-2-0 are possible.

    if (this.indexInParentGraph === connectedNode.indexInParentGraph)
    {
      throw new Error (`Connecting node with edge to itself is forbidden (node ${this.id}).`);
      //return;
    }

    if (this.indexInParentGraph > connectedNode.indexInParentGraph)
    {
      if (this.isLastNode() && connectedNode.isFirstNode())
      {
        // ok
      }
      else
      {
        // TODO we don't have to throw error? maybe we can terminate and call connectedNode.createEdgeToNode (this) instead?
        throw new Error(`Error while creating edge between nodes ${this.id} and ${connectedNode.indexInParentGraph}: 
        The first node should have smaller index than second node.`);
      }
    }

    console.log(`%c creating edge from node ${this.id} to connected node ${connectedNode.id}`, "color: yellow");

    // 0 -> 1, 2 -> 3, 8 (last) -> 0 (first) etc.

    // the edge to connectedNode will be stored in .edgeToNextNode

    if (this.edgeToNextNode)
    {
      console.error(`The nodes ${this.id} and ${connectedNode.id} cannot have been connected with an edge. The node ${this.id} already is connected to the node ${this.edgeToNextNode.endNode.id}`);
      return;
    }

    // the edge connecting the nodes hasn't yet been created, create it
    const edge = new MeasurementEdge (
      {
        startNode: this,
        endNode: connectedNode,
        masterCamera: this._masterCamera,
        appControl: this._appControl,
        applicationWindow: this._applicationWindow,
        uiInterfaceForViewer: this._uiInterfaceForViewer,
        store: this._store,
      });

    // TODO move to edge ctor?
    edge.addEdgeToGraph ();

    this.edgeToNextNode = edge;
    connectedNode.edgeToPrevNode = edge;

    console.log("updating the edge");
    edge.updateEdge();

    console.log(`%c     created edge from node ${this.id} to node ${connectedNode.id}`, "color: lime");
  }

  deleteNextEdgeToNode (connectedNode)
  {
    if (!this.edgeToNextNode || (this.edgeToNextNode.endNode !== connectedNode))
    {
      console.error (`Tried to delete (next) edge 
      from ${this.id} to ${connectedNode.id}, but the edge either doesn't 
      exist at all or it exists, but it doesn't lead to ${connectedNode.id}.`);

      return;
    }

    this._deleteEdgeToNode (connectedNode, false);
  }

  deletePrevEdgeToNode (connectedNode)
  {
    if (!this.edgeToPrevNode || (this.edgeToPrevNode.startNode !== connectedNode))
    {
      console.error (`Tried to delete (previous) edge 
      from ${this.id} to ${connectedNode.id}, but the edge either doesn't 
      exist at all or it exists, but it doesn't lead to ${connectedNode.id}.`);

      return;
    }

    this._deleteEdgeToNode (connectedNode, true);
  }

  /**
   * Deletes the edge between this node and the given node.
   *
   * @param {MeasurementNode}  connectedNode  the edge between the current node and this node will be deleted
   */
  deleteEdgeToNode (connectedNode)
  {
    // find out whether the edge that should be deleted is prev or next
    console.log (connectedNode);

    const isPrevEdge = (this.edgeToPrevNode) && (this.edgeToPrevNode.startNode === connectedNode);
    const isLastEdge = (this.edgeToNextNode) && (this.edgeToNextNode.endNode === connectedNode);

    // it's the prev edge
    if (isPrevEdge)
    {
      this.deletePrevEdgeToNode (connectedNode);
    }
    // it's the next edge
    else if (isLastEdge)
    {
      this.deleteNextEdgeToNode (connectedNode);
    }
    else
    {
      console.error (`The edge between nodes ${this} and ${connectedNode} couldn't have been deleted. The nodes appear not to be connected... ?`);
    }
  }

  // TODO doc isPrevEdge
  /**
   * Deletes the edge between this node and the given node.
   *
   * @param {MeasurementNode}  connectedNode  the edge between the current node and this node will be deleted
   * @param {boolean}                           isPrevEdge
   */
  _deleteEdgeToNode (connectedNode, isPrevEdge)
  {
    // find out whether the edge that should be deleted is prev or next
    console.log(connectedNode);

    let deletedEdge;

    // it's the prev edge if we were given exact info,
    // or we detect it dynamically
    if (isPrevEdge)
    {
      console.log ("its prev edge");

      // delete reference to this edge from the connected node
      connectedNode.edgeToNextNode = null;

      deletedEdge = this.edgeToPrevNode;

      // delete reference to this edge from this node
      this.edgeToPrevNode = null;
    }
    // it's the next edge
    else
    {
      console.log("its next edge");

      // delete reference to this edge from the connected node
      connectedNode.edgeToPrevNode = null;

      deletedEdge = this.edgeToNextNode;

      // delete reference to this edge from this node
      this.edgeToNextNode = null;
    }

    deletedEdge.removeEdgeFromGraph();
  }

  ///////////////////

  // note: these methods just "connects" the node with the graph, for the actual
  // creation (inserting), use graph.addMeasurementNode() and .removeMeasurementNode()

  /**
   * Assigns parent graph to the given graph and index under which it's stored.
   * It also assigns scene node for this node (so we can render
   * node glyphs and visualization meshes). Note that this method does NOT adds
   * the node to the graph - that happens elsewhere.
   *
   * @param {MeasurementGraph}  parentGraph         graph that will be assigned to this node
   * @param {number}            indexInParentGraph  under which index is the node stored in the parent graph
   */
  addNodeToGraph (parentGraph, indexInParentGraph)
  {
    this.parentGraph = parentGraph;
    this.indexInParentGraph = indexInParentGraph;

    this.setSceneNodeForGlyphs (this.parentGraph.getGraphScene());

    // allow angle computations if we're adding the node to Angle graph
    //if (this.parentGraph instanceof AngleMeasurementGraph)
    if (this.parentGraph._isAngleGraph)
    {
      this._shouldComputeAngle = true;
    }

    //this.parentGraph.getGraphScene().add (this.glyphMeshes);

    //this.show();
  }

  /**
   * Removes the assignment of the parent graph from this node.
   * Inverse method to the .removeNodeFromGraph()
   */
  removeNodeFromGraph()
  {
    this.parentGraph = null;
    this.indexInParentGraph = -1;

    //this.parentGraph.getGraphScene().remove (this.glyphMeshes);
    this.setSceneNodeForGlyphs (null);

    this.hide();
  }

  //////////////////

  /**
   * This is regular callback which is present also in a lot of another objects.
   * It is called each frame and performs computations related to the node if
   * necessary.
   */
  update (force = false)
  {
    if (!force && !this.canReceiveEvents)
    {
      return;
    }

    this.glyphs.forEach (glyph => glyph.update(force));
  }

  /**
   * Set new position for the node and updates all connected edges to reflect
   * this change.
   *
   * @param {!Vector3} newPosition   new position of the node
   */
  updatePosition (newPosition)
  {
    // null position was given
    if (!newPosition)
    {
      return;
    }

    this.position.copy (newPosition);
    //this.glyph.updatePosition (newPosition);
    // TODO maybe we dont even have to call this, glyph sticks to node, no?
    this.visualizationGlyph.updatePosition (newPosition); // maybe we dont have to pass the argument?

    // [experimental graph glyph]
    //this.visualizationGlyph2.updatePosition (newPosition);

    this.updateNode();
  }

  /**
   * Updates the node (its stats, glyphs, ...).
   */
  updateNode()
  {
    this._computeNodeCharacteristics();

    // update position of the caption
    this.captionGlyph.updatePosition ();

    this._updateAllConnectedEdges ();

    //this.updateNodeAngle();

    // TODO again the update problem... shall we call the method or just set the flag?
    this.parentGraph.updateGraph ();

    //this._updateAssociatedAngles();
  }

  /**
   * Updates all edges that are connected to this node. With the current
   * implementation, it's edge to the previous node and edge to the next node
   * (if they exist, of course).
   *
   * @private
   */
  _updateAllConnectedEdges ()
  {
    if (this.edgeToPrevNode)
    {
      this.edgeToPrevNode.updateEdge();
    }

    if (this.edgeToNextNode)
    {
      this.edgeToNextNode.updateEdge();
    }
  }

  //////////////////////////////////////////////////////////////////////////////

  // TODO old API, keeping it for now for graph insertion and stuff
  /**
   * Call this method to remove a node from the graph.
   *
   * Equivalent to MeasurementGraph.removeMeasurementNode()
   */
  removeNode ()
  {
    if (!this.parentGraph)
    {
      console.error("The graph node doesn't belong to any graph. Cannot remove.");
      return;
    }

    this.parentGraph.removeMeasurementNode (this);
  }

  // TODO old API, and it does nothing... prob deprecate
  removeNodeTemporary ()
  {
    //this.hide();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  raycast (raycaster, intersects)
  {
    this.raycastGlyphs (raycaster, intersects);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // We delegate all events that happen to the graph that owns the node.
  // Be aware that events may not be present on the graph prototype, but they
  // may be mixed in (so maybe you won't see them in the IDE, but they're here).

  onMouseOver (event: EventInfo)
  {
    console.log("node mouse over");

    this.fireEvent (this.parentGraph, EventTypes.onMouseOver, event, this);

    //this.parentGraph.onMouseOver (event, this);

    // if (!this.parentGraph.allowMouseOverAndOut)
    // {
    //   return;
    // }
    //
    // this.visualizationGlyph.onMouseOver ();
  }

  onMouseOut (event: EventInfo)
  {
    this.fireEvent (this.parentGraph, EventTypes.onMouseOut, event, this);
    //this.parentGraph.onMouseOut (event, this);

    // if (!this.parentGraph.allowMouseOverAndOut)
    // {
    //   return;
    // }
    //
    // this.visualizationGlyph.onMouseOut ();
  }

  onMouseDragStart (event: EventInfo)
  {
    console.log("node on drag start");

    this.fireEvent (this.parentGraph, EventTypes.onMouseDragStart, event, this);

    //this.parentGraph.onMouseDragStart (event, this);

    // if (!this.parentGraph.allowDragging)
    // {
    //   return;
    // }
    //
    // this._dragStartPosition.copy (this.position);
  }


  onMouseDrag (event: EventInfo)
  {
    console.log("node on drag");

    this.fireEvent (this.parentGraph, EventTypes.onMouseDrag, event, this);
    //this.parentGraph.onMouseDrag (event, this);

    // if (!this.parentGraph.allowDragging)
    // {
    //   return;
    // }
    //
    // const pointCloudIntersection = this.picking.pickPointUnderCoordinates (this.appControl.mouse.getPointPickingCoordinates());
    //
    // // no intersection in pointcloud (e.g. mouse is not over the pointcloud at all)
    // if (!pointCloudIntersection)
    // {
    //   return false;
    // }
    //
    // //this.updatePosition (picking.pickPointUnderCoordinates());
    // this.updatePosition (pointCloudIntersection.position);
  }

  onMouseDragAbort (event: EventInfo)
  {
    this.fireEvent (this.parentGraph, EventTypes.onMouseDragAbort, event, this);
    //this.parentGraph.onMouseDragAbort (event, this);

    // if (!this.parentGraph.allowDragging)
    // {
    //   return;
    // }
    //
    // // restore position of the node at the beginning of dragging
    // this.updatePosition (this._dragStartPosition);
  }

  onMouseRightClick (event: EventInfo)
  {
    // TODO watch out
    //this.parentGraph.onMouseDragAbort (event, this);

    this.fireEvent (this.parentGraph, EventTypes.onMouseRightClick, event, this);
    //this.parentGraph.onMouseRightClick (event, this);

    // if (this.appControl.mouse.dragging)
    // {
    //   this.onMouseDragAbort ();
    // }
  }


  //////////////////////////////////////////////////////////////////////////////
  // ANGLE UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns TRUE if it's possible to compute angle at the node.
   *
   * @returns {boolean}
   * @private
   */
  _doesNodeHaveAngle()
  {
    // The following 2 conditions must be met:
    // 1) Node must have previous and next edges - we compute angle from their
    //    vectors.
    // 2) Node mustn't have collinear orientation.

    // It's not sufficient to check just one of these conditions, both must be
    // checked!

    return (
      this.hasPrevAndNextEdges() &&
      (this.orientation === VertexOrientation.CCW_TURN || this.orientation === VertexOrientation.CW_TURN)
      );
  }

  /**
   * Updates the angle (recomputes it, updates associated glyphs positions etc.)
   */
  updateNodeAngle ()
  {
    if (!this._shouldComputeAngle)
    {
      return;
    }

    if (this._doesNodeHaveAngle())
    {
      this.showAngleGlyphs();
    }
    else
    {
      //console.log(`%c Node ${this.id} does not have prev and/or next edge. Wont compute angle.`, "color: red");

      this.hideAngleGlyphs();

      return;
    }

    //console.log(`%c --- Computing angle for node ${this.id} ---`, "color: lime");

    //if (this._doesNodeHaveAngle())
    {
      this._computeNodeAngleValue ();
    }


    this._updateNodeAngleGlyphs ();


    // TODO just debug
    //this.visualizationGlyph.updatePosition (this.angleCaptionPosition);
  }

  /**
   * Computes value of the angle at the node.
   *
   * @private
   */
  _computeNodeAngleValue ()
  {
    //////////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////////

    if (!this._doesNodeHaveAngle())
    {
      return;
    }

    //////////////////////////////////////

    // for the correct angle computation, we need to have edge vectors to
    // have origin in the current node

    // the vector of the edge going to the next node satisfies this
    // (because the current node is actually also start node of the edge),
    // but the vector of the edge that goes to the previous node doesn't
    // (because the current node is actually the end node of the edge), so
    // that's why we need to flip it
    const firstEdgeVectorOutFromNode = this.edgeToPrevNode.getDirectionVector();
    const secondEdgeVectorOutFromNode = this.edgeToNextNode.getOppositeDirectionVector();

    this.angleValue = firstEdgeVectorOutFromNode.angleTo (secondEdgeVectorOutFromNode);
    //console.log("comptued angle value as: ", this.angleValue);

    switch (this._angleComputationType)
    {
      case MeasurementNode.AngleComputationTypes.POLYGON_INSIDE_ANGLES:
      {
        // nothing
      }
        break;

      case MeasurementNode.AngleComputationTypes.FULL_ANGLE:
      {
        if (this.orientation === VertexOrientation.CW_TURN)
        {
          this.angleValue = 2 * Math.PI - this.angleValue;
        }

      }
      break;

      default:
      {
        throw new Error("Unknown angle computation type. Cannot compute angle value.");
      }
    }
  }


  /**
   * Updates glyphs associated with the node angle (circle arc and angle caption
   * position).
   *
   * @private
   */
  _updateNodeAngleGlyphs ()
  {
    /////////////////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////////////////

    if (!this._doesNodeHaveAngle())
    {
      return;
    }

    /////////////////////////////////////////////////////////////
    // CIRCLE ARC GLYPH UPDATE
    /////////////////////////////////////////////////////////////

    // The circular arc with the center at the node of the arc length that
    // is equal to the angle. Visualizes extent of the angle.

    // TODO rewrite comments a little, mainly the part about "z" plane - it's XY plane, not Z
    // TODO refactor
    // TODO then implement graph insertion stuff

    // init glyph
    const arcThetaStart = 0;
    const arcThetaLength = this.angleValue;

    // TODO later delete, but bisection uses that
    const smallerSide = Math.min (this.edgeToPrevNode.length, this.edgeToNextNode.length);
    //console.log("smaller side: ", smallerSide);

    let distanceToOppositeEdge = Number.MAX_VALUE;
    const oppositeEdge = this.getOppositeEdge(); // TODO debug
    //const oppositeEdge = null;
    if (oppositeEdge)
    {
      distanceToOppositeEdge = pointToLineDistance (this.position, oppositeEdge.getDirectionVector());
    }

    const arcRadius = Math.min (1, smallerSide * 0.5, distanceToOppositeEdge * 0.5);

    //console.log(`%c arcRadius: ${arcRadius}`, "color: yellow");

    //console.log("distanceToOppositeEdge: ", distanceToOppositeEdge);


    var geometry = new CircleBufferGeometry (arcRadius, 32, arcThetaStart, arcThetaLength);
    var material = new MeshBasicMaterial( {
      color: this.parentGraph.id === 0 ? 0xffff00 : 0xff00ff,
      side: DoubleSide,
      transparent: true,
      opacity: 0.5,

      // draw over everything
      depthTest: false,
    } );

    geometry.aaa_dbg_angleInfo =
      {
        angle: this.angleValue,
        arcRadius,
        arcThetaStart,
        arcThetaLength,
      };

    this.removeGlyph (this.angleVisualizationArcMesh);
    this.angleVisualizationArcMesh = new Mesh (geometry, material);
    this.addGlyph (this.angleVisualizationArcMesh);

    // don't display arc mesh if parent graph isn't an angle graph
    // (for some reason, methods managing showing and hiding of angle glyphs
    // won't solve this)
    if (this.parentGraph.graphType !== GraphTypes.ANGLE_GRAPH)
    {
      this.angleVisualizationArcMesh.visible = false;
    }


    ////////////////////////////////////////
    // VERTICES ORIENTATION (CCW, CW)
    ////////////////////////////////////////

    // const prevNodePosition = this.getPrevNode().position;
    // const nodePosition = this.position;
    // const nextNodePosition = this.getNextNode().position;

    // TODO not yet
    //const orientation = GeometricUtils.computeOrientation (prevNodePosition, nodePosition, nextNodePosition);

    ////////////////////////////////////////
    // ARC ROTATION (IN PLANE)
    ////////////////////////////////////////

    // We need to correctly rotate the arc so its sides touch edges.

    // the angle graph has 3 vertices - it's a triangle, and triangle always
    // defines a plane; we compute this plane and retrieve its normal
    /*const graphPlaneNormal = GeometricUtils.computePlaneNormalFromCoplanarPoints (
      prevNodePosition, nodePosition, nextNodePosition
    );*/
    //const graphPlaneNormal = this.nodePlaneNormal;

    // To correctly place and rotate the arc glyph, we'll need to compute
    // various stuff. As often is the case in computer graphics, computations
    // happen in some plane where it's easy or convenient to compute, and then
    // the results are transformed from this plane to the actual plane where
    // they're "needed".
    // The plane convenient for the following computations is the XY plane,
    // i.e. the ground plane.

    /*const arcToGraphPlaneRotationMatrix = GeometricUtils.computePlaneToPlaneRotationMatrix (
      new THREE.Vector3 (0,0,1), graphPlaneNormal
    );*/
    //const arcToGraphPlaneRotationMatrix = this.xyPlaneToNodePlaneRotationMatrix;

    ////////////////////////////////////////

    /*
    const orientation = GeometricUtils.computeOrientation (prevNodePosition, nodePosition, nextNodePosition,
      new THREE.Matrix4().getInverse(arcToGraphPlaneRotationMatrix));
      */

    //const orientation = this.orientation;

    //console.log("orientation: ", this.orientation);

    //console.log(" ");
    //console.log(`prevNodePosition: ${prevNodePosition}`);
    //console.log(`nodePosition: ${nodePosition}`);
    //console.log(`nextNodePosition: ${nextNodePosition}`);
    //console.log(" ");

    let edgeVectorToComputeArcRotation;

    switch (this.orientation)
    {
      case VertexOrientation.CCW_TURN:
      {
        edgeVectorToComputeArcRotation = this.edgeToNextNode.getNormalizedDirectionVector();
      }
      break;

      case VertexOrientation.CW_TURN:
      {
        // we retrieve opposite direction vector because we want a vector going
        // from node to previous node (the standard direction vector of previous
        // edge goes from the previous node to the current node)
        edgeVectorToComputeArcRotation = this.edgeToPrevNode.getNormalizedOppositeDirectionVector();
      }
        break;

      case VertexOrientation.COLLINEAR:
      {
        // TODO print some warning?

        console.warn("collinear points", this.orientation);

        // terminate
        return;
      }
        break;

      default:
      {
        throw new Error("Unknown vertex orientation type.");
      }
      break;
    }

    ////////////////////////////////////////


    // debug
    //this.angleBetweenGraphAndXyPlane = angleBetweenGraphAndXyPlane;
    //this.graphPlaneNormal = graphPlaneNormal;
    //this.arcToGraphPlaneRotationAxis = arcToGraphPlaneRotationAxis;
    //this.arcToGraphPlaneRotationMatrix = this.xyPlaneToNodePlaneRotationMatrix.clone();

    // if the edge is parallel to X axis, then it's not necessary to rotate
    // the arc, since arc always "starts" at the X axis
    // (i.e. it starts from 3 `o clock, from horizontal line)
    // however, that is usually not the case and we have to compute angle
    // between the edge and the horizontal line... which is exactly the type
    // of job for our great friend atan2! The best thing about atan2 is that
    // it produces signed angles (unlike cos). That means, in practice, that
    // we just compute it and we're done.

    // additionally, we need to keep in mind that atan2 works only for vectors
    // that lie in XY plane, so we need to ROTATE the edge vector
    // to the XY plane. We'll use the inverse of the matrix that is used to
    // transform arc to graph plane (since now need to go opposite direction,
    // i.e. from graph to original arc plane, which is the XY)

    /*
    const edgeVectorToComputeArcRotationAfterRotationToZ = edgeVectorToComputeArcRotation.clone();
    edgeVectorToComputeArcRotationAfterRotationToZ.applyMatrix4 (
      new THREE.Matrix4().getInverse(this.arcToGraphPlaneRotationMatrix)
    );*/
    const edgeVectorToComputeArcRotationAfterRotationToZ = edgeVectorToComputeArcRotation.clone();
    edgeVectorToComputeArcRotationAfterRotationToZ.applyMatrix4 (
      this.nodePlaneToXyPlaneRotationMatrix
    );

    // now we can compute the atan2
    let arcRotationInZ = Math.atan2 (edgeVectorToComputeArcRotationAfterRotationToZ.y, edgeVectorToComputeArcRotationAfterRotationToZ.x);

    //console.log("node ", this.id, "| atan2: ", arcRotationInZ, "|  orientation: ", this.orientation);

    // we have to modify the arc rotation further... I don't exactly know why,
    // I just saw that rotation was a little off and experimented a little and
    // this is what I came up with
    if (this.orientation === VertexOrientation.CCW_TURN)
    {
      //arcRotationInZ = -arcRotationInZ;

      // switch (this._angleComputationType)
      // {
      //   case MeasurementNode.AngleComputationTypes.POLYGON_INSIDE_ANGLES:
      //   {
      //     //arcRotationInZ = -arcRotationInZ;
      //   }
      //     break;
      //
      //   case MeasurementNode.AngleComputationTypes.FULL_ANGLE:
      //   {
      //     //arcRotationInZ -= this.angleValue;
      //   }
      //     break;
      //
      //   default:
      //   {
      //     throw new Error("Unknown angle computation type");
      //   }
      //     break;
      // }

    }
    // CW turn
    else
    {
      //console.log("%c orientation is < 0", this.orientation);

      switch (this._angleComputationType)
      {
        case MeasurementNode.AngleComputationTypes.POLYGON_INSIDE_ANGLES:
        {
          arcRotationInZ -= this.angleValue;
        }
        break;

        case MeasurementNode.AngleComputationTypes.FULL_ANGLE:
        {
          // while makeRotationZ (+)
          //arcRotationInZ -= this.angleValue;

          // nothing
        }
        break;

        default:
        {
          throw new Error("Unknown angle computation type");
        }
        break;
      }
    }

    // debug
    this.arcRotationInZ = arcRotationInZ;

    // create rotation matrix from the (modified) atan angle
    const arcRotationInZMatrix = new Matrix4().makeRotationZ (arcRotationInZ);

    /////////////
    // Set correct position and orientation for mesh
    /////////////

    // place the arc center to the node
    this.angleVisualizationArcMesh.position.copy (this.position);

    // note: it's important to perform the rotations using matrices and not
    // by e.g. just setting rotation.z = something

    // rotate the arc so its in the same plane as the graph
    this.angleVisualizationArcMesh.matrix.multiply (this.xyPlaneToNodePlaneRotationMatrix);

    // rotate the arc so it's touching edges
    this.angleVisualizationArcMesh.matrix.multiply (arcRotationInZMatrix);

    // important!
    this.angleVisualizationArcMesh.rotation.setFromRotationMatrix (this.angleVisualizationArcMesh.matrix);

    // debug
    // if (this.id === 0)
    // {
    //   this.removeGlyph (this.helper);
    //   this.helper = new THREE.PlaneHelper( new THREE.Plane( new THREE.Vector3(0, 0, 1 )), 15, 0x0000ff );
    //   this.addGlyph( this.helper );
    //
    //   console.log(this.helper);
    // }

    /////////////////////////////////////////////////////////////
    // ANGLE CAPTION POSITION COMPUTATION
    /////////////////////////////////////////////////////////////

    ///////////////////////////////////////
    // BISECTION VECTOR
    ///////////////////////////////////////

    // TODO refactor a little, we compute everything using bisection vector, but we should
    // probably stop modifying bisection vector after its normalization since then
    // if we modify it, it's no longer a bisection vector... so create other variable

    // The angle caption will lie on the bisection vector of the angle's edges

    this.bisectionVector.addVectors (
      this.edgeToPrevNode.getNormalizedOppositeDirectionVector(),
      this.edgeToNextNode.getNormalizedDirectionVector()
    );

    // important! even though we have summed normal vectors, the result vector
    // may not be normalized
    this.bisectionVector.normalize();

    ///////////////////////////////////////
    // OFFSET ALONG BISECTION VECTOR
    ///////////////////////////////////////

    // the caption will be placed some distance (offset) along
    // the bisection vector; how it's computed depends on
    // the angle size, whether it's reflex angle (180° to 360°) or
    // non-reflex angle (0° to 180°)
    let bisectionOffset;

    // (we include a tiny offset of 0.0001 on endpoints to combat possible
    // numeric inaccuracies, just to be sure we don't end up in the error
    // branch)
    if ((this.angleValue >= 0 - 0.0001) && (this.angleValue <= Math.PI))
    {
      // it should be 1 unit away, but in case the vector is really small
      // (in which case, the whole graph is small), we'll use 30% of the
      // smaller edge side

      // caption should be at least 30% of the smaller edge length away;
      // and at all times, it will be at least 1 unit away
      bisectionOffset = Math.min (smallerSide * 0.3, 1);

      // in case of very small angles (like 0° - 20°), the caption should be
      // closer to the node because if we place it "normally", it would look
      // as if it's too far away
      // (the 4.5 is just a made-up coefficient which makes it work good, and
      // the Math.min with 1 ensures that we won't make the bisection vector
      // bigger, which would happen in case of bigger angles, but we don't
      // want that, we just want to correct position in case of small angles)
      bisectionOffset *= Math.min (this.angleValue * 4.5, 1);

      //console.log("bisection offset ml: ", this.angleValue * 4.5);
      //console.log(`%c bisectionOffset: ${bisectionOffset}`, "color: yellow");
    }
    else if ((this.angleValue > Math.PI) && (this.angleValue <= 2*Math.PI + 0.0001))
    {
      // in case of angles between 180° and 360°, the offset computation is easy;
      // we want to have it "outside" of the triangle that is formed by the
      // node and its edges. And since it will be outside, there's no risk of
      // occlusion by edges and stuff, so we can place it just a little away
      // by a constant
      bisectionOffset = -0.5;
    }
    else
    {
      console.error("Angle value: ", this.angleValue);
      throw new Error("Forbidden angle value. The angle must be between [0,2PI].");
    }

    ///////////////////////////////////////
    // PLACE CAPTION AND UPDATE
    ///////////////////////////////////////

    // place the caption along the bisection vector
    //this.bisectionVector.multiplyScalar(bisectionOffset).add(this.position);
    this.angleCaptionPosition.copy(this.bisectionVector)
        .multiplyScalar(bisectionOffset)
        .add(this.position);

    this.updateCaptionGlyph (
      this.angleCaptionGlyph,

      // debug
      //this._getNodeAngleAsString() + "(nd: " + this.id + ")",
      this._getNodeAngleAsString(),
      this.angleCaptionPosition
    );
  }

  /**
   * Makes glyphs that visualize stuff revolving around angles visible.
   */
  showAngleGlyphs()
  {
    if (this.parentGraph.graphType !== GraphTypes.ANGLE_GRAPH)
    {
      return;
    }

    // necessary to have this guard, since the mesh is removed when angle
    // is not active
    if (this.angleVisualizationArcMesh)
    {
      this.angleVisualizationArcMesh.visible = true;
    }

    this.angleCaptionGlyph.show();
  }

  /**
   * Makes glyphs that visualize stuff revolving around angles hidden.
   */
  hideAngleGlyphs()
  {
    if (this.angleVisualizationArcMesh)
    {
      this.angleVisualizationArcMesh.visible = false;
    }

    this.angleCaptionGlyph.hide();
  }

  ////////////////

  /**
   * Constructs a string that represents angle at the node, in a human-readable
   * form.
   *
   * @returns {string}
   * @private
   */
  _getNodeAngleAsString()
  {
    // TODO maybe we won't get a NaN anymore since we don't allow computing the angle then? investigate
    // in a rare case when two nodes have same positions (or all three nodes),
    // we may get a NaN from our angle computation
    if (isNaN (this.angleValue))
    {
      //this.angleValue = 0;

      //this.angleCaption = "?";

      return "?";
    }
    // the standard case
    else
    {
      return _Math.radToDeg(this.angleValue).toFixed(2) + "°";
    }
  }

  ////////////////

  // TODO although the .destroy method is here, don't mix the destroy interface in

  destroy()
  {
    this.canReceiveEvents = false;

    this.removeAllGlyphs();
  }

}

// // apply mixins
// Object.assign (MeasurementNode.prototype,
//   GlyphManager.prototype,
//   //EventReceiver.prototype,
// );

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

MeasurementNode.AngleComputationTypes =
  {
    POLYGON_INSIDE_ANGLES: 0,
    FULL_ANGLE: 1,
  };

/**
 * [DEV] Used for assignment of internal ids to nodes.
 *
 * @type {number}
 * @private
 */
MeasurementNode._cntInstances = 0;

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents an edge between nodes in the graph.
 *
 * @mixes   {GlyphManager}
 * @mixes   {EventReceiver}
 */
class MeasurementEdge extends GlyphManagerMixin(EventfulMixin())
{
  /**
   * @param {MeasurementNode}                   startNode               starting node of the edge
   * @param {MeasurementNode}                   endNode                 ending node of the edge
   * @param {MasterCamera}                      masterCamera            reference to the master camera
   * @param {Controller}                           appControl              reference to the application controller
   * @param {UiInterfaceForViewer}              uiInterfaceForViewer    reference to the interface through which we can access UI
   * @param {ApplicationWindow}                 applicationWindow       reference to the app window
   * @param {SettingsStore}                     store
   * @param {boolean}                           displayCaption          flag indicating whether an edge caption should be visible
   */
  constructor ({
                 startNode, endNode, masterCamera, appControl,
                 uiInterfaceForViewer, applicationWindow, store,
                 displayCaption = true,
  })
  {
    super();

    ///////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    ///////////////////////////////////////////////
    // GENERAL
    ///////////////////////////////////////////////

    /**
     * [DEV] Unique id of the edge. Used for internal purposes.
     *
     * @type {number}
     */
    this.id = MeasurementEdge._cntInstances++;

    /**
     * [DEV] Internal name of the object. Useful for debugging.
     *
     * @type {string}
     * @private
     */
    this.___name = `MeasurementGraphEdge (${this.id})`;

    ///////////////////////////////////////////////
    // MIXINS
    ///////////////////////////////////////////////

    //EventReceiver.call (this, appControl);

    this.initEventfulMixin(appControl);

    ///////////////////////////////////////////////
    // GRAPH VARIABLES
    ///////////////////////////////////////////////

    /**
     * Starting node of the edge.
     *
     * @type {MeasurementNode}
     */
    this.startNode = startNode;

    /**
     * Ending node of the edge.
     *
     * @type {MeasurementNode}
     */
    this.endNode = endNode;

    ///////////////////////////////////////////////
    // EDGE
    ///////////////////////////////////////////////

    /**
     * Vector going from the starting node to the ending node.
     *
     * @type {Vector3}
     * @private
     */
    this._directionVector = new Vector3 ();

    /**
     * Normalized ._directionVector
     *
     * @type {Vector3}
     * @private
     */
    this._directionVectorNorm = new Vector3 ();

    /**
     * Vector going from the ending node to the starting node.
     *
     * @type {Vector3}
     * @private
     */
    this._oppositeDirectionVector = new Vector3 ();

    /**
     * Normalized ._oppositeDirectionVector
     *
     * @type {Vector3}
     * @private
     */
    this._oppositeDirectionVectorNorm = new Vector3 ();

    /**
     * Center point of the edge.
     *
     * @type {Vector3}
     */
    this.center = new Vector3 ();

    /**
     * Length of the edge.
     *
     * @type {number}
     */
    this.length = null;

    ///////////////////////////////////////////////
    // GLYPHS
    ///////////////////////////////////////////////

    this.initGlyphManagerMixin (
      {
        sceneNodeForGlyphs: this.startNode.parentGraph.getGraphScene(),

        // TODO _hasStaticCaption was deprecated, kill it
        caption: this._hasStaticCaption ? staticCaption : "",

        // don't display caption for edges of angle graphs, we don't want
        // distances visible in that case
        displayCaption: displayCaption && (this.getParentGraph().graphType !== GraphTypes.ANGLE_GRAPH),
        captionGlyph: new TextGlyph (
          {
            ownerObject: this,
            placement: this,
            masterCamera: masterCamera,
            appControl: appControl,
            uiInterfaceForViewer: uiInterfaceForViewer,
            applicationWindow: applicationWindow,
            store: store,
            options: TextGlyph.Options.DefaultTextGlyphOptions,
            textOptions: TextGlyph.Options.DefaultTextGlyphFontOptions,
            caption: "-xxx-",
          }),

        visualizationGlyph: new LineSegmentGlyph (
          {
            ownerObject: this,
            placement: this,
            masterCamera: masterCamera,
            appControl: appControl,
            uiInterfaceForViewer: uiInterfaceForViewer,
            applicationWindow: applicationWindow,
            positionFirstVertex: this.startNode.position,
            positionSecondVertex: this.endNode.position,
            options: LineSegmentGlyph.Options.DefaultLineSegmentGlyphOptions,
            store: store,
          }),
      });

    // [experimental graph glyph]
    //this.visualizationGlyph2 = new LineSegmentGlyph (this, this, masterCamera, this.startNode.position, this.endNode.position, LineSegmentGlyph.Options.ExpLineSegmentGlyphOptions);
    //this.addGlyph (this.visualizationGlyph2);

    ///////////////////////////////////////////

    this.updateEdge ();
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves parent graph of the edge.
   *
   * @returns {MeasurementGraph}
   */
  getParentGraph()
  {
    if (this.startNode)
    {
      return this.startNode.parentGraph;
    }

    if (this.endNode)
    {
      return this.endNode.parentGraph;
    }

    return null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  getDirectionVector()
  {
    return this._directionVector;
  }

  getNormalizedDirectionVector()
  {
    return this._directionVectorNorm;
  }

  getOppositeDirectionVector()
  {
    return this._oppositeDirectionVector;
  }

  getNormalizedOppositeDirectionVector()
  {
    return this._oppositeDirectionVectorNorm;
  }

  getStickedPositionForGlyph (glyph = {})
  {
    switch (glyph.constructor)
    {
      case LineSegmentGlyph:
      {
        return [
          this.startNode.position,
          this.endNode.position,
          ];
      }
      break;

      default:
      {
        return this.center;
      }
      break;
    }

  }

//////////////////////////////////////////////////////////////////////////////

  addEdgeToGraph ()
  {
    if (!this.startNode.parentGraph)
    {
      console.error(`Cannot add edge to graph - start node doesn't contain 
      reference to parent graph. This is probably an error, since a node should 
      belong to a graph before any edges that connects to it are created.`);
      return;
    }

    this.startNode.parentGraph.getGraphScene().add (this.glyphMeshes);

    this.show();
  }

  removeEdgeFromGraph()
  {
    // (one of the nodes can be already deleted and thus have
    // null as parent graph reference)
    let parentGraph = this.startNode.parentGraph || this.endNode.parentGraph;
    if (!parentGraph)
    {
      console.error(`Cannot remove edge from graph - neither start, nor end 
      node contain reference to parent graph.`);
      return;
    }

    parentGraph.getGraphScene().remove (this.glyphMeshes);

    this.hide();
  }

  //////////////////////////////////////////////////////////////////////////////

  _getEdgeLengthAsString()
  {
    // TODO potentially add a unit (m, ft, ...)
    return this.length.toFixed(2);
  }

  /**
   * Updates the edge. Must be called whenever edge is changed, e.g. when some of its endpoints change position and such.
   */
  updateEdge ()
  {
    ////////////////////////////////////////////////////////
    // EDGE UPDATE
    ////////////////////////////////////////////////////////

    this._computeDirectionVector ();
    this._computeLength ();
    this._computeCenter ();

    this.visualizationGlyph.updatePosition (this.startNode.position, this.endNode.position);

    // [experimental graph glyph]
    //this.visualizationGlyph2.updatePosition (this.startNode.position, this.endNode.position);

    this.updateCaptionGlyph (this.captionGlyph, this._getEdgeLengthAsString(), true);

    ////////////////////////////////////////////////////////
    // OTHER UPDATES WHICH DEPENDS ON THE EDGE
    ////////////////////////////////////////////////////////

    this.startNode.onConnectedEdgeUpdate();
    this.endNode.onConnectedEdgeUpdate();
  }


  /**
   * Computes length of the edge.
   *
   * @private
   */
  _computeLength ()
  {
    this.length = this._directionVector.length ();
  }

  /**
   * Computes direction vector of the edge.
   *
   * @private
   */
  _computeDirectionVector ()
  {
    this._directionVector.subVectors (this.endNode.position, this.startNode.position);
    this._directionVectorNorm.copy (this._directionVector).normalize();

    // just copy over the direction vector values and flip them
    this._oppositeDirectionVector.copy (this._directionVector).multiplyScalar (-1);
    this._oppositeDirectionVectorNorm.copy (this._directionVectorNorm).multiplyScalar (-1);
  }

  /**
   * Computes position of the center point on the edge.
   *
   * @private
   */
  _computeCenter ()
  {
    this.center.addVectors (this.startNode.position, this.endNode.position).divideScalar (2);
  }

  //////////////////////////////////////////////////////////////////////////////
  // REGULAR UPDATE CALLBACK
  //////////////////////////////////////////////////////////////////////////////

  /**
   * This is regular callback which is present also in a lot of another objects. It is called each frame and performs
   * computations related to the Edge if necessary.
   *
   */
  update (force = false)
  {
    this.glyphs.forEach (glyph => glyph.update(force));
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  raycast (raycaster, intersects)
  {
    this.raycastGlyphs (raycaster, intersects);
  }

  //////////////////////////////////////////////////////////////////////////////

  destroy()
  {
    // TODO check if it mixes EventReceiver
    // this.canReceiveEvents = false;

    //this.setSceneNodeForGlyphs (null);

    this.removeAllGlyphs();

  }

}

// Object.assign (MeasurementEdge.prototype,
//   GlyphManager.prototype,
//   //EventReceiver.prototype,
// );

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Counter for assignment of internal ids to graph edges.
 *
 * @type {number}
 * @private
 */
MeasurementEdge._cntInstances = 0;


////////////////////////////////////////////////////////////////////////////////
// NOTES
////////////////////////////////////////////////////////////////////////////////

/*
------------------------------------------------------------
GENERAL
------------------------------------------------------------

(on MeasurementGraph updating function)

// I have decided to favor simplicity of implementation over "efficiency",
// meaning that on update, the stuff will be calculated again from the scratch,
// as opposed to the "clever" updat where we e.g. subtract/add distances
// of only changed edges. The graphs won't be big, so it shouldn't be an issue.

------------------------------------------------------------
PERFORMING MEASUREMENTS
------------------------------------------------------------

----------------------
Distance Measurement:
----------------------

1) The user initiates the distance measurement (e.g. clicks the appropriate
button in UI). A new graph with 1 node is created, but it's hidden.
2) The user moves mouse over the point cloud and he doesn't see anything,
but internally, the only node of the graph updates its position according to
the mouse.
3) When the user clicks for the first time (somewhere in the point cloud), the
graph becomes visible. Additionally, a new, second node is created and becomes
"active", i.e. it will update its position according to the mouse. The second
 node is immediately visible.
4) Every time the user clicks (somewhere in the point cloud), the current active
node ceases to be active. A new node is created (at the click position), becomes
active and is immediately visible.
5) When user closes the measurement (e.g. clicks RMB), the active node is
removed from the graph and the measurement ends.

Visuals (not related to interaction):
Standard. Edges are displayed between nodes, edge captions with lengths
are displayed.

TODO Total distance caption - think of good placement

----------------------
Angle Measurement:
----------------------

The principle is the same as in Distance Measurement.
The Angle Measurement graph is actually a triangle, i.e. it has 3 vertices.
If vertices are CCW (in order of input), then we measure the inner angle at v0,
if vertices are CW, we measure the outer angle at v0.
See the ASCII art below:

CCW - inner angle:
v2
|\
| \
|a \
|----
v0   v1

CW - outer angle:
  v1
  |\
  | \
  |  \
 a|----
a v0 a v2
 a a

1) User initiates the angle measurement. (same)
2) User moves mouse, the first node is created and updated, but hidden. (same)
3) User clicks, the first node becomes visible. Second node is created,
visible and becomes active. (same)
4) User clicks for the second time. Third node is created, visible and becomes
active. Additionally, since now we have 3 points we can compute the angle,
so all stuff revolving around angle computations happen (angle computation, angle
glyphs update) and angle glyphs are visible.
5) User clicks for the third time. Third node ceases to be active, and
measurement ends.

Visuals (not related to interaction):
Same as in Distance Measurement graph, but we don't display edge between the
second and third node (between v1 and v2).

------------------------------------------------------------
DISPLAYING OCCLUDED GRAPH GLYPHS
------------------------------------------------------------

It's nice to be able to display graph glyphs that are occluded by the pointcloud,
i.e. are behind it, in a different manner. For example, edges (line segment
glyphs) can have "less color", be dashed or something like that. This isn't
hard to achieve, we just set different .depthTest value on the material
(THREE.NotEqualDepth), which "forces" to draw the part of the mesh that is
occluded. However, the problem is with sprites - it doesn't work on them
reliably. I suspect it's because of how sprites are handled internally by
Three.js (i.e. they're rendered last and stuff). Don't know how to solve.
The problem is that if we want to use sprite glyphs for graph nodes, then
it doesn't look good. The occluded part is not rendered. If we use normal
mesh, like sphere, it's ok. We could use normal meshes for graph nodes, but
we still need to use sprites for captions. Maybe we could draw text in
a different manner, using THREE.Shape or something like that, and make it so
that the mesh always faces the camera. But that would probably be a lot of work
and we would lose some possibilites for fonts...

Anyway, the implementation is the following: normally, each graph node and edge
(and possibly also other glyphs, like angle visualization glyph)
have only one visualization glyph. If we want to occluded parts, we create
second visualization meshes, and pass them special material options which
have .depthTest set to THREE.NotEqualDepth. We make sure that those second
glyphs are updated as well, i.e. when graph node position changes or when
edge is updated. Search for [experimental graph glyph] tag in the code, and
uncomment those lines to turn it on.

UPDATE: We have prototyped this solution probably when there were not yet the
drawn over scene. Not that measurements are in drawn over scene and thus don't
have access to point cloud depth, it probably wouldn't work.

------------------------------------------------------------
COMPUTING AND DISPLAYING ANGLES IN GRAPHS WITH > 3 VERTICES
------------------------------------------------------------

   The computation of the bisection vector (and thus position of angle caption)
   is easy when we constrain our graph to have max 3 vertices (which we do now).
   Even though the vertices of the graph are 3D, such graph is a triangle, and
   thus it's always convex and its angles are all < 180°. This means that
   bisection vector will always point to the inside of the graph, which is what
   we want.

   However, when we allow > 3 vertices, several problems arise.
   First, the graph can be concave now, so we no longer have guarantee that
   the bisection vector will point to the inside. This can be solved by
   computing orientations of the vertices (whether it "does" ccw/cw aka
   left/right turn).
   Assume that our polygon is defined CCW. Then all vertices that do CCW turn
   will have their bisector vectors correctly oriented, since CCW will mean
   "inside". Those vertices that do CW turn will need to flip the bisector
   vector (multiply by -1). But the problem is with computing the orientations.
   As far is I'm aware, the orientation can be computed only in 2D, it doesn't
   have meaning in 3D. So we need to project graph vertices to a plane before
   computing orientations - and that's the problem. Consider the following
   CCW polygon, and consider that we project to XY plane (i.e. we simply drop
    the Z):

   Node | Position | Turn at the vertex
   0    | 0,0,0    | CCW
   1    | -4,6,-19 | CW, but in reality it's CCW!
   2    | -4,8,-9  | CCW
   3    | -5,6,-7  | CW
   4    | -12,3,-3 | CCW

   We were unlucky in this case - because of the projection, in this case, the
   polygon didn't preserve turns at its vertices. The problem is with
   the node 1 - in the projected polygon, it really does CW turn. However, we
   know that in 3D, it should actually be CCW. Because of this mistake, we
   orient the bisection vector wrong.

   Currently I don't know how to solve this elegantly. Projecting to other
   planes could maybe help, but still... as you can see, it's not a trivial
   problem.

   Maybe a quite good solution would be to impose the same constrains as
   on the Area graph... ?

   P.S.
   Also positioning of angle mesh cones (circle arcs) is fucked up for graphs
   with more than 3 vertices, i.e. for graphs whose vertices do not line in
   one plane. Dunno why.

------------------------------------------------------------
CORRECT AREA COMPUTATION
------------------------------------------------------------

TODO (revise)

Correct area computation:
Try to project vertices to X, Y, Z and one more arbitrary plane (non-X, non-Y, non-Z).
 - we need to include the arbitrary plane because otherwise, we wouldn't be able to compute area for some valid polygons
  - e.g. polygon whose all vertices lie in XY plane, apart from one vertex, that lies directly above some other vertex
   - (when projecting to XY plane, this one vertex would "collapse" into the vertex below, so the projection will have one vertex less, which will mark its as unsuited;
      the remaining two projections will be totally useless since almost all points will collapse into a single line)
    - having non-X, non-Y, non-Z plane prevents this; however, it's still not the ideal solution,
    consider our example polygon.. now imagine that there's another vertex in it which would collapse to some other when projecting that non-X, non-Y, non-Z -> we would be fucked again
     - ... but it's quite unlikely, so it's reasonable good solution
If all projection to all planes yield less vertices, we won't allow computing area of that polygon.
If the number of vertices after projection is the same in some plane, continue "in that plane".
Reorder polygon vertices (compute polygon center, then sort vertices by the angle)
 - compute polygon center
 - "create" vectors for each vertex, these vectors start in the polygon center and end in the vertex
 - (assuming we're in XY plane): compute dot product of vertex vector with the "vertical" line (x = 0)
 - divide vertices into 2 groups: x < 0 (group 1 aka left group), x >= 0 (group 2 aka right group)
 - sort vertices in groups by their dot products
  - in group 1 (left): from largest to smallest
  - in group 2 (right): from smallest to largest
 - create array of reordered polygon vertices such that:
  - copy vectors from group 2 (right) into the first half,
  copy vectors from group 1 (left) to the second half
 - explanation:
  - we compute the dot product so we don't have to compute the angle explicitly, we will work with cosines (since that's what dot product represents here)
  - the vertical line is the "basis" against which we will compute the angles (actually cosines), the point lying on the line has angle 0° (or 180°) / cosine 1 or -1
  - then we will "collect" the vertices from bottom-right, top-right, top-left and bottom-left quadrants (in this order); that's why we sort the cosines and divide into groups
   - cosine has + sign in top-right and bottom-left quadrant, and - sign in top-left and bottom-right corner
Take the reordered vertices and tesselate them using the libtess library.
Grab tessellated triangles, correspond their 2D vertices (from the projected plane) to original 3D ones.
Now just compute area of each triangle (using 3D coordinates!), sum them, and that's the whole area of the polygon.
Visualize (easy, since we have the triangulation available - create a triangle mesh for each triangle).
*/

////////////////////////////////////////////////////////////////////////////////

export {MeasurementGraph, MeasurementNode, GraphTypes};
