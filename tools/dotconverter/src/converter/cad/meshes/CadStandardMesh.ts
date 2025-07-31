import {Mesh, MeshMaterialType} from "three";
import {
  CAD_STANDARD_MESH_RENDER_ORDER, CadMesh,
  CadMeshEnumTypes,
  CadMeshGeometryEnumTypes
} from "./types";
import {Uuid} from "../../../../../../app/src/types/types";
import {CadStandardMaterial} from "../materials/CadStandardMaterial";
import {
  CadStandardMeshGeometry,
  CadStandardMeshGeometryType
} from "./CadStandardMeshGeometry";
import {getMergedMeshName} from "../converter/cadMeshMerging";
import {LayerName} from "../layers/types";

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MESH - TYPES
////////////////////////////////////////////////////////////////////////////////

// Note: We use the pattern of declaring const variable and type variable. For
// more info in this pattern, look to the code of e.g. CadStandardMaterial, the
// stuff is explained here.

const CadStandardMeshThreeJs = Mesh;

type CadStandardMeshType = Mesh & CadMesh;

/**
 * "Standard" CAD mesh, i.e. mesh whose geometry and basic structure is imported
 * from FBX. We say basic structure because we modify/augment imported mesh
 * further.
 */
export interface CadStandardMesh extends CadStandardMeshType
{
  geometry: CadStandardMeshGeometry,
  material: CadStandardMaterial,

  userData: CadMesh["userData"] &
    {
      /**
       * ID of mesh as stored in FBX file. Currently not used for anything, but
       * may be useful (e.g. for unique identification of meshes from FBX, since
       * not all of them may have a name).
       *
       * If this mesh is a merged mesh, it obviously will not have this property,
       * since merged mesh is created artificially by us by merging meshes.
       *
       * @see FBXLoader#parseModels
       */
      fbxId?: number,

      /**
       * CAD Layer name into which the mesh belongs.
       */
      layerName: LayerName,
    },
}

