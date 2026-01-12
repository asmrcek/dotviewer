import * as THREE from "three";

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Library for used meshes, materials and geometries, i.e. for objects,
 * which can be reasonably shared.
 *
 * @namespace
 */
const VisualizationAppearance =
  {
    Geometries:
      {
        /////////////////////////////////////////////////////////////
        // CONSTANT GEOMETRIES
        /////////////////////////////////////////////////////////////

        // We shouldn't change properties of these.
        // That's why they're capitalized.
        // (if we need to change them, we should clone them before)

        UNIT_BOX_GEOMETRY: new THREE.BoxGeometry (1, 1, 1),

        // TODO debug
        UNIT_POINT_GEOMETRY: new THREE.SphereGeometry (1),

        /**
         * Geometry for experimental graph node.
         */
        EXP_GRAPH_NODE_GEOMETRY: new THREE.SphereGeometry (0.1),

        /////////////////////////////////////////////////////////////
        // GEOMETRIES
        /////////////////////////////////////////////////////////////

        // createLineSegmentGeometryOld (firstVertex, secondVertex)
        //   {
        //     // the geometry for line segment must be always entirely new, since vertices will always be different (this is not true for e.g. point geometry, where all spheres which represent points are same, thus they CAN share same geometry)
        //
        //       const lineSegmentGeometry = new THREE.Geometry();
        //
        //       lineSegmentGeometry.vertices.push
        //       (
        //         firstVertex  ? firstVertex.clone()  : new THREE.Vector3(),
        //         secondVertex ? secondVertex.clone() : new THREE.Vector3()
        //       ); // it is safer to just clone the passed vertices rather than assign...
        //
        //       return lineSegmentGeometry;
        //   },

        createLineSegmentGeometry (firstVertex = new THREE.Vector3(), secondVertex = new THREE.Vector3())
        {
          // the geometry for line segment must be always entirely new,
          // since vertices will always be different (this is not true
          // for e.g. point geometry, where all spheres which represent
          // points are same, thus they CAN share same geometry)

          const lineSegmentGeometry = new THREE.BufferGeometry()
            .setFromPoints ([firstVertex, secondVertex]);

          return lineSegmentGeometry;
        },


      },

    Materials:
      {
        /////////////////////////////////////////////////////////////
        // CONSTANT MATERIALS
        /////////////////////////////////////////////////////////////

        // We shouldn't change properties of these.
        // That's why they're capitalized.

        // Note: if you think that settings revolving around
        // depth (depthTest, depthWrite atc.) aren't working properly, make
        // sure that the meshes that use the material are placed in the correct
        // scene (for example, if they're placed in the scene that is drawn
        // over the point cloud scene, then the depth settings would have, of
        // course, no effect)

        YELLOW_DOUBLE_SIDED_TRANSPARENT_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: 0xffff00,
                     side: THREE.DoubleSide,
                     //transparent: true,
                     //opacity: 0.25,
                   }),

        GREEN_DOUBLE_SIDED_TRANSPARENT_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: 0x0000ff,
                     side: THREE.DoubleSide,
                     transparent: true,
                     opacity: 0.25,
                   }),

        LINE_SEGMENT_RED_MATERIAL:
          new THREE.LineBasicMaterial
                   ({
                     color: new THREE.Color ("red"),

                     // on Windows, the value is always 1 no matter to which
                     // we set it (ANGLE rendering)
                     linewidth: 1,

                     depthTest: false,
                   }),

        /**
         * Material used for line segment that visualize edges that are occluded
         * by the pointcloud.
         */
        EXP_LINE_SEGMENT_RED_MATERIAL:
          new THREE.LineBasicMaterial
                   ({
                     color: new THREE.Color ("red"),

                     linewidth: 1,

                     // important!
                     depthFunc: THREE.NotEqualDepth, // 6

                     // make it less visible
                     transparent: true,
                     opacity: 0.2,
                   }),

        LINE_SEGMENT_GREEN_MATERIAL:
          new THREE.LineBasicMaterial
                   ({
                     color: new THREE.Color ("green"),

                     // on Windows, the value is always 1 no matter to which
                     // we set it (ANGLE rendering)
                     linewidth: 1,

                     //depthTest: false,
                   }),

        LINE_SEGMENT_ORANGE_MATERIAL:
          new THREE.LineBasicMaterial
          ({
            color: new THREE.Color ("orange"),
            linewidth: 1,
          }),

        LINE_SEGMENT_GRAY_MATERIAL:
          new THREE.LineBasicMaterial
          ({
            color: new THREE.Color ("gray"),
            linewidth: 1,
          }),

        RED_BASIC_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("red"),

                     // IMPORTANT: It also depends on in which scene the Mesh
                     // with this material is. If the mesh with this material
                     // is in the separate scene, then even if the depth
                     // stuff is turned on, the mesh will be drawn over
                     // everything.
                     depthTest: false,
                     depthWrite: false,
                   }),

        RED_BASIC_MATERIAL_DEPTH:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("red"),
                   }),

        RED_TRANS_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("red"),

                     depthTest: false,
                     depthWrite: false,
                     transparent: true,
                     //opacity: 0.5,
                   }),

        BLUE_BASIC_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("blue"),

                     depthTest: false,
                     depthWrite: false,
                   }),

        BLUE_TRANS_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("blue"),

                     // e.g. the handles on volume box then have
                     // its original color if not occluded
                     depthTest: true,
                     depthWrite: false,
                     transparent: true,

                     opacity: 0.25,
                   }),

        YELLOW_BASIC_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("yellow"),



                     //depthTest: false,
                     //depthWrite: false,
                   }),

        /**
         * Material for the experimental graph node. Used when the node is not
         * occluded by the pointcloud.
         */
        EXP_GRAPH_NODE_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("yellow"),

                     transparent: true,
                     opacity: 0.8,
                   }),

        /**
         * Material for the experimental graph node. Used for when mouse hovers
         * on the graph node.
         */
        EXP_GRAPH_NODE_HOVER_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("blue"),

                     transparent: true,
                     opacity: 0.8,
                   }),

        /**
         * Material for the experimental graph node. Used when the node is
         * occluded by the pointcloud.
         */
        EXP_GRAPH_NODE_OCCLUDED_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("yellow"),

                     // important!
                     depthFunc: THREE.NotEqualDepth, // 6

                     transparent: true,
                     opacity: 0.3,
                   }),

        GREEN_BASIC_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("rgb(0,255,0)"),

                     depthTest: false,
                     //depthWrite: false,
                   }),

        ORANGE_BASIC_MATERIAL_DEPTH:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("orange"),

                     //depthTest: true,
                     //depthTest: !false,
                     //depthWrite: true,
                   }),

        // box handle
        ORANGE_TRANS_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color ("orange"),
                     transparent: true,

                     depthTest: false,

                     opacity: 0.80,
                   }),

        // box handle hover
        GREEN_TRANS_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     color: new THREE.Color (0x93C47D),
                     transparent: true,

                     depthTest: false,

                     opacity: 0.80,
                   }),

        TRANSPARENT_MATERIAL:
          new THREE.MeshBasicMaterial
                   ({
                     // note: if you want some effect like half-transparency,
                     // remember to turn depthWrite off or try something
                     // like that, or else the stuff inside the box will
                     // not be (probably) visible

                     depthWrite: false,
                     transparent: true,
                     opacity: 0,

                     // depthWrite: !false,
                     // transparent: !true,
                     // opacity: 0.5,
                   }),
      },

    Meshes:
      {
        // will be initialized below
      },
  };

