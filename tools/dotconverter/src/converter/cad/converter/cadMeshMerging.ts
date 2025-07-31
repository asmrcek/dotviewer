import {
  CadWireframeMesh,
  createMergedCadWireframeMesh
} from "../meshes/CadWireframeMesh";
import {
  checkAllCadMeshesHaveBufferGeometry,
  checkAllCadMeshesHaveSingleSameMaterial, disconnectCadMeshesFromParent
} from "./cadConverterUtils";
import {
  CadMaterialEnumTypes,
} from "../materials/types";
import {MapOfMeshesWithSameMaterials} from "../types";
import {BufferGeometryUtils} from "../lib/BufferGeometryUtils";
import {
  BufferAttribute,
  BufferGeometry, Geometry, Material,
  Matrix4,
  Mesh,
  TypedArray,
  Vector3
} from "three";
import {
  CadStandardMesh,
  createMergedCadStandardMesh, createNonMergedCadStandardMesh,
  FaceIndicesInMergedMeshToOriginalCadMeshUuid
} from "../meshes/CadStandardMesh";
import {
  CadMeshEnumTypes, CadMeshes,
  CadMeshGeometries,
  CadMeshGeometryEnumTypes
} from "../meshes/types";
import {
  createCadMeshInfo,
  getCadMaterialLayerName
} from "../materials/cadMaterialUtils";
import {CadStandardMaterial} from "../materials/CadStandardMaterial";
import {CadModel, findCadMeshInstanceByUuid} from "../cad_model/CadModel";
import {
  CadStandardMeshGeometry, createCadStandardMeshGeometry,
  createMergedCadStandardMeshGeometry
} from "../meshes/CadStandardMeshGeometry";
import {
  CadWireframeMeshGeometry,
  createMergedCadWireframeMeshGeometry
} from "../meshes/CadWireframeMeshGeometry";
import {convlog} from "../../../other/logging/converterLogging";
import {TypedArrayConstructor} from "../../../../../../app/src/types/types";

////////////////////////////////////////////////////////////////////////////////
// EXPLODING GROUPS OF MESH INTO INDIVIDUAL MESHES
////////////////////////////////////////////////////////////////////////////////

/**
 * Explodes mesh that contains .groups in its geometry into several new meshes,
 * each new mesh corresponds to a certain group.
 *
 * Note:
 * We assume that a mesh has non-interleaved buffer attributes.
 * Also, exploding of meshes with indexed geometry will probably fail, so it's
 * better to ensure that meshes have non-indexed geometry (at the time when we're
 * exploding them. They may became indexed later)
 *
 * @param mesh                mesh to explode
 * @param meshMaterials       array with materials of the mesh; it's important that the materials in the array are ordered correctly, since each group specify .materialIndex which is used as index into this array
 * @param layerMainMaterial   main material of the layer into which the mesh belongs
 */
export function explodeMeshWithGroups (
  {
    mesh,
    meshMaterials,
    layerMainMaterial,
  }:
    {
      mesh: CadStandardMesh,
      meshMaterials: CadStandardMaterial[] | null | undefined,
      layerMainMaterial: CadStandardMaterial,
    },
)
{
  /////////////////////////////////////////////////////
  // SAFETY CHECKS
  /////////////////////////////////////////////////////

  const geometry = mesh.geometry;

  if (geometry.constructor === Geometry)
  {
    const errorMsg = `Cannot explode mesh - it has geometry of Geometry type, but it must have BufferGeometry.`;

    convlog.error (errorMsg);

    console.log("Mesh that failed to explode: ", mesh);

    throw new Error(errorMsg);
  }

  if ((geometry as BufferGeometry).getAttribute("index"))
  {
    const errorMsg = `Not sure if mesh exploding will be successful - geometry of the mesh is indexed. If the result is fucked up, you should pass mesh with non-indexed geometry instead.`;

    convlog.warn (errorMsg);

    console.log("Mesh that may fail to correctly explode: ", mesh);
  }

  // mesh doesn't have any groups to explode - terminate (no need to explode)
  if (!geometry.groups || (geometry.groups.length === 0))
  {
    console.info("Mesh won't be exploded since its geometry doesn't contain any groups.");

    console.log("Mesh that won't be exploded: ", mesh);

    return;
  }

  /////////////////////////////////////////////////////
  // EXPLODING INTO INDIVIDUAL MESHES
  /////////////////////////////////////////////////////

  const newMeshes: CadStandardMesh[] = [];

  let curGroupId = 0;
  for (const group of geometry.groups)
  {
    let newMeshMaterial = meshMaterials && meshMaterials[group.materialIndex];
    if (!newMeshMaterial)
    {
      convlog.warn(`Mesh group '${curGroupId}' requested material with index '${group.materialIndex}', but material with such index isn't present in passed materials. This means that the object won't be able to be colored by-object (by-entity(. Will assign layer material instead, so the object will be at least colorable by-layer.`);

      newMeshMaterial = layerMainMaterial;
    }

    const newMeshGeometry = new BufferGeometry();

    const startVertexIdx = group.start;
    const cntVertices = group.count;

    // extract all attribute data for the newly created mesh
    Object.keys(geometry.attributes).forEach ((attributeName: string) =>
    {
      const attribute = geometry.attributes[attributeName];

      const startElement = startVertexIdx * attribute.itemSize;
      const cntElements = cntVertices * attribute.itemSize;

      // copy data that belongs to the current attribute
      const meshAttributeArray: TypedArray = (attribute.array as TypedArray).slice (startElement, startElement + cntElements);

      // create new attribute with copied data
      const newAttribute = new BufferAttribute (meshAttributeArray, attribute.itemSize, attribute.normalized);

      // attach new attribute to new mesh geometry
      newMeshGeometry.addAttribute (attributeName, newAttribute);
    });

    const newMesh = createNonMergedCadStandardMesh({
      geometry: createCadStandardMeshGeometry({
        geometryName: `${geometry.name}__exploded_from_group_${curGroupId}`,
        geometry: newMeshGeometry,
      }),
      material: newMeshMaterial,
      meshName: `${mesh.name}__exploded_from_group_${curGroupId}`,
      fbxId: mesh.userData.fbxId,
      layerName: mesh.userData.layerName,
    });

    // just to be sure, copy over also mesh spatial info
    newMesh.position.copy (mesh.position);
    newMesh.quaternion.copy (mesh.quaternion);
    newMesh.scale.copy (mesh.scale);

    newMeshes.push (newMesh);

    curGroupId++;
  }

  /////////////////////////////////////////////////////
  // DISCONNECT ORIGINAL (EXPLODED) MESH FROM SCENE
  /////////////////////////////////////////////////////

  const meshParent = mesh.parent;

  if (!meshParent)
  {
    const errorMsg = `Cannot explode mesh with uuid '${mesh.uuid}', name '${mesh.name}'. Exploded mesh doesn't have parent, which is weird. Cannot continue, since we don't know where we should attach newly created meshes.`;

    console.log("Mesh that failed to explode: ", mesh);

    convlog.error(errorMsg);
    throw new Error(errorMsg);
  }
  else
  {
    // disconnect original mesh from its parent, and add newly created meshes
    // from exploding as the parent's new children

    meshParent.remove (mesh);

    newMeshes.forEach ((mesh: CadStandardMesh) =>
    {
      meshParent.add (mesh);
    });
  }

  /////////////////////////////////////////////////////
  // DISCONNECT ORIGINAL (EXPLODED) MESH FROM SCENE
  /////////////////////////////////////////////////////
}

////////////////////////////////////////////////////////////////////////////////
// OPTIMIZATION - MESH MERGING
////////////////////////////////////////////////////////////////////////////////

/**
 * Performance optimization which merges meshes that use the same material
 * into one big mesh (which uses that material).
 *
 * The naive performance analysis, i.e. before this optimization is made:
 * Material switches: O(cntMaterials), typically cntMaterials = 5 to 30
 * Draw calls: O(cntMeshes), typically cntMeshes = around 2000
 *
 * Performance analysis after this optimization is made:
 * Material switches: O(cntMaterials), i.e. the same
 * Draw calls: O(cntMaterials) !!!
 *
 * --> We are able to reduce number of draw calls from like 2000 to 5-30 draw
 * calls, which produces a huge performance boost. Note that some optimization
 * techniques like frustum culling ceases to be effective because mesh may
 * "cover" potentially a whole world (since it's composed of geometries that
 * may have been scattered all around the world), but that doesn't matter
 * much, since usually a whole CAD model (i.e. all meshes) are is displayed
 * at once (i.e. are in the frustum).
 */
export function mergeMeshesWithSameMaterial (
  {
    allCadStandardMeshes,
    allCadWireframeMeshes,
    cadMeshesNode,
    cadModel,
  }:
    {
      allCadStandardMeshes: CadStandardMesh[],
      allCadWireframeMeshes: CadWireframeMesh[],
      cadMeshesNode: CadModel["userData"]["cadMeshesNode"],
      cadModel: CadModel,
    })
{
  // For each standard material, we find out meshes that are using it.
  // We could have done the same for wireframe meshes, but it's better if we
  // do that inside the following for cycle using a little different approach.
  const materialsToCadStandardMeshesMap = _findMeshesWithSameMaterial (allCadStandardMeshes);

  console.log("---");

  materialsToCadStandardMeshesMap.forEach ((standardMeshesWithSameMaterial: CadStandardMesh[], material: CadStandardMaterial)  =>
  {
    /////////////////////////////////
    // RETRIEVAL OF WIREFRAMES
    /////////////////////////////////


    // For each CAD standard mesh from the array, we grab its sibling
    // CAD wireframe mesh.
    // TODO turn off
    const wireframeMeshesWithSameMaterial: CadWireframeMesh[] = standardMeshesWithSameMaterial.map (cadStandardMesh =>
    {
      const siblingCadWireframeMesh = findCadMeshInstanceByUuid (cadModel, cadStandardMesh.userData.siblingMeshUuid) as CadWireframeMesh;

      return siblingCadWireframeMesh;
    });

    // Now we have an array of meshes with same material for both standard
    // and wireframe meshes.

    /////////////////////////////////
    // MERGING
    /////////////////////////////////

    // Merge meshes into single big ones. Note that these (original) meshes
    // will be disconnected from the CAD model and merged meshes will be
    // added in the process.

    // It's important that first, we merge standard meshes, and only then we can
    // merge wireframes. That's because we need to pass UUID of merged CAD
    // standard mesh to the corresponding merged CAD wireframe mesh.

    const mergedStandardMesh = _mergeCadMeshes ({
      cadModel: cadModel,
      meshesWithSameMaterialThatShouldBeMerged: standardMeshesWithSameMaterial,
      disconnectOriginalMeshesAndAddMergedMeshToModel: true,
    });

    console.log("standardMeshesWithSameMaterial: ", standardMeshesWithSameMaterial);
    console.log("wireframeMeshesWithSameMaterial: ", wireframeMeshesWithSameMaterial);

    // FIXME just trying...
    //if (wireframeMeshesWithSameMaterial[0].material.userData.layerName === "A-FLOR-LEVL")
    {
      // FIXME -- this fucks everything up!
      const mergedWireframeMesh = _mergeCadMeshes ({
        cadModel: cadModel,
        meshesWithSameMaterialThatShouldBeMerged: wireframeMeshesWithSameMaterial,
        disconnectOriginalMeshesAndAddMergedMeshToModel: true,
        siblingMergedCadStandardMesh: mergedStandardMesh,
      });
    }
  });
}

/**
 * Sorts meshes into groups, each mesh within such group uses an identical
 * material as the other meshes in the same group.
 *
 * @returns map (material -> meshes which use that material)
 */
function _findMeshesWithSameMaterial<T extends CadMeshes> (meshes: T[])
{
  const materialToMeshesMap: MapOfMeshesWithSameMaterials = new Map();

  meshes.forEach ((mesh: T) =>
  {
    if (Array.isArray (mesh.material))
    {
      const err = `The mesh with uuid '${mesh.uuid}' has multiple materials assigned, which isn't allowed. Cannot continue.`;

      convlog.error(err);
      console.error("Mesh with multiple materials: ", mesh);

      throw new Error(err);
    }

    // record (mesh list) for material doesn't exist yet, create
    if (!materialToMeshesMap.has (mesh.material))
    {
      materialToMeshesMap.set (mesh.material, []);
    }

    const listOfMeshesForMaterial = materialToMeshesMap.get (mesh.material);

    // save mesh into list of material's meshes
    listOfMeshesForMaterial.push (mesh);
  });

  return materialToMeshesMap;
}

////////////////////////////////////////////////////////
// REPLACING SHARED GEOMETRIES WITH UNIQUE ONES
////////////////////////////////////////////////////////

// TODO pass all CAD model meshes to function, not just subset?
/**
 * Some meshes (that have same material) may share geometries between them, i.e.
 * a geometry may be used by several different meshes. This method makes it so
 * that each mesh will receive its own duplicate of such shared geometry.
 * The final result is that each mesh has its own geometry and no geometries
 * are shared between meshes.
 *
 * @param meshesThatPotentiallyShareGeometries    meshes that potentially share geometries between each other
 */
function _replaceSharedGeometriesWithUniques<T extends CadMeshes> (meshesThatPotentiallyShareGeometries: T[])
{
  /////////////////////////////////////////////////
  // FIND OUT WHICH GEOMETRIES ARE SHARED
  /////////////////////////////////////////////////

  const sharedGeometryToMeshesMap = _findSharedGeometriesAmongMeshes (meshesThatPotentiallyShareGeometries);

  /////////////////////////////////////////////////
  // MAKING GEOMETRIES UNIQUE (CLONING DUPLICATES)
  /////////////////////////////////////////////////

  sharedGeometryToMeshesMap.forEach (meshesThatShareTheGeometry =>
  {
    // The length should never be 0 since each geometry from the map should
    // have at least 1 mesh assigned (i.e. it's actually not shared since it's
    // used only by 1 mesh), otherwise it wouldn't be in the map in the first
    // place!
    if (meshesThatShareTheGeometry.length === 0)
    {
      const err = `List of meshes that share the geometry is 0. This should never happen, it's likely a mistake in code.`;

      convlog.error(err);
      console.log("The entire shared-geometry-to-meshes map: ", sharedGeometryToMeshesMap);

      throw new Error (err);
    }

    meshesThatShareTheGeometry.forEach (mesh => _makeMeshGeometryUnique(mesh));
  });

  // Note: Actually, even meshes that do not have the same material may share
  // geometries between them. However, it's not a problem, because each mesh
  // actually receives a new, cloned geometry in the ._makeMeshGeometryUnique().
}

// TODO make it private again after debug is over
/**
 * Finds which meshes share geometries between them, i.e. use the same geometry
 * instances.
 *
 * @returns map (geometry -> meshes which share that geometry)
 */
export function _findSharedGeometriesAmongMeshes<T extends CadMeshes> (meshes: T[])
{
  const sharedGeometryToMeshesMap: Map<CadMeshGeometries, T[]> = new Map();

  meshes.forEach (mesh =>
  {
    // the current mesh's geometry doesn't have a record in the map yet, create
    if (!sharedGeometryToMeshesMap.has (mesh.geometry))
    {
      sharedGeometryToMeshesMap.set (mesh.geometry, []);
    }

    // look up the current mesh's geometry in the map
    const curMeshGeometryRecordInMap = sharedGeometryToMeshesMap.get (mesh.geometry);

    // add the mesh to the list of meshes that share (use) that geometry
    curMeshGeometryRecordInMap.push (mesh);
  });

  return sharedGeometryToMeshesMap;
}

/**
 * Ensures that the given mesh has its own unique geometry.
 *
 * IMPORTANT: It's vital this method is called on each geometry before the
 * mesh that's using the geometry is merged. See the comment about
 * .applyToBufferAttribute() in the code itself.
 */
function _makeMeshGeometryUnique (mesh: CadMeshes)
{
  //////////////////////////////
  // SAFETY CHECKS
  //////////////////////////////

  // position attribute should be always present
  if (!mesh.geometry.attributes.position)
  {
    const err = `Cannot make mesh geometry of mesh (uuid '${mesh.uuid}', name '${mesh.name}') unique - mesh geometry doesn't contain position attribute. This, in fact, doesn't keep us from making geometry unique, however, it's a serious issue, and most likely and error. Maybe data files are corrupted?`;

    convlog.error(err);

    console.log("Mesh geometry which is without position attribute: ", mesh.geometry);

    throw new Error(err);
  }

  //////////////////////////////
  // MAKING GEOMETRY UNIQUE
  //////////////////////////////

  // I have a strong feeling it's important to update world matrix of the mesh
  // before we merge them, so to be safe..
  mesh.updateMatrixWorld (true);

  const originalGeometry = mesh.geometry;

  const uniqueGeometry = originalGeometry.clone ();
  mesh.geometry = uniqueGeometry;

  uniqueGeometry.userData.parentCadMeshUuid = mesh.uuid;

  // [DEV]
  // uniqueGeometry.addAttribute("debug_id", new BufferAttribute (
  //   new Float32Array(uniqueGeometry.attributes.position.count).fill(uniqueGeometry.id),
  //   1,
  //   false)
  // );

  //////////////////////////////
  // TRANSFORMING ATTRIBUTES
  //////////////////////////////

  // This is important for mesh merging, because meshes that will be merged
  // together may have different matrix transformations (different world
  // matrix), however, when merged together, they will have to use (share)
  // a single world matrix. So in order to preserve the correct position,
  // we have to modify the vertices itself (note: the single world matrix
  // of merged mesh will be an identity one).
  // It's not necessary to do this for attributes that aren't affected
  // by world matrix (e.g. not necessary to do this for colors).
  mesh.matrixWorld.applyToBufferAttribute (uniqueGeometry.attributes.position as BufferAttribute);

  // Also important to do this for normals, otherwise lighting may be
  // messed up on some meshes.
  if (uniqueGeometry.attributes.normal)
  {
    _transformVec3BufferAttributeDirection (uniqueGeometry.attributes.normal as BufferAttribute, mesh.matrixWorld);
  }
}

/**
 * Transforms the direction of 3D vectors (Vector3) stored in the given buffer
 * attribute. Used for transforming normals during mesh merging by the mesh
 * matrix.
 *
 * Similar to standard three.js' Vector3.transformDirection()
 *
 * @see Vector3#transformDirection
 *
 * @param   attribute   attribute that consists of 3D vectors; will be modified in-place!
 * @param   matrix      matrix that will be used for transforming the direction
 * @returns             buffer attribute with changed directions; the modification happens in-place, so it's not necessary to use the returned value
 */
function _transformVec3BufferAttributeDirection (attribute: BufferAttribute, matrix: Matrix4)
{
  const tmpVector = new Vector3();

  // for each triplet
  for (let i = 0; i < attribute.count; i++)
  {
    // init temporary vector with the current triplet's .x, .y, .z
    tmpVector.fromBufferAttribute (attribute, i);

    tmpVector.transformDirection (matrix);

    // write the result back to the attribute array
    attribute.set (tmpVector.toArray(), i * attribute.itemSize);
  }

  return attribute;
}

////////////////////////////////////////////////////////
// MERGING
////////////////////////////////////////////////////////

/**
 * Merges CAD meshes into a single big one merged mesh. It's assumed that all
 * meshes have the same material, and it will be used as the material for the
 * newly created merged mesh.
 *
 * @returns one big mesh that, when rendered, is "equal" to rendering all given meshes separately
 */
function _mergeCadMeshes<T extends CadMeshes> (
  {
    cadModel,
    meshesWithSameMaterialThatShouldBeMerged,
    disconnectOriginalMeshesAndAddMergedMeshToModel = true,
    siblingMergedCadStandardMesh,
  }:
    {
      cadModel: CadModel,
      meshesWithSameMaterialThatShouldBeMerged: T[],

      /**
       * If TRUE, original meshes that were merged together (to produce the
       * merged) will be disconnected from the CAD model, and the new merged
       * mesh will be added instead (so visually, nothing will change in the
       * CAD model, but now it will contain merged mesh instead of original
       * individual meshes)
       */
      disconnectOriginalMeshesAndAddMergedMeshToModel?: boolean,

      /** Is passed (must be!) only when merging CAD wireframe meshes. */
      siblingMergedCadStandardMesh?: CadStandardMesh,
    }
)
{
  /////////////////////////////////////////
  // SAFETY CHECKS
  /////////////////////////////////////////

  if (siblingMergedCadStandardMesh && !siblingMergedCadStandardMesh.userData.isMergedCadMesh)
  {
    const err = `Cannot merge CAD wireframe meshes: passed sibling merged CAD standard mesh is actually not a merged mesh.`;

    convlog.error(err);

    console.log("Sibling merged CAD standard mesh (which is actually NOT a merged mesh):", siblingMergedCadStandardMesh);

    throw new Error(err);
  }

  if (meshesWithSameMaterialThatShouldBeMerged.length === 0)
  {
    const err = `Cannot merge CAD meshes - passed array of meshes with same material is empty.`;

    convlog.error(err);

    throw new Error(err);
  }

  /////////////////////////////////////////
  // ENSURING UNIQUE GEOMETRY
  /////////////////////////////////////////

  // Some meshes share geometries, but we don't want that (would make problems
  // during merging), make it so that each mesh has its own
  // geometry (shared geometries will be duplicated).
  _replaceSharedGeometriesWithUniques (meshesWithSameMaterialThatShouldBeMerged);

  /////////////////////////////////////////
  // MERGING
  /////////////////////////////////////////

  const {
    mergedGeometry,
    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  } = _mergeGeometriesOfCadMeshes (meshesWithSameMaterialThatShouldBeMerged);

  let mergedMesh: T;

  const meshType = meshesWithSameMaterialThatShouldBeMerged[0].userData.cadEnumType;
  switch (meshType)
  {
    case CadMeshEnumTypes.CadStandardMesh:
    {
      mergedMesh = createMergedCadStandardMesh ({
        geometry: mergedGeometry as CadStandardMeshGeometry,
        //material: materialOfAllMeshes as CadStandardMaterial,
        meshesThatWereMerged: meshesWithSameMaterialThatShouldBeMerged as CadStandardMesh[],
        faceIndicesInMergedMeshToOriginalCadMeshUuid,
      }) as T;
    }
    break;

    case CadMeshEnumTypes.CadWireframeMesh:
    {
      mergedMesh = createMergedCadWireframeMesh ({
        geometry: mergedGeometry as CadWireframeMeshGeometry,
        //material: materialOfAllMeshes as CadWireframeMaterial,
        meshesThatWereMerged: meshesWithSameMaterialThatShouldBeMerged as CadWireframeMesh[],
        siblingMergedCadStandardMesh: siblingMergedCadStandardMesh,
        faceIndicesInMergedMeshToOriginalCadMeshUuid,
      }) as T;
    }
      break;
  }

  /////////////////////////////////////////
  // WRITING MESH INFO
  /////////////////////////////////////////

  createCadMeshInfo ({
    cadModel: cadModel,
    cadMeshes: meshesWithSameMaterialThatShouldBeMerged,
    mergedMesh: mergedMesh,
  });

  /////////////////////////////////////////
  // CAD MODEL SCENE GRAPH MODIFICATION
  /////////////////////////////////////////

  if (disconnectOriginalMeshesAndAddMergedMeshToModel)
  {
    // disconnect individual original meshes from the model
    disconnectCadMeshesFromParent (meshesWithSameMaterialThatShouldBeMerged);

    const cadMeshesNode = cadModel.userData.runtimeData.cadMeshesNode;

    // add merged mesh to the scene
    cadMeshesNode.add (mergedMesh);
  }

  /////////////////////////////////////////

  return mergedMesh;
}

/**
 * Merges geometries of passed meshes into a single big one.
 *
 * IMPORTANT: All meshes must have a unique geometry, i.e. no two meshes are
 * allowed to share the same geometry.
 *
 * @see _replaceSharedGeometriesWithUniques
 *
 * @param   meshesWithSameMaterialThatShouldBeMerged  meshes whose geometries will be merged into a single geometry (these meshes should all have the same material)
 * @returns                                           single geometry consisting of meshes' geometries, and mapping which allows us to identify for each face (triangle) of merged geometry to which mesh that face originally belonged
 */
function _mergeGeometriesOfCadMeshes<T extends CadMeshes> (meshesWithSameMaterialThatShouldBeMerged: T[])
{
  //////////////////////////////////////
  // SAFETY CHECKS
  //////////////////////////////////////

  if (!checkAllCadMeshesHaveBufferGeometry (meshesWithSameMaterialThatShouldBeMerged))
  {
    const err = `Cannot create merged mesh - all meshes must have geometry of BufferGeometry type.`;

    convlog.error (err);

    console.log("List of meshes with same materials: ", meshesWithSameMaterialThatShouldBeMerged);

    throw new Error(err);
  }

  if (!checkAllCadMeshesHaveSingleSameMaterial (meshesWithSameMaterialThatShouldBeMerged))
  {
    const err = `Cannot create merged mesh - all meshes must have the same material.`;

    console.log("Supposed list of meshes with same materials (but some of these meshes have different material): ", meshesWithSameMaterialThatShouldBeMerged);

    throw new Error(err);
  }

  //////////////////////////////////////
  // COLLECT MESHES' GEOMETRIES
  //////////////////////////////////////

  const geometriesToMerge: T["geometry"][] = meshesWithSameMaterialThatShouldBeMerged.map (mesh => mesh.geometry);

  //////////////////////////////////////
  // CREATE FACE INDICES MAP
  //////////////////////////////////////

  // (this info is necessary for raycasting)
  const faceIndicesInMergedMeshToOriginalCadMeshUuid = _createFaceIndicesToOriginalMeshMap (geometriesToMerge);

  //////////////////////////////////////
  // MERGE MESHES' GEOMETRIES
  //////////////////////////////////////

  const mergedGeometryUntyped = BufferGeometryUtils.mergeBufferGeometries (geometriesToMerge, false);

  // don't forget to do this, otherwise some three.js optimizations like
  // frustum culling won't work and what's more, may even fuck up the rendering
  mergedGeometryUntyped.computeBoundingSphere ();

  //////////////////////////////////////
  // CONVERT TO CAD GEOMETRY TYPE
  //////////////////////////////////////

  // Now we'll call appropriate factory methods for creating CAD geometries.
  // We'll not actually create any new geometry - we'll pass the merged one, and
  // factory methods ensure that the geometry will receive all necessary
  // properties that will make it a CAD geometry.

  let mergedCadMeshGeometry: T["geometry"];

  const meshType = meshesWithSameMaterialThatShouldBeMerged[0].userData.cadEnumType;
  switch (meshType)
  {
    case CadMeshEnumTypes.CadStandardMesh:
    {
      mergedCadMeshGeometry = createMergedCadStandardMeshGeometry (
        {
          geometry: mergedGeometryUntyped,
          geometryName: getMergedGeometryName (meshesWithSameMaterialThatShouldBeMerged),
        });
    }
      break;

    case CadMeshEnumTypes.CadWireframeMesh:
    {
      mergedCadMeshGeometry = createMergedCadWireframeMeshGeometry (
        {
          geometry: mergedGeometryUntyped,
          geometryName: getMergedGeometryName (meshesWithSameMaterialThatShouldBeMerged),
        });
    }
      break;

    default:
    {
      const err = `Cannot merge geometries - unknown mesh type '${meshType}'.`;

      convlog.error (err);

      console.log("List of meshes with same materials that should have been merged, but failed to do so: ", meshesWithSameMaterialThatShouldBeMerged);

      throw new Error(err);
    }
  }

  //////////////////////////////////////

  return {
    mergedGeometry: mergedCadMeshGeometry,
    faceIndicesInMergedMeshToOriginalCadMeshUuid,
  };
}

////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////

/**
 * @see FaceIndicesInMergedMeshToOriginalCadMeshUuid
 *
 * @param geometriesToMerge   geometries that were/will be merged together into a single merged geometry
 */
function _createFaceIndicesToOriginalMeshMap<T extends CadMeshGeometries> (geometriesToMerge: T[])
{
  const faceIndicesInMergedMeshToOriginalCadMeshUuid: FaceIndicesInMergedMeshToOriginalCadMeshUuid = {};

  if (geometriesToMerge && geometriesToMerge.length > 0)
  {
    //////////////////////////////////////////////////////
    // DETECT GEOMETRY TYPE
    //////////////////////////////////////////////////////

    let faceIndexIncrementPerGeometry: number;

    const referenceGeometry = geometriesToMerge[0];
    switch (referenceGeometry.userData.cadEnumType)
    {
      case CadMeshGeometryEnumTypes.CadStandardMeshGeometry:
      {
        // CAD standard mesh geometry consists of triangular faces,
        // each triangle has 3 vertices
        faceIndexIncrementPerGeometry = 3;
      }
        break;

      case CadMeshGeometryEnumTypes.CadWireframeMeshGeometry:
      {
        // CAD wireframe mesh geometry consists of line segments,
        // each line segment has 2 vertices
        faceIndexIncrementPerGeometry = 2;
      }
        break;

      default:
      {
        console.error("Unknown CAD geometry type. Reference geometry: ", referenceGeometry);
        throw new Error("Unknown CAD geometry type - cannot determine face index increment.");
      }
    }

    //////////////////////////////////////////////////////
    // CREATE MAP
    //////////////////////////////////////////////////////

    let curFaceIndex = 0;
    geometriesToMerge.forEach (geometry =>
    {
      faceIndicesInMergedMeshToOriginalCadMeshUuid[curFaceIndex] = geometry.userData.parentCadMeshUuid;

      const cntFaceElements = geometry.attributes.position.count;

      curFaceIndex += cntFaceElements / faceIndexIncrementPerGeometry;
    });
  }
  else
  {
    convlog.warn ("No geometries to merge were given.");
  }

  return faceIndicesInMergedMeshToOriginalCadMeshUuid;
}

////////////////////////////////////////////////////////
// [DEV]
////////////////////////////////////////////////////////

/**
 * [DEV] Retrieves name for the (merged) mesh.
 *
 * @param   mergedMesh    mesh that was obtained by merging several meshes together
 * @returns               name for the merged mesh
 */
export function getMergedMeshName (mergedMesh: CadMeshes)
{
  const materialOfAllMeshes = mergedMesh.material;
  const meshType = mergedMesh.userData.cadEnumType;

  switch (meshType)
  {
    case CadMeshEnumTypes.CadStandardMesh:
    {
      switch (materialOfAllMeshes.userData.cadMaterialEnumType)
      {
        case CadMaterialEnumTypes.CadStandardMaterial:
        {
          return `'${getCadMaterialLayerName (materialOfAllMeshes)}' layer (CAD layer material) with CAD standard meshes (merged)`;
        }
          break;

        default:
        {
          return `CAD standard meshes with unknown CAD material type (merged)`;
        }
          break;
      }
    }
      break;

    case CadMeshEnumTypes.CadWireframeMesh:
    {
      switch (materialOfAllMeshes.userData.cadMaterialEnumType)
      {
        case CadMaterialEnumTypes.CadWireframeMaterial:
        {
          return `'${getCadMaterialLayerName (materialOfAllMeshes)}' layer (CAD layer wireframe material) with CAD wireframe meshes (merged)`;
        }
          break;

        default:
        {
          return `CAD wireframe meshes with unknown CAD material type (merged)`;
        }
          break;
      }
    }
      break;

    default:
    {
      throw new Error("Unknown CAD mesh type.");
    }
      break;
  }
}

/**
 * [DEV] Retrieves name for the (merged) geometry that was obtained by merging
 * geometries of the passed meshes.
 *
 * @param   meshesWithSameMaterialWhoseGeometriesWereMerged   meshes whose geometries were merged together
 * @returns                                                   name of the merged geometry
 */
export function getMergedGeometryName (meshesWithSameMaterialWhoseGeometriesWereMerged: CadMeshes[])
{
  if (meshesWithSameMaterialWhoseGeometriesWereMerged.length === 0)
  {
    convlog.error("Cannot determine merged geometry name - passed empty array of meshes whose geometries are supposed to be in the merged geometry.");

    return "CAD mesh (of unknown type) geometry (merged)";
  }

  const materialOfAllMeshes = meshesWithSameMaterialWhoseGeometriesWereMerged[0].material;
  const meshType = meshesWithSameMaterialWhoseGeometriesWereMerged[0].userData.cadEnumType;

  switch (meshType)
  {
    case CadMeshEnumTypes.CadStandardMesh:
    {
      switch (materialOfAllMeshes.userData.cadMaterialEnumType)
      {
        case CadMaterialEnumTypes.CadStandardMaterial:
        {
          return `CAD standard mesh geometry (merged), from meshes of '${getCadMaterialLayerName (materialOfAllMeshes)}' layer`;
        }
          break;

        default:
        {
          return `CAD standard mesh geometry (merged), from meshes with unknown CAD material type`;
        }
          break;
      }
    }
      break;

    case CadMeshEnumTypes.CadWireframeMesh:
    {
      switch (materialOfAllMeshes.userData.cadMaterialEnumType)
      {
        case CadMaterialEnumTypes.CadWireframeMaterial:
        {
          return `CAD wireframe mesh geometry (merged), from meshes of '${getCadMaterialLayerName (materialOfAllMeshes)}' layer`;
        }
          break;

        default:
        {
          return `CAD wireframe mesh geometry (merged), from meshes with unknown CAD material type`;
        }
          break;
      }
    }
      break;

    default:
    {
      throw new Error("Unknown CAD mesh type.");
    }
      break;
  }
}
