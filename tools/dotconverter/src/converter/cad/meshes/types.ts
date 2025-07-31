import {
  CadStandardMesh,
  FaceIndicesInMergedMeshToOriginalCadMeshUuid
} from "./CadStandardMesh";
import {CadWireframeMesh} from "./CadWireframeMesh";
import {CadStandardMeshGeometry} from "./CadStandardMeshGeometry";
import {BufferGeometry, Mesh, Object3D} from "three";
import {Uuid} from "../../../../../../app/src/types/types";
import {
  CadWireframeMeshGeometry,
  CadWireframeMeshGeometryType
} from "./CadWireframeMeshGeometry";

////////////////////////////////////////////////////////////////////////////////
// GENERIC CAD MESH - TYPE
////////////////////////////////////////////////////////////////////////////////

export interface CadMesh extends Object3D
{
  userData:
    {
      cadEnumType: CadMeshEnumTypes,

      // TODO add null
      siblingMeshUuid?: Uuid,

      /**
       * TRUE if the mesh is a merged mesh, i.e. was created by merging multiple
       * meshes together (typically, these meshes all come from the same layer).
       */
      isMergedCadMesh: boolean,

      /**
       * Mapping between face (triangle) indices and original mesh UUIDs. Only
       * present for merged meshes. Useful for reconstruction of a merged mesh,
       * e.g. for purposes of its highlighting: during raycasting, we obtain
       * index of an intersected face in the merged CAD standard mesh (only
       * CAD standard meshes are raycasted), and using this mapping, we're able
       * to find out to which (original) mesh that face belongs (belonged).
       *
       * Note that even though merged wireframe meshes aren't raycasted, this
       * object is still useful (necessary!) because we can also use the map
       * in a reverse way, i.e. knowing a mesh UUID, we can find out at which
       * face index (in a merged mesh) its data start (and end). This may be
       * used during highlighting: we obtain intersected merged standard CAD mesh
       * during raycasting. We find out which original standard CAD mesh was
       * actually intersected. Then, we retrieve original mesh's sibling
       * CAD wireframe mesh by reading .siblingCadMeshUuid. We know that this
       * sibling CAD wireframe mesh is stored in sibling merged CAD wireframe
       * mesh, which we easily obtain in a similar way: by reading .siblingCadMeshUuid
       * of the intersected merged CAD wireframe mesh. Then we just need to look
       * into this merged CAD wireframe mesh's .faceIndicesInMergedMeshToOriginalCadMeshUuid
       * for the original CAD wireframe mesh UUID -> and we get face index where
       * the original CAD wireframe mesh's data start in the merged CAD wireframe
       * mesh (where its data end is easily found out e.g. by using CadMeshInfo
       * of that mesh where number of its vertices is stored), and with all this,
       * we're able to reconstruct original CAD wireframe mesh.
       */
      faceIndicesInMergedMeshToOriginalCadMeshUuid?: FaceIndicesInMergedMeshToOriginalCadMeshUuid,
    }
}

export enum CadMeshEnumTypes
{
  CadStandardMesh = "CadStandardMesh",
  CadWireframeMesh = "CadWireframeMesh",

  // may be exported from FBX loader, not sure if it would work in our app, but
  // we created the enum so we know when such mesh appears
  CadNurbsMesh = "CadNurbsMesh",
}

////////////////////////////////////////////////////////////////////////////////
// ALL POSSIBLE CAD MESHES AND GEOMETRIES
////////////////////////////////////////////////////////////////////////////////

export type CadMeshes =
  CadStandardMesh |
  CadWireframeMesh;

// TODO extract to appropriate files
export type CadMeshGeometries =
  CadStandardMeshGeometry |
  CadWireframeMeshGeometry;

////////////////////////////////////////////////////////////////////////////////
// GENERIC CAD MESH GEOMETRY - TYPE
////////////////////////////////////////////////////////////////////////////////

export interface CadMeshGeometry extends BufferGeometry
{
  userData:
    {
      // TODO rename to cadGeometryEnumType? probably yes
      cadEnumType: CadMeshGeometryEnumTypes,

      /**
       * UUID of the mesh that was using this geometry before potential
       * mesh merging has happened. The geometry object which has this
       * property is always created by ._makeMeshGeometryUnique(). Geometries
       * that were created other way (i.e. by parsing FBX) doesn't have this
       * attribute (and it doesn't make sense for them to have it, since
       * meshes outputted by FBX often share geometries, so some geometries
       * have several "parent meshes").
       */
      parentCadMeshUuid?: Uuid,
    },
}

export enum CadMeshGeometryEnumTypes
{
  CadStandardMeshGeometry = "CadStandardMeshGeometry",
  CadWireframeMeshGeometry = "CadWireframeMeshGeometry",
}

////////////////////////////////////////////////////////////////////////////////
// CONSTANTS
////////////////////////////////////////////////////////////////////////////////

/**
 * Must have smaller render order than wireframe meshes!
 *
 * @see CAD_WIREFRAME_MESH_RENDER_ORDER
 * @see https://threejs.org/docs/index.html#api/en/core/Object3D.renderOrder
 */
export const CAD_STANDARD_MESH_RENDER_ORDER = 0;

/**
 * Wireframe meshes must have higher render order than standard meshes,
 * otherwise hidden line rendering mode may not work (since we need standard
 * meshes to render first so the depth buffer is filled).
 *
 * @see CAD_STANDARD_MESH_RENDER_ORDER
 * @see https://threejs.org/docs/index.html#api/en/core/Object3D.renderOrder
 */
export const CAD_WIREFRAME_MESH_RENDER_ORDER = CAD_STANDARD_MESH_RENDER_ORDER + 1;

/**
 * Highlighted CAD standard mesh must have higher render order than both
 * normal CAD meshes, otherwise it may be occluded by them during the rendering.
 */
export const HIGHLIGHTED_CAD_STANDARD_MESH_RENDER_ORDER = CAD_WIREFRAME_MESH_RENDER_ORDER + 1;

/**
 * Highlighted CAD wireframe mesh must have higher render order than highlighted
 * CAD standard mesh. Again: It's because otherwise it may be occluded by the
 * highlighted CAD wireframe mesh.
 */
export const HIGHLIGHTED_CAD_WIREFRAME_MESH_RENDER_ORDER = HIGHLIGHTED_CAD_STANDARD_MESH_RENDER_ORDER + 1;


