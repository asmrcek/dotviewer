import {
  Box3, Camera, Frustum, Matrix4, Mesh, Object3D,
  OrthographicCamera,
  PerspectiveCamera, Plane, Points, Sphere, Vector2,
  Vector3,
  Vector4
} from "three";
import {OctreeRenderingNode} from "../pointcloud/OctreeRenderingNode";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {projectPointToNDC, projectPointToScreen} from "./RenderingUtils";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {isSceneGraphNode, SceneGraphNode} from "../../../types/types";
import {PointCloud} from "../pointcloud/PointCloud";

////////////////////////////////////////////////////////////////////////////////

/**
 * Returns the coordinate that is considered as height (i.e. goes up) within
 * the app.
 *
 * This method exists because such coordinate can be either .y or .z,
 * depending on the convention we choose.
 *
 * @param     objectWithXyzCoordinates    object which contains fields .x, .y, .z, typically vectors or something similar
 */
export function getHeightCoordinate (objectWithXyzCoordinates: Vector3 | Vector4)
{
  // TODO link with some settings that determine whether height coord is .y or .z

  return objectWithXyzCoordinates.y;
}

/**
 * @see computeRadiusOfProjectedSphereNormalized
 */
export const CAMERA_INSIDE_SPHERE = -1;

/**
 * Computes normalized length of radius of node's bounding sphere after
 * it is projected (rendered) on the screen (i.e. the length is in image
 * space, or to be more precise, some kind of normalized device space).
 *
 * @link http://stackoverflow.com/questions/21648630/radius-of-projected-sphere-in-screen-space
 *
 * @param   node                    octree node (either geometry or rendering) for whose bounding sphere we compute the projected radius
 * @param   fovy                    camera's field of view (in degrees)
 * @param   cameraPositionInWorld   position of the camera in the world space
 * @returns                         number in [0,1] range, or -1
 */
export function computeRadiusOfProjectedSphereNormalized (node: OctreeGeometryNode | OctreeRenderingNode, fovy: number, cameraPositionInWorld: Vector3)
{
  const sphere = node.getBoundingSphere();

  const distance = sphere.center.distanceTo (cameraPositionInWorld);
  const radius = sphere.radius;

  if (distance <= radius)
  {
    return CAMERA_INSIDE_SPHERE;
  }

  const halfFov = (fovy / 2) * (Math.PI / 180.0);

  // [0,1] range
  // note: original equation was wrong, since it divided radius only by
  // distance, not by the sqrt stuff
  const projectedRadius = (1.0 / Math.tan (halfFov)) * (radius / Math.sqrt (distance * distance - radius * radius));

  return projectedRadius;

  // Note: If you want to visualize the radius, when specifying line
  // vertices, use projectedRadius, not screen radius - see the Three.js demo:
  // http://stackoverflow.com/questions/21648630/radius-of-projected-sphere-in-screen-space

  // By the way, the old algorithm was wrong - they divided only by
  // distance, which is wrong (also can be seen in the link).
}

var dbgXXX = 0;

export function computeRadiusOfProjectedSphereScreenOrtho (radius, camera, screenWidth, screenHeight)
{
  // let p1 = new Vector4(0, 0, 0, 1);
  // let p2 = new Vector4(radius, 0, 0, 1);
  //
  // p1.applyMatrix4 (projectionMatrix);
  // p2.applyMatrix4 (projectionMatrix);
  //
  // // p1 = new Vector3 (p1.x, p1.y, p1.z);
  // // p2 = new Vector3 (p2.x, p2.y, p2.z);
  //
  // const p1_ = new Vector2 (p1.x, p1.y);
  // const p2_ = new Vector2 (p2.x, p2.y);
  //
  // const p1_NDC = new Vector2 (p1.x, p1.y);
  // const p2_NDC = new Vector2 (p2.x, p2.y);
  //
  // // p1.x = (p1.x + 1.0) * 0.5 * screenWidth;
  // // p1.y = (p1.y + 1.0) * 0.5 * screenHeight;
  // // p2.x = (p2.x + 1.0) * 0.5 * screenWidth;
  // // p2.y = (p2.y + 1.0) * 0.5 * screenHeight;
  //
  // p1_.x = (p1_.x + 1.0) * 0.5 * screenWidth;
  // p1_.y = (p1_.y + 1.0) * 0.5 * screenHeight;
  // p2_.x = (p2_.x + 1.0) * 0.5 * screenWidth;
  // p2_.y = (p2_.y + 1.0) * 0.5 * screenHeight;
  //
  // const __p1NDC = projectPointToNDC (new Vector3(0,0,0));
  // const __p2NDC = projectPointToNDC (new Vector3(radius,0,0));
  //
  // const __p1 = projectPointToScreen(new Vector3(0,0,0));
  // const __p2 = projectPointToScreen(new Vector3(radius,0,0));
  //
  // const dst = __p1.distanceTo(__p2);
  //
  // //return dst;
  //
  // if (dst !== p1_.distanceTo(p2_))
  // {
  //   //console.error("DIFF!", dst, p1_.distanceTo(p2_))
  //
  //   if (dbgXXX++ <= 50)
  //   {
  //     console.log("proj: ", __p1, __p2, ApplicationWindow._instance.displayWindowWidth, ApplicationWindow._instance.displayWindowHeight);
  //     console.log("long: ", p1_, p2_, screenWidth, screenHeight);
  //
  //     console.log("proj p1_NDC: ", p1_NDC, "proj p2_NDC", p2_NDC);
  //     console.log("long p1_NDC: ", __p1NDC, "long p2_NDC", __p2NDC);
  //
  //   }
  //
  // }
  //
  // //return p1.distanceTo(p2);
  // return p1_.distanceTo(p2_);

  const originProjected = projectPointToScreen(new Vector3(0,0,0), camera, screenWidth, screenHeight);
  const radiusProjected = projectPointToScreen(new Vector3(radius,0,0), camera, screenWidth, screenHeight);

  return originProjected.distanceTo (radiusProjected);
}


/**
 * Converts the result from .computeRadiusOfProjectedSphereNormalized() that
 * is in normalized length to the actual screen pixel length.
 *
 * @param   projectedRadius   result from .computeRadiusOfProjectedSphereNormalized()
 * @param   screenHeight      height of the rendering area (in pixels)
 * @returns                   length of the projected bounding sphere radius in pixels
 */
export function computeRadiusOfProjectedSphereScreen (projectedRadius: number, screenHeight: number)
{
  // it appears that projectedRadius (from .computeRadiusOfProjectedSphereNormalized() )
  // actually gives length of perimeter, relative to viewport height
  // (relative meaning that if value is 0.4, it spans 40% viewport height)

  // in any case, to get the sphere radius in pixels (that's not the purpose
  // of this function), we have to
  // multiply by screen height AND by 0.5
  // to be honest, I don't know why we multiply by 0.5, probably something
  // with Normalized Coordinate Space -> Viewport Space transformation
  // well, the important thing is that this formula is VERIFIED to work,
  // so don't care about it very much

  return (0.5 * screenHeight * projectedRadius);
}

/**
 * Computes bounding box of given box transformed by given matrix.
 *
 * Source:
 * @link https://github.com/mrdoob/three.js/issues/1561
 *
 * @param   box                   box at which we will apply transformation
 * @param   transformationMatrix  transformation applied to the box
 * @returns                       box transformed by given matrix
 */
export function computeTransformedBoundingBox (box: Box3, transformationMatrix: Matrix4)
{
  const vertices = [
    new Vector3 (box.min.x, box.min.y, box.min.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.max.x, box.min.y, box.min.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.min.x, box.max.y, box.min.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.min.x, box.min.y, box.max.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.min.x, box.max.y, box.max.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.max.x, box.max.y, box.min.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.max.x, box.min.y, box.max.z).applyMatrix4 (transformationMatrix),
    new Vector3 (box.max.x, box.max.y, box.max.z).applyMatrix4 (transformationMatrix),
  ];

  const boundingBox = new Box3 ();
  boundingBox.setFromPoints (vertices);

  return boundingBox;
}

// TODO is it used?
/**
 * Computes intersection between frustum and sphere. Currently not used.
 *
 * @returns TRUE if sphere intersects (either fully or partially) the frustum
 */
export function frustumSphereIntersection (frustum: Frustum, sphere: Sphere)
{
  const planes = frustum.planes;
  const center = sphere.center;
  const negRadius = -sphere.radius;

  // (only when we care about partial intersections)
  //var minDistance = Number.MAX_VALUE;

  for (let i = 0; i < 6; i++)
  {
    const distance = planes[i].distanceToPoint (center);

    if (distance < negRadius)
    {
      // no intersection
      return false;
    }

    //minDistance = Math.min (minDistance, distance);
  }

  return true;

  ////////////////////
  // For now, we don't care about partial intersections, so commented out:

  // 2 = fully inside, 1 = partially inside
  //return (minDistance >= sphere.radius) ? 2 : 1;
  ////////////////////
}

/**
 * Computes normal of the plane given by the 3 coplanar points.
 *
 * @param   a               the first point from the plane
 * @param   b               the second point from the plane
 * @param   c               the third point from the plane
 * @param   [outputVector]  if supplied, the resulting normal will be written into this vector; otherwise, a new vector will returned
 * @returns                 plane normal
 */
export function computePlaneNormalFromCoplanarPoints (a: Vector3, b: Vector3, c: Vector3, outputVector?: Vector3)
{
  // the angle graph has 3 vertices - it's a triangle, and triangle always
  // defines a plane; we compute this plane
  const plane = new Plane().setFromCoplanarPoints (a, b, c);
  const planeNormal = plane.normal.clone().normalize();

  if (outputVector)
  {
    outputVector.copy (planeNormal);

    return outputVector;
  }
  else
  {
    return planeNormal;
  }
}

// TODO deprecate
/**
 * Computes orientation of the 3 given vertices (aka vertex turn).
 *
 * Computed as: (b-a) X (c-a), where X denotes cross product, and we take
 * .z (i.e third coordinate) of the resulting cross product.
 *
 * @link https://algs4.cs.princeton.edu/91primitives/
 * @link http://www.geeksforgeeks.org/orientation-3-ordered-points/
 *
 * @param   a                                       position of the first vertex
 * @param   b                                       position of the second vertex
 * @param   c                                       position of the third vertex
 * @param   [verticesPlaneToXyPlaneRotationMatrix]  rotation matrix that transforms (rotates) the a, b, c points from their plane to the XY plane; will be computed if not supplied
 * @returns                                         -1 for CW turn, 1 for CCW, 0 if points are collinear
 */
export function computeOrientation (a: Vector3, b: Vector3, c: Vector3, verticesPlaneToXyPlaneRotationMatrix: Matrix4)
{
  // We need to have the vertices lie in XY plane before we apply the
  // orientation computation, because that's how the computation works.
  // So we need to have a rotation matrix that transforms vertices from
  // their plane (3 vertices always define a plane)

  // rotation matrix to XY plane not supplied, compute it
  if (!verticesPlaneToXyPlaneRotationMatrix)
  {
    const verticesPlaneNormal = computePlaneNormalFromCoplanarPoints (a, b, c);

    // if vertices are coplanar, the length of normal vector is 0
    // (we use square length function, since if the length is zero, then
    // also squared length is zero, and it's faster to compute)
    if (verticesPlaneNormal.lengthSq() === 0)
    {
      return VertexOrientation.COLLINEAR;
    }

    // verticesPlaneToXyPlaneRotationMatrix = GeometricUtils.computePlaneToPlaneRotationMatrix(
    //   verticesPlaneNormal, new THREE.Vector3 (0,0,1)
    // );

    verticesPlaneToXyPlaneRotationMatrix = computePlaneToPlaneRotationMatrix(
      verticesPlaneNormal, new Vector3 (0,0,1)
    );
  }

  // transform vertices to XY plane
  const _a = a.clone().applyMatrix4 (verticesPlaneToXyPlaneRotationMatrix);
  const _b = b.clone().applyMatrix4 (verticesPlaneToXyPlaneRotationMatrix);
  const _c = c.clone().applyMatrix4 (verticesPlaneToXyPlaneRotationMatrix);

  console.log("orientation for nodes: ", a.toArray().toString(), b.toArray().toString(), c.toArray().toString());
  console.log(`
      ${_a.toArray().map(val => val.toFixed(3).toString())}
      ${_b.toArray().map(val => val.toFixed(3).toString())}
      ${_c.toArray().map(val => val.toFixed(3).toString())}
      `);

  // now we can compute the orientation

  const b_minus_a = new Vector3().subVectors (_b, _a);
  const c_minus_a = new Vector3().subVectors (_c, _a);

  const cross = new Vector3().crossVectors (b_minus_a, c_minus_a);

  return Math.sign (cross.z);
}

// TODO rename to computeOrientation
export function computeOrientation2 (a: Vector3, b: Vector3, c: Vector3)
{
  const b_minus_a = new Vector3().subVectors (b, a);
  const c_minus_a = new Vector3().subVectors (c, a);

  const cross = new Vector3().crossVectors (b_minus_a, c_minus_a);

  // !!!!!!
  const planeNormalVsVerticesNormalDot = new Vector3(0,0,1).dot (cross);

  return Math.sign (planeNormalVsVerticesNormalDot);
}

/**
 *
 * @param   [sourcePlaneNormal) normal vector of the source plane; default is the normal vector of the XY plane
 * @param   [destPlaneNormal]   normal vector of the destination plane; default is the normal vector of the XY plane
 * @param   [outputMatrix]      if supplied, then the result will be written into this object; otherwise, new Matrix4 is returned
 */
