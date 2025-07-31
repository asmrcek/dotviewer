"use strict";

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

// new system:

/*




 */

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

// TODO:
// Angle
// ray-tracing for sprites

/////////////////////////////////////////////////////////////////////////////////////////
// USAGE: (only these functions shall interest you)
//
// Adding a new node to the graph (graph = new Graph()):
// - create a node using new Node(), call graph.addNode (node)
//
// Adding an edge to the graph between nodeFirst and nodeSecond:
// - call Graph.Node.addEdgeBetweenNodes (nodeFirst.id, nodeSecond.id)
//
// Removing a node from the graph:
// - call node.removeNode()
// - edges connected to this node will also be removed
//
// Removing an edge from the graph:
// - call edge.removeEdge()
//
// Changing a position of a node:
// - call node.updatePosition (newPosition)
// - all connected edges will be updated as well
//
//
// Adding an angle:
// - temporary, but the way it is now: create new Angle() and pass two edges into it
// - alternatively, you can call node.createAnglesToNeighbors() which will initiate that new Angle()
//
/////////////////////////////////////////////////////////////////////////////////////////
// EVENTS:
// - beware of the fact that even if glyphs may have their events (onMouseOver etc.) defined in their *.js files, these won't be fired
//   - example: if you want to fire onMouseOver for Glyph3D used to visually represent Graph.Node, you have to add onMouseOver event to the Graph.Node and call there pointGlyph.onMouseOver() or something like that
//
//
//
//
//
//
//
////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

// TODO deprecate this someday
/**
 * See constructor of Graph.
 *
 * @typedef   {Object}      GraphOptions
 */

/**
 * Undirected graph. You can call addNode() to add new nodes to the graph. Do not call addEdge() for
 * adding edges. The edges are added automatically from nodes.
 *
 */
class Graph
{
  /**
   *
   * @param {*}             graphType
   * @param {boolean}       [allowDragging]
   * @param {boolean}       [allowMouseOverAndOut]
   * @param {function}      [addNodeCallback]                 function called when a node is added to the graph
   * @param {function}      [nodeCaptionAssignmentCallback]   function used to assign caption to the newly created nodes
   * @param {MasterCamera}  masterCamera
   */
  constructor ({graphType, allowDragging, allowMouseOverAndOut, addNodeCallback, nodeCaptionAssignmentCallback, masterCamera})
  {
    this._masterCamera = masterCamera;

    // TODO wouldn't it be better to just make .graphOptions variable than create variable for almost each property in passed graphOptions?

    /**
     * Function called when a node is added to the graph.
     *
     * For example, if the graph is used for point query, then the callback can add point to the table which
     * displays information about clicked points.
     *
     * IMPORTANT:
     * The addNodeCallback() is executed from the Graph, but the potentional removeNodeCallback is preferred to be executed
     * from the Graph.Node, since it often performs actions specific to the node.
     *
     * TODO little chaotic, think about that.
     *
     * @type {Function}
     * @private
     */
    this.addNodeCallback = addNodeCallback; // deprnew

    /**
     * Function used to assign caption to the newly created nodes.
     *
     * @type {Function}
     */
    this.nodeCaptionAssignmentCallback = nodeCaptionAssignmentCallback; // deprnew

    /**
     *
     * @type {number}
     */
    this.id = Graph._cntInstances++;

    // deprnew
    /**
     *
     * @type {Graph.GraphTypes}
     */
    this.graphType = (typeof graphType !== "undefined") ? graphType : Graph.GraphTypes.UNDEFINED_GRAPH_TYPE;

    /**
     *
     * @type {boolean}
     */
    this.visible = true;

    /**
     * TRUE if nodes of the graph will be draggable.
     *
     * @type {boolean}
     */
    this.allowDragging = (typeof allowDragging !== "undefined") ? allowDragging : true; // default is true

    this.allowMouseOverAndOut = (typeof allowMouseOverAndOut !== "undefined") ? allowMouseOverAndOut : true; // default is true

    ////////////////////////////////////////////////////////
    //
    ////////////////////////////////////////////////////////

    // ok
    /**
     * Position at the center of the (simple) polygon defined by the nodes of the graph.
     * Used for displaying area caption.
     *
     * @type {THREE.Vector3}
     */
    this.centroidPosition = new THREE.Vector3();

    // ok
    /**
     * Area of the polygon defined by this graph.
     *
     * @type {number}
     */
    this.area = 0;

    // ok
    /**
     *
     * @type {string}
     */
    this.caption = "";
    //this.updateCaption(); // (this must be called after area was defined)

    ////////////////////////////////////////////////////////
    // NODE, EDGE COLLECTIONS
    ////////////////////////////////////////////////////////

    // TODO implement rather as linked list, now sufficient with arrays

    /**
     * Nodes of the graph. They are stored in order of their insertion into the graph, which is an important property!
     *
     * @type {Graph.Node[]}
     */
    this.nodes = [];

    /**
     *
     * @type {Graph.Edge[]}
     */
    this.edges = [];

    /**
     *
     * @type {Graph.Angle[]}
     */
    this.angles = [];

    ////////////////////////////////////////////////////////
    // GLYPHS
    ////////////////////////////////////////////////////////

    // ok
    /**
     * Rendering of glyphs in the entire Graph is done via this object. This object is connected to the root of the
     * graph scene root, which is in turn connected to some application. So, everything which is a successor of
     * the .glyphsSceneGraphRoot will be rendered.
     *
     * @type {THREE.Object3D}
     */
    this.glyphsSceneGraphRoot = new THREE.Object3D();

    /**
     *
     * @type {TextGlyph}
     */
    // this.valueGlyph = (this.graphType === Graph.GraphTypes.AREA_GRAPH)
    //   ? TextGlyph.createCustom (this, this, TextGlyph.Options.DefaultTextGlyphOptions, TextGlyph.Options.AreaMeasurementCaptionFontOptions, this.caption)
    //   : TextGlyph.createDefault (this, this, this.caption);

    // ok
    this.valueGlyph = (this.graphType === Graph.GraphTypes.AREA_GRAPH)
      ? new TextGlyph (
        {
          ownerObject: this,
          placement: this,
          masterCamera: masterCamera,
          appControl: Controller._instance,
          options: TextGlyph.Options.DefaultTextGlyphOptions,
          textOptions: TextGlyph.Options.AreaMeasurementCaptionFontOptions,
          caption: this.caption,
        })
      : new TextGlyph (
        {
          ownerObject: this,
          placement: this,
          masterCamera: masterCamera,
          appControl: Controller._instance,
          options: TextGlyph.Options.DefaultTextGlyphOptions,
          textOptions: TextGlyph.Options.DefaultTextGlyphFontOptions,
          caption: this.caption,
        });



    // ok
    /**
     * List of glyphs used by the graph.
     *
     * @type {Glyph[]}
     */
    this.glyphs =
      [
        this.valueGlyph
      ];

    // ok
    /**
     * Object which contains all glyphs used for visualization of this class. We have to make an Object3D from our list of glyphs
     * so we can add it into the scene graph so it gets rendered (this.glyphs contains glyphs, but
     * it is not an Object3D so we cannot add it, thus we cannot render it!).
     *
     * @type {THREE.Object3D}
     */
    this.glyphMeshes = Glyph.createGlyphCollection (this.glyphs);

    this.glyphsSceneGraphRoot.add (this.glyphMeshes);

    // TODO I'm having problems with managing these glyphs. The thing is, data structures for Graph and their meshes are now separated, which is good, but it is a hassle to manage. At least rename some methods to indicate that they are working with glyphs, i.e. visual representations of data structures

    // so we can quickly show/hide nodes or edges

    /**
     * The reason we have separate object for glyph of nodes is so that we can easily show/hide ONLY node glyphs.
     * If we would add all glyphs right into the .glyphsSceneGraphRoot, they would be rendered OK, but then we would not be
     * able to easily show/hide different groups of glyphs; this applies to .angleGlyphMeshes, .edgeGlyphMeshes and
     * similar as well.
     *
     * @type {THREE.Object3D}
     */
    this.nodeGlyphMeshes = new THREE.Object3D();

    /**
     * See .nodeGlyphMeshes for info.
     *
     * @type {THREE.Object3D}
     */
    this.angleGlyphMeshes = new THREE.Object3D();

    /**
     * See .nodeGlyphMeshes for info.
     *
     * @type {THREE.Object3D}
     */
    this.edgeGlyphMeshes = new THREE.Object3D();

    // this is necessary so the node/edge/whatever glyphs get actually rendered (we add groups of meshes to the scene graph root)
    this.glyphsSceneGraphRoot.add (this.nodeGlyphMeshes);
    this.glyphsSceneGraphRoot.add (this.edgeGlyphMeshes);
    this.glyphsSceneGraphRoot.add (this.angleGlyphMeshes);

    ////////////////////////////////////////////////////////
    // SETTINGS
    ////////////////////////////////////////////////////////

    // TODO implement
    this.forceDisplayDistances = false;
    this.forceDisplayAngles = false;

    // display captions only in coordinate query mode
    this.displayNodeCaptions = (this.graphType === Graph.GraphTypes.POINT_QUERY) ? true : false;
    //this.displayNodeCaptions = false;

    // TODO temporary

    //scenePointCloud.add (this.glyphsSceneGraphRoot);

    // FIXME accessing as global, pass in ctor or something?
    DotviewerAppMain._instance.sceneDrawnOver.add (this.glyphsSceneGraphRoot);
    //appMain.scenePointCloud.add (this.glyphsSceneGraphRoot);

    ////////////////////////////////////////////////////////
    // SAVING GRAPH INTO THE LISTS
    ////////////////////////////////////////////////////////

    // deprnew
    Graph.graphs.push (this);

    // deprnew, will be replaced with new mechanism
    Graph.graphsByType[this.graphType].push (this);

    this.updateGraph();

    ////////////////////////////////////////////////////////

    // TODO commented because of refactor
    //EventReceiver.apply (this);
    // TODO maybe we need to use the augment method?
  }

