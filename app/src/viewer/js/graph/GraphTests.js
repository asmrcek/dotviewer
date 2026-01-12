import * as THREE from "three";
import {GlyphManager} from "../glyphs/GlyphManager.js";
import {EventReceiver} from "../control/EventReceiver.js";
import {EventsForMeasurementGraph} from "./EventsForMeasurementGraph.js";
import {EventTypes} from "../control/EventTypes.js";
import {GraphManipulation} from "./GraphManipulation.js";
import {TextGlyph} from "../glyphs/TextGlyph.js";
import {LineSegmentGlyph} from "../glyphs/LineSegmentGlyph.js";
import {GeometricUtils} from "../utils/GeometricUtils.js";
//import {AreaMeasurementGraph} from "./AreaMeasurementGraph";

import {MasterCamera} from "../view/MasterCamera";
import {Picking} from "../picking/Picking";
import {Control} from "../control/Control";
import {DotviewerAppMain} from "../app/DotviewerAppMain";
import {SpriteGlyph} from "../glyphs/SpriteGlyph";

import {MeasurementGraph, MeasurementNode} from "./MeasurementGraph";
import {DistanceMeasurementGraph} from "./DistanceMeasurementGraph";

import {ObjectDeletionInterface} from "../other/ObjectDeletionInterface";
import {SettingsStore} from "../store/SettingsStore";

window.DistanceMeasurementGraph = DistanceMeasurementGraph;
window.ObjectDeletionInterface = ObjectDeletionInterface;

// creates a new empty distance graph and launches graph node insertion, i.e.
// we can hover with mouse over points from point cloud and click them to add
// nodes to graph
function testInsertionOfDistanceGraph()
{
  // note: DistanceMeasurementGraph must be available on window for this to work in console

  // Works ok
// TODO maybe dont display captions, or display something other than id
// TODO dont display angles
  function createManipulationForDistanceGraph()
  {
    const graphManipulation = new GraphManipulation(
      {
        masterCamera: MasterCamera._instance,
        picking: Picking._instance,
        appControl: Control._instance,

        // TODO maybe create and pass scene node which will contain all graphs?
        scene: DotviewerAppMain._instance.sceneDrawnOver,

        // TODO
        uiInterfaceForViewer: null,
        applicationWindow: DotviewerAppMain._instance.applicationWindow,
        //scene: appMain.scenePointCloud,
      });

    return graphManipulation;
  }

  const emptyDistanceGraph = DotviewerAppMain._instance.applicationObjectsManager.createDistanceGraph();

  var manip = createManipulationForDistanceGraph();
  manip.onManipulationStartWithEmptyGraph (null, emptyDistanceGraph);
}

// creates a test distance graph and inserts into the scene
function testNewGraphDistance()
{
  try
  {

    const distGraph = DotviewerAppMain._instance.applicationObjectsManager.createDistanceGraph();

    const node0 = new MeasurementNode (
      {
        pointInformation:
          {
            position: new THREE.Vector3 (0,0,0),
          },
        displayCaption: !true,
        //glyphType: SpriteGlyph,
        material: SpriteGlyph.Options.GraphNodeOptions,
        picking: DotviewerAppMain._instance.picking,
        appControl: DotviewerAppMain._instance.appControl,
        masterCamera: MasterCamera._instance,
        uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
        applicationWindow: DotviewerAppMain._instance.applicationWindow,
        store: SettingsStore._instance,
      }
    );

    const node1 = new MeasurementNode (
      {
        pointInformation:
          {
            position: new THREE.Vector3 (-3,3,-3),
          },
        displayCaption: true,
        //glyphType: SpriteGlyph,
        material: SpriteGlyph.Options.GraphNodeOptions,
        picking: DotviewerAppMain._instance.picking,
        appControl: DotviewerAppMain._instance.appControl,
        masterCamera: MasterCamera._instance,
        uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
        applicationWindow: DotviewerAppMain._instance.applicationWindow,
        store: SettingsStore._instance,
      }
    );

    const node2 = new MeasurementNode (
      {
        pointInformation:
          {
            position: new THREE.Vector3 (-5,6,-7),
          },
        displayCaption: true,
        //glyphType: SpriteGlyph,
        material: SpriteGlyph.Options.GraphNodeOptions,
        picking: DotviewerAppMain._instance.picking,
        appControl: DotviewerAppMain._instance.appControl,
        masterCamera: MasterCamera._instance,
        uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
        applicationWindow: DotviewerAppMain._instance.applicationWindow,
        store: SettingsStore._instance,
      }
    );

    distGraph.addMeasurementNode(node0);
    distGraph.addMeasurementNode(node1);
    distGraph.addMeasurementNode(node2);

    return distGraph;
  }
  catch (e)
  {
    console.log(e);
  }
}

//window.testNewGraphDistance = testNewGraphDistance;

// TODO temp off
// function testNewGraphArea()
// {
//   try
//   {
//
//
//     const areaGraph = new AreaMeasurementGraph(
//       {
//         picking: Picking._instance,
//         appControl: Control._instance,
//         masterCamera: MasterCamera._instance,
//         allowDragging: true,
//         allowMouseOverAndOut: true,
//         scene: DotviewerAppMain._instance.sceneDrawnOver,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node0 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (0,0,0),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node1 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (-12,3,-3),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node2 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (-5,6,-7),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     const node3 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (-4,8,-9),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     const node4 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (-4,6,-19),
//             //position: new THREE.Vector3 (-3,7,-19),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//       // same as 0
//     const node5 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (0,0,0),
//           },
//         displayCaption: !false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     areaGraph.addMeasurementNode(node0);
//     areaGraph.addMeasurementNode(node1);
//     areaGraph.addMeasurementNode(node2);
//     areaGraph.addMeasurementNode(node3);
//     areaGraph.addMeasurementNode(node4);
//     areaGraph.addMeasurementNode(node5);
//
//
//
//
//
//     const computeCross = (a, b, c) =>
//     {
//       // project to XY, i.e. throw away z (set to 1)
//       const _a = new THREE.Vector3 (a.x, a.y, 0);
//       const _b = new THREE.Vector3 (b.x, b.y, 0);
//       const _c = new THREE.Vector3 (c.x, c.y, 0);
//
//       const b_minus_a = new THREE.Vector3().subVectors (_b, _a);
//       const c_minus_a = new THREE.Vector3().subVectors (_c, _a);
//
//       const cross = new THREE.Vector3().crossVectors (b_minus_a, c_minus_a);
//
//       return cross;
//     };
//
//     const nodes = [node0.position, node1.position, node2.position, node3.position, node4.position, node5.position];
//
//     // 0,1,2 1,2,3 2,3,4 3,4,5
//     const triples = [[0,1,2], [1,2,3], [2,3,4], [3,4,5]];
//
//     const LEFT = -1;
//     const RIGHT = 1;
//
//     const expectedCrossResult = [LEFT, RIGHT, LEFT, RIGHT];
//
//     triples.forEach ((tripleIndices, curIdx) =>
//     {
//       const cross = computeCross (nodes[tripleIndices[0]], nodes[tripleIndices[1]], nodes[tripleIndices[2]]);
//
//       const crossResult = Math.sign (cross.z);
//
//       console.log(`%c Node ${tripleIndices[1]} cross: ${crossResult}`, "color: aqua");
//       console.log(`   expected: ${expectedCrossResult[curIdx]}`);
//     });
//
//
//
//
//     return areaGraph;
//   }
//   catch (e)
//   {
//     console.log(e);
//   }
// }
//
// function testNewGraphAngle2()
// {
//   try
//   {
//
//
//     const areaGraph = new AreaMeasurementGraph(
//       {
//         picking: Picking._instance,
//         appControl: Control._instance,
//         masterCamera: MasterCamera._instance,
//         allowDragging: true,
//         allowMouseOverAndOut: true,
//         scene: DotviewerAppMain._instance.sceneDrawnOver,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node0 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (0,0,0),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node1 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (6,0,0),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node2 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (6,-3,0),
//
//             // TODO how to solve:
//             // either take it that we always define angle graph in CCW; if we detect that it's CW, we know we should "flip" the angle
//             // TODO the orientation appears to be still the same for all angle graphs when creating dynamically?
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     const node3 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (-4,8,-9),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     const node4 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (-4,6,-19),
//             //position: new THREE.Vector3 (-3,7,-19),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     // // same as 0
//     // const node5 = new MeasurementNode (
//     //   {
//     //     pointInformation:
//     //       {
//     //         position: new THREE.Vector3 (0,0,0),
//     //       },
//     //     displayCaption: !false,
//     //     glyphType: SpriteGlyph,
//     //     material: SpriteGlyph.Options.GraphNodeOptions,
//     //     picking: appMain.picking,
//     //     appControl: appMain.appControl,
//     //     masterCamera: MasterCamera._instance,
//     //   });
//
//     areaGraph.addMeasurementNode(node0);
//     areaGraph.addMeasurementNode(node1);
//     areaGraph.addMeasurementNode(node2);
//     areaGraph.addMeasurementNode(node3);
//     areaGraph.addMeasurementNode(node4, undefined, true);
//
//
//
//
//
//     return areaGraph;
//   }
//   catch (e)
//   {
//     console.log(e);
//   }
// }
//
// function testNewGraphAngle()
// {
//   try
//   {
//
//
//     // TODO instantiate angle graph, not area graph
//     const angleGraph = new AreaMeasurementGraph(
//       {
//         picking: Picking._instance,
//         appControl: Control._instance,
//         masterCamera: MasterCamera._instance,
//         allowDragging: true,
//         allowMouseOverAndOut: true,
//         scene: DotviewerAppMain._instance.sceneDrawnOver,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node0 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             //position: new THREE.Vector3 (-14,2,0),
//             //position: new THREE.Vector3 (-21.303594512920323,-0.08674128940580728,-1.4660616555190646),
//             //position: new THREE.Vector3 (14,-6,-1),
//
//            position: new THREE.Vector3 (-0.180,1.589,1.450),//1.439
//             //position: new THREE.Vector3 (-0.941, -0.752,-1.563),
//
//             //position: new THREE.Vector3 (-14,2,16),
//
//
//           },
//         displayCaption: !false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node1 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//           //position: new THREE.Vector3 (-3,4,0),
//           //position: new THREE.Vector3 (-2.263274715423713,4.2104929384503675,-1.4660616555190638),
//             //position: new THREE.Vector3 (5,6,7),
//
//             position: new THREE.Vector3 (0.205,1.599,1.457),//1.424
//             //position: new THREE.Vector3 (-1.212,-0.846,-1.563),
//           },
//         displayCaption: !false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       }
//     );
//
//     const node2 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             //position: new THREE.Vector3(-1,-3,0),
//             //position: new THREE.Vector3(-0.26327471542371356,-2.7895070615496325,-1.4660616555190638),
//             //position: new THREE.Vector3(-1,-3,0),
//
//             position: new THREE.Vector3(-0.059,1+1.330,1.457),
//             //position: new THREE.Vector3 (-0.951,-1.130,-1.563),
//           },
//         displayCaption: !false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//     // TODO comment out node 3 and test that the connectFirstAndLastNodes argument in .addMeasurementNode works
//     // (it throws error now, dunno why, examine)
//
//     const node3 = new MeasurementNode (
//       {
//         pointInformation:
//           {
//             position: new THREE.Vector3 (0,0,1),
//           },
//         displayCaption: false,
//         //glyphType: SpriteGlyph,
//         material: SpriteGlyph.Options.GraphNodeOptions,
//         picking: DotviewerAppMain._instance.picking,
//         appControl: DotviewerAppMain._instance.appControl,
//         masterCamera: MasterCamera._instance,
//         uiInterfaceForViewer: DotviewerAppMain._instance.uiInterfaceForViewer,
//       });
//
//
//     // TODO tune angle caption position on bisection when angle is very small
//
//     // TODO then finish refactoring updateAngle() method
//
//     // TODO as I'm thinking about extreme cases, maybe we should place edge caption not
//     // to the edge center, but instead displace it from the edge center a little in the
//     // opposite direction of the edge normal (to the outside of the triangle graph)
//
//     // TODO tune visuals in some rare cases
//     // (execute node.updatePosition(new THREE.Vector3(4,5,6)) to see what i mean)
//
//     /*
//     var gr = testNewGraphAngle();
// var node = gr.measurementNodes[0];
//
// var mv = createMovableForDistanceGraph();
// mv.onManipulationStart();
//
//
// node.updatePosition (new THREE.Vector3(-14,2,16));
//
// //gr.measurementNodes[2].visualizationGlyph.glyphMesh.applyMatrix(new THREE.Matrix4().getInverse(node.arcToGraphPlaneRotationMatrix))
//
//
// var gr2 = testNewGraphAngle();
// var node2 = gr2.measurementNodes[0];
//
//
//
// node.position.clone().applyMatrix4(new THREE.Matrix4().makeRotationAxis (node.arcToGraphPlaneRotationAxis, 2.24978))
//
// node.edgeToPrevNode.getNormalizedOppositeDirectionVector().clone().projectOnPlane(node.graphPlaneNormal)
//
// gr.measurementNodes[0].updatePosition(new THREE.Vector3(6,15,0))
//
// node.edgeToNextNode._directionVector.clone().normalize().projectOnPlane(new THREE.Vector(1,0,0))
//
// node.edgeToNextNode._directionVector.clone().normalize().multiplyScalar(1).angleTo(new THREE.Vector3(1,0,0).projectOnPlane(node.graphPlaneNormal))
//
//
//
// var at = node.edgeToNextNode.getNormalizedDirectionVector().clone().applyMatrix4(node.arcToGraphPlaneRotationMatrix);
// Math.atan2(at.y,at.x);
//
// function setRot (node)
// {
//   var at = node.edgeToNextNode.getNormalizedDirectionVector().clone().applyMatrix4(node.arcToGraphPlaneRotationMatrix);
//   var atn = Math.atan2(at.y,at.x);
//
//   node.angleVisualizationArcMesh.rotation.z = atn + Math.PI;
// }
//      */
//
//     // angleGraph.addMeasurementNode(node0, undefined, undefined, false);
//     // angleGraph.addMeasurementNode(node1, undefined, undefined, false);
//     // angleGraph.addMeasurementNode(node2, undefined, undefined, true);
//
//     angleGraph.addMeasurementNode(node0, undefined, false);
//     angleGraph.addMeasurementNode(node1, undefined, false);
//     angleGraph.addMeasurementNode(node2, undefined, true);
//
//     return angleGraph;
//   }
//   catch (e)
//   {
//     console.log(e);
//   }
// }



/*
pointToLineDistance (new THREE.Vector3(2,3,0), new THREE.Vector3(1,0,0))
 */

// [DEV] Testing of correct graph display (used for debugging angle visualization glyphs)
function graphCase(number)
{
  switch (number)
  {
    // 0 above
    // 1 middle
    // 2 below
    case 0:
    {
      gr.measurementNodes[0].updatePosition(new THREE.Vector3(10,16,0));
      gr.measurementNodes[1].updatePosition(new THREE.Vector3(-10,13,0));
      gr.measurementNodes[2].updatePosition(new THREE.Vector3(-15,2,0));
    }
      break;

    // 0 above
    // 2 middle
    // 1 below
    case 1:
    {
      gr.measurementNodes[0].updatePosition(new THREE.Vector3(10,16,0));
      gr.measurementNodes[1].updatePosition(new THREE.Vector3(8,6,0));
      gr.measurementNodes[2].updatePosition(new THREE.Vector3(16,14,0));
    }
      break;

    // 1 above
    // 0 middle
    // 2 below
    case 2:
    {
      gr.measurementNodes[0].updatePosition(new THREE.Vector3(10,6,0));
      gr.measurementNodes[1].updatePosition(new THREE.Vector3(-10,13,0));
      gr.measurementNodes[2].updatePosition(new THREE.Vector3(-15,2,0));
    }
      break;

    // 1 above
    // 2 middle
    // 0 below
    case 3:
    {
      gr.measurementNodes[0].updatePosition(new THREE.Vector3(-2,8,0));
      gr.measurementNodes[1].updatePosition(new THREE.Vector3(-15,19,0));
      gr.measurementNodes[2].updatePosition(new THREE.Vector3(-18,14,0));
    }
      break;

    // 2 above
    // 0 middle
    // 1 below
    case 4:
    {
      gr.measurementNodes[0].updatePosition(new THREE.Vector3(-19,9,0));
      gr.measurementNodes[1].updatePosition(new THREE.Vector3(-11,0,0));
      gr.measurementNodes[2].updatePosition(new THREE.Vector3(-14,22,0));
    }
      break;

    // 2 above
    // 1 middle
    // 0 below
    case 5:
    {
      gr.measurementNodes[0].updatePosition(new THREE.Vector3(10,0,0));
      gr.measurementNodes[1].updatePosition(new THREE.Vector3(-10,13,0));
      gr.measurementNodes[2].updatePosition(new THREE.Vector3(-15,2,0));

      // gr.measurementNodes[0].updatePosition(new THREE.Vector3(-19,9,0));
      // gr.measurementNodes[1].updatePosition(new THREE.Vector3(-11,19,0));
      // gr.measurementNodes[2].updatePosition(new THREE.Vector3(-14,22,0));
    }
      break;

  }
}

export {
  testInsertionOfDistanceGraph,
  testNewGraphDistance,
  graphCase,
};