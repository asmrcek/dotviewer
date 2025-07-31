import {
  BoxBufferGeometry,
  BufferGeometry,
  Color, DoubleSide,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  NotEqualDepth,
  SphereGeometry,
  Vector3
} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Kind of "library" for used meshes, materials and geometries, i.e. for objects,
 * which can be reasonably shared.
 */

////////////////////////////////////////////////////////////////////////////////
// CONSTANT GEOMETRIES
////////////////////////////////////////////////////////////////////////////////

// We shouldn't change properties of these.
// That's why they're capitalized.
// (if we need to change them, we should clone them before)

export const UNIT_BOX_GEOMETRY = new BoxBufferGeometry (1, 1, 1);

// debug
export const UNIT_POINT_GEOMETRY = new SphereGeometry (1);

/**
 * [DEV] Geometry for experimental graph node. Experimental feature in
 * development.
 */
export const EXP_GRAPH_NODE_GEOMETRY = new SphereGeometry (0.1);

////////////////////////////////////////////////////////////////////////////////
// GEOMETRIES
////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a geometry from that represents a line segment.
 */
export function createLineSegmentGeometry (firstVertex = new Vector3(), secondVertex = new Vector3())
{
  // the geometry for line segment must be always entirely new,
  // since vertices will always be different (this is not true
  // for e.g. point geometry, where all spheres which represent
  // points are same, thus they CAN share same geometry)

  const lineSegmentGeometry = new BufferGeometry()
    .setFromPoints ([firstVertex, secondVertex]);

  return lineSegmentGeometry;
}

////////////////////////////////////////////////////////////////////////////////
// CONSTANT MATERIALS
////////////////////////////////////////////////////////////////////////////////

// We shouldn't change properties of these.
// That's why they're capitalized.

// Note: if you think that settings revolving around
// depth (depthTest, depthWrite atc.) aren't working properly, make
// sure that the meshes that use the material are placed in the correct
// scene (for example, if they're placed in the scene that is drawn
// over the point cloud scene, then the depth settings would have, of
// course, no effect on point cloud rendering - the drawn over scene doesn't
// know there's some another scene with point cloud; however, it would have
// effect on other meshes /glyphs etc./ in the drawn over scene)

export const YELLOW_DOUBLE_SIDED_TRANSPARENT_MATERIAL =
  new MeshBasicMaterial
           ({
             color: 0xffff00,
             side: DoubleSide,
             //transparent: true,
             //opacity: 0.25,
           });


const GREEN_DOUBLE_SIDED_TRANSPARENT_MATERIAL =
  new MeshBasicMaterial
           ({
             color: 0x0000ff,
             side: DoubleSide,
             transparent: true,
             opacity: 0.25,
           });

export const LINE_SEGMENT_RED_MATERIAL =
  new LineBasicMaterial
           ({
             color: new Color ("red"),

             // on Windows, the value is always 1 no matter to which
             // we set it (ANGLE rendering)
             linewidth: 1,

             depthTest: false,
           });

export const LINE_SEGMENT_GREEN_MATERIAL =
  new LineBasicMaterial
           ({
             color: new Color ("green"),

             // on Windows, the value is always 1 no matter to which
             // we set it (ANGLE rendering)
             linewidth: 1,

             //depthTest: false,
           });

/**
 * [DEV] Material used for line segment that visualize edges that are occluded
 * by the point cloud. Experimental feature in development.
 */
export const EXP_LINE_SEGMENT_RED_MATERIAL =
  new LineBasicMaterial
           ({
             color: new Color ("red"),

             linewidth: 1,

             // important!
             depthFunc: NotEqualDepth, // 6

             // make it less visible
             transparent: true,
             opacity: 0.2,
           });

export const LINE_SEGMENT_GRAY_MATERIAL =
  new LineBasicMaterial
           ({
             color: new Color ("gray"),
             linewidth: 1,
           });

export const BLUE_TRANS_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("blue"),

             // e.g. the handles on volume box then have
             // its original color if not occluded
             depthTest: true,
             depthWrite: true, // false
             transparent: true,

             opacity: 0.25,
           });

export const YELLOW_BASIC_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("yellow"),

             //depthTest: false,
             //depthWrite: false,
           });

/**
 * [DEV] Material for the experimental graph node. Used when the node is not
 * occluded by the point cloud. Experimental feature in development.
 */
export const EXP_GRAPH_NODE_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("yellow"),

             transparent: true,
             opacity: 0.8,
           });

/**
 * [DEV] Material for the experimental graph node. Used for when mouse hovers
 * on the graph node. Experimental feature in development.
 */
export const EXP_GRAPH_NODE_HOVER_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("blue"),

             transparent: true,
             opacity: 0.8,
           });

/**
 * [DEV] Material for the experimental graph node. Used when the node is
 * occluded by the point cloud. Experimental feature in development.
 */
export const EXP_GRAPH_NODE_OCCLUDED_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("yellow"),

             // important!
             depthFunc: NotEqualDepth, // 6

             transparent: true,
             opacity: 0.3,
           });

export const GREEN_BASIC_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("rgb(0,255,0)"),

             depthTest: false,
             //depthWrite: false,
           });

// box handle
export const ORANGE_TRANS_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color ("orange"),
             transparent: true,

             depthTest: false,

             opacity: 0.80,
           });

export const LIGHT_BLUE_TRANS_MATERIAL =
  new MeshBasicMaterial
  ({
    color: new Color (0, 0.63, 0.9),
    transparent: true,

    depthTest: false,

    opacity: 0.80,
  });

// limitbox handle hover
export const GREEN_TRANS_MATERIAL =
  new MeshBasicMaterial
           ({
             color: new Color (0x93C47D),
             transparent: true,

             depthTest: false,

             opacity: 0.80,
           });

// box handle hover
export const VERY_LIGHT_BLUE_TRANS_MATERIAL =
  new MeshBasicMaterial
  ({
    color: new Color (0.35, 0.78, 1),
    transparent: true,

    depthTest: false,

    opacity: 0.80,
  });


export const TRANSPARENT_MATERIAL =
  new MeshBasicMaterial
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
           });

////////////////////////////////////////////////////////////////////////////////
// CONSTANT MESHES
////////////////////////////////////////////////////////////////////////////////

// We shouldn't change properties of these. That's why they're capitalized.

export const BLUE_UNIT_BOX_MESH = new Mesh (
  UNIT_BOX_GEOMETRY.clone (),
  BLUE_TRANS_MATERIAL // (note: we are NOT cloning materials)
);

export const TRANSPARENT_UNIT_BOX_MESH = new Mesh (
  UNIT_BOX_GEOMETRY.clone (),
  TRANSPARENT_MATERIAL // (note: we are NOT cloning materials)
);

export const BOX_HANDLER_RESIZE_AND_MOVE_MESH = new Mesh (
  UNIT_BOX_GEOMETRY.clone (),
  ORANGE_TRANS_MATERIAL // (note: we are NOT cloning materials)
);

export const PLAIN_BOX_VOLUME_HANDLER_RESIZE_AND_MOVE_MESH = new Mesh (
  UNIT_BOX_GEOMETRY.clone (),
  LIGHT_BLUE_TRANS_MATERIAL // (note: we are NOT cloning materials)
);