////////////////////////////////////////////////////////////////////////////////
// MESHES
////////////////////////////////////////////////////////////////////////////////

/////////////////////////////////////////////////////////
// CONSTANT MESHES
/////////////////////////////////////////////////////////

Object.assign (VisualizationAppearance.Meshes,
  {
    // We shouldn't change properties of these. That's why they're capitalized.

    BLUE_UNIT_BOX: new THREE.Mesh (
      VisualizationAppearance.Geometries.UNIT_BOX_GEOMETRY.clone (),
      VisualizationAppearance.Materials.BLUE_TRANS_MATERIAL // (note: we are NOT cloning materials)
    ),

    TRANSPARENT_UNIT_BOX: new THREE.Mesh (
      VisualizationAppearance.Geometries.UNIT_BOX_GEOMETRY.clone (),
      VisualizationAppearance.Materials.TRANSPARENT_MATERIAL // (note: we are NOT cloning materials)
    ),

    HANDLER_RESIZE_AND_MOVE: new THREE.Mesh (
      VisualizationAppearance.Geometries.UNIT_BOX_GEOMETRY.clone (),
      VisualizationAppearance.Materials.ORANGE_TRANS_MATERIAL // (note: we are NOT cloning materials)
      //VisualizationAppearance.Materials.ORANGE_BASIC_MATERIAL_DEPTH // (note: we are NOT cloning materials)
    ),
  });

////////////////////////////////////////////////////////////////////////////////

//window.VisualizationAppearance = VisualizationAppearance;

export {VisualizationAppearance};
