import {MeasurementGraph, GraphTypes} from "./MeasurementGraph.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Graph for measuring angle between 3 points. The angle measured is determined
 * by CCW order of vertices (TODO verify this).
 *
 * Note:
 * Although we can (technically) measure angles e.g. also in distance graph,
 * where there are multiple nodes, the problem is that due to the fact that
 * all graph nodes may not (and most of the time they won't) lie in a plane,
 * we won't know which angle we should measure at each node (if inner, or
 * outer); as far as I know, there's no way we can know that (without the user
 * manually specifying this for each node, of course..).
 */
class AngleMeasurementGraph extends MeasurementGraph
{
  constructor ()
  {
    super ({
      ...arguments[0],

      graphType: GraphTypes.ANGLE_GRAPH,
    });

    // TODO UPDATE: kill, we now have graphType
    // TODO do similar for area graph, distance graph, etc.... or make a .type?
    this._isAngleGraph = true;
  }

  updateGraph()
  {
    if (this.measurementNodes[0].getOppositeEdge())
    {
      this.measurementNodes[0].getOppositeEdge().hide();
    }

    if (this.getNodesCount() === 3)
    {
      // hide first and last node's angle glyphs, we only want and need
      // the middle one whose angle interests us
      this.measurementNodes[0].hideAngleGlyphs();
      this.measurementNodes[2].hideAngleGlyphs();
    }
  }

  static getNewGraphOptionsObject()
  {
    const options =
      {
        ensureFirstAndLastNodeAreConnected: true,
      };

    return options;
  }

  // TODO opposite edge doesnt work, and we measure angle at bad node

  // TODO implement also in other classes
  canInsertMoreNodes()
  {
    // < 3 normally, but don't forget that we already have 3 nodes in the graph
    // when the second one was confirmed - the third one is "temporary" (active)
    // and reacts to mouse move
    if (this.getNodesCount() < 4)
    {
      return true;
    }

    return false;

    //return true;
  }


  // TODO incorporate logic of graph insertion directly into classes?
  //  ... we cannot have it on prototype (or can we?) Yes, we can. When we invoke
  // the graph insertion, the graph already will contain at least one node, since
  // we need a node to visualize where the node would be placed if the user
  // clicks. Note: that first node will be initially placed to infinity or something like that
  // so it's not visible at the wrong location when the user clicks the button in UI.
}

////////////////////////////////////////////////////////////////////////////////

export {AngleMeasurementGraph};