export function computePlaneToPlaneRotationMatrix (sourcePlaneNormal = new Vector3(0,0,1),
  destPlaneNormal = new Vector3(0,0,1),
  outputMatrix = new Matrix4())
{
  if ((sourcePlaneNormal.lengthSq() === 0) || (destPlaneNormal.lengthSq() === 0))
  {
    console.error(`Cannot compute plane to plane rotation matrix - one of the normals doesn't have unit length. Normals: `,
      sourcePlaneNormal.toArray().toString(),
      destPlaneNormal.toArray().toString()
    );

    return null;
  }

  const angleBetweenSourceAndDestPlane = sourcePlaneNormal.angleTo (destPlaneNormal);

  const sourceToDestPlaneRotAxis = new Vector3()
    .crossVectors (sourcePlaneNormal, destPlaneNormal)
    .normalize();

  // this matrix rotates the source plane so it lies in the same plane
  // as the destination plane
  //const sourceToDestPlaneRotMatrix = output.makeRotationAxis (sourceToDestPlaneRotAxis, -angleBetweenSourceAndDestPlane); // TODO new problem fixing
  const sourceToDestPlaneRotMatrix = outputMatrix.makeRotationAxis (sourceToDestPlaneRotAxis, angleBetweenSourceAndDestPlane);

  return sourceToDestPlaneRotMatrix;
}

// TODO maybe there's a three.js method for that now?
/**
 * Computes distance between the given point and the line.
 *
 * @param   point                 coordinates of the point
 * @param   lineDirectionVector   direction vector of the line
 */
export function pointToLineDistance (point: Vector3, lineDirectionVector: Vector3)
{
  // formula based on Vector Formulation, see for example wiki link:
  // https://en.wikipedia.org/wiki/Distance_from_a_point_to_a_line
  const pointToLineProjection = point.clone().projectOnVector (lineDirectionVector);

  // note: the distance between a point and a line is actually the length of
  // the vector IP, where P = point and I = intersection of line and
  // line normal vector that passes through P

  // now we actually have an intersection point of line normal that goes
  // through the point VS the line,
  // so all there's left is to compute length between this intersection
  // point and the original point
  const distance = pointToLineProjection.distanceTo (point);

  return distance;
}

/**
 * Computes distance from object to the camera. Assumes that matrices of
 * both objects are up-to-date.
 */
export function computeDistanceToCamera (object: Object3D, camera: Camera)
{
  // taken from .decompose()
  // https://github.com/mrdoob/three.js/blob/master/src/math/Matrix4.js
  const worldPosition = new Vector3(
    object.matrixWorld.elements[12],
    object.matrixWorld.elements[13],
    object.matrixWorld.elements[14]
  );

  const cameraPosition = new Vector3(
    camera.matrixWorld.elements[12],
    camera.matrixWorld.elements[13],
    camera.matrixWorld.elements[14]
  );

  const eye = new Vector3();

  if (camera instanceof PerspectiveCamera)
  {
    eye.copy (cameraPosition).sub (worldPosition).normalize ();

  } else if (camera instanceof OrthographicCamera)
  {
    eye.copy (cameraPosition).normalize ();
  }

  const eyeDistance = worldPosition.distanceTo (cameraPosition);

  return eyeDistance;
}

/**
 * Retrieves the bounding sphere of the given object in world coordinates. If
 * the sphere isn't available for some reason, we'll try to compute it if it's
 * possible.
 *
 * @param   obj   object for which we want to retrieve its bounding sphere in world coordinates
 * @returns       bounding sphere of the object in world coordinates
 */
export function getObjectBoundingSphereWorld (obj: PointCloud | SceneGraphNode | Mesh | Points)
{
  obj.updateMatrixWorld (false);

  let boundingSphereWorld: Sphere;

  if (obj instanceof PointCloud)
  {
    if (obj.boundingSphere)
    {
      boundingSphereWorld = obj.boundingSphere.clone().applyMatrix4 (obj.matrixWorld);
    }
    else if (obj.boundingBox as Box3)
    {
      // @ts-ignore bad typings, .getSphere() exists on Box3
      boundingSphereWorld = obj.boundingBox.getSphere (new Sphere()).applyMatrix4 (obj.matrixWorld);
    }
  }
  else if ((obj instanceof Mesh) || (obj instanceof Points))
  {
    if (!obj.geometry.boundingSphere)
    {
      obj.geometry.computeBoundingSphere();
    }

    boundingSphereWorld = obj.geometry.boundingSphere.clone().applyMatrix4 (obj.matrixWorld);
  }
  else if (isSceneGraphNode(obj))
  {
    const boundingBox = new Box3().setFromObject (obj);
    boundingSphereWorld = boundingBox.getBoundingSphere (new Sphere());
  }

  return boundingSphereWorld;
}

////////////////////////////////////////////////////////////////////////////
// --- CONSTANTS ---
////////////////////////////////////////////////////////////////////////////

export enum VertexOrientation
{
  // special value, used for implementation purposes in the
  // measurement graph to indicate that the orientation isn't available
  // for some reason (e.g. there are less than 3 vertices in the graph)
  UNKNOWN = -100,

  // right-turn
  CW_TURN = -1,

  COLLINEAR = 0,

  // left-turn
  CCW_TURN = 1,
}

////////////////////////////////////////////////////////////////////////////
