"use strict";

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

// TODO will be depr

import {EventInfo} from "../control/EventInfo";
import {KeyConstants} from "../control/KeyConstants";

/**
 *
 * @param       {Graph.GraphTypes}    graphType
 * @constructor
 */
class GraphInsertion
{
  constructor ({graphType, picking, appControl, masterCamera})
  {
    /**
     * @type {Picking}
     */
    this.picking = picking;

    this._masterCamera = masterCamera;

    /**
     * @type {Controller}
     */
    this.appControl = appControl;

    /**
     *
     * @type {!Graph[]}
     */
    this.graphs = Graph.graphs;

    /**
     *
     * @type {Graph.GraphTypes}
     */
    this.graphType = graphType;

    /**
     *
     * @type {Graph}
     */
    this.currentGraph = null;
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  onCameraNavigationForceStart ()
  {
    this.removeLastAddedNode (false);
  }

  onCameraNavigationForceEnd ()
  {
    this._addNodeAtMousePosition ();
  }

  onExit ()
  {
    // (prevents fail when RMB right after the mode start)
    if (this.currentGraph)
    {
      if ((this.graphType !== Graph.GraphTypes.AREA_GRAPH) && // we never delete last (temporary) node in area graph
        (this.graphType !== Graph.GraphTypes.ANGLE_GRAPH) || // we delete last node if it is not angle graph
        ((this.graphType === Graph.GraphTypes.ANGLE_GRAPH) && (this.currentGraph.nodes.length > Graph.NODE_LIMIT_ANGLE_GRAPH)) // if it is angle graph, we delete it if there are more than limit
      )
      {
        this.removeLastAddedNode (false);
      }
    }


    if (this.graphType === Graph.GraphTypes.POINT_QUERY)
    {
      Gui._instance.$pointQueryDialog.dialog ("close");

      if (this.currentGraph)
      {
        this.currentGraph.kill (); // we want to immediately throw out the graph for point query
      }
    }

    // this will ensure that on the next calling of distance measurements, new graph will be created
    // (this behavior may change in the future)
    this.currentGraph = null;

    //appMain.switchMode (DotviewerAppMain.ApplicationModes.NONE);
  }

  onAbort ()
  {
    this.abortWholeInsertion ();

    if (this.graphType === Graph.GraphTypes.POINT_QUERY)
    {
      Gui._instance.$pointQueryDialog.dialog ("close");

      if (this.currentGraph)
      {
        this.currentGraph.kill (); // we want to immediately throw out the graph for point query
      }
    }

    // this will ensure that on the next calling of distance measurements, new graph will be created
    // (this behavior may change in the future)
    this.currentGraph = null;

    //appMain.switchMode (DotviewerAppMain.ApplicationModes.NONE);
  }

  onKeyUp (event: EventInfo)
  {
    switch (event.nativeEvent.key)
    {
      case KeyConstants.Backspace:
        this.removeLastAddedNode ();
        break;
    }
  }

  onMouseMove (event: EventInfo)
  {
    //console.log("CURAK ZDE");

    if (!this.currentGraph)
    {
      this.createGraph ();
    }

    if (this.getCurrentNode ())
    {
      // set position of current node to mouse position
      this._changeNodePositionToMousePosition (this.getCurrentNode ());

      //this.getCurrentNode().hide();//TODO debug for broken measurement clicking

      // TODO the problem is that the scene is rendered also with UI overlayes, sphere glyphs etc. and these fuck up our picking image

      // TODO that shit with changingPosition = true ; UPDATE: wtf was this?
    }
    // no current node
    else
    {
      this._addNodeAtMousePosition ();
    }
  }

  createGraph ()
  {
    // no current graph, so that means we have to create a brand new one
    //if (!this.currentGraph)
    {
      console.log ("GraphInsertion.prototype.onMouseClick: creating new graph");

      /**
       * @type {GraphOptions}
       */
      var graphOptions =
        {
          graphType: this.graphType,
          masterCamera: this._masterCamera,
        };

      if (this.graphType === Graph.GraphTypes.POINT_QUERY)
      {
        // TODO we need to execute this callback on click when we FINISH moving with the point... we cannot call it on creating the node
        //graphOptions.addNodeCallback = PointQueryTable.addGraphPointNodeCallback;

        // (deprecated)
        //graphOptions.nodeCaptionAssignmentCallback = PointQueryTable.graphPointNodeCaptionAssignmentCallback;

        // note: removeNodeCallback is not registered here, but inside the addNodeCallback (see few lines above)
      }

      // create a new graph, set as current
      this.currentGraph = new Graph (graphOptions);

      // this makes it so that when we click on the pointcloud at the start of the mode, a first node is placed and the temporary node immediately follows mouse... in other words, this is ok
      // TODO but where it is placed if the mouse is NOT over the point cloud currently?
      //this._addNodeAtMousePosition();
    }
  }

  onMouseClick (event: EventInfo)
  {
    console.log ("GraphInsertion.prototype.onMouseClick");

    // is some node under the cursor?
    // --> we already should have this information available from Controllerler.ts, because it has to perform this shit to be able to handle mouseMove callbacks and such
    // UPDATE: no, we cannot use this info, because the Controllerler.ts may have initiated the picking with different objects and such

    //// no current graph, so that means we have to create a brand new one
    //if (!this.currentGraph)
    //{
    //  console.log("GraphInsertion.prototype.onMouseClick: creating new graph");
    //
    //  /**
    //   * @type {GraphOptions}
    //   */
    //  var graphOptions =
    //  {
    //    graphType: this.graphType
    //  };
    //
    //  if (this.graphType === Graph.GraphTypes.POINT_QUERY)
    //  {
    //    graphOptions.addNodeCallback = PointQueryTable.addGraphPointNodeCallback;
    //
    //    graphOptions.nodeCaptionAssignmentCallback = PointQueryTable.graphPointNodeCaptionAssignmentCallback;
    //
    //      // note: removeNodeCallback is not registered here, but inside the addNodeCallback (see few lines above)
    //  }
    //
    //  // create a new graph, set as current
    //  this.currentGraph = new Graph (graphOptions);
    //
    //  // this makes it so that when we click on the pointcloud at the start of the mode, a first node is placed and the temporary node immediately follows mouse... in other words, this is ok
    //  // TODO but where it is placed if the mouse is NOT over the point cloud currently?
    //  //this._addNodeAtMousePosition();
    //}

    if (!this.currentGraph)
    {
      this.createGraph ();
    }

    // (deprecated)
    //PointQueryTable.addGraphPointNodeCallback.call (this.getCurrentNode ());

    this._addNodeAtMousePosition ();
  }

  onMouseRightClick (event: EventInfo)
  {
    this.onExit ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // GRAPH EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Adds a new node at the mouse position (more precisely, at the position in the pointcloud which mouse cursor projects to)
   * to the graph.
   *
   * @private
   */
  _addNodeAtMousePosition ()
  {
    // add only if graph exists
    if (this.currentGraph)
    {
      console.log ("GraphInsertion.prototype._addNodeAtMousePosition: this.currentGraph exists");

      // add new point at mouse position to the graph

      var node = this._createNodeAtMousePosition ();

      if (node)
      {
        // we have to remove it now, before we add the new last node (but only remove if there are more than 2 nodes in graph, otherwise we would falsely remove the first edge of polygon)
        if ((this.graphType === Graph.GraphTypes.AREA_GRAPH) && (this.currentGraph.nodes.length > 2))
        {
          this.currentGraph.removeEdgeBetweenFirstAndLastNode ();
        }

        this.currentGraph.addNode (node);

        // we dont want to add edges in point coordinate query mode, otherwise we do
        if (this.graphType !== Graph.GraphTypes.POINT_QUERY)
        {
          this.currentGraph.addEdgeBetweenLastTwoNodes ();
        }

        // angle graphs have only 3 nodes (= 3+1 = 4 in total including the temporary node), we have reached that number, so peacefully exit
        if ((this.graphType === Graph.GraphTypes.ANGLE_GRAPH) && (this.currentGraph.nodes.length === Graph.NODE_LIMIT_ANGLE_GRAPH + 1))
        {
          this.onExit ();
        }

        if (this.graphType === Graph.GraphTypes.AREA_GRAPH)
        {
          this.currentGraph.addEdgeBetweenFirstAndLastNode ();
        }
      }
      else
      {
        //console.log("GraphInsertion.prototype._addNodeAtMousePosition: node not exists");
      }
    }
  }

  /**
   * Tries to create a node at the point to which mouse points to in the pointcloud.
   *
   * @returns {?Graph.Node}   created graph node or NULL if mouse does not point to any point in the pointcloud
   * @private
   */
  _createNodeAtMousePosition ()
  {

    var pointUnderMouse = this.picking.pickPointUnderCoordinates (this.appControl.mouse.getPointPickingCoordinates());

    //console.log("GraphInsertion.prototype._createNodeAtMousePosition:");
    //console.log(pointUnderMouse);

    if (pointUnderMouse)
    {
      //console.log("GraphInsertion.prototype._createNodeAtMousePosition: pointUnderMouse");
      if ((this.graphType === Graph.GraphTypes.POINT_QUERY) && (this.currentGraph.nodes.length === 0))
      {
        //if (this.currentGraph.nodes.length === 0)
        {
          // if this is the very first point, forbid calling of addNodeCallback, which adds point to the PointQueryTable
          return new Graph.Node ({
            position: pointUnderMouse.position,
            //material: undefined,
            globalPointIndex: pointUnderMouse.globalPointIndex,
            doNotCallNodeAddCallback: true,

            picking: this.picking,
            appControl: this.appControl,
            masterCamera: this._masterCamera,
          });
        }
      }
      else
      {
        return new Graph.Node (
          {
            position: pointUnderMouse.position,
            //material: undefined,
            globalPointIndex: pointUnderMouse.globalPointIndex,

            picking: this.picking,
            appControl: this.appControl,
            masterCamera: this._masterCamera,
          });
      }
    }
    else
    {
      //console.log("GraphInsertion.prototype._createNodeAtMousePosition: pointUnderMouse is NULL!");
      return null;
    }
  }

  /**
   * Updates position of the node with the position of pointcloud coordinate at which mouse cursor currently points to.
   *
   * @param   {Graph.Node}  node    update node, will have coordinates of pointcloud point under mouse
   * @private
   */
  _changeNodePositionToMousePosition (node)
  {
    // set position of current node to pointcloud mouse position
    var pointUnderMouse = this.picking.pickPointUnderCoordinates (this.appControl.mouse.getPointPickingCoordinates());

    if (pointUnderMouse)
    {
      node.updatePosition (pointUnderMouse.position);
    }
  }

  abortWholeInsertion ()
  {
    this.currentGraph.kill ();

    this.currentGraph = null;
  }

  /**
   *
   * @param   {boolean}     [updateNewLastNodePosition]     FALSE if this method is called from onExit() or onAbort() methods, default is TRUE
   */
  removeLastAddedNode (updateNewLastNodePosition)
  {
    // TODO currently commented out - I have realized that when we delete the point, we want to delete the last PERMANENT point (which is the second last), not the TEMPORARY one (which is the last)
    //if (this.currentGraph)
    //{
    //  this.currentGraph.deleteLastNode();
    //
    //  // if we force camera to orbit, then the abort condition for graph is no nodes left at graph (contains 0 nodes now)
    //   // if we do not force it to orbit, abort condition is that graph contains either 0 or 1 node
    //  if (!appControl.cameraNavigationForcedControl && !this.currentGraph.hasMoreThanOneNode())
    //  {
    //    //this.abortWholeInsertion();
    //    this.onAbort(); // we will call onAbort, that will abort whole insertion and change mode
    //  }
    //  // if we are forcing camera to orbit or the graph has enough nodes
    //  else
    //  {
    //    // if updateNewLastNodePosition is initialized and FALSE, we definitely don't want to call onMouseMove, since that would change position of the last point, which we don't want in such case
    //    if (!(Util.isInitialized(updateNewLastNodePosition) && !updateNewLastNodePosition))
    //    {
    //      // artificially fire mouse move event, so position of last point is updated to match current mouse position
    //      this.onMouseMove();
    //    }
    //  }
    //}

    if (this.graphType === Graph.GraphTypes.POINT_QUERY)
    {
      //this.removeSecondLastAddedNode (updateNewLastNodePosition);

      // remove second last added node
      var graphSecondLastNode = this.currentGraph.getSecondLastNode ();
      graphSecondLastNode.removeNodeTemporary ();
    }
    else
    {
      this.currentGraph.deleteLastNode ();
    }

    this._checkAbortConditionOnRemovingLastNodes (updateNewLastNodePosition);
  }

  _checkAbortConditionOnRemovingLastNodes (updateNewLastNodePosition)
  {
    // if we force camera to orbit, then the abort condition for graph is no nodes left at graph (contains 0 nodes now)
    // if we do not force it to orbit, abort condition is that graph contains either 0 or 1 node
    if (!this.appControl.cameraNavigationForcedControl && !this.currentGraph.hasMoreThanOneNode ())
    {
      //this.abortWholeInsertion();
      this.onAbort (); // we will call onAbort, that will abort whole insertion and change mode
    }
    // if we are forcing camera to orbit or the graph has enough nodes
    else
    {
      // TODO remove the double negation
      // if updateNewLastNodePosition is initialized and FALSE, we definitely don't want to call onMouseMove, since that would change position of the last point, which we don't want in such case
      if (!(!updateNewLastNodePosition))
      {
        // artificially fire mouse move event, so position of last point is updated to match current mouse position
        this.onMouseMove ();
      }
    }
  }

// now called inside removeLastAddedNode()
//
//GraphInsertion.prototype.removeSecondLastAddedNode = function (updateNewLastNodePosition)
//{
//  if (this.currentGraph)
//  {
//
//    // we need to call different callback when in point query mode
//    if (this.graphType === Graph.GraphTypes.POINT_QUERY)
//    {
//      //
//      // TODO refactor a little
//      var graphSecondLastNode = this.currentGraph.getSecondLastNode();
//      graphSecondLastNode.removeNodeTemporary();
//    }
//    else
//    {
//      this.currentGraph.deleteSecondLastNode();
//    }
//
//    //// if we force camera to orbit, then the abort condition for graph is no nodes left at graph (contains 0 nodes now)
//    //// if we do not force it to orbit, abort condition is that graph contains either 0 or 1 node
//    //if (!appControl.cameraNavigationForcedControl && !this.currentGraph.hasMoreThanOneNode())
//    //{
//    //  //this.abortWholeInsertion();
//    //  this.onAbort(); // we will call onAbort, that will abort whole insertion and change mode
//    //}
//    //// if we are forcing camera to orbit or the graph has enough nodes
//    //else
//    //{
//    //  // if updateNewLastNodePosition is initialized and FALSE, we definitely don't want to call onMouseMove, since that would change position of the last point, which we don't want in such case
//    //  if (!(Util.isInitialized(updateNewLastNodePosition) && !updateNewLastNodePosition))
//    //  {
//    //    // artificially fire mouse move event, so position of last point is updated to match current mouse position
//    //    this.onMouseMove();
//    //  }
//    //}
//
//  }
//};

  //////////////////////////////////////////////////////////////////////////////
  // GETTERS/SETTERS
  //////////////////////////////////////////////////////////////////////////////

  getCurrentNode ()
  {
    // most recently added node in current graph
    if (!this.currentGraph)
    {
      return null;
    }
    else
    {
      return this.currentGraph.getLastNode ();
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * This is function for three modes: distance, area and volume measurements and deletes all graphs created by them.
   * Used for "delete all measurements" functionality.
   */
  static deleteAllMeasurements ()
  {
    Graph.killAllGraphsOfType (Graph.GraphTypes.DISTANCE_GRAPH);
    Graph.killAllGraphsOfType (Graph.GraphTypes.ANGLE_GRAPH);
    Graph.killAllGraphsOfType (Graph.GraphTypes.AREA_GRAPH);
    Graph.killAllGraphsOfType (Graph.GraphTypes.POINT_QUERY);

    // kill the potree tool contents
    //profileTool.reset ();
  }

}



