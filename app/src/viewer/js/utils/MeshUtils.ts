import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry, DoubleSide,
  Face3,
  Geometry,
  Mesh, MeshBasicMaterial, Scene,
  Vector3
} from "three";
import {
  VisualizationAppearance,
  YELLOW_DOUBLE_SIDED_TRANSPARENT_MATERIAL
} from "../other/VisualizationAppearance";
import {DotviewerAppMain} from "../app/DotviewerAppMain";

////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Creates a triangle from the given vertices (CCW order).
 *
 * @param   v0                  the first vertex
 * @param   v1                  the second vertex
 * @param   v2                  the third vertex
 * @param   material            used material
 * @param   useBufferGeometry   TRUE if the mesh should be BufferGeometry
 * @returns                     triangle mesh
 */
export function createTriangle (v0: Vector3, v1: Vector3, v2: Vector3,
  material = YELLOW_DOUBLE_SIDED_TRANSPARENT_MATERIAL,
  useBufferGeometry = true)
{
  let geometry;

  if (useBufferGeometry)
  {
    geometry = new BufferGeometry();

    const vertices = new Float32Array( [
      v0.x, v0.y, v0.z,
      v1.x, v1.y, v1.z,
      v2.x, v2.y, v2.z,
    ] );

    geometry.addAttribute ("position", new BufferAttribute(vertices, 3));
  }
  else
  {
    geometry = new Geometry();

    geometry.vertices.push (
      v0.clone(),
      v1.clone(),
      v2.clone()
    );

    geometry.faces.push( new Face3(0, 1, 2) );
  }

  // maybe we can turn this off
  geometry.computeBoundingSphere();

  const mesh = new Mesh (geometry, material);

  return mesh;
}

/**
 * [DEV] Updates vertices of the triangle mesh (vertices given in CCW).
 *
 * @param   triangle  triangle whose vertices will be updated
 * @param   vNew0     new first vertex
 * @param   vNew1     new second vertex
 * @param   vNew2     new third vertex
 * @returns           the original triangle mesh with updated vertices
 */
export function updateTriangleGeometry (triangle: Mesh, vNew0: Vector3, vNew1: Vector3, vNew2: Vector3)
{
  const geometry = triangle.geometry;

  if (geometry.constructor === BufferGeometry)
  {
    ((geometry as BufferGeometry).attributes.position as BufferAttribute).copyVector3sArray ([vNew0, vNew1, vNew2]);

    ((geometry as BufferGeometry).attributes.position as BufferAttribute).needsUpdate = true;

  }
  else if (geometry.constructor === Geometry)
  {
    (geometry as Geometry).vertices[0].copy (vNew0);
    (geometry as Geometry).vertices[1].copy (vNew1);
    (geometry as Geometry).vertices[2].copy (vNew2);

    (geometry as Geometry).verticesNeedUpdate = true;
  }
  else
  {
    throw new Error("Cannot update triangle, unknown geometry type.");
  }

  // maybe we can turn this off
  geometry.computeBoundingSphere();

  return triangle;
}

/**
 * [DEV] Adds a big cube into a scene.
 */
export function _dev_addCube (position = new Vector3 (0, 0, 0), scene: Scene = DotviewerAppMain._instance.sceneDrawnOver)
{
  const geometry = new BoxGeometry (70, 70, 70);
  const material = new MeshBasicMaterial ({
    color: 0x00ff00,
    side: DoubleSide,
  });
  const cube = new Mesh (geometry, material);

  cube.position.copy (position);

  scene.add (cube);

  return cube;
}
