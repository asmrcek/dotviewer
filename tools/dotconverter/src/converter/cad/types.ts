import {CadMaterials} from "./materials/types";
import {CadMeshEnumTypes, CadMeshes} from "./meshes/types";
import {Intersection} from "three";
import {Omit, Uuid} from "../../../../../app/src/types/types";
import {CadMeshWrapper} from "./meshes/CadMeshWrapper";
import {DxfLayerNames} from "./lib/dxf-parser/types";
import {CadStandardMaterial} from "./materials/CadStandardMaterial";
import {CadWireframeMaterial} from "./materials/CadWireframeMaterial";
import {LayerName} from "./layers/types";

////////////////////////////////////////////////////////////////////////////////

///////////////////////////////////////////////////////////
// MISC
///////////////////////////////////////////////////////////

/**
 * For each material, contains a list of meshes which use that material.
 * Additionally, it's guaranteed  (because of .gatherMeshesWithSameMaterials())
 * that each mesh appearing in the map uses only one material (the one under
 * which it's saved in the map).
 */
export type MapOfMeshesWithSameMaterials = Map<CadMaterials, CadMeshes[]>;

export type LoggingOpts =
  {
    logInfo?: boolean,
    logErrors?: boolean,
    logWarnings?: boolean,

    onStartCallback?: Function,
    onProgressCallback?: Function,
    onFinishCallback?: Function,
  };

/**
 * CAD scene object that will be serialized by CadConverter so it can be stored
 * at server, and later retrieved and deserialized by CadRendering.
 */
export type SCadScene =
  {
    // cad models
  };

export type PickedCadMesh =
  {
    raycastInfo: Intersection,

    // uuid of original mesh
    pickedMeshUuid: Uuid,

    // mesh representing original mesh; it's the original mesh itself if meshes weren't merged,
    // and it's a re-constructed original mesh if meshes were merged
    //pickedMesh: CadStandardMesh,
    pickedMesh: CadMeshWrapper,

    // information about picked mesh; in case when meshes weren't merged, we can access information
    // using .pickedMesh, but in case they were merged, we cannot, so that's why this property exists
    pickedMeshInfo: CadMeshInfo,


    // (only when mesh merging was performed); deprecated, pickedFaceIndexInMergedMesh can be read as raycastInfo.faceIndex
    //mergedMesh?: CadStandardMesh,
    //pickedFaceIndexInMergedMesh?: number,
  };

export type PickedSiblingCadWireframeMesh = Omit<PickedCadMesh, "raycastInfo">;

/**
 * Dictionary where keys are CAD meshes UUIDs (these UUIDs are UUIDs of the
 * three.js Mesh instances obtained from FBX Loader) and values are objects that
 * encompass information about these CAD meshes.
 *
 * @see CadMeshInfo
 */
export type CadMeshesInfoMap =
  {
    [cadMeshUuid: string]: CadMeshInfo,
  };

/**
 * Object which contains information about a CAD mesh. We need this information
 * mainly for the purpose of mesh merging (so we can reconstruct the original
 * mesh even after meshes are merged together, in which case original meshes are
 * no longer available).
 */
export type CadMeshInfo =
  {
    /**
     * The UUID of the "original" three.js Mesh instance that visualizes
     * the CAD mesh and was obtained from FBX Loader. Be aware that if meshes
     * were merged during the conversion, the actual Mesh instance with
     * this UUID no longer exists, but that's not a problem - we're able to
     * reconstruct the Mesh instance dynamically, and this UUID helps us
     * with that.
     */
    uuid: Uuid,

    // TODO document
    siblingMeshUuid: Uuid,

    cadEnumType: CadMeshEnumTypes,

    /**
     * If meshes were merged during the conversion, this is the UUID of the
     * merged mesh into which the "original" mesh was merged.
     */
    uuidOfMergedMesh?: Uuid,

    /**
     * Name of the CAD mesh. Obtained from FBX file.
     */
    meshName?: string,

    /**
     * Name of the CAD mesh's geometry. Obtained from FBX file.
     */
    meshGeometryName?: string,

    /**
     * Number of vertices of the (original) CAD mesh (i.e. sum of all mesh's
     * triangles vertices).
     */
    cntVertices: number,

    /**
     * Name of the CAD layer into which the mesh belongs to. Currently, each
     * mesh belongs to some layer (if it doesn't belong to any layer, it actually
     * belongs to the special Unknown Layer).
     */
    meshCadLayer: DxfLayerNames,

    // (possibly other information from original mesh/geometry)
  };

export type CadMaterialUuidToInstanceMap = {[uuid: string]: CadStandardMaterial | CadWireframeMaterial};
export type CadStandardMaterialUuidToInstanceMap = {[uuid: string]: CadStandardMaterial};
export type CadWireframeMaterialUuidToInstanceMap = {[uuid: string]: CadWireframeMaterial};

// FIXME depr?
/**
 * Dictionary where keys are layer names and values are arrays of instances
 * of CAD standard material.
 */
export type LayerCadStandardMaterialsMap = {[layerName: string]: CadStandardMaterial[]};

// FIXME depr?
/**
 * Dictionary where keys are layer names and values are arrays of instances
 * of CAD wireframe material.
 */
export type LayerCadWireframeMaterialsMap = {[layerName: string]: CadWireframeMaterial[]};