  ////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  /**
   * Updates displayed text caption of the edge.
   *
   * @param {string} [newCaption]
   */
  updateCaption (newCaption)
  {
//  if (Util.isInitialized (newCaption))
//  {
//    this.caption = newCaption;
//  }
//  else if (!this._hasStaticCaption)
//  {
//    this.caption = this.length.toFixed(2);
//  }
//  // (do nothing with caption variable if edge has static caption, but no new caption was provided)

    // assume dynamic caption for now

    switch (this.graphType)
    {
      case Graph.GraphTypes.AREA_GRAPH:
        this.caption = this.area.toFixed (2) + "m²";
        break;
    }

    // update caption rendering
    if (this.valueGlyph)
    {
      this.valueGlyph.updateText (this.caption);
    }
  }

  // ok
  updateGraph ()
  {
    switch (this.graphType)
    {
      case Graph.GraphTypes.AREA_GRAPH:
        this._computeArea ();
        this._computeCentroidPosition ();

        this.valueGlyph.updatePosition ();

        //console.log("UPDATE POSITION OF EDGE " + this.id + ", center is: ");
        //console.log(this.center);

        this.updateCaption ();
        break;
    }
  }

  // ok, altered
  /**
   * Performs update computations for the graph. (called every frame)
   */
  update ()
  {
    if (!this.active)
    {
      return;
    }

    for (var i = 0; i < this.nodes.length; i++)
    {
      this.nodes[i].update ();
    }

    for (var i = 0; i < this.edges.length; i++)
    {
      this.edges[i].update ();
    }

    for (var i = 0; i < this.angles.length; i++)
    {
      this.angles[i].update ();
    }

    // note: Angles are updated from their nodes
  }

  //////////////////////////////////////////////////////////////////////////////
  //
  //////////////////////////////////////////////////////////////////////////////

  // ok
  /**
   * Computes an area of a polygon defined by the graph. Watch out though, only works for simple polygons.
   *
   * @private
   */
  _computeArea ()
  {
    var nodesLength = this.nodes.length;

    var area = 0;
    var j = nodesLength - 1;

    for (var i = 0; i < nodesLength; i++)
    {
      var p1 = this.nodes[i].position;
      var p2 = this.nodes[j].position;
      area += (p2.x + p1.x) * (p1.z - p2.z);
      j = i;
    }

    console.log ("computed area as: " + area);

    // update member variable to new value
    this.area = Math.abs (area / 2);
  }

  // ok
  /**
   * Computes center point of the polygon.
   *
   * @private
   */
  _computeCentroidPosition ()
  {
    // reset
    this.centroidPosition.set (0, 0, 0);

    var nodesLength = this.nodes.length;

    for (var i = 0; i < nodesLength; i++)
    {
      this.centroidPosition.add (this.nodes[i].position);
    }

    this.centroidPosition.divideScalar (nodesLength);
  }

  //////////////////////////////////////////////////////////////////////////////
  // ADDING NODES/EDGES
  //////////////////////////////////////////////////////////////////////////////

  // depr, now handled differently
  /**
   * Adds an edge between two last inserted edge in the graph. Useful during general graph insertion.
   */
  addEdgeBetweenLastTwoNodes ()
  {
    // we need at least 2 nodes to have an edge
    if (this.nodes.length >= 2)
    {
      Graph.Node.addEdgeBetweenNodes (this.nodes[this.nodes.length - 1], this.nodes[this.nodes.length - 2], this._masterCamera);
    }
  }

  // depr, not solved entirely, but depred for now
  addEdgeBetweenFirstAndLastNode ()
  {
    // we need at least 2 nodes to have an edge
    if (this.nodes.length >= 2)
    {
      Graph.Node.addEdgeBetweenNodes (this.nodes[this.nodes.length - 1], this.nodes[0], this._masterCamera);
    }
  }

  // depr, not solved entirely, but depred for now
  removeEdgeBetweenFirstAndLastNode ()
  {
    if (this.nodes.length >= 2)
    {
      var lastNode = this.nodes[this.nodes.length - 1];
      var firstNode = this.nodes[0];

      Graph.Node.removeEdgeBetweenNodes (firstNode, lastNode);
    }
  }

