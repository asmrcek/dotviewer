import {
  CAD_WIREFRAME_MESH_RENDER_ORDER,
  CadMesh,
  CadMeshEnumTypes,
  CadMeshGeometryEnumTypes
} from "./types";
import {LineSegments,} from "three";
import {CadWireframeMaterial} from "../materials/CadWireframeMaterial";
import {
  CadWireframeMeshGeometry,
  createCadWireframeMeshGeometry
} from "./CadWireframeMeshGeometry";
import {
  CadStandardMesh,
  FaceIndicesInMergedMeshToOriginalCadMeshUuid
} from "./CadStandardMesh";
import {
  CadModel,
  getMaterialByUuid
} from "../cad_model/CadModel";
import {getMergedMeshName} from "../converter/cadMeshMerging";
import {
  assignCadMaterialToCadMesh,
  getCadMaterialLayerName
} from "../materials/cadMaterialUtils";

////////////////////////////////////////////////////////////////////////////////
// CAD WIREFRAME MESH - TYPES
////////////////////////////////////////////////////////////////////////////////

const CadWireframeMeshThreeJs = LineSegments;

type CadWireframeMeshType = LineSegments & CadMesh;

/**
 * Wireframe CAD mesh used for displaying CAD model in lines. We create these
 * meshes ourselves.
 */
export interface CadWireframeMesh extends CadWireframeMeshType
{
  /**
   * Wireframe geometry, typically obtained by .createCadWireframeMeshGeometry()
   *
   * @see createCadWireframeMeshGeometry
   */
  geometry: CadWireframeMeshGeometry,

  material: CadWireframeMaterial,

  userData: CadMesh["userData"] &
    {
      cadEnumType: CadMeshEnumTypes.CadWireframeMesh,
    },
}

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MESH - IMPLEMENTATION
////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a (non-merged) CAD wireframe mesh.
 *
 * @returns (non-merged) CAD wireframe mesh, generated from the passed CAD standard mesh.
 */
export function createNonMergedCadWireframeMesh (
  {
    cadWireframeMaterial,
    siblingCadStandardMesh,
    wireframeThresholdAngle,
  }:
    {
      cadWireframeMaterial: CadWireframeMaterial,

      /**
       * CAD standard mesh which we'll use as a basis for creating this
       * wireframe mesh.
       */
      siblingCadStandardMesh: CadStandardMesh,

      wireframeThresholdAngle?: number,
    })
{
  ///////////////////////////////////////
  // CORRECT WIREFRAME MATERIAL RETRIEVAL
  ///////////////////////////////////////

  // The wireframe mesh should use the "same" material as the CAD standard mesh
  // (for which we're generating the wireframe). Well, not exactly the same -
  // what we mean by that is that it should use its CAD wireframe material
  // counterpart, which is almost the same (i.e. the color is just a little bit
  // darkened/lightened).

  // const wireframeMaterialUuid = siblingCadStandardMesh.material.userData.siblingMaterialUuid;
  // //const wireframeMaterial: CadWireframeMaterial = findCadMaterialInstanceByUuid (cadModel, wireframeMaterialUuid) as CadWireframeMaterial;
  // const wireframeMaterial: CadWireframeMaterial = getMaterialByUuid (cadModel, wireframeMaterialUuid) as CadWireframeMaterial;



  ///////////////////////////////////////
  // SAFETY CHECKS
  ///////////////////////////////////////

  // if (!wireframeMaterial)
  // {
  //   console.log(`Wireframe materrial UUID: ${wireframeMaterialUuid}`, cadModel);
  //
  //   throw new Error("Cannot create (non-merged) CAD wireframe mesh - sibling CAD wireframe material (of CAD standard material that is used by CAD standard mesh for which we're creating wireframe) couldn't have been retrieved.");
  // }

  ///////////////////////////////////////



  return createCadWireframeMesh ({
    geometry: createCadWireframeMeshGeometry ({
      cadMesh: siblingCadStandardMesh,
      wireframeThresholdAngle,
    }),
    material: cadWireframeMaterial,
    siblingCadStandardMesh,
    isMergedCadMesh: false,
  });
}

/**
 * Creates a (merged) CAD wireframe mesh.
 *
 * @returns (merged) CAD wireframe mesh
 */
export function createMergedCadWireframeMesh (
  {
    geometry,
    material,

    meshesThatWereMerged,

    siblingMergedCadStandardMesh,

    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  }:
    {
      /**
       * Geometry that was obtained by merging several CAD wireframe meshes' geometries.
       */
      geometry: CadWireframeMeshGeometry,

      /**
       * Material used by ALL meshes in .meshesThatWereMerged; if not passed, we'll try to determine it automatically
       */
      material?: CadWireframeMaterial,

      /**
       * Meshes whose geometries were merged together and produced .geometry
       */
      meshesThatWereMerged: CadWireframeMesh[],

      /**
       * Merged CAD standard mesh which contains (displays) same objects (meshes), but in their regular (shaded/triangulated) form.
       */
      siblingMergedCadStandardMesh: CadStandardMesh,

      faceIndicesInMergedMeshToOriginalCadMeshUuid: FaceIndicesInMergedMeshToOriginalCadMeshUuid,
    })
{
  ///////////////////////////////////////
  // SAFETY CHECKS
  ///////////////////////////////////////

  if (!material && !meshesThatWereMerged)
  {
    throw new Error("Cannot create merged CAD wireframe mesh - no material instance given, and no array of meshes that were merged together given.");
  }

  if (!material && meshesThatWereMerged && (meshesThatWereMerged.length === 0))
  {
    throw new Error("Cannot create merged CAD wireframe mesh - no material instance given, and passed array of meshes that were merged together is empty.");
  }

  ///////////////////////////////////////

  return createCadWireframeMesh ({
    geometry,
    material: material || meshesThatWereMerged[0].material,

    siblingCadStandardMesh: siblingMergedCadStandardMesh,

    isMergedCadMesh: true,
    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  });
}

/**
 * Creates a wireframe CAD mesh.
 *
 * @see CadWireframeMesh
 */
function createCadWireframeMesh (
  {
    geometry,
    material,

    meshName,

    siblingCadStandardMesh,

    isMergedCadMesh,
    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  }:
    {
      geometry: CadWireframeMeshGeometry,
      material: CadWireframeMaterial,

      /**
       * Name of the mesh. Will be used only if the mesh doesn't yet have a name.
       */
      meshName?: string,

      /**
       * CAD standard mesh which we have used as a basis for creating this
       * wireframe mesh. If this mesh is a merged one, it's a merged CAD
       * standard mesh which contains (displays) same objects (meshes), but
       * in their regular (shaded/triangulated) form.
       */
      siblingCadStandardMesh: CadStandardMesh,

      isMergedCadMesh?: boolean,
      faceIndicesInMergedMeshToOriginalCadMeshUuid?: FaceIndicesInMergedMeshToOriginalCadMeshUuid,
    })
{
  ///////////////////////////////////////
  // ADDITIONAL PRE-INITIALIZATION
  ///////////////////////////////////////

  // It's safer to check if the given geometry has the type assigned and if not,
  // assign it; it's easy to forget assigning the type, e.g. before creating
  // merged mesh.
  if (!geometry.userData.cadEnumType)
  {
    geometry.userData.cadEnumType = CadMeshGeometryEnumTypes.CadWireframeMeshGeometry;
  }

  ///////////////////////////////////////
  // MESH INIT/CREATION
  ///////////////////////////////////////

  const cadWireframeMesh = new CadWireframeMeshThreeJs (geometry, material);

  (cadWireframeMesh as CadWireframeMesh).userData =
    {
      cadEnumType: CadMeshEnumTypes.CadWireframeMesh,

      isMergedCadMesh: Boolean (isMergedCadMesh),

      faceIndicesInMergedMeshToOriginalCadMeshUuid: faceIndicesInMergedMeshToOriginalCadMeshUuid,

      siblingMeshUuid: siblingCadStandardMesh.uuid,
    };

  cadWireframeMesh.renderOrder = CAD_WIREFRAME_MESH_RENDER_ORDER;

  // it's important we write "back" the UUID of CAD wireframe mesh to its
  // sibling CAD standard mesh
  siblingCadStandardMesh.userData.siblingMeshUuid = cadWireframeMesh.uuid;

  ///////////////////////////////////////
  // WIREFRAME MATERIAL ASSIGNMENT
  ///////////////////////////////////////

  // The following method isn't called from factory method of CAD standard
  // mesh, it's only called here within factory method of CAD wireframe
  // mesh. That's because when CAD standard meshes are created, they're created
  // with "dummy" materials, since they're created from FBX Loader - and at that
  // time, we don't know yet the appropriate CAD (standard) material for them.
  // The appropriate CAD standard materials are assigned during the process of
  // layer matching (handled by CadMeshMaterialResolver). However, the case with
  // CAD wireframe meshes is different: layer matching is already over, and CAD
  // wireframe meshes are created based on CAD standard meshes which have
  // appropriate CAD standard materials already assigned. So the material passed
  // into factory method of CAD wireframe mesh isn't a dummy one - that material
  // should really be (and will be) used by the CAD wireframe mesh.
  // The function will assign material to the given mesh - in this case, we don't
  // need that, since the CAD wireframe mesh is already created with the correct
  // material. However, it also initializes other important custom properties,
  // and that is important, so that's why we're calling it even here.

  assignCadMaterialToCadMesh (cadWireframeMesh as CadWireframeMesh, material);

  ///////////////////////////////////////
  // MESH NAMING
  ///////////////////////////////////////

  if (!cadWireframeMesh.name)
  {
    if (isMergedCadMesh)
    {
      cadWireframeMesh.name = getMergedMeshName (cadWireframeMesh as CadWireframeMesh);
    }
    else
    {
      cadWireframeMesh.name = `CAD wireframe mesh of '${getCadMaterialLayerName(material)}' layer`;
    }
  }

  ///////////////////////////////////////

  return cadWireframeMesh as CadWireframeMesh;
}

/**
 * Checks if the given object instance is CadWireframeMesh type.
 * You can think of this function as an instanceof operator.
 */
export function isCadWireframeMesh (potentialCadWireframeMesh: any)
{
  return (potentialCadWireframeMesh.userData && (potentialCadWireframeMesh.userData.cadEnumType === CadMeshEnumTypes.CadWireframeMesh));
}
