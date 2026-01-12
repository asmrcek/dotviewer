import {MeasurementGraph, GraphTypes} from "./MeasurementGraph";

import {MasterCamera} from "../view/MasterCamera";
import {DotviewerAppMain} from "../app/DotviewerAppMain";

////////////////////////////////////////////////////////////////////////////////

// TODO total distance caption for dist graph.

/**
 * Graph for measuring distances between points. The distances are displayed
 * on edges. The graph shape can be either a tree with a maximum node degree
 * of 2, or a cycle.
 *
 * Examples:
 * (o are nodes, numbers are supposed distance between points)
 *
 * (tree shape, aka polyline):
 *
 *   3.9  2.8
 * o----o---o
 *           \
 *            \ 4.1
 *             \
 *              \  5.0
 *               o-----o
 *
 * (cycle shape):
 *
 * o-------o
 * \        \
 *  \        o
 *   \      /
 *    o----o
 */
class DistanceMeasurementGraph extends MeasurementGraph
{
  constructor ()
  {
    super ({
      ...arguments[0],

      graphType: GraphTypes.DISTANCE_GRAPH,
    });
  }

  updateGraph()
  {
    // nothing?
  }

  canInsertMoreNodes()
  {
    return true;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {DistanceMeasurementGraph};