/**
 * Keys are face indices (obtained from three.js' raycaster's .intersectObject()
 * or .intersectObjects() method) that denote "intervals" / "boundaries" of
 * faces that belong to (original) meshes in a merged mesh. Values are UUIDs of
 * those original meshes. Note that the term "face" is equivalent to the term
 * "triangle", since faces in three.js are ALWAYS triangles (sometimes we'll
 * shorten "triangles" to "tris").
 *
 * Example:
 * Consider that we have merged 4 meshes with UUIDs "ABCD-EFGH" (2 triangles),
 * "XYZW-FFFF" (3 triangles), "B666-AAAA" (4 triangles) and "9876-DEFG" (2 tris).
 * The CAD standard mesh obtained by merging will have 11 triangles in total
 * and will have the following object stored in
 * its .faceIndicesInMergedMeshToOriginalCadMeshUuid:
 *
 * {
 *   0: "ABCD-EFGH",
 *   2: "XYZW-FFFF",
 *   5: "B666-AAAA",
 *   10: "9876-DEFG",
 * }
 *
 * You can interpret the object very easily:
 * Triangle (face) 0 in merged mesh and triangle 1 belong to "ABCD-EFGH".
 * Triangle 2, Triangle 3, Triangle 4 belong to "XYZW-FFFF".
 * Triangle 5, Triangle 6, Triangle 7, Triangle 8, Triangle 9 belong to "B666-AAAA".
 * Triangle 10 and all following Triangles belong to "9876-DEFG".
 *
 * The mesh merging is actually a very simple operation which just concatenates
 * meshes' geometries (well, to be precise, all meshes' attributes, but for
 * the purposes of raycasting, we're interested only in geometry so for
 * simplicity we'll talk only about geometry) one after another into
 * a single geometry, i.e. conceptually we could express it as something like:
 *
 * mergedGeometry = [...ABCD-EFGH.geometry, ...XYZW-FFFF.geometry, ...B666-AAAA.geometry, ...9876-DEFG.geometry]
 *
 * (note: we assume non-indexed geometry)
 *
 * If we write out the contents of the whole position buffer (which is an array
 * of vertices), it may look, for example, something like this:
 *
 * mergedGeometry.attributes.position =
 * [
 *   // triangle0 (aka first face) of "ABCD-EFGH" | face index = 0
 *   0, 0, 0, // x, y, z coords of triangle0's first  vertex of "ABCD-EFGH" | [0] <-- index of vertex in the .position array
 *   3, 0, 0, // x, y, z coords of triangle0's second vertex of "ABCD-EFGH" | [1]
 *   5, 2, 0, // x, y, z coords of triangle0's third  vertex of "ABCD-EFGH" | [2]
 *
 *   // triangle1 (aka second face) of "ABCD-EFGH" | face index = 1
 *   0, 0, 0, // x, y, z coords of triangle1's first  vertex of "ABCD-EFGH" | [3]
 *   5, 2, 0, // x, y, z coords of triangle1's second vertex of "ABCD-EFGH" | [4]
 *   0, 7, 0, // x, y, z coords of triangle1's third  vertex of "ABCD-EFGH" | [5]
 *
 *
 *   // triangle0 (aka first face) of "XYZW-FFFF" | face index = 2
 *   3, 0, 1, // x, y, z coords of triangle0's first  vertex of "XYZW-FFFF" | [6]
 *   1, 7, 1, // x, y, z coords of triangle0's second vertex of "XYZW-FFFF" | [7]
 *   3, 2, 1, // x, y, z coords of triangle0's third  vertex of "XYZW-FFFF" | [8]
 *
 *   // triangle1 (aka second face) of "XYZW-FFFF" | face index = 3
 *   7, 0, 2, // x, y, z coords of triangle1's first  vertex of "XYZW-FFFF" | [9]
 *   4, 4, 3, // x, y, z coords of triangle1's second vertex of "XYZW-FFFF" | [10]
 *   1, 9, 4, // x, y, z coords of triangle1's third  vertex of "XYZW-FFFF" | [11]
 *
 *   // triangle3 (aka third face) of "XYZW-FFFF" | face index = 4
 *   6, 1, 2, // x, y, z coords of triangle2's first  vertex of "XYZW-FFFF" | [12]
 *   7, 6, 2, // x, y, z coords of triangle2's second vertex of "XYZW-FFFF" | [13]
 *   0, 0, 1, // x, y, z coords of triangle2's third  vertex of "XYZW-FFFF" | [14]
 *   
 *
 *   // triangle0 (aka first face) of "B666-AAAA" | face index = 5
 *   3, 4, 3, // x, y, z coords of triangle0's first  vertex of "B666-AAAA" | [15]
 *   2, 5, 2, // x, y, z coords of triangle0's second vertex of "B666-AAAA" | [16]
 *   3, 6, 2, // x, y, z coords of triangle0's third  vertex of "B666-AAAA" | [17]
 *
 *   // triangle1 (aka second face) of "B666-AAAA" | face index = 6
 *   3, 2, 2, // x, y, z coords of triangle1's first  vertex of "B666-AAAA" | [18]
 *   1, 2, 3, // x, y, z coords of triangle1's second vertex of "B666-AAAA" | [19]
 *   0, 6, 4, // x, y, z coords of triangle1's third  vertex of "B666-AAAA" | [20]
 *
 *   // triangle2 (aka third face) of "B666-AAAA" | face index = 7
 *   4, 2, 2, // x, y, z coords of triangle2's first  vertex of "B666-AAAA" | [21]
 *   3, 4, 2, // x, y, z coords of triangle2's second vertex of "B666-AAAA" | [22]
 *   1, 0, 2, // x, y, z coords of triangle2's third  vertex of "B666-AAAA" | [23]
 *
 *   // triangle3 (aka third face) of "B666-AAAA" | face index = 8
 *   4, 0, 3, // x, y, z coords of triangle2's first  vertex of "B666-AAAA" | [24]
 *   9, 4, 2, // x, y, z coords of triangle2's second vertex of "B666-AAAA" | [25]
 *   0, 3, 1, // x, y, z coords of triangle2's third  vertex of "B666-AAAA" | [26]
 *
 *   // triangle4 (aka third face) of "B666-AAAA" | face index = 9
 *   2, 0, 2, // x, y, z coords of triangle3's first  vertex of "B666-AAAA" | [27]
 *   7, 4, 9, // x, y, z coords of triangle3's second vertex of "B666-AAAA" | [28]
 *   0, 2, 1, // x, y, z coords of triangle3's third  vertex of "B666-AAAA" | [29]
 *
 *
 *   // triangle0 (aka first face) of "9876-DEFG" | face index = 10
 *   3, 2, 9, // x, y, z coords of triangle0's first  vertex of "9876-DEFG" | [30]
 *   5, 4, 7, // x, y, z coords of triangle0's second vertex of "9876-DEFG" | [31]
 *   1, 2, 7, // x, y, z coords of triangle0's third  vertex of "9876-DEFG" | [32]
 *
 *   // triangle1 (aka second face) of "9876-DEFG" | face index = 11
 *   0, 1, 9, // x, y, z coords of triangle0's first  vertex of "9876-DEFG" | [30]
 *   7, 0, 4, // x, y, z coords of triangle0's second vertex of "9876-DEFG" | [31]
 *   2, 2, 6, // x, y, z coords of triangle0's third  vertex of "9876-DEFG" | [32]
 * ]
 *
 * The three.js raycaster works in a simple way: it just loops over the .position
 * array, and in each iteration it takes 3 vertices that form a triangle, and
 * checks that triangle for intersection. If an intersection occurs, it returns
 * the face (triangle) index. From the obtained face index, we're able to easily
 * find out the UUID of the original mesh to which the face belongs (belonged).
 *
 * It's crucial that this object is created correctly during the process of
 * mesh merging!
 *
 * @see Raycaster#intersectObject
 * @see Mesh#intersectObject
 */
export type FaceIndicesInMergedMeshToOriginalCadMeshUuid = {[faceIndex: number]: Uuid};

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MESH - IMPLEMENTATION
////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a merged CAD standard mesh.
 *
 * @param   geometry                                        merged CAD standard geometry obtained by merging geometries of meshes in .meshesThatWereMerged
 * @param   material                                        material of ALL meshes from .meshesThatWereMerged; if not passed, we'll attempt to find it by looking at the material of the first mesh in .meshesThatWereMerged
 * @param   meshesThatWereMerged                            meshes whose geometries were merged together to produce .geometry
 * @param   faceIndicesInMergedMeshToOriginalCadMeshUuid
 * @returns                                                 (merged) CAD standard mesh
 */
export function createMergedCadStandardMesh (
  {
    geometry,
    material,
    meshesThatWereMerged,
    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  }:
    {
      geometry: CadStandardMeshGeometry,
      material?: CadStandardMaterial,
      meshesThatWereMerged: CadStandardMesh[],
      faceIndicesInMergedMeshToOriginalCadMeshUuid: FaceIndicesInMergedMeshToOriginalCadMeshUuid,
    })
{
  ///////////////////////////////////////
  // SAFETY CHECKS
  ///////////////////////////////////////

  if (!material && (meshesThatWereMerged.length === 0))
  {
    throw new Error("Cannot created merged CAD standard mesh because it's not possible to find out the material of such mesh - no material instance was given, and array of meshes that were merged into the merged mesh is empty.");
  }

  ///////////////////////////////////////

  const materialToUse = material || meshesThatWereMerged[0].material;

  return createCadStandardMesh ({
      geometry,
      material: materialToUse,

      // we can infer the layer name from the material
      layerName: materialToUse.userData.layerName,

      isMergedCadMesh: true,
      faceIndicesInMergedMeshToOriginalCadMeshUuid,
    });
}

/**
 * Create a (non-merged) CAD standard mesh. This method is used only by the
 * FBX Loader.
 */
export function createNonMergedCadStandardMesh (
  {
    geometry,
    material,
    meshName,
    fbxId,
    layerName,
  }:
    {
      geometry: CadStandardMeshGeometry,

      /**
       * Since the whole factory method is used (only) by FBX Loader, the
       * material it passes is not a CAD one, but some regular three.js material
       * (but a "dummy" one, since FBX doesn't produce any meaningful color
       * information in materials). A regular CAD material will be assigned to
       * the mesh later.
       */
      material: MeshMaterialType,

      meshName: string,
      fbxId: number,

      layerName: LayerName,
    })
{
  return createCadStandardMesh ({
    geometry,
    material,
    meshName,
    fbxId,
    layerName,
  });
}

/**
 * Creates a standard CAD mesh.
 *
 * @see CadStandardMesh
 */
function createCadStandardMesh (
  {
    geometry,
    material,
    meshName,
    fbxId,
    layerName,
    isMergedCadMesh,
    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  }:
    {
      geometry: CadStandardMeshGeometry,

      /**
       * The material is of MeshMaterialType (i.e. regular three.js material
       * instance) when the method is called from FBX Loader. Otherwise, it's
       * always CAD standard material.
       *
       * @see createNonMergedCadStandardMesh
       */
      material: CadStandardMaterial | MeshMaterialType,

      meshName?: string,
      fbxId?: number,
      layerName: LayerName,

      isMergedCadMesh?: boolean,
      faceIndicesInMergedMeshToOriginalCadMeshUuid?: FaceIndicesInMergedMeshToOriginalCadMeshUuid,
    })
{
  ///////////////////////////////////////
  // ADDITIONAL PRE-INITIALIZATION
  ///////////////////////////////////////

  // It's safer to check if the given geometry has the type assigned and if not,
  // assign it; it's easy to forget assigning the type, e.g. before creating
  // merged mesh. FBX Loader also depends on this, so DO NOT REMOVE.
  if (!geometry.userData.cadEnumType)
  {
    geometry.userData.cadEnumType = CadMeshGeometryEnumTypes.CadStandardMeshGeometry;
  }

  ///////////////////////////////////////
  // MESH CREATION
  ///////////////////////////////////////

  const cadStandardMesh = new CadStandardMeshThreeJs (geometry, material);

  (cadStandardMesh as CadStandardMesh).userData =
    {
      cadEnumType: CadMeshEnumTypes.CadStandardMesh,
      isMergedCadMesh: Boolean (isMergedCadMesh),
      fbxId: fbxId,
      layerName: layerName,

      faceIndicesInMergedMeshToOriginalCadMeshUuid: faceIndicesInMergedMeshToOriginalCadMeshUuid,
    };

  cadStandardMesh.renderOrder = CAD_STANDARD_MESH_RENDER_ORDER;

  ///////////////////////////////////////
  // MESH NAMING
  ///////////////////////////////////////

  if (!cadStandardMesh.name)
  {
    if (typeof meshName !== "undefined")
    {
      cadStandardMesh.name = meshName;
    }
    else
    {
      if (isMergedCadMesh)
      {
        cadStandardMesh.name = getMergedMeshName (cadStandardMesh as CadStandardMesh);
      }
    }
  }

  ///////////////////////////////////////

  return cadStandardMesh as CadStandardMesh;
}

/**
 * Checks if the given object instance is CadStandardMesh type.
 * You can think of this function as an instanceof operator.
 */
export function isCadStandardMesh (potentialCadStandardMesh: any)
{
  return (potentialCadStandardMesh.userData && (potentialCadStandardMesh.userData.cadEnumType === CadMeshEnumTypes.CadStandardMesh));
}