  /**
   * Deletes last node that was inserted into the graph.
   *
   * @returns {boolean}   TRUE if deletion was successful, FALSE if the graph is empty
   */
  deleteLastNode ()
  {
    var lastNode = this.getLastNode ();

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

  deleteSecondLastNode ()
  {
    var secondLastNode = this.getSecondLastNode ();

    if (secondLastNode)
    {
      secondLastNode.removeNode ();

      return true;
    }
    else
    {
      return false;
    }
  }

//Graph.prototype.modifyLastNode = function ()
//{
//  // TODO deprecated, the modification is handled via in GraphInsertion.ts
//  // TODO just call modify method of last node
//};

  // ok, but altered and handled diff
  /**
   * Adds a node to the list of nodes and its glyph to the list of node glyphs.
   *
   * @param {Graph.Node|Graph.Node[]} node
   */
  addNode (node)
  {
    if (!node)
    {
      console.error ("Tried adding a node into the Graph (id=+ " + this.id + "), but the passed object was null. Nothing has been added.");
      return;
    }


    /*if (this.removeNodeCallback)
    {
      this.removeNodeCallback.call (node);
    }*/

    // TODO will this work if we are adding a list of Node[]?
    var nodePositionInArray = this.nodes.indexOf (node);

    //if (Util.isInitialized(this._nodesArrayPositions[node.id]))
    if (nodePositionInArray !== -1)
    {
      console.error ("Node (id=" + node.id + ") is already in the graph, not adding it again.");
      return;
    }

    //this._nodesArrayPositions[node.id] = this.nodes.length;

    this.nodes.push (node);
    //this.nodeGlyphMeshes.add (node.glyph.mesh);
    this.nodeGlyphMeshes.add (node.glyphMeshes);

    // TODO make it as parameter of constructor?
    node.parentGraph = this;


    if (this.nodeCaptionAssignmentCallback)
    {
      node.updateCaption (this.nodeCaptionAssignmentCallback.call (node));
    }
    else
    {

      node.updateCaption (this.nodes.length);
    }

    // TODO dirty, move to method
    if (this.displayNodeCaptions)
    {
      node.valueGlyph.glyphMesh.visible = true;
    }

    this.updateGraph ();

    // if callback has been registered and we were not forbidden from running it
    if (this.addNodeCallback && !node.doNotCallNodeAddCallback)
    {
      this.addNodeCallback.call (node);
    }
  }

  addNodeTemporary (node)
  {
    node.show ();
  }

  // ok, altered and handled diff
// TODO I don't like this, it's a mess. Refactor. Who the fuck knows when to call which method?
  /**
   * Do not call directly. Called by Graph.Node.removeNode().
   *
   * @param {Graph.Node} node
   */
  _removeNode (node)
  {
    //var nodePositionInArray = this._nodesArrayPositions[node.id];
    var nodePositionInArray = this.nodes.indexOf (node);

    //if (!Util.isInitialized(nodePositionInArray))
    if (nodePositionInArray === -1)
    {
      console.error ("Cannot remove Node (id=" + node.id + ") from the graph, since it is not there.");
      return;
    }

    //this._nodesArrayPositions[node.id] = undefined;

    // look where the node is stored in the array and delete it (also delete its glyph!)
    this.nodes.splice (nodePositionInArray, 1);

    // remember, the .nodeGlyphMeshes is an Object3D, so we have to delete the glyph mesh from its .children
    this.nodeGlyphMeshes.children.splice (nodePositionInArray, 1);

    node.parentGraph = null;

    this.updateGraph ();
  }

  // depr, handled diff
  /**
   * Adds an edge to the list of edges and its glyph to the list of edge glyphs. This method should not be called directly.
   * (we do NOT use this method to add new edges to the graph - there is no such concept, the concept is that we add edges between Nodes)
   *
   * @param {Graph.Edge|Graph.Edge[]} edge
   */
  _addEdge (edge)
  {
    this.edges.push (edge);

    //this.edgeGlyphMeshes.add (edge.glyph.mesh);
    this.edgeGlyphMeshes.add (edge.glyphMeshes);
  }

  // depr, handled diff
  /**
   * Almost same as .removeNode().
   *
   * @param     {Graph.Edge} edge
   * @private
   */
  _removeEdge (edge)
  {
    var edgePositionInArray = this.edges.indexOf (edge);

    if (edgePositionInArray === -1)
    {
      console.error ("Tried to remove Edge (id=" + edge.id + ") from the Graph (id=" + this.id + "), but such edge is not present in the graph.");
      return;
    }

    this.edges.splice (edgePositionInArray, 1);

    this.edgeGlyphMeshes.children.splice (edgePositionInArray, 1);

    // note: the removal of edge from its nodes is done (has to be done!) elsehwere
  }

  // TODO not handled yet
  // same as method for edge add/removal
  _addAngle (angle)
  {
    this.angles.push (angle);

    this.angleGlyphMeshes.add (angle.glyphMeshes);
  }

  // TODO not handled yet
  _removeAngle (angle)
  {
    var anglePositionInArray = this.angles.indexOf (angle);

    if (anglePositionInArray === -1)
    {
      console.error ("Tried to remove Angle (id=" + angle.id + ") from the Graph (id=" + this.id + "), but such angle is not present in the graph.");
      return;
    }

    this.angles.splice (anglePositionInArray, 1);

    this.angleGlyphMeshes.children.splice (anglePositionInArray, 1);
  }

  // TODO remove methods for Node and Edge

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

//Graph.prototype.removeFromRendering = function()
//{
//
//};
//
//Graph.prototype.addToRendering = function()
//{
//
//};

  // ok
  show ()
  {
    this.visible = true;
    this.glyphsSceneGraphRoot.visible = true;
  }

  // ok
  hide ()
  {
    this.visible = false;
    this.glyphsSceneGraphRoot.visible = false;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  raycast (raycaster, intersects)
  {
    for (var i = 0; i < this.nodes.length; i++)
    {
      this.nodes[i].raycast (raycaster, intersects);
    }

    for (var i = 0; i < this.edges.length; i++)
    {
      this.edges[i].raycast (raycaster, intersects);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // DESTROYING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  kill ()
  {
    // TODO implement

    console.log ("Killed graph.");

    this.hide ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // GETTERS / SETTERS
  //////////////////////////////////////////////////////////////////////////////

  // ok
  /**
   *
   * @returns {?Graph.Node}   either last added node into the graph, or NULL if graph contains no nodes
   */
  getLastNode ()
  {
    if (this.nodes.length === 0)
    {
      return null;
    }
    else
    {
      return this.nodes[this.nodes.length - 1];
    }
  }

  // ok
  /**
   *
   * @returns {?Graph.Node}   either second last added node into the graph, or NULL if graph contains 0 or just 1 node
   */
  getSecondLastNode ()
  {
    if (this.nodes.length < 2)
    {
      return null;
    }
    else
    {
      return this.nodes[this.nodes.length - 2];
    }
  }

  // ok
  /**
   *
   * @returns {boolean}   TRUE if the graph contains 2 and more nodes, FALSE if it contains 0 or 1 nodes
   */
  hasMoreThanOneNode ()
  {
    return (this.nodes.length > 1);
  }

  //////////////////////////////////////////////////////////////////////////////
  //
  //////////////////////////////////////////////////////////////////////////////

  // TODO not yet, but will be handled differently
  /**
   * Destroys all graphs of given type. Used mainly for "clear all measurements" functionality.
   *
   * @param {Graph.GraphTypes}  graphType   all graphs of this type (e.g. Graph.GraphTypes.DISTANCE_GRAPH) will be destroyed
   */
  static killAllGraphsOfType (graphType)
  {
    var graphs = Graph.graphsByType[graphType];

    // call their kill() function which makes them invisible on the Three.js level or something like that
    for (var i = 0; i < graphs.length; i++)
    {
      graphs[i].destroy ();
    }

    // clear corresponding array
    graphs = [];
  }

  //////////////////////////////////////////////////////////////////////////////
  // MERGING GRAPHS
  //////////////////////////////////////////////////////////////////////////////

  // depr, we won't support joining graphs
  /**
   * Merges two graphs together. A new graph is created.
   *
   * @param {Graph} firstGraph
   * @param {Graph} secondGraph
   */
  static _merge (firstGraph, secondGraph)
  {
    // (note: we could have merged the second graph into the first, but considering future and support of undo functionality,
    //        the approach of new graphs seems better - we can easily retrieve old graphs)

    var mergedGraph = new Graph (
      {
        masterCamera: firstGraph._masterCamera,
      }
    );

    // TODO rather temporary solution: hide merged graphs so they are not displayed anymore; would be better to remove them from scene/parent rendering object as well
    firstGraph.hide ();
    secondGraph.hide ();

    ////////////////////////////////////////////////////////
    // NODE MERGING
    ////////////////////////////////////////////////////////

    for (var i = 0; i < firstGraph.nodes.length; i++)
    {
      firstGraph.nodes[i].parentGraph = mergedGraph;

      mergedGraph.nodes.push (firstGraph.nodes[i]);
      mergedGraph.nodeGlyphMeshes.push (firstGraph.nodeGlyphMeshes[i]);
    }

    for (var i = 0; i < secondGraph.nodes.length; i++)
    {
      secondGraph.nodes[i].parentGraph = mergedGraph;

      mergedGraph.nodes.push (secondGraph.nodes[i]);
      mergedGraph.nodeGlyphMeshes.push (secondGraph.nodeGlyphMeshes[i]);
    }

    ////////////////////////////////////////////////////////
    // EDGE MERGING
    ////////////////////////////////////////////////////////

    // TODO add merging of angleGlyphs

    for (var i = 0; i < firstGraph.edges.length; i++)
    {
      mergedGraph.edges.push (firstGraph.edges[i]);
      mergedGraph.edgeGlyphMeshes.push (firstGraph.edgeGlyphMeshes[i]);
    }

    for (var i = 0; i < secondGraph.edges.length; i++)
    {
      mergedGraph.edges.push (secondGraph.edges[i]);
      mergedGraph.edgeGlyphMeshes.push (secondGraph.edgeGlyphMeshes[i]);
    }

    ////////////////////////////////////////////////////////
    // SETTINGS
    ////////////////////////////////////////////////////////

    // TODO what about forceDisplayDistances etc.?

    ////////////////////////////////////////////////////////

    // TODO maybe recompute some total distances in the graph if necessary

    // TODO the merged graph should be in the same object/scene as were the first and second graph

    return mergedGraph;
  }

}

// depr?
// TODO extracted here just for dev so we can get rid of Util.js
/**
 * https://www.reddit.com/r/javascript/comments/2qtgyt/multiple_inheritance_in_javascript/
 *
 * @param classToEnrich
 * @param mixinClass
 */
function augment_graph (classToEnrich, mixinClass)
{
  var keys = Object.keys (mixinClass.prototype);

  for (var i = 0, len = keys.length; i < len; i++)
  {
    classToEnrich.prototype[keys[i]] = mixinClass.prototype[keys[i]];
  }
}

// TODO commented out because of refactor
//augment_graph (Graph, EventReceiver);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Total number of Graph instances which have been created so far.
 *
 * @type {number}
 */
Graph._cntInstances = 0;

// depr, diff
Graph.GraphTypes =
{
  // "true" graphs
  DISTANCE_GRAPH: 0,
  ANGLE_GRAPH:    1,
  AREA_GRAPH:     2,
  POINT_QUERY:    3,

  // graphs abused for some other reason
  CAMERA_TARGET:  4,
  UNDEFINED_GRAPH_TYPE: 5
};

/**
 * Limit of nodes for angle graph. Set to 3 - minimum nodes needed for determining an angle.
 *
 * @type {number}
 */
Graph.NODE_LIMIT_ANGLE_GRAPH = 3;

/**
 * Array holding ALL Graph instances, regardless of their type.
 *
 * @type {Graph[]}
 */
Graph.graphs = [];

/**
 * Object which is keyed by Graph.GraphTypes values.
 *
 * Example:
 *
 * Graph.graphsByType[Graph.GraphTypes.DISTANCE_GRAPH] = array with graphs that measure distance
 *
 *
 * @type {{}}
 */
Graph.graphsByType = {};

//Graph.GraphTypes.__enumNames = Util.getEnumKeys (Graph.GraphTypes);

// for each graph type, create an empty array where graphs of that type will be stored
(function()
{
  const graphTypesKeys = Object.keys (Graph.GraphTypes);

  for (var i = 0; i < graphTypesKeys.length; i++)
  {
    var currentGraphTypeName = Graph.GraphTypes [ graphTypesKeys[i] ];
    Graph.graphsByType[currentGraphTypeName] = [];
  }
})();

////////////////////////////////////////////////////////////////////////////////
// DEFINED PROPERTTES
////////////////////////////////////////////////////////////////////////////////

// TODO temporary solution before we rename all .visible to .active
Object.defineProperty (Graph.prototype,
    "active",
    {
      set: function (value)
      {
        console.error ("This is probably an error. You should replace 'visible' property in Graph.js by 'active'.");

        this.visible = value;
      },

      get: function()
      {
        return this.visible;
      }
    });

////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////

Graph.Node = class
{
  // TODO pass info using {} rather than this list of arguments
  /**
   *
   * @param {Vector3}                         [position]
   * @param {Glyph}                             [glyphType]   class of glyph that should be created
   * @param {GlyphOptions}  [material]   options passed to the constructor defined by glyphType
   * @param {number}                                [globalPointIndex]
   * @param {boolean}                               [doNotCallNodeAddCallback=false]    if TRUE, then callback which should be executed when a node is added into a graph will NOT be executed (this is useful e.g. in the case of the first created node during PointQuery mode, since the first node is kind of a dummy node)
   */
  constructor ({position, glyphType = SpriteGlyph,
                 material = SpriteGlyph.Options.GraphNodeOptions, globalPointIndex,
                 doNotCallNodeAddCallback, picking, appControl, masterCamera})
  {
    this.picking = picking;
    this.appControl = appControl;

    /**
     *
     * @type {number}
     */
    this.id = Graph.Node._cntInstances++;

    this._masterCamera = masterCamera;

    ///**
    // * Called when a node is added. Set by Graph.addNode().
    // *
    // * @type {function}
    // */
    //this.addCallback = null;
    //

    /**
     * Called when a node is removed from the Graph.
     *
     * IMPORTANT:
     * Currently, the system is that we have addNodeCallback on Graph. It is expected that such callback does not do any specific node things.
     * But, the removeNodeCallback aka removeCallback often does node specific things, so we have it in Graph.Node.
     *
     * Also, this is currently not set using constructor. Actually, it it just used during point query now.
     *
     * @type {Function}
     */
    this.removeNodeCallback = null;

    /**
     *
     * @type {Function}
     */
    this.removeNodeTemporaryCallback = null;

    /**
     *
     * @type {boolean}
     */
    this.doNotCallNodeAddCallback = doNotCallNodeAddCallback;

    /**
     * If the node was created using position of some pointcloud point (... very likely), then this contains global index
     * of such point. This is currently used for purposes of PointQueryTable - we need to know which table row we shall
     * delete when this node is deleted.
     *
     * @type {number}
     */
    this.globalPointIndex = globalPointIndex;

    // TODO probably not used yet
    /**
     *
     * @type {boolean}
     */
    this.active = true;

    //this.active = true;

    /**
     * Into which graph this node belongs.
     *
     * @type {Graph}
     */
    this.parentGraph = null;

    /**
     *
     * @type {Vector3}
     */
    this.position = position || new THREE.Vector3 ();

    /**
     *
     * @type {Graph.Edge[]}
     */
    this.edges = [];

    /**
     *
     * @type {string}
     */
    this.caption = "...";

    ////////////////////////////////////////////////////////
    // GLYPHS
    ////////////////////////////////////////////////////////

    /**
     *
     * @type {Glyph|SpriteGlyph}
     */
    //this.pointGlyph = Util.isInitialized(material) ? Glyph3D.createCustom  (this, this, material)
    //                                               : Glyph3D.createDefault (this, this);

    // //this.pointGlyph = SpriteGlyph.createDefault (this, this);
    // // if specific material options have been passed, create appropriate material, otherwise create default Point Glyph
    // this.pointGlyph = material ? material.__glyphClass.createCustom (this, this, material)
    //   : SpriteGlyph.createCustom (this, this, SpriteGlyph.graphPointOptions);
    // //: Glyph3D.createDefault (this, this); // we don't use Glyph3D for graph nodes anymore

    //this.pointGlyph = SpriteGlyph.createDefault (this, this);
    // if specific material options have been passed, create appropriate material, otherwise create default Point Glyph

    this.pointGlyph = new glyphType (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: Controller._instance,
        options: material,
      });

    // this.pointGlyph = material ? new material.__glyphClass (this, this, material) // TODO this may cause problems...
    //                            : new SpriteGlyph (this, this, SpriteGlyph.Options.GraphNodeOptions);

    //: Glyph3D.createDefault (this, this); // we don't use Glyph3D for graph nodes anymore

    /**
     *
     * @type {TextGlyph}
     */
    //this.valueGlyph = TextGlyph.createCustom (this, this, TextGlyph.Options.GraphNodeCaptionOptions, TextGlyph.Options.GraphNodeCaptionFontOptions, this.caption);
    this.valueGlyph = new TextGlyph (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: Controller._instance,
        options: TextGlyph.Options.GraphNodeCaptionOptions,
        textOptions: TextGlyph.Options.GraphNodeCaptionFontOptions,
        caption: this.caption,
      });

    /**
     * List of glyphs used by the node.
     *
     * @type {Glyph[]}
     */
    this.glyphs = [
      this.pointGlyph, // TODO beware of the order! if the value glyph looks fucked up, then include it first when it has same position as 3d glyph, or offset its position so the point glyph and value glyph positions wont clash with themselves
      this.valueGlyph,
    ];

    // TODO hack
    // initial visibility is false, must be set explicitly to true
    this.valueGlyph.glyphMesh.visible = false;

    /**
     * Object which contains all glyphs used for visualization of this class.
     *
     * @type {Object3D}
     */
    this.glyphMeshes = Glyph.createGlyphCollection (this.glyphs);

    ////////////////////////////////////////////////////////

    /**
     * Position of the node when we have starting its dragging. If we abort dragging, node will restore its position
     * using this data.
     *
     * @type {Vector3}
     * @private
     */
    this._dragStartPosition = new THREE.Vector3 ();

    ////////////////////////////////////////////////////////

    Graph.Node.nodes.push (this);
  }

  //////////////////////////////////////////////////////////////////////////////
  // SHOWING/HIDING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  setVisibility (visible)
  {
    this.glyphMeshes.visible = visible;
  }

  // ok
// TODO also add this method for Edge etc.
  hide ()
  {
    this.setVisibility (false);
  }

  // ok
  show ()
  {
    this.setVisibility (true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // COMPUTING ANGLE
  //////////////////////////////////////////////////////////////////////////////

  // TODO not yet
  /**
   * Creates an Angle object which can measure angle between this node and its 2 neighbours.
   *
   * Note: currently supports only 2 neighbors.
   */
  createAnglesToNeighbors ()
  {
    // TODO currently works only for really simple graph, i.e. /\__/, in graph theory: trees with maximum degree of 2 or something like that

    // TODO watch for duplicities?

    if (this.edges.length > 2)
    {
      console.error ("Watch out, createAnglesToNeighbors() is currently implemented so it support only really simple graphs (node can have max two neighbors). This node has more neighbors, the thing will not work properly.");
    }

    if (this.edges.length === 2)
    {
      var angle = new Graph.Angle (this.edges[0], this.edges[1], this._masterCamera, this);

      this.edges[0].associatedAngles.push (angle);
      this.edges[1].associatedAngles.push (angle);

//  for (var i = 0; i < this.edges.length; i++)
//  {
//    this.edges[i].associatedAngles.push (angle);
//  }
    }
    else
    {
      console.log ("no angle comp, edges: " + this.edges.length);
    }

  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING NODE POSITION
  //////////////////////////////////////////////////////////////////////////////

  // ok
  updateCaption (newCaption)
  {
    this.caption = "  " + newCaption + "  "; // the empty spaces are necessary, otherwise small numbers such as "1" would render bad
    //this.caption = "hhh"; // the empty spaces are necessary, otherwise small numbers such as "1" would render bad

    // update caption rendering
    if (this.valueGlyph)
    {
      this.valueGlyph.updateText (this.caption);
    }
  }

//Object.defineProperty(Graph.Node.prototype, "position", {
//  set: function (val)
//       {
//         if (this.id === 1)
//         {
//           console.log("setting temp node val to: ", val);
//         }
//       }
//});

  // ok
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
    this.pointGlyph.updatePosition (newPosition); // maybe we dont have to pass the argument?

    // update position of the caption
    this.valueGlyph.updatePosition ();

    this._updateAllConnectedEdges ();

    this.parentGraph.updateGraph ();

    //this._updateAssociatedAngles();
  }

  // ok, altered
  _updateAllConnectedEdges ()
  {
    for (var i = 0; i < this.edges.length; i++)
    {
      var graphEdge = this.edges[i];

      graphEdge.updateEdge ();
    }
  }

// edges do this
//Graph.Node.prototype._updateAssociatedAngles = function()
//{
//  for (var i = 0; i < this.associatedAngles.length; i++)
//  {
//    var associatedAngle = this.associatedAngles[i];
//
//    associatedAngle.updateAngle();
//  }
//};

  //////////////////////////////////////////////////////////////////////////////
  // NODE MODIFICATION/REMOVAL
  //////////////////////////////////////////////////////////////////////////////

  // ok
  /**
   * Call this method to remove a node from the graph.
   */
  removeNode ()
  {
    // remove all connected edges TODO /suppress split testing, so we won't do multiple tests/
    for (var i = 0; i < this.edges.length; i++)
    {
      this.edges[i].removeEdge ();
    }

    // remove node
    this.parentGraph._removeNode (this);

    if (this.removeNodeCallback)
    {
      this.removeNodeCallback ();
    }
  }

  // ok
  removeNodeTemporary ()
  {
    //this.hide();

    if (this.removeNodeTemporaryCallback)
    {
      this.removeNodeTemporaryCallback ();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EDGE ADDING/REMOVING
  //////////////////////////////////////////////////////////////////////////////

  // depr, diff
  /**
   * Adds an edge to the node.
   *
   * @param     {Graph.Edge} edge
   * @private
   */
  _addEdge (edge)
  {
    this.edges.push (edge);

    // (note: do not add edge to the graph there!)
  }

  // depr, diff
  /**
   * Removes edge from node's edge list.
   *
   * @param {Graph.Edge} edge
   * @private
   */
  _removeEdge (edge)
  {
    var edgePositionInArray = this.edges.indexOf (edge);

    if (edgePositionInArray === -1)
    {
      console.error ("Tried to remove Edge (id=" + edge.id + ") from the Node (id=" + this.id + "), but such edge is not present in the node's edge list.");
      return;
    }

    this.edges.splice (edgePositionInArray, 1);
  }

  //////////////////////////////////////////////////////////////////////////////
  // ANGLE REMOVAL
  //////////////////////////////////////////////////////////////////////////////


  //////////////////////////////////////////////////////////////////////////////
  //
  //////////////////////////////////////////////////////////////////////////////


  /*Graph.Node.prototype.updateNode = function()
  {
    if (this)
  };*/
//
///**
// * Updates displayed text caption of the edge.
// *
// * @param {string} [newCaption]
// */
//Graph.Node.prototype.updateCaption = function (newCaption)
//{
//  // assume static caption
//
//  if (Util.isInitialized (newCaption))
//  {
//    this.caption = newCaption;
//  }
//
//  // update caption rendering
//  if (Util.isInitialized (this.valueGlyph))
//  {
//    this.valueGlyph.updateText (this.caption);
//  }
//};

  // REGULAR UPDATE CALLBACK

  // ok
  /**
   * This is regular callback which is present also in a lot of another objects. It is called each frame and performs
   * computations related to the Node if necessary.
   */
  update ()
  {
    if (!this.active)
    {
      return;
    }

    for (var i = 0; i < this.glyphs.length; i++)
    {
      this.glyphs[i].update ();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  raycast (raycaster, intersects)
  {
    for (var i = 0; i < this.glyphs.length; i++)
    {
      this.glyphs[i].raycast (raycaster, intersects);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // ok
  onMouseOver (event)
  {
    if (!this.parentGraph.allowMouseOverAndOut)
    {
      return;
    }

    this.pointGlyph.onMouseOver ();
  }

  // ok
  onMouseOut (event)
  {
    if (!this.parentGraph.allowMouseOverAndOut)
    {
      return;
    }

    this.pointGlyph.onMouseOut ();
  }

  // ok
  onMouseDragStart (event)
  {
    if (!this.parentGraph.allowDragging)
    {
      return;
    }

    this._dragStartPosition.copy (this.position);
  }

  // ok
  onMouseDragAbort (event)
  {
    if (!this.parentGraph.allowDragging)
    {
      return;
    }

    // restore position of the node at the beginning of dragging
    this.updatePosition (this._dragStartPosition);
  }

  // ok
  onMouseRightClick (event)
  {
    if (this.appControl.mouse.dragging)
    {
      this.onMouseDragAbort ();
    }
  }

  // ok
  onMouseDrag (event)
  {
    if (!this.parentGraph.allowDragging)
    {
      return;
    }

    var pointCloudIntersection = this.picking.pickPointUnderCoordinates (this.appControl.mouse.getPointPickingCoordinates());

    // no intersection in pointcloud (e.g. mouse is not over the pointcloud at all)
    if (!pointCloudIntersection)
    {
      return false;
    }

    //this.updatePosition (picking.pickPointUnderCoordinates());
    this.updatePosition (pointCloudIntersection.position);
  }


  //////////////////////////////////////////////////////////////////////////////
  // --- STATIC METHODS ---
  //////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EDGE ADDING/REMOVING
  //////////////////////////////////////////////////////////////////////////////

  // depr, handled diff
  /**
   * Adds an edge between nodes.
   *
   * @param {Graph.Node|number} edgeStartNodeInput    reference to the starting node, or its id
   * @param {Graph.Node|number} edgeEndNodeInput      reference to the ending node, or its id
   */
  static addEdgeBetweenNodes (edgeStartNodeInput, edgeEndNodeInput, masterCamera)
  {
    var edgeStartNode, edgeEndNode, edgeStartNodeId, edgeEndNodeId;

    //////////////////////////////////////////////////////////
    // INITIALIZATION
    //////////////////////////////////////////////////////////

    // Node object given
    if (edgeStartNodeInput.constructor === Graph.Node)
    {
      edgeStartNode = edgeStartNodeInput;
      edgeStartNodeId = edgeStartNode.id;
    }
    // id of Node given
    else
    {
      edgeStartNodeId = edgeStartNodeInput;
      edgeStartNode = Graph.Node.nodes[edgeStartNodeId];
    }

    // Node object given
    if (edgeEndNodeInput.constructor === Graph.Node)
    {
      edgeEndNode = edgeEndNodeInput;
      edgeEndNodeId = edgeEndNode.id;
    }
    // id of Node given
    else
    {
      edgeEndNodeId = edgeEndNodeInput;
      edgeEndNode = Graph.Node.nodes[edgeEndNodeId];
    }

    //////////////////////////////////////////////////////////

    // TODO if this exact same edge was removed before, we will create same edge again (it will be different instance, but you know what I mean)

    //var edgeStartNode = Graph.Node.nodes[edgeStartNodeId];
    //var edgeEndNode   = Graph.Node.nodes[edgeEndNodeId];

    // validity check so we don't add already existing edges (sufficient to check edge list of just one endpoint)
    for (var i = 0; i < edgeStartNode.edges.length; i++)
    {
      var graphEdge = edgeStartNode.edges[i];

      if (
        (graphEdge.startNode.id === edgeStartNodeId) && (graphEdge.endNode.id === edgeEndNodeId) || //
        (graphEdge.startNode.id === edgeEndNodeId) && (graphEdge.endNode.id === edgeStartNodeId)    //
      )
      {
        console.warn ("Edge (" + edgeStartNodeId + "," + edgeEndNodeId + "), was not added, because such edge is already in the Node (id=" + edgeStartNode.id + ") under the (id = " + graphEdge.id + ").");
        return;
      }
    }

    // edge between nodes doesn't exist yet


    // find out which of the edge nodes is the other node
    //var thisNode = this;
    //var otherNode = (thisNode === edgeStartNode) ? edgeEndNode : edgeStartNode;

    // create the new edge
    var edge = new Graph.Edge (edgeStartNode, edgeEndNode, masterCamera);

    if (edgeStartNode.parentGraph === edgeEndNode.parentGraph)
    {
      // add edge to its endpoints (nodes)
      edgeStartNode._addEdge (edge);
      edgeEndNode._addEdge (edge);

      // add edge to their graph (can use edgeEndNode as well, since the graph is same for both)
      edgeStartNode.parentGraph._addEdge (edge);
    }
    // nodes of the edge not in the same graph - merge the graphs together so it is connected
    else
    {
      var mergedGraph = Graph._merge (edgeStartNode.parentGraph, edgeEndNode.parentGraph);

      // add edge to the merged graph
      mergedGraph._addEdge (edge);
    }

    //////////////////////////

    if (edgeStartNode.parentGraph.graphType === Graph.GraphTypes.ANGLE_GRAPH)
    {
      edgeEndNodeInput.createAnglesToNeighbors ();
    }

    /*if (edgeStartNodeInput.)
    {
      console.log(this.getLastNode());
      this.getSecondLastNode().createAnglesToNeighbors();
    }*/
  }

  // depr, handled diff
  /**
   * See Graph.Node.addEdgeBetweenNodes.
   *
   * @param edgeStartNodeInput
   * @param edgeEndNodeInput
   */
  static removeEdgeBetweenNodes (edgeStartNodeInput, edgeEndNodeInput)
  {
    // TODO this is same as in Graph.Node.addEdgeBetweenNodes(), extract to method?

    var edgeStartNode, edgeEndNode, edgeStartNodeId, edgeEndNodeId;

    //////////////////////////////////////////////////////////
    // INITIALIZATION
    //////////////////////////////////////////////////////////

    // Node object given
    if (edgeStartNodeInput.constructor === Graph.Node)
    {
      edgeStartNode = edgeStartNodeInput;
      edgeStartNodeId = edgeStartNode.id;
    }
    // id of Node given
    else
    {
      edgeStartNodeId = edgeStartNodeInput;
      edgeStartNode = Graph.Node.nodes[edgeStartNodeId];
    }

    // Node object given
    if (edgeEndNodeInput.constructor === Graph.Node)
    {
      edgeEndNode = edgeEndNodeInput;
      edgeEndNodeId = edgeEndNode.id;
    }
    // id of Node given
    else
    {
      edgeEndNodeId = edgeEndNodeInput;
      edgeEndNode = Graph.Node.nodes[edgeEndNodeId];
    }

    //////////////////////////////////////////////////////////

    // TODO also from Graph.Node.addEdgeBetweenNodes(), this is just validity check reversed
    // validity check so we don't add already existing edges (sufficient to check edge list of just one endpoint)
    for (var i = 0; i < edgeStartNode.edges.length; i++)
    {
      var graphEdge = edgeStartNode.edges[i];

      if (
        (graphEdge.startNode.id === edgeStartNodeId) && (graphEdge.endNode.id === edgeEndNodeId) || //
        (graphEdge.startNode.id === edgeEndNodeId) && (graphEdge.endNode.id === edgeStartNodeId)    //
      )
      {
        //console.warn("Edge (" + edgeStartNodeId + "," + edgeEndNodeId + "), was not added, because such edge is already in the Node (id=" + edgeStartNode.id + ") under the (id = " + graphEdge.id + ").");
        //return;
        graphEdge.removeEdge ();
        return;
      }
    }
  }

};

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 *
 * @type {number}
 */
Graph.Node._cntInstances = 0;

// TODO keep in mind that garbage collector cannot kill object which is referenced somewhere, so if we want to dispose of some node, we have to remove it also from there
/**
 *
 * @type {Graph.Node[]}
 */
Graph.Node.nodes = [];

////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////

Graph.Edge = class
{
  /**
   *
   * @param {Graph.Node}    startNode
   * @param {Graph.Node}    endNode
   * @param {MasterCamera}  masterCamera    reference to the master camera
   * @param {string|number} [staticCaption]
   */
  constructor (startNode, endNode, masterCamera, staticCaption)
  {
    this.id = Graph.Edge._cntInstances++;

    // TODO probably not used yet
    /**
     *
     * @type {boolean}
     */
    this.active = true;

    /**
     * Note: both startNode and endNode belong to the same Graph.
     *
     * @type {Graph.Node}
     */
    this.startNode = startNode;

    /**
     * Note: both startNode and endNode belong to the same Graph.
     *
     * @type {Graph.Node}
     */
    this.endNode = endNode;

    /**
     * Vector going from startNode position to endNode position.
     *
     * @type {THREE.Vector3}
     */
    this._directionVector = new THREE.Vector3 ();
    this._computeDirectionVector ();

    /**
     * Center of the edge.
     *
     * @type {THREE.Vector3}
     * @private
     */
    this.center = new THREE.Vector3 ();
    this._computeCenter ();

    /**
     *
     * @type {number}
     */
    this.length = null;
    this._computeLength ();

    ////////////////////////////////////////////////////////

    /**
     * Whether the caption of the edge is static (fixed) and won't change
     * unless forced manually.
     * Usually the captions are not static, so they update e.g. after
     * recomputation of edge direction vector.
     *
     * @type {boolean}
     */
    this._hasStaticCaption = Boolean (staticCaption);

    /**
     *
     * @type {string}
     */
    this.caption = this._hasStaticCaption ? staticCaption : null;
    this.updateCaption ();

    ////////////////////////////////////////////////////////

    /**
     * Angles which are computed using this edge. They must be updated when edge is updated.
     *
     * @type {Graph.Angle[]}
     */
    this.associatedAngles = [];

    ////////////////////////////////////////////////////////

    /**
     *
     * @type {LineSegmentGlyph}
     */
    //this.lineSegmentGlyph = LineSegmentGlyph.createDefault (this, this, this.startNode.position, this.endNode.position);

    this.lineSegmentGlyph = new LineSegmentGlyph (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: Controller._instance, // debug
        positionFirstVertex: this.startNode.position,
        positionSecondVertex: this.endNode.position,
        options: LineSegmentGlyph.Options.DefaultLineSegmentGlyphOptions,
      });

    // TODO continue with refactoring calls to glyphs with object notation

    /**
     *
     * @type {TextGlyph}
     */
    //this.valueGlyph = TextGlyph.createDefault (this, this, this.caption);
    this.valueGlyph = new TextGlyph (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: Controller._instance,
        options: TextGlyph.Options.DefaultTextGlyphOptions,
        textOptions: TextGlyph.Options.DefaultTextGlyphFontOptions,
        caption: this.caption,
      });

    /**
     * List of glyphs used by the edge.
     *
     * @type {Glyph[]}
     */
    this.glyphs =
      [
        this.lineSegmentGlyph,
        this.valueGlyph,
      ];

    /**
     * Object which contains all glyphs used for visualization of this class.
     *
     * @type {THREE.Object3D}
     */
    this.glyphMeshes = Glyph.createGlyphCollection (this.glyphs);

    ////////////////////////////////////////////////////////

    Graph.Edge.edges.push (this);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EDGE UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  /**
   * Updates displayed text caption of the edge.
   *
   * @param {string} [newCaption]
   */
  updateCaption (newCaption)
  {
    if (typeof newCaption !== "undefined")
    {
      this.caption = newCaption;
    }
    else if (!this._hasStaticCaption)
    {
      this.caption = this.length.toFixed (2);
    }
    // (do nothing with caption variable if edge has static caption, but no new caption was provided)

    // update caption rendering
    if (this.valueGlyph)
    {
      this.valueGlyph.updateText (this.caption);
    }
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

    //this.glyph.updatePosition (this.startNode.position, this.endNode.position);
    this.lineSegmentGlyph.updatePosition (this.startNode.position, this.endNode.position);
    this.valueGlyph.updatePosition ();

    //console.log("UPDATE POSITION OF EDGE " + this.id + ", center is: ");
    //console.log(this.center);

    this.updateCaption ();

    ////////////////////////////////////////////////////////
    // OTHER UPDATES WHICH DEPENDS ON THE EDGE
    ////////////////////////////////////////////////////////

    for (var i = 0; i < this.associatedAngles.length; i++)
    {
      this.associatedAngles[i].updateAngle ();
    }
  }

  // ok
  /**
   * Computes length of the edge.
   *
   * @private
   */
  _computeLength ()
  {
    this.length = this._directionVector.length ();
  }

  // ok
  /**
   * Computes direction vector of the edge.
   *
   * @private
   */
  _computeDirectionVector ()
  {
    this._directionVector.subVectors (this.endNode.position, this.startNode.position);
  }

  // ok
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
  // EDGE REMOVAL
  //////////////////////////////////////////////////////////////////////////////

  // depr
  /**
   * Removes an edge. The edge is removed from its node's edge lists, and from associated graph as well. This operation
   * cau disconnect graph (split)
   */
  removeEdge ()
  {
    // remove the edge from graph (access parent graph e.g. via startNode, but we can use also endNode)
    this.startNode.parentGraph._removeEdge (this);

    // remove the edge from its nodes
    this.startNode._removeEdge (this);
    this.endNode._removeEdge (this);

    // kill each angle which was associated with this edge
    for (var i = 0; i < this.associatedAngles.length; i++)
    {
      this.associatedAngles[i].removeAngle ();
    }

    // TODO removing the edge can (but doesn't have to) split the graph in two - we have to find connected components after this to be sure (Tarjan algorithm e.g.)
    // TODO for now, we wont do graph splitting

    console.warn ("TODO implement graph splitting.");
  }

  //////////////////////////////////////////////////////////////////////////////
  // ANGLE REMOVAL
  //////////////////////////////////////////////////////////////////////////////

  // TODO not yet
  removeAssociatedAngle (angle)
  {
    this.associatedAngles.splice (this.associatedAngles.indexOf (angle), 1);
  }

  //////////////////////////////////////////////////////////////////////////////
  // REGULAR UPDATE CALLBACK
  //////////////////////////////////////////////////////////////////////////////

  // ok
  /**
   * This is regular callback which is present also in a lot of another objects. It is called each frame and performs
   * computations related to the Edge if necessary.
   *
   */
  update ()
  {
    for (var i = 0; i < this.glyphs.length; i++)
    {
      this.glyphs[i].update ();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  // ok
  raycast (raycaster, intersects)
  {
    for (var i = 0; i < this.glyphs.length; i++)
    {
      this.glyphs[i].raycast (raycaster, intersects);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /*Graph.Edge.prototype.onMouseClick = function (event)
  {
    alert("Selected edge:" + this.id);
  };*/

  /*
  Graph.Edge.prototype.onMouseOver = function (event)
  {
    this.lineSegmentGlyph.onMouseOver();
  };

  Graph.Edge.prototype.onMouseOut = function (event)
  {
    this.lineSegmentGlyph.onMouseOut();
  };*/

  //////////////////////////////////////////////////////////////////////////////
  // --- STATIC METHODS ---
  //////////////////////////////////////////////////////////////////////////////

  // depr
  // TODO maybe this new function would be useful in Graph.Edge/Graph.Node stuff for better readibility
  /**
   * Finds node that is shared by given two edges.
   *
   * @param     {Graph.Edge}    firstEdge
   * @param     {Graph.Edge}    secondEdge
   * @returns   {?Graph.Node}               common node between two edges or NULL if they do not share any node
   */
  static _findCommonNode (firstEdge, secondEdge)
  {
    // there are 4 possible combinations in total
    if (firstEdge.startNode === secondEdge.startNode)
    {
      return firstEdge.startNode;
    }
    else if (firstEdge.startNode === secondEdge.endNode)
    {
      return firstEdge.startNode;
    }
    else if (firstEdge.endNode === secondEdge.startNode)
    {
      return firstEdge.endNode;
    }
    else if (firstEdge.endNode === secondEdge.endNode)
    {
      return firstEdge.endNode;
    }

    console.error ("Graph.Edge._findCommonNode: No common node.");

    // no common node
    return null;
  }

};

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 *
 * @type {number}
 */
Graph.Edge._cntInstances = 0;

/**
 *
 * @type {Graph.Edge[]}
 */
Graph.Edge.edges = [];

////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////

// TODO not yet
// TODO caption of angle does not update itself (same size for each camera view)
Graph.Angle = class Angle
{
  /**
   *
   * @param       {Graph.Edge}    firstEdge
   * @param       {Graph.Edge}    secondEdge
   * @param       {?Graph.Node}   [commonNode]    node shared by the given edges; can be even NULL in theory, but I don't see much use of computing such angle
   */
  constructor (firstEdge, secondEdge, masterCamera, commonNode)
  {
    /**
     *
     * @type {number}
     */
    this.id = Graph.Angle._cntInstances++;

    this._masterCamera = masterCamera;

    /**
     *
     * @type {boolean}
     */
    this.active = true;

    /**
     *
     * @type {Graph.Edge}
     */
    this.firstEdge = firstEdge;

    /**
     *
     * @type {Graph.Edge}
     */
    this.secondEdge = secondEdge;

    /**
     * We want to know common node between the edges for caption position.
     *
     * @type {Graph.Node}
     */
    this.commonNode = commonNode || Graph.Edge._findCommonNode (firstEdge, secondEdge);

    ////////////////////////////////////////////////////////
    // CORRECTLY ORIENTED EDGE VECTORS, ANGLE CAPTION
    ////////////////////////////////////////////////////////

    /**
     * Edge which slices the angle in two halves. Essentialy, it is vector addition of first and second edge.
     * Used for computing position of the angle glyph caption.
     *
     * @type {THREE.Vector3}
     */
    this.bisectionVector = new THREE.Vector3 ();

    /**
     * Position of angle caption.
     *
     * @type {THREE.Vector3}
     */
    this.angleCaptionPosition = new THREE.Vector3 ();

    /**
     * Vector going FROM the common node, i.e. going "out" to the space.
     * It is either direction vector of first edge, or its opposite (-direction vector).
     *
     * @type {THREE.Vector3}
     */
    this.firstEdgeVectorOutFromCommonNode = new THREE.Vector3 ();

    /**
     * Vector going FROM the common node, i.e. going "out" to the space.
     * It is either direction vector of second edge, or its opposite (-direction vector).
     *
     * @type {THREE.Vector3}
     */
    this.secondEdgeVectorOutFromCommonNode = new THREE.Vector3 ();

    this._computeBisectionAndCorrectlyOrientedEdgeVectors ();

    ////////////////////////////////////////////////////////

    /**
     * Value of the angle in radians.
     *
     * @type {number}
     */
    this.value = null;
    this._computeValue ();

    /**
     * Value of angle between firstEdge and secondEdge in radians.
     *
     * @type {string}
     */
    this.caption = null;
    this.updateCaption ();

    /**
     * Used for displaying value of the angle.
     *
     * @type {TextGlyph}
     */
    //this.valueGlyph = TextGlyph.createCustom (this, this, TextGlyph.Options.AngleMeasurementCaptionOptions, TextGlyph.Options.AngleMeasurementCaptionFontOptions, this.caption);
    this.valueGlyph = new TextGlyph (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: Controller._instance,
        options: TextGlyph.Options.AngleMeasurementCaptionOptions,
        textOptions: TextGlyph.Options.AngleMeasurementCaptionFontOptions,
        caption: this.caption,
      });


    /**
     * List of glyphs used by the angle.
     *
     * @type {Glyph[]}
     */
    this.glyphs =
      [
        this.valueGlyph,
      ];

    /**
     * Object which contains all glyphs used for visualization of this class.
     *
     * @type {THREE.Object3D}
     */
    this.glyphMeshes = Glyph.createGlyphCollection (this.glyphs);

    ////////////////////////////////////////////////////////

    // TODO move elsewhere
    this.commonNode.parentGraph._addAngle (this);

    Graph.Angle.angles.push (this);
  }

  //////////////////////////////////////////////////////////////////////////////
  // ANGLE UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates displayed text caption of the angle.
   *
   */
  updateCaption ()
  {
    // (see the comment in computeAngle for that NaN)
    if (isNaN (this.value))
    {
      this.value = 0;

      // we could have just assigned value of 0, but we use this opportunity as a hot fix for the fact that the angle font is big when it first appears
      this.caption = "";
    }
    else
    {
      //this.caption = Util.radiansToDegrees (this.value).toFixed (2) + "°";
      this.caption = THREE.Math.radToDeg (this.value).toFixed (2) + "°";
    }

    // update caption rendering
    if (this.valueGlyph)
    {
      this.valueGlyph.updateText (this.caption);
    }
  }

  /**
   * Updates the angle.
   */
  updateAngle ()
  {
    this._computeBisectionAndCorrectlyOrientedEdgeVectors ();
    this._computeValue ();

    //this.lineSegmentGlyph.updatePosition (this.startNode.position, this.endNode.position);
    this.valueGlyph.updatePosition ();

    this.updateCaption ();
  }

  /**
   * Computes value of the angle.
   *
   * @private
   */
  _computeValue ()
  {
    // note: watch out that you have up-to-date firstEdgeVectorOutFromCommonNode and secondEdgeVectorOutFromCommonNode, i.e. _computeBisectionAndCorrectlyOrientedEdgeVectors() was called right before
    this.value = this.firstEdgeVectorOutFromCommonNode.angleTo (this.secondEdgeVectorOutFromCommonNode);

    // it can happen that the result is NaN when the second and third node have identical position (this happens when measuring, by the way)
    /*if (isNaN (this.value))
    {
      this.value = 0;
    }*/
  }

  /**
   * Computes bisection (vector that slices angle in half) and position for angle caption.
   * Also computes "correctly" oriented edge vectors and saves them into xxxEdgeVectorOutFromCommonNode.
   * This is necessary, we need vectors oriented as going OUT from the common node, otherwise our angle computations
   * would be incorrect.
   *
   * @private
   */
  _computeBisectionAndCorrectlyOrientedEdgeVectors ()
  {
    // (original label position computation)
    // we need to retrieve previous and next points (in context of the angle; also it does not matter which from the two neighbor points/nodes are previous or next, i.e. order does not matter)
    var previousPoint = this.firstEdge.endNode.position;
    var nextPoint = this.secondEdge.endNode.position;
    var point = this.commonNode.position;

    // for now, assume that edges are stored as going FROM the common node
    this.firstEdgeVectorOutFromCommonNode.copy (this.firstEdge._directionVector);
    this.secondEdgeVectorOutFromCommonNode.copy (this.secondEdge._directionVector);

    // the first edge is stored as going INTO the common node, so we need its reversed direction vector
    if (this.firstEdge.startNode !== this.commonNode)
    {
      this.firstEdgeVectorOutFromCommonNode.multiplyScalar (-1);

      // (original label position computation)
      previousPoint = this.firstEdge.startNode.position;
    }

    // same as above, reverse too
    if (this.secondEdge.startNode !== this.commonNode)
    {
      this.secondEdgeVectorOutFromCommonNode.multiplyScalar (-1);

      // (original label position computation)
      nextPoint = this.secondEdge.startNode.position;
    }

    // CURRENTLY MY COMPUTATION - NOT ACTIVE
    // my label position computation - it is a little off
    this.bisectionVector.addVectors (this.firstEdgeVectorOutFromCommonNode, this.secondEdgeVectorOutFromCommonNode);
    //this.angleCaptionPosition.copy (this.bisectionVector).multiplyScalar(0.1).add (this.commonNode.position);


    // (original label position computation) - CURRENTLY ACTIVE

    var dir = nextPoint.clone ().sub (previousPoint);
    dir.multiplyScalar (0.5);
    dir = previousPoint.clone ().add (dir).sub (point).normalize ();

    var dist = Math.min (point.distanceTo (previousPoint), point.distanceTo (nextPoint));
    dist = dist / 9;

    var labelPos = point.clone ().add (dir.multiplyScalar (dist));
    this.angleCaptionPosition.copy (labelPos);
  }

  //////////////////////////////////////////////////////////////////////////////
  // REGULAR UPDATE CALLBACK
  //////////////////////////////////////////////////////////////////////////////

  /**
   * This is regular callback which is present also in a lot of another objects.
   * It is called each frame and performs computations related to
   * the Angle if necessary.
   */
  update ()
  {
    if (!this.active)
    {
      return;
    }

    for (var i = 0; i < this.glyphs.length; i++)
    {
      this.glyphs[i].update ();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // DESTROYING
  //////////////////////////////////////////////////////////////////////////////

  removeAngle ()
  {
    this.active = false;

    // remove angle glyphs
    this.commonNode.parentGraph._removeAngle (this);

    // remove angle objects from edges
    this.firstEdge.removeAssociatedAngle (this);
    this.secondEdge.removeAssociatedAngle (this);
  }
};

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 *
 * @type {number}
 */
Graph.Angle._cntInstances = 0;

/**
 *
 * @type {Graph.Angle[]}
 */
Graph.Angle.angles = [];

////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// TESTING
////////////////////////////////////////////////////////////////////////////////

Graph.test = function ({picking = Picking._instance, appControl = Controller._instance})
{
  try
  {


  var graph = new Graph(
    {
      masterCamera: MasterCamera._instance,
    }
  );

  var node0 = new Graph.Node({
    position: new THREE.Vector3(0,0,0),

    picking: picking,
    appControl: appControl,
    masterCamera: MasterCamera._instance,
  });

  var node1 = new Graph.Node({
    position: new THREE.Vector3(4,4,4),

    picking: picking,
    appControl: appControl,
    masterCamera: MasterCamera._instance,
  });

  var node2 = new Graph.Node(
    {
      position: new THREE.Vector3(7,7,5),

      picking: picking,
      appControl: appControl,
      masterCamera: MasterCamera._instance,
    });

  var testInsertion = function()
  {
    graph.addNode (node0);
    graph.addNode (node1);
    graph.addNode (node2);

    console.log("3 nodes should have been added.");
  };

  var testInsertionExist = function()
  {
    graph.addNode (node0);

    console.log("Nothing should have happened (tried to add element already in graph).");
  };

  var testRemoval = function()
  {
    node1.removeNode();

    console.log("Middle node should have been deleted.");
  };

  var testRemovalNonExist = function()
  {
    graph.removeNode (node1);

    console.log("Nothing should have happened (tried to remove non-existing element).");
  };

  var testAddEdge = function()
  {
    Graph.Node.addEdgeBetweenNodes (node0.id, node1.id, MasterCamera._instance);
  };

  var testRemoveEdge = function()
  {
    Graph.Edge.edges[0].removeEdge();
  };

  testInsertion();
  testAddEdge();
  //Graph.Node.nodes[0].updatePosition (new THREE.Vector3(0,6,0));

  return {
    graph: graph,
    node0: node0,
    node1: node1,
    node2: node2,
    testInsertion: testInsertion,
    testInsertionExist: testInsertionExist,
    testRemoval: testRemoval,
    testRemovalNonExist: testRemovalNonExist,
    testAddEdge: testAddEdge,
    testRemoveEdge: testRemoveEdge
  };
  }
  catch (exception)
  {
    console.error ("exception: ");
    console.error (exception);
  }
};

export {Graph};