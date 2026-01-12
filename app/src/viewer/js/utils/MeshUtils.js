import * as THREE from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around meshes.
 *
 * @namespace
 */
var MeshUtils =
  {
    CubeMesh:
      {
        // TODO can probably deprecated, was used by BoxVolume, but now we use three.js functionality for that
        /**
         * Creates a wireframe unit cube.
         *
         * @param   {Color}     edgeColor       color of the edges
         * @param   {boolean}   cubeVisibility  TRUE if the cube shall be visible
         * @param   {boolean}   infiniteEdges   TRUE if edges of the cube shall be extended to lines (in mathemathical sense), i.e. they will have "infinite" length
         * @returns {Object3D}
         */
        createCenteredWireframeUnitCube (edgeColor, cubeVisibility, infiniteEdges)
        {
          // faceEdgeDefinition = e.g. BoxTransformHandle.CUBE_POSITIONS.FACE_EDGES_BACK
          const createFaceEdges = (faceEdgeDefinition, cube, edgeColor) =>
          {
            for (let i = 0; i < faceEdgeDefinition.edgeVertices.length - 1; i++)
            {
              // TODO this can be moved to CUBE enum definition and precomputed by hand...
              // add edge vertices together
              const sceneDirection = faceEdgeDefinition.edgeVertices[i].clone ();
              sceneDirection.add (faceEdgeDefinition.edgeVertices[i + 1]);

              // cool observation: now look which portion is 0 to find out into
              // which direction the edge points
              if (sceneDirection.x === 0)
              {
                sceneDirection.set (1, 0, 0);
              }
              else if (sceneDirection.y === 0)
              {
                sceneDirection.set (0, 1, 0);
              }
              else if (sceneDirection.z === 0)
              {
                sceneDirection.set (0, 0, 1);
              }

              const edgeDefinitionGeometry = new THREE.Geometry ();

              if (infiniteEdges)
              {
                const infiniteMultiplier = sceneDirection.clone ().multiplyScalar (10000);

                // we have vector like (0, 1000, 0), but we need vector
                // like (1, 1000, 1), i.e. with 1 in place of zeroes ...
                // it does not matter whether the number will be 1000 or 1001,
                // so we do it like this during development
                infiniteMultiplier.add (new THREE.Vector3 (1, 1, 1));

                //var infiniteMultiplier = new THREE.Vector3(1000,1000,1000);
                //console.log(infiniteMultiplier);

                edgeDefinitionGeometry.vertices.push
                (
                  faceEdgeDefinition.edgeVertices[i].clone ().multiply (infiniteMultiplier),
                  faceEdgeDefinition.edgeVertices[i + 1].clone ().multiply (infiniteMultiplier)
                );
              }
              else
              {
                edgeDefinitionGeometry.vertices.push
                (
                  faceEdgeDefinition.edgeVertices[i].clone (),
                  faceEdgeDefinition.edgeVertices[i + 1].clone ()
                );
              }

              const edge = new THREE.Line
                                  (
                                    edgeDefinitionGeometry,
                                    new THREE.LineBasicMaterial
                                             ({
                                               visible: cubeVisibility,
                                               color: edgeColor,
                                             }),
                                  );

              // FIXME we're modifying THREE.Line object, that's not good - save those elsewhere
              edge.edgeName = faceEdgeDefinition.edgeNames[i];
              edge.sceneDirection = sceneDirection;

              cube.add (edge);
            }
          };

          const cube = new THREE.Object3D ();

          for (let i = 0; i < MeshUtils.CubeMesh.WireframeCubeFaces.length; i++)
          {
            createFaceEdges (MeshUtils.CubeMesh.WireframeCubeFaces[i], cube, edgeColor);
          }

          return cube;
        },

        // the rest is initialized after the CubeMesh object is created,
        // because face edges and faces reference cube positions and thus it's
        // not possible to have the entire definition in one place (we cannot
        // access the CubeMesh until it's parsed entirely)
      },

    TriangleMesh:
      {
        /**
         * Creates a triangle from the given vertices (CCW order).
         *
         * @param   {Vector3}   v0                  the first vertex
         * @param   {Vector3}   v1                  the second vertex
         * @param   {Vector3}   v2                  the third vertex
         * @param   {Material}  material            used material
         * @param   {boolean}   useBufferGeometry   TRUE if the mesh should be BufferGeometry
         * @returns {Mesh}                          triangle mesh
         */
        createTriangle (v0, v1, v2,
                        material = VisualizationAppearance.Materials.YELLOW_DOUBLE_SIDED_TRANSPARENT_MATERIAL,
                        useBufferGeometry = true)
        {
          let geometry;

          if (useBufferGeometry)
          {
            geometry = new THREE.BufferGeometry();

            const vertices = new Float32Array( [
              v0.x, v0.y, v0.z,
              v1.x, v1.y, v1.z,
              v2.x, v2.y, v2.z,
            ] );

            geometry.addAttribute ("position", new THREE.BufferAttribute(vertices, 3));
          }
          else
          {
            geometry = new THREE.Geometry();

            geometry.vertices.push (
              v0.clone(),
              v1.clone(),
              v2.clone()
            );

            geometry.faces.push( new THREE.Face3(0, 1, 2) );
          }

          // maybe we can turn this off
          geometry.computeBoundingSphere();

          const mesh = new THREE.Mesh (geometry, material);

          return mesh;
        },

        /**
         * Updates vertices of the triangle mesh (vertices given in CCW).
         *
         * @param   {Mesh}    triangle  triangle whose vertices will be updated
         * @param   {Vector3} vNew0     new first vertex
         * @param   {Vector3} vNew1     new second vertex
         * @param   {Vector3} vNew2     new third vertex
         * @returns {Mesh}              the original triangle mesh with updated vertices
         */
        updateTriangleGeometry (triangle, vNew0, vNew1, vNew2)
        {
          const geometry = triangle.geometry;

          if (geometry.constructor === THREE.BufferGeometry)
          {
            geometry.attributes.position.copyVector3sArray ([vNew0, vNew1, vNew2]);

            geometry.attributes.position.needsUpdate = true;

          }
          else if (geometry.constructor === THREE.Geometry)
          {
            geometry.vertices[0].copy (vNew0);
            geometry.vertices[1].copy (vNew1);
            geometry.vertices[2].copy (vNew2);

            geometry.verticesNeedUpdate = true;
          }
          else
          {
            throw new Error("Cannot update triangle, unknown geometry type.");
          }

          // maybe we can turn this off
          geometry.computeBoundingSphere();

          return triangle;
        },
      },

    /**
     * [DEV] Adds a big cube into a scene.
     *
     * @param   {Vector3} position
     * @param   {Scene}   scene
     * @returns {Mesh}
     * @private
     */
    _dev_addCube (position = new THREE.Vector3 (0, 0, 0), scene = DotviewerAppMain._instance.sceneDrawnOver)
    {
      const geometry = new THREE.BoxGeometry (70, 70, 70);
      const material = new THREE.MeshBasicMaterial ({
        color: 0x00ff00,
        side: THREE.DoubleSide,
      });
      const cube = new THREE.Mesh (geometry, material);

      cube.position.copy (position);

      scene.add (cube);

      return cube;
    },
  };

////////////////////////////////////////////////////////////////////////////////
// --- ADDITIONAL INITIALIZATIONS ---
////////////////////////////////////////////////////////////////////////////////

// This section contains objects that couldn't have been initialized entirely
// at once, typically because their properties referenced each other.
//
// Example:
//
// This is not possible:
// const selfReferencingObject =
//   {
//     firstName: "John",
//     secondName: "Doe",
//
//     // oops we cannot do this
//     fullName: selfReferencingObject.firstName + selfReferencingObject.secondName,
//   };
//
// // We have to do it like this:
// const selfReferencingObject =
//   {
//     firstName: "John",
//     secondName: "Doe",
//   };
//
// selfReferencingObject.fullName = selfReferencingObject.firstName + selfReferencingObject.secondName;

////////////////////////////////////////////////////////////////////////////////
// CubeMesh
////////////////////////////////////////////////////////////////////////////////

MeshUtils.CubeMesh.CubeVertices =
{
  BOTTOM_LEFT_DOWN: // 0
  {
    position: new THREE.Vector3(-0.5, -0.5, -0.5),
    edgesOut: [1, 4, 30],
  },

  BOTTOM_RIGHT_DOWN: // 1
  {
    position: new THREE.Vector3(0.5, -0.5, -0.5),
    edgesOut: [1, 15, 12],
  },

  TOP_RIGHT_DOWN: // 2
  {
    position: new THREE.Vector3(0.5, -0.5, 0.5),
    edgesOut: [23, 26, 12],
  },

  TOP_LEFT_DOWN: // 3
  {
    position: new THREE.Vector3(-0.5, -0.5, 0.5),
    edgesOut: [23, 37, 30],
  },


  BOTTOM_LEFT_UP: // 4
  {
    position: new THREE.Vector3(-0.5, 0.5, -0.5),
    edgesOut: [54, 4, 47],
  },

  BOTTOM_RIGHT_UP: // 5
  {
    position: new THREE.Vector3(0.5, 0.5, -0.5),
    edgesOut: [54, 15, 65],
  },

  TOP_RIGHT_UP: // 6
  {
    position: new THREE.Vector3(0.5, 0.5, 0.5),
    edgesOut: [76, 26, 65],
  },

  TOP_LEFT_UP: // 7
  {
    position: new THREE.Vector3(-0.5, 0.5, 0.5),
    edgesOut: [76, 37, 47],
  },

  // this is how corners are placed in a cube:
  //
  //      7         6
  //      /--------/
  //     / |      /|
  //  4 /__|_____/5|
  //    | 3|_____|_| 2
  //    |  /     | /
  //    | /      |/
  //    |/_______/
  //    0        1
};

MeshUtils.CubeMesh.CubeFaceCenterPositions =
{
  FACE_CENTER_BACK: // 8
  {
    position: new THREE.Vector3 (0, 0, -0.5),
  },

  FACE_CENTER_RIGHT: // 9
  {
    position: new THREE.Vector3 (0.5, 0, 0),
  },

  FACE_CENTER_FRONT: // 10
  {
    position: new THREE.Vector3 (0, 0, 0.5),
  },

  FACE_CENTER_LEFT: // 11
  {
    position: new THREE.Vector3 (-0.5, 0, 0),
  },

  FACE_CENTER_TOP: // 12
  {
    position: new THREE.Vector3 (0, 0.5, 0),
  },

  FACE_CENTER_BOTTOM: // 13
  {
    position: new THREE.Vector3 (0, -0.5, 0),
  },

  // this is how faces are placed in a cube (the "horizontal" portion
  // of a cube has back, front, left and right faces;
  // the "vertical" portion has top and bottom face)
  //
  //      /--------/              /--------/
  //     / |       |             /   12   /|
  //    /  |  10   |            /________/ |
  //    |11|_______|            |        |9|
  //    |  /       /            |   8    | /
  //    | /  13   /             |        |/
  //    |/_______/              |________/
  //
};

MeshUtils.CubeMesh.CubeFaceEdges =
{
  // edges for a face are defined without the leftmost edge,     _
  // e.g. the shape which is formed by defined edges looks like  _|
  // vertices forming a face are given in counter-clockwise order
  // each 2 consecutive vertices form an edge, i.e. when we have
  // face edges defined as [0, 1, 5, 4], we will create edges 0-1, 1-5 and 5-4
  // (this is definition of back cube face, by the way)

  // edge names/numbers in a cube: (same order as in the definition of the faces;
  // the starting vertex is first number, the ending vertex is second number)
  //
  //          76
  //      /--------/
  //   47/ |37  65/|
  //    /__|_54__/ |26
  //    |  |_____|_|
  //   4|30/  23 | /
  //    | /    15|/12
  //    |/_______/
  //         1
  //
  // (note: 1 is actually 01, 4 is actually 04)
  // (note: top and bottom face edges are defined also without the leftmost edge,
  //  but they use previously defined edges, i.e. first edge of top face
  //  will not be 45, but 54)

  FACE_EDGES_BACK:
  {
    // 0 1 5 4
    // (note: the application will create edges between each pair of vertices
    //  in the sequence above)
    edgeVertices:
      [
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_LEFT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_RIGHT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_RIGHT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_LEFT_UP.position
      ],

    edgeNames: [1, 15, 54],
  },

  FACE_EDGES_RIGHT:
  {
    // 1 2 6 5
    edgeVertices:
      [
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_RIGHT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_RIGHT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_RIGHT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_RIGHT_UP.position
      ],

    edgeNames: [12, 26, 65],
  },

  FACE_EDGES_FRONT:
  {
    // 2 3 7 6
    edgeVertices:
      [
        MeshUtils.CubeMesh.CubeVertices.TOP_RIGHT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_LEFT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_LEFT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_RIGHT_UP.position
      ],

      edgeNames: [23, 37, 76],
  },

  FACE_EDGES_LEFT:
  {
    // 3 0 4 7
    edgeVertices:
      [
        MeshUtils.CubeMesh.CubeVertices.TOP_LEFT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_LEFT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_LEFT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_LEFT_UP.position
      ],

    edgeNames: [30, 4, 47],
  },

  // note: top and bottom edges probably don't need to be used,
  // we should be ok with using back, right, front and left
  // edges to draw a cube
  FACE_EDGES_TOP:
  {
    // 4 5 6 7
    edgeVertices:
      [
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_LEFT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_RIGHT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_RIGHT_UP.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_LEFT_UP.position
      ],

      edgeNames: [54, 65, 76],
  },

  FACE_EDGES_BOTTOM:
  {
    // 0 1 2 3
    edgeVertices:
      [
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_LEFT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.BOTTOM_RIGHT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_RIGHT_DOWN.position,
        MeshUtils.CubeMesh.CubeVertices.TOP_LEFT_DOWN.position
      ],

    edgeNames: [1, 12, 23],
  },
};

MeshUtils.CubeMesh.WireframeCubeFaces =
  [
    MeshUtils.CubeMesh.CubeFaceEdges.FACE_EDGES_BACK,
    MeshUtils.CubeMesh.CubeFaceEdges.FACE_EDGES_RIGHT,
    MeshUtils.CubeMesh.CubeFaceEdges.FACE_EDGES_FRONT,
    MeshUtils.CubeMesh.CubeFaceEdges.FACE_EDGES_LEFT,
  ];

export {MeshUtils};