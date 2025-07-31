import * as THREE from "three";
import {MeasurementGraph, GraphTypes} from "./MeasurementGraph";

import {DotviewerAppMain} from "../app/DotviewerAppMain";
import {MasterCamera} from "../view/MasterCamera";
import {
  cloneArrayOfVectorsWithCustomProperties,
  cloneVectorWithCustomProperties,
  MiscUtils
} from "../utils/MiscUtils";
import {
  areVectorsQuiteEqual,
  areVectorsQuiteEqualXy,
  MathUtils
} from "../utils/MathUtils";

import {TextGlyph} from "../glyphs/TextGlyph";

////////////////////////////////////////////////////////////////////////////////


function testAreaShape ()
{
  function createVectorArrayFromNormalArray (arr)
  {
    return arr.map (vectorAsArray => new THREE.Vector3().fromArray(vectorAsArray));
  }

  let vertices;

  // CASE 1
  // vertices =
  //   [
  //     // CCW direction
  //     new THREE.Vector3(0,0,0),//0
  //     new THREE.Vector3(9,4,0),//1
  //     new THREE.Vector3(8,2,1.5),//2
  //     new THREE.Vector3(6,0,2.7),//3
  //   ];

  // CASE 2 - complicated, but feasible
  // const w = 1;
  // const h = 1;
  // const d = 2;
  //
  // //    0  5
  // //    .__.
  // //   /  /
  // // 1.__.4
  // //  |  |
  // // 2.__.3
  // vertices =
  //   [
  //     // CCW direction
  //     new THREE.Vector3(0,h,d),//0
  //     new THREE.Vector3(0,h,0),//1
  //     new THREE.Vector3(0,0,0),//2
  //     new THREE.Vector3(w,0,0),//3
  //     new THREE.Vector3(w,h,0),//4
  //     new THREE.Vector3(w,h,d),//5
  //   ];

  // CASE 3 - complicated, ok
  vertices = createVectorArrayFromNormalArray ([[-0.9029754102230052, 1.0479999780654907, 1.7558748722076432], [0.6470246613025685, 1.0190000534057617, 1.727874875068666], [1.3149693310260793, 0.2590000033378608, -0.7500697970390307], [0.5920245945453664, 2.491944789886475, -0.7260698676109296], [0.35002461075782976, 4.367944717407227, 0.60187488794327], [-0.069975346326826, 3.055944681167603, 0.9308748841285726]]);

  return getAreaShape (undefined, vertices);
}


// TODO continue refactoring getAreaShape() probably, then see TODOs at the top of this file; try interactive insertion for area, here we will see if it really works or not
/*
try
{
  var [areaMatched, areaProjected, areaOriginal] = testAreaShape();
}
catch (e)
{
  throw new Error(e.stack);
}
 */
function getAreaShape (scene = DotviewerAppMain._instance.sceneDrawnOver, areaVertices)
{
  ////////////////////////////////////////////////////////
  // INITIALIZATION
  ////////////////////////////////////////////////////////

  // We perform triangulation of an area shape in a plane. However, our area
  // is 3D, thus we have to choose plane(s) to project to before we
  // attempt to triangulate. We define several planes because it can happen
  // that projections to some planes would be "bad", which happens e.g. when
  // multiple 3D points map to same (2D) point in the plane.

  const planesToProject =
    [
      // xy plane
      new THREE.Vector3 (0,0,1),

      // camera plane
      MasterCamera._instance.getCameraThree().getWorldDirection(),

      // for now, don't use xy or yz planes, triangulation algorithm expects vectors with non-zero .x and .y (we can work around this, but it's a hassle)
      //new THREE.Vector3(0,1,0), // xz plane
      //new THREE.Vector3(1,0,0), // yz plane
    ];

  // Assignment of custom id's to vertices so we can later match vertices from
  // the triangulated shape to the original vertices.
  let cntVertexCustomId = 0;
  areaVertices.forEach (vertex => vertex.vertexCustomId = cntVertexCustomId++);

  ////////////////////////////////////////////////////////
  // PROJECTING AREA VERTICES TO PLANE(S)
  ////////////////////////////////////////////////////////

  /**
   * Checks if the array of vertices contains duplicates.
   *
   * @param   {THREE.Vector3[]} verticesArray
   * @returns {boolean}                         TRUE if there are some duplicated vertices, FALSE if all vertices are unique
   */
  function doesContainDuplicatedVertices (verticesArray)
  {
    // [DEV]
    const duplicatedVerticesInfo = [];

    let cntDuplicatedVertices = 0;
    for (let i = 0; i < verticesArray.length; i++)
    {
      for (let j = 0; j < verticesArray.length; j++)
      {
        // don't check the vertex with itself
        if (i === j) continue;

        // we don't test for total equality because of number precision,
        // we rather use almost-equal tests
        const areEqual = areVectorsQuiteEqual (verticesArray[i], verticesArray[j]);

        // vertices are equal, i.e. we have found a duplicate
        if (areEqual)
        {
          cntDuplicatedVertices++;

          // [DEV]
          duplicatedVerticesInfo.push (
            {
              vertex1: cloneVectorWithCustomProperties (verticesArray[i]),
              vertex2: cloneVectorWithCustomProperties (verticesArray[j]),
              index1: i,
              index2: j,
            });
        }
      }
    }

    // [DEV] Print status
    {
      if (cntDuplicatedVertices > 0)
      {
        console.error("There were some duplicated vertices:");
        console.log ("  ", duplicatedVerticesInfo);
        console.log("   verticesArray: ", verticesArray);
      }
      else
      {
        console.log("%c There were no duplicated vertices.", "color: lime");
        console.log("   verticesArray: ", verticesArray);
      }

      console.log("--------------\n");
    }

    return (cntDuplicatedVertices > 0);
  }

  let areaVerticesInPlane;
  for (let planeNormal of planesToProject)
  {
    //////////////////////////////
    // PROJECT VERTICES
    //////////////////////////////

    console.log(`%c Projecting vertices to plane with normal: ${planeNormal.toArray().toString()}`, "color: yellow");

    const areaVerticesProjectedOnPlane = cloneArrayOfVectorsWithCustomProperties (areaVertices)
                                                  .map (vertex => vertex.projectOnPlane (planeNormal));

    if (areaVertices.length !== areaVerticesProjectedOnPlane.length)
    {
      console.error(`Vertices length differ (original = ${areaVertices.length}, projected = ${areaVerticesProjectedOnPlane.length}).`);
    }

    //////////////////////////////
    // CHECK PROJECTION QUALITY
    //////////////////////////////

    // Before we attempt to triangulate the projected area shape, we'll check
    // if there are some points that projected into the same ones. In other
    // words, we'll search for duplicate points (in the projected vertices).

    // If we find some duplicate points, we won't even try to perform the
    // triangulation, since it will be surely wrong. In such case, we'll try
    // to project to other plane.

    // If no duplicate points are found, we'll proceed further to the
    // triangulation.

    // Find count of vertices that projected into same points, and identify them

    if (!doesContainDuplicatedVertices (areaVerticesProjectedOnPlane))
    {
      // no duplicates - ok, proceed further with this projection
      areaVerticesInPlane = areaVerticesProjectedOnPlane;

      break;
    }
  }

  // We weren't able to find a good projection.
  if (!areaVerticesInPlane)
  {
    throw new Error("Area could not be projected to any plane.");

    // TODO what to do now? Proceed even though we know the triangulation would be bad? Maybe yes. The user can see ii with his own yes.
  }

  ////////////////////////////////////////////////////////
  // PLANAR AREA TRIANGULATION
  ////////////////////////////////////////////////////////

  // Now we will triangulate the shape defined by the projected area vertices.

  // Creates shape from array of Vertex3 (first and last vertex is connected implicitly)
  // TODO can use new THREE.Shape().setFromPoints (vertices), but don't delete yet, we may use it for creating shapes using e.g. .x and .z and not just .x and .y
  function createShapeFromVertices (vertices)
  {
    const shape = new THREE.Shape();

    shape.moveTo (vertices[0].x, vertices[0].y);
    for (let i = 1; i < vertices.length; i++)
    {
      shape.lineTo (vertices[i].x, vertices[i].y);
    }

    return shape;
  }

  // create a shape object from projected vertices
  // (we don't change structure of the area or anything, we just need to
  // define it in data structure that Three.js can work with)
  const projectedAreaShape = createShapeFromVertices (areaVerticesInPlane);

  // initialize a shape geometry using the area shape
  // in the constructor of ShapeGeometry, the given shape is automatically
  // triangulated and the resulting triangles are stored as .faces on the
  // geometry
  const projectedAreaGeometry = new THREE.ShapeGeometry (projectedAreaShape);

  // even though we made sure the projected area vertices have no duplicates,
  // it can still happen that the triangulation cannot be computed
  if (projectedAreaGeometry.faces.length === 0)
  {
    throw new Error("Unable to triangulate projected area.");

    // TODO what now?
  }

  ////////////////////////////////////////////////////////
  // CREATING "3D TRIANGULATION"
  ////////////////////////////////////////////////////////

  // The resulting triangulation is for 2D, but - and that's the main idea of
  // this entire method - it can be used in 3D as well! So we do that.
  // For each (2D) vertex from the triangulation, we need to find its
  // corresponding "original" vertex, i.e. the (3D) vertex that projected to it.
  // We call this "matching".

  // The input vertices into 2D triangulation, and output vertices from 2D
  // triangulation should be same. However, the triangulation doesn't guarantee
  // that it will keep the same order of vertices, and because it no longer
  // contains original vertices objects, we didn't have (don't have) any means
  // to match/identify vectors other than by comparing their coordinates when
  // we receive them from the triangulation procedure.
  // To be concrete, .vertexCustomId property isn't preserved by the
  // triangulation procedure. So we have to match 2D vertices
  // to their 3D originals by comparing coordinates. It shouldn't be a problem,
  // because there ought to be no duplicates among the points, but it certainly
  // slows down the process (as compared to the situation when .vertexCustomId
  // is preserved; we would immediately know to which vertex it matches).

  // TODO We don't need to compare coordinates. We can modify three.js' Earcut.js and ShapeGeometry.js (but rather fork into our own, don't mess with Tree.js)
  // TODO ... and we can suppport adding custom info to vertices in Earcut.js (to be concrete, we would support transform of .vertexCustomId property)
  // TODO I think that we will need to do the stuff above nevertheless, for performance reasons.

  // The faces of area mesh are actually triangles from the shape triangulation.
  // Now, we need to match vertices from triangulation to original vertices so
  // we can compute area of each face (triangle), sum them, and obtain area
  // of the entire shape.

  /**
   * Important to note is that .verticesInTriangulation should contain same
   * vertices as are in .verticesProjectedOnPlane, however, the vertices in the
   * triangulation may have different order, so that's why we need to perform
   * the matching.
   *
   * @param   {THREE.Vector3[]} originalVertices          original 3D vertices of the area shape, usually obtained by the user's picking
   * @param   {THREE.Vector3[]} verticesProjectedOnPlane  original vertices after they were projected to some plane; there are no duplicates among the vertices
   * @param   {THREE.Vector3[]} verticesInTriangulation   same vertices as in .verticesProjectedOnPlane, but they may be in different order
   * @returns {THREE.Vector3[]}                           array of vectors where each (projected) vertex was replaced with its corresponding original (3D) vertex
   */
  function matchVertices (originalVertices, verticesProjectedOnPlane, verticesInTriangulation)
  {
    // The process so far - example:
    // Original (3D)          Projected on plane (2D)      Triangulated (2D)
    // (1.00, 6.00, 0.60) ->  (3.21, 2.97, 1.60)      ->  (3.21, 2.97, 0)

    //////////////////////////////
    // INIT
    //////////////////////////////

    // [DEV]
    if (verticesInTriangulation.length !== verticesProjectedOnPlane.length)
    {
      console.warn(`Number of vertices in triangulation (${verticesInTriangulation.length}) differ from number of vertices
      projected to plane (${verticesProjectedOnPlane.length})`);
    }

    let verticesProjectedToOnPlaneYetToBeMatched = verticesProjectedOnPlane.slice();

    const dictVertexIdxTriangulationToOriginal =
      {
        // example:
        //0: 3, // vertex 0 in triangulation corresponds to vertex 3 in original
        //1: 2  // vertex 1 in triangulation corresponds to vertex 2 in original
      };

    const matchedOriginalVertices = [];

    //////////////////////////////
    // MATCHING
    //////////////////////////////

    // Note:
    // Although we want to match with original 3D vertices, we don't have to
    // "work" with them! Remember that vertices projected on plane
    // have .vertexCustomId property. So we can match triangulated vertices
    // to vertices projected on plane. When we detect that vertex from
    // trinagulation matches to a vertex projected on plane, we'll just read
    // .vertexCustomId property of that vertex on plane - that's actually the
    // index into the original (3D) vertices array!

    matchNextVertexFromTriangulation:
      // we need to find a match for each vertex from the triangulation
      for (let i = 0; i < verticesInTriangulation.length; i++)
      {
        const curTriangulationVertex = verticesInTriangulation[i];

        // we'll look in the array of projected vertices that has not YET been matched
        for (let j = 0; j < verticesProjectedToOnPlaneYetToBeMatched.length; j++)
        {
          const curProjectedVertex = verticesProjectedToOnPlaneYetToBeMatched[j];

          // important: the triangulation happened in the plane and vertices
          // have only .x and .y defined (maybe .z as well, but it contains bogus)
          // so we we test only .x and .y fields for equality
          const areEqual = areVectorsQuiteEqualXy (curTriangulationVertex, curProjectedVertex);

          // if vectors are equal, we have found a match!
          if (areEqual)
          {
            // vertex i in triangulation corresponds to .vertexCustomId in
            // projected vertices array, and thus also in the original vertices array
            dictVertexIdxTriangulationToOriginal[i] = curProjectedVertex.vertexCustomId;

            // insert original vertex to the i-th position
            // (this will enable us, after the for cycle is over, to use
            // the matchedOriginalVertices with the geometry that have
            // faces initialized by the triangulation)
            matchedOriginalVertices[i] = originalVertices[ curProjectedVertex.vertexCustomId ];

            // remove the projected vertex that we have just matched
            // from the array so we don't have to check it again
            verticesProjectedToOnPlaneYetToBeMatched.splice (j, 1);

            // skip to next vertex in the triangulation
            continue matchNextVertexFromTriangulation;
          }
        }
      }

    // TODO just to be sure, do a deep copy so we don't fuck up original vertices
    return cloneArrayOfVectorsWithCustomProperties (matchedOriginalVertices);
  }

  // [DEV]
  const triangulatedVertices = cloneArrayOfVectorsWithCustomProperties (projectedAreaGeometry.vertices);
  console.log("Vertices of triangulation: ", triangulatedVertices);
  console.log("Faces of triangulation: ", projectedAreaGeometry.faces);

  const areaGeometry = projectedAreaGeometry.clone();
  const matchedVertices = matchVertices (areaVertices, areaVerticesInPlane, projectedAreaGeometry.vertices);

  // the geometry for (3D) area still contains 2D vertices,
  // now we just replace them with matched (3D) ones; we keep faces
  // definitions and everything else, the triangulation (faces) is still valid,
  // we just needed to "plug in" 3D vertices
  areaGeometry.vertices = matchedVertices;
  areaGeometry.verticesNeedUpdate = true;

  // [DEV]
  console.log("Matched vertices: ", matchedVertices);

  ////////////////////////////////////////////////////////
  // AREA SHAPES VISUALIZATION
  ////////////////////////////////////////////////////////

  /////////////////////////////////////
  // PROJECTED AREA
  /////////////////////////////////////

  // Area Shape for projected vertices
  const material = new THREE.MeshBasicMaterial(
    {
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
      wireframe: true,
    }
  );
  const areaMesh = new THREE.Mesh( projectedAreaGeometry, material ) ;
  scene.add( areaMesh );

  /////////////////////////////////////
  // (3D) AREA
  /////////////////////////////////////

  // Area Shape - matched to original vertices
  const materialMatched = new THREE.MeshBasicMaterial(
    {
      color: 0x00ff00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
      wireframe: true,
    }
  );

  const areaMeshMatched = new THREE.Mesh( areaGeometry, materialMatched ) ;
  scene.add( areaMeshMatched );

  /////////////////////////////////////
  // ORIGINAL VERTICES AREA
  /////////////////////////////////////

  function createOutlineMesh (vertices)
  {
    var geometry = new THREE.Geometry();

    geometry.vertices.push(
      ...vertices, vertices[0]
    );

    geometry.computeBoundingSphere();

    var material = new THREE.LineBasicMaterial({
      color: 0xff0000
    });

    var line = new THREE.Line( geometry, material );

    return line;
  }

  const origLineMesh = createOutlineMesh (areaVertices);
  scene.add( origLineMesh );

  ////////////////////////////////////////////////////////
  // END
  ////////////////////////////////////////////////////////

  console.log("%c Matched area: green", "color: green");
  console.log("%c Projected area: white", "color: white");
  console.log("%c Original area: red", "color: red");

  // TODO compute area as sum of area of all 3D triangles

  return [areaMeshMatched, areaMesh, origLineMesh];
}

