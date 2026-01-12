import * as THREE from "three";
import {Vector3} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around geometric stuff.
 *
 * @namespace
 */
const GeometricUtils =
  {
    /**
     * Returns the coordinate that is considered as height (i.e. goes up) within
     * the app.
     *
     * This method exists because such coordinate can be either .y or .z,
     * depending on the convention we choose.
     *
     * @param     {Vector3|Vector4|Box3|*}  objectWithXyzCoordinates    object which contains fields .x, .y, .z, typically vectors or something similar
     * @returns   {number}
     */
    getHeightCoordinate (objectWithXyzCoordinates)
    {
      // TODO link with some settings that determine whether height coord is .y or .z

      return objectWithXyzCoordinates.z;
    },

    ////////////////////////////////////////////////////////////////////////////
    //
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Computes normalized length of radius of node's bounding sphere after
     * it is projected (rendered) on the screen (i.e. the length is in image
     * space, or to be more precise, some kind of normalized device space).
     *
     * @link http://stackoverflow.com/questions/21648630/radius-of-projected-sphere-in-screen-space
     *
     * @param   {OctreeGeometryNode|OctreeRenderingNode}  node                    octree node (either geometry or rendering) for whose bounding sphere we compute the projected radius
     * @param   {number}                                  fovy                    camera's field of view (in degrees)
     * @param   {Vector3}                                 cameraPositionInWorld   position of the camera in the world space
     * @returns {number}
     */
    computeRadiusOfProjectedSphereNormalized (node, fovy, cameraPositionInWorld)
    {
      const sphere = node.boundingSphere;

      const distance = sphere.center.distanceTo (cameraPositionInWorld);
      const radius = sphere.radius;

      if (distance <= radius)
      {
        return -1;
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
    },

    /**
     * Converts the result from .computeRadiusOfProjectedSphereNormalized() that
     * is in normalized length to the actual screen pixel length.
     *
     * @param   {number}  projectedRadius   result from .computeRadiusOfProjectedSphereNormalized()
     * @param   {number}  screenHeight      height of the rendering area (in pixels)
     * @returns {number}                    length of the projected bounding sphere radius in pixels
     */
    computeRadiusOfProjectedSphereScreen (projectedRadius, screenHeight)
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
    },

    /**
     * Computes bounding box of given box transformed by given matrix.
     *
     * Source:
     * @link https://github.com/mrdoob/three.js/issues/1561
     *
     * @param   {Box3}    box                   box at which we will apply transformation
     * @param   {Matrix4} transformationMatrix  transformation applied to the box
     * @returns {Box3}                          box transformed by given matrix
     */
    computeTransformedBoundingBox (box, transformationMatrix)
    {
      const vertices = [
        new THREE.Vector3 (box.min.x, box.min.y, box.min.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.max.x, box.min.y, box.min.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.min.x, box.max.y, box.min.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.min.x, box.min.y, box.max.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.min.x, box.max.y, box.max.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.max.x, box.max.y, box.min.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.max.x, box.min.y, box.max.z).applyMatrix4 (transformationMatrix),
        new THREE.Vector3 (box.max.x, box.max.y, box.max.z).applyMatrix4 (transformationMatrix),
      ];

      const boundingBox = new THREE.Box3 ();
      boundingBox.setFromPoints (vertices);

      return boundingBox;
    },

    /**
     * Computes intersection between frustum and sphere. Currently not used.
     *
     * @param   {Frustum} frustum
     * @param   {Sphere}  sphere
     * @returns {boolean}         TRUE if sphere intersects (either fully or partially) the frustum
     */
    frustumSphereIntersection (frustum, sphere)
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
    },

    ////////////////////////////////////////////////////////////////////////////
    // COMPUTATIONAL GEOMETRY
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Computes normal of the plane given by the 3 coplanar points.
     *
     * @param   {Vector3} a               the first point from the plane
     * @param   {Vector3} b               the second point from the plane
     * @param   {Vector3} c               the third point from the plane
     * @param   {Vector3} [outputVector]  if supplied, the resulting normal will be written into this vector; otherwise, a new vector will returned
     * @returns {Vector3}                 plane normal
     */
    computePlaneNormalFromCoplanarPoints (a, b, c, outputVector)
    {
      // the angle graph has 3 vertices - it's a triangle, and triangle always
      // defines a plane; we compute this plane
      const plane = new THREE.Plane().setFromCoplanarPoints (a, b, c);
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
    },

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
     * @param   {Vector3} a                                       position of the first vertex
     * @param   {Vector3} b                                       position of the second vertex
     * @param   {Vector3} c                                       position of the third vertex
     * @param   {Matrix4} [verticesPlaneToXyPlaneRotationMatrix]  rotation matrix that transforms (rotates) the a, b, c points from their plane to the XY plane; will be computed if not supplied
     * @returns {number}                                          -1 for CW turn, 1 for CCW, 0 if points are collinear
     */
    computeOrientation (a, b, c, verticesPlaneToXyPlaneRotationMatrix)
    {
      // We need to have the vertices lie in XY plane before we apply the
      // orientation computation, because that's how the computation works.
      // So we need to have a rotation matrix that transforms vertices from
      // their plane (3 vertices always define a plane)

      // rotation matrix to XY plane not supplied, compute it
      if (!verticesPlaneToXyPlaneRotationMatrix)
      {
        const verticesPlaneNormal = GeometricUtils.computePlaneNormalFromCoplanarPoints (a, b, c);

        // if vertices are coplanar, the length of normal vector is 0
        // (we use square length function, since if the length is zero, then
        // also squared length is zero, and it's faster to compute)
        if (verticesPlaneNormal.lengthSq() === 0)
        {
          return GeometricUtils.Enums.VertexOrientation.COLLINEAR;
        }

        // verticesPlaneToXyPlaneRotationMatrix = GeometricUtils.computePlaneToPlaneRotationMatrix(
        //   verticesPlaneNormal, new THREE.Vector3 (0,0,1)
        // );

        verticesPlaneToXyPlaneRotationMatrix = GeometricUtils.computePlaneToPlaneRotationMatrix(
          verticesPlaneNormal, new THREE.Vector3 (0,0,1)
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

      const b_minus_a = new THREE.Vector3().subVectors (_b, _a);
      const c_minus_a = new THREE.Vector3().subVectors (_c, _a);

      const cross = new THREE.Vector3().crossVectors (b_minus_a, c_minus_a);

      return Math.sign (cross.z);
    },

    // TODO rename to computeOrientation
    computeOrientation2 (a, b, c)
    {
      const b_minus_a = new THREE.Vector3().subVectors (b, a);
      const c_minus_a = new THREE.Vector3().subVectors (c, a);

      const cross = new THREE.Vector3().crossVectors (b_minus_a, c_minus_a);

      // !!!!!!
      const planeNormalVsVerticesNormalDot = new THREE.Vector3(0,0,1).dot (cross);

      return Math.sign (planeNormalVsVerticesNormalDot);
    },

    /**
     *
     * @param   {Vector3} [sourcePlaneNormal) normal vector of the source plane; default is the normal vector of the XY plane
     * @param   {Vector3} [destPlaneNormal]   normal vector of the destination plane; default is the normal vector of the XY plane
     * @param   {Matrix4} [outputMatrix]      if supplied, then the result will be written into this object; otherwise, new Matrix4 is returned
     * @returns {Matrix4}
     */
    computePlaneToPlaneRotationMatrix (sourcePlaneNormal = new THREE.Vector3(0,0,1),
                                       destPlaneNormal = new THREE.Vector3(0,0,1),
                                       outputMatrix)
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

      const sourceToDestPlaneRotAxis = new THREE.Vector3()
        .crossVectors (sourcePlaneNormal, destPlaneNormal)
        .normalize();

      const output = outputMatrix || new THREE.Matrix4();

      // this matrix rotates the source plane so it lies in the same plane
      // as the destination plane
      //const sourceToDestPlaneRotMatrix = output.makeRotationAxis (sourceToDestPlaneRotAxis, -angleBetweenSourceAndDestPlane); // TODO new problem fixing
      const sourceToDestPlaneRotMatrix = output.makeRotationAxis (sourceToDestPlaneRotAxis, angleBetweenSourceAndDestPlane);

      return sourceToDestPlaneRotMatrix;
    },

    // TODO maybe there's a three.js method for that now?
    /**
     * Computes distance between the given point and the line.
     *
     * @param   {Vector3} point                 coordinates of the point
     * @param   {Vector3} lineDirectionVector   direction vector of the line
     * @returns {number}
     */
    pointToLineDistance (point, lineDirectionVector)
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
    },

    /**
     * Computes distance from object to the camera. Assumes that matrices of
     * both objects are up-to-date.
     *
     * @param   {Object3D}  object
     * @param   {Camera}    camera
     * @returns {number}
     */
    computeDistanceToCamera (object, camera)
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

      if (camera instanceof THREE.PerspectiveCamera)
      {
        eye.copy (cameraPosition).sub (worldPosition).normalize ();

      } else if (camera instanceof THREE.OrthographicCamera)
      {
        eye.copy (cameraPosition).normalize ();
      }

      const eyeDistance = worldPosition.distanceTo (cameraPosition);

      return eyeDistance;
    },

    ///////////////////////////////////

    Enums:
      {
        VertexOrientation:
          {
            // special value, used for implementation purposes in the
            // measurement graph to indicate that the orientation isn't available
            // for some reason (e.g. there are less than 3 vertices in the graph)
            UNKNOWN: -100,

            // right-turn
            CW_TURN: -1,

            COLLINEAR: 0,

            // left-turn
            CCW_TURN: 1,
          },
      },

    ///////////////////////////////////
  };

////////////////////////////////////////////////////////////////////////////////

export {GeometricUtils};