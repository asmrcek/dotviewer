import {Plane, Vector3} from "three";
import {BoxClipPlanes, BoxManipulationDirections} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Definition of a box face center position.
 */
type BoxFaceCenterDefinition =
  {
    /**
     * Center point of a box face.
     */
    position: Vector3;
  };

/**
 * Positions of center points of all 6 box faces. Used for positioning box
 * handles.
 */
export const BoxFacesCenters: {[faceName: string]: BoxFaceCenterDefinition} =
  {
    FACE_CENTER_BACK: // 8
      {
        position: new Vector3 (0, 0, -0.5),
      },

    FACE_CENTER_RIGHT: // 9
      {
        position: new Vector3 (0.5, 0, 0),
      },

    FACE_CENTER_FRONT: // 10
      {
        position: new Vector3 (0, 0, 0.5),
      },

    FACE_CENTER_LEFT: // 11
      {
        position: new Vector3 (-0.5, 0, 0),
      },

    FACE_CENTER_TOP: // 12
      {
        position: new Vector3 (0, 0.5, 0),
      },

    FACE_CENTER_BOTTOM: // 13
      {
        position: new Vector3 (0, -0.5, 0),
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


/**
 * It's necessary to add a little offset to box clip planes definitions,
 * otherwise e.g. limitbox wireframe (whixh is rendered with three.js clipping
 * on since it must be rendered in main scene, and whose meshes "lie" on box
 * faces, so also on clipping planes) would render badly (looks like z-fighting).
 */
export const BOX_CLIP_PLANE_EPS = 0.01;

// FIXME what if we change clip mode (inside vs outside)?
/**
 * The actual definitions of 6 clip planes of a box. The definition says that
 * everything outside of the box will be clipped.
 */
const BoxClipPlanesDefinition: BoxClipPlanes =
  {
    CLIP_PLANE_LEFT : new Plane (new Vector3 (0, 0, -1), 0.5 + BOX_CLIP_PLANE_EPS),
    CLIP_PLANE_RIGHT: new Plane (new Vector3 (0, 0, 1), 0.5 + BOX_CLIP_PLANE_EPS),

    CLIP_PLANE_TOP   : new Plane (new Vector3 (0, -1, 0), 0.5 + BOX_CLIP_PLANE_EPS),
    CLIP_PLANE_BOTTOM: new Plane (new Vector3 (0, 1, 0), 0.5 + BOX_CLIP_PLANE_EPS),

    CLIP_PLANE_BACK : new Plane (new Vector3 (-1, 0, 0), 0.5 + BOX_CLIP_PLANE_EPS),
    CLIP_PLANE_FRONT: new Plane (new Vector3 (1, 0, 0), 0.5 + BOX_CLIP_PLANE_EPS),
  };

/**
 * Retrieves a clone (copy) of BoxClipPlanesDefinition object or "resets" the
 * provided BoxClipPlanes target object such that it
 * matches BoxClipPlanesDefinition.
 *
 * @param target  if provided, the cloning will be performed in-place in the target object
 */
export function getBoxClipPlanesClone (target?: BoxClipPlanes)
{
  // existing target object provided, just copy values from the definition
  if (target)
  {
    Object.entries (BoxClipPlanesDefinition)
          .forEach(([clipPlaneName, clipPlaneDef]) =>
    {
      target[clipPlaneName].copy (clipPlaneDef);
    });

    return target;
  }
  // no target provided, construct a whole new object
  else
  {
    const boxClipPlanesClone: Partial<BoxClipPlanes> = {};

    Object.entries (BoxClipPlanesDefinition)
          .forEach(([clipPlaneName, clipPlaneDef]) =>
          {
            boxClipPlanesClone[clipPlaneName] = clipPlaneDef.clone();
          });

    return boxClipPlanesClone as BoxClipPlanes;
  }
}

export const BoxManipulationDirectionsVectors =
  {
    [BoxManipulationDirections.POS_X]: new Vector3 (1, 0, 0),
    [BoxManipulationDirections.NEG_X]: new Vector3 (-1, 0, 0),

    [BoxManipulationDirections.POS_Y]: new Vector3 (0, 1, 0),
    [BoxManipulationDirections.NEG_Y]: new Vector3 (0, -1, 0),

    [BoxManipulationDirections.POS_Z]: new Vector3 (0, 0, 1),
    [BoxManipulationDirections.NEG_Z]: new Vector3 (0, 0, -1),
  };

////////////////////////////////////////////////////////////////////////////////
// BOX MANIPULATION HANDLES
////////////////////////////////////////////////////////////////////////////////

/**
 * Size of the "smaller sides" of the manipulation handle.
 * For example, handle for X direction will have .x scale set to this value.
 * Think of it as "thickness" of the handle, i.e. how fat it is.
 */
const HANDLE_SMALLER_SIDE_SCALE = 0.05;

/**
 * Size of the bigger side of the manipulation handle.
 * For example, handle for X direction will have .y and .z scale set to this value.
 * Think of this as "area" of the handle, i.e. how big it is.
 */
const HANDLE_BIGGER_SIDE_SCALE = 0.5;

/**
 * The original size (i.e. width, height, depth) of box manipulation handles
 * for each type of handle. The handle is actually a 3D square with dimensions
 * HANDLE_BIGGER_SIDE_SCALE x HANDLE_BIGGER_SIDE_SCALE,
 * its depth is HANDLE_SMALLER_SIDE_SCALE. The "depth" changes "placement" (i.e.
 * whether it's X, Y, or Z) depending on the axis where the handle is located.
 */
export const BoxManipulationHandleScales =
  {
    HANDLE_X_SCALE: new Vector3 (
      HANDLE_SMALLER_SIDE_SCALE,
      HANDLE_BIGGER_SIDE_SCALE,
      HANDLE_BIGGER_SIDE_SCALE,
    ),

    HANDLE_Y_SCALE: new Vector3 (
      HANDLE_BIGGER_SIDE_SCALE,
      HANDLE_SMALLER_SIDE_SCALE,
      HANDLE_BIGGER_SIDE_SCALE,
    ),

    HANDLE_Z_SCALE: new Vector3 (
      HANDLE_BIGGER_SIDE_SCALE,
      HANDLE_BIGGER_SIDE_SCALE,
      HANDLE_SMALLER_SIDE_SCALE,
    ),
  };

/**
 * Definition of a box manipulation handle - face where the handle will be
 * located and direction in which it will change size/move box.
 */
export type BoxManipulationHandleDefinition =
  {
    /**
     * [DEV] Name of the handle.
     */
    name: string,

    /**
     * Position of the handle - will be positioned at the center of corresponding
     * face.
     */
    face: BoxFaceCenterDefinition,

    /**
     * The direction in which will the handle transform the box.
     */
    direction: BoxManipulationDirections,
  };

/**
 * Each box face has 1 handle, so in total we have 6 handles for each handle,
 * we define its position and direction in which it will transform the box.
 */
export const BoxManipulationHandles: BoxManipulationHandleDefinition[] =
  [
    {
      name: "box manipulation handle (left, i.e. x)",
      face: BoxFacesCenters.FACE_CENTER_LEFT,
      direction: BoxManipulationDirections.POS_X,
    },

    {
      name: "box manipulation handle (right, i.e. -x)",
      face: BoxFacesCenters.FACE_CENTER_RIGHT,
      direction: BoxManipulationDirections.NEG_X,
    },

    {
      name: "box manipulation handle (bottom, i.e. y)",
      face: BoxFacesCenters.FACE_CENTER_BOTTOM,
      direction: BoxManipulationDirections.POS_Y,
    },

    {
      name: "box manipulation handle (top, i.e. -y)",
      face: BoxFacesCenters.FACE_CENTER_TOP,
      direction: BoxManipulationDirections.NEG_Y,
    },

    {
      name: "box manipulation handle (back, i.e. z)",
      face: BoxFacesCenters.FACE_CENTER_BACK,
      direction: BoxManipulationDirections.POS_Z,
    },

    {
      name: "box manipulation handle (front, i.e. -z)",
      face: BoxFacesCenters.FACE_CENTER_FRONT,
      direction: BoxManipulationDirections.NEG_Z,
    },
  ];