////////////////////////////////////////////////////////////////////////////////

// TODO doc
/**
 * Graph for measuring area.
 */
class AreaMeasurementGraph extends MeasurementGraph
{
  constructor ()
  {
    super ({
      ...arguments[0],

      graphType: GraphTypes.AREA_GRAPH,
      captionGlyphOptions:
        {
          options: TextGlyph.Options.DefaultTextGlyphOptions,
          textOptions: TextGlyph.Options.AreaMeasurementCaptionFontOptions,
        }
    });

    ///////////////////////////////////////////////

    console.log("Start of Area  graph Ctor");

    /**
     * Position at the center of the (simple) polygon defined by the nodes of the graph.
     * Used for displaying area caption.
     *
     * @type {THREE.Vector3}
     */
    this.centroidPosition = new THREE.Vector3();

    /**
     * Area of the polygon defined by this graph.
     *
     * @type {number}
     */
    this.area = 0;

    /////////////////////////

    // TODO no reason to call it here, since graph has no nodes now...
    //this.updateGraph();
  }

  getStickedPositionForGlyph (glyph)
  {
    //console.log("this", this);
    //console.log("getStickedPositionForGlyph area graph", this.centroidPosition);

    if (this.centroidPosition)
    {
      return this.centroidPosition;
    }
    else
    {
      return new THREE.Vector3(0,0,0);
    }

  }

  updateGraph()
  {
    this._computeArea ();
    this._computeCentroidPosition ();

    // handled by .updateCaption now
    //this.captionGlyph.updatePosition ();

    //console.log("UPDATE POSITION OF EDGE " + this.id + ", center is: ");
    //console.log(this.center);

    this.updateCaptionGlyph (this.captionGlyph , this._getAreaAsString (), true);

    //console.log("updateGraph AREA");

    // TODO currently off for debug
    // area caption visible only when we have 3+ nodes,
    // otherwise the area cannot be computed, so we don't display the caption
    // if (this.getNodesCount() >= 3)
    // {
    //   this.captionGlyph.show();
    // }
    // else
    // {
    //   this.captionGlyph.hide();
    // }
  }

  _getAreaAsString ()
  {
    // TODO potentially other units than m^2
    return (this.area.toFixed (2) + "m²");
  }

  //////////////////////////////////////////////////////////////////////////////
  // AREA COMPUTATIONS
  //////////////////////////////////////////////////////////////////////////////

  // TODO must be reimplemented, principle of this is wrong, but ok for now
  // note: the first and last point are duplicated because of the implementation
  // reasons, be sure to keep in mind when computing area
  /**
   * Computes an area of a polygon defined by the graph. Watch out though, only
   * works for simple polygons.
   *
   * @private
   */
  _computeArea ()
  {
    var nodesLength = this.measurementNodes.length;

    var area = 0;
    var j = nodesLength - 1;

    for (var i = 0; i < nodesLength; i++)
    {
      var p1 = this.measurementNodes[i].position;
      var p2 = this.measurementNodes[j].position;
      area += (p2.x + p1.x) * (p1.z - p2.z);
      j = i;
    }

    console.log ("computed area as: " + area);

    // update member variable to new value
    this.area = Math.abs (area / 2);
  }

  /**
   * Computes center point of the area polygon.
   *
   * @private
   */
  _computeCentroidPosition ()
  {
    // reset
    this.centroidPosition.set (0, 0, 0);

    if (this.getNodesCount() !== 0)
    {
      this.measurementNodes.forEach (node => this.centroidPosition.add (node.position));

      console.log("this.centroidPosition: ", this.centroidPosition);

      this.centroidPosition.divideScalar (this.getNodesCount());
      console.log("this.centroidPosition aft div: ", this.centroidPosition);
    }

  }
}

export {AreaMeasurementGraph};
