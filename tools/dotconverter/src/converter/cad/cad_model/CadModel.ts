import {
  BufferGeometry,
  EdgesGeometry,
  FileLoader,
  Group,
  Intersection,
  Object3D,
  ObjectLoader
} from "three";
import {Uuid} from "../../../../../../app/src/types/types";
import {
  CadMeshesInfoMap,
  CadMeshInfo,
  CadStandardMaterialUuidToInstanceMap,
  CadWireframeMaterialUuidToInstanceMap,
} from "../types";
import {
  CadStandardMaterial,
  isCadStandardMaterial
} from "../materials/CadStandardMaterial";
import {
  CadWireframeMaterial,
  isCadWireframeMaterial
} from "../materials/CadWireframeMaterial";
import {SCadModel, SCadModelAsString} from "./SCadModel";
import {makeMeshLambertMaterialToRenderCadLike} from "../materials/cadMaterialUtils";
import {CadStandardMesh, isCadStandardMesh} from "../meshes/CadStandardMesh";
import {
  CadWireframeMesh,
  createNonMergedCadWireframeMesh,
  isCadWireframeMesh
} from "../meshes/CadWireframeMesh";
import {CadMeshWrapper} from "../meshes/CadMeshWrapper";
import {CadMeshes} from "../meshes/types";
import {CadMeshColorStyle, CadModelTypes} from "./types";
import {CadLayer} from "../layers/CadLayer";
import {NodeWithObjectsFromAllFbxFiles} from "../converter/types";
import {CadWireframeMeshGeometry} from "../meshes/CadWireframeMeshGeometry";
import {EdgesGeometryFromBufferGeometryDirectly} from "../three_utils/EdgesGeometryFromBufferGeometryDirectly";

////////////////////////////////////////////////////////////////////////////////

/**
 * Three.js scene graph node that represents the entire CAD model. It's suited
 * for easy serialization using three.js' native .toJSON() method.
 *
 * During the conversion, it's created by FBX Loader by parsing FBX file, and
 * then it's modified by us. At the end of the conversion process, it contains
 * fully converted CAD model, which is ready to be serialized and visualized.
 */
export interface CadModel extends Group
{
  userData:
    {
      cadModelType: CadModelTypes,

      /**
       * UUID of node stored in SCadModel.children that contains all CAD
       * meshes.
       */
      cadMeshesChildrenNodeUuid: string,

      /**
       * @see CadConverter#_ensureMainLayerMaterialsAreSerialized
       */
      serializationDummyHelperNodeUuid: string,

      someMeshesHaveTheirOwnColors: boolean,
      cadMeshColorStyle: CadMeshColorStyle,

      /**
       * TRUE if node with CAD meshes contains meshes that were obtained by
       * mesh merging. In other words, if mesh merging optimization was
       * executed.
       */
      meshesMerged: boolean,

      // TODO do we need this?
      //cadModelBoundingBox: Box3,

      cadMeshesInfoMap: CadMeshesInfoMap,

      // dxfViewpoint?:
      //   {
      //     // viewTarget?: Vector3,
      //     // viewDirectionFromTarget?: Vector3,
      //
      //     viewTarget?: [number,number,number],
      //     viewDirectionFromTarget?: [number,number,number],
      //   },

      cadLayers: {[layerName: string]: CadLayer},

      /**
       * Encompasses all things that doesn't survive serialization process, e.g.
       * lists of material instances and such.
       *
       * Before the CadModel is serialized (in CAD converter), the whole object
       * is wiped out. When CadModel is deserialized (in CAD viewer), you need
       * to initialize these manually (use
       * the ._initCadModelRuntimeDataAfterDeserialization() function).
       *
       * @see initCadModelRuntimeDataAfterDeserialization
       */
      runtimeData:
        {
          // /**
          //  * Dictionary of CAD standard materials that are used for rendering
          //  * meshes of particular layers.
          //  */
          // layerCadStandardMaterials: LayerCadStandardMaterialsMap,
          //
          // /**
          //  * Dictionary of CAD wireframe materials that are used for rendering
          //  * (wireframe) meshes of particular layers.
          //  */
          // layerCadWireframeMaterials: LayerCadWireframeMaterialsMap,

          //cadLayers: {[layerName: string]: CadLayer},

          /**
           * Union of .cadStandardMaterialsUuidToInstanceMap and .cadWireframeMaterialsUuidToInstanceMap
           */
          materialsUuidToInstanceMap: {[uuid: string]: CadStandardMaterial | CadWireframeMaterial},

          cadStandardMaterialsUuidToInstanceMap: {[uuid: string]: CadStandardMaterial},

          cadWireframeMaterialsUuidToInstanceMap: {[uuid: string]: CadWireframeMaterial},

          /**
           * Three.js scene graph node with all CAD meshes (both standard and
           * wireframe). CAD model may contain other scene graph nodes (although
           * currently it doesn't), so it's convenient to have all meshes
           * in a single node.
           */
          cadMeshesNode: Object3D | Group,

          /**
           * All CAD meshes from the CAD model. During the conversion process,
           * these contain meshes that are obtained by parsing FBX (they may be
           * modified during the conversion process, i.e. their materials may
           * change etc.). During visualization (i.e. in case when CAD model
           * is already converted), it contains either all meshes (if mesh
           * merging wasn't performed), or merged meshes. Each merged mesh
           * typically consists of meshes that used the same material (i.e.
           * meshes that are in the same layer).
           */
          allCadStandardMeshes: CadStandardMesh[],

          /**
           * All CAD wireframe meshes corresponding to CAD meshes from the
           * CAD model. These are created by us during the conversion process
           * (from .allCadStandardMeshes). During visualization, it contains
           * either wireframes for all meshes (if mesh merging wasn't performed),
           * or merged wireframe meshes.
           */
          allCadWireframeMeshes: CadWireframeMesh[],


          cadStandardMeshesUuidToInstanceMap: {[uuid: string]: CadStandardMesh},

          cadWireframeMeshesUuidToInstanceMap: {[uuid: string]: CadWireframeMesh},

          meshesUuidToInstanceMap: {[uuid: string]: CadStandardMesh | CadWireframeMesh},
        },

      [key: string]: any,
    },
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

export function isCadModel (obj: any): obj is CadModel
{
  return (obj.userData && obj.userData.cadModelType && obj.userData.cadModelType === CadModelTypes.CadModelRenderable);
}

////////////////////////////////////////////////////////////////////////////////
// CONVERSION (CAD CONVERTER ONLY)
////////////////////////////////////////////////////////////////////////////////

export function unusedFunction(input, num)
{
  const x = 5 + 6;

  input.curaciHlava = num * 6;

  return input;

  console.log("This function is unused and should be eliminated by dead-code elimination.");
}

/**
 * "Converts" output scene graph node from three.js' FBX loader to the format
 * used by our application.
 *
 * Used by CAD converter (once, right after parsing FBX by three.js FBX loader).
 *
 * @param   cadModelsNodeFromFbxLoader    output returned from FBX loader's .parse() method

 * @param   optimizeOutputByMeshMerging   TRUE if meshes will be (later) merged
 */
export function convertOutputGroupFromFbxLoaderToCadModel (
  {
    cadModelsNodeFromFbxLoader,
    serializationDummyHelperNode,
    someMeshesHaveTheirOwnColors,
    optimizeOutputByMeshMerging,
  }:
    {
      cadModelsNodeFromFbxLoader: NodeWithObjectsFromAllFbxFiles,
      serializationDummyHelperNode: Group,
      someMeshesHaveTheirOwnColors: boolean,
      optimizeOutputByMeshMerging: boolean,
    }
)
{
  // ///////////////////////////////////////////////
  // // GATHERING MESHES
  // ///////////////////////////////////////////////
  //
  // // Gather meshes and group them into a single group. However, we need to do
  // // this in 2 steps: first we gather meshes, then we add it. If we were to do
  // // it at once, i.e. by using .forEach() and performing .add() in it, it
  // // wouldn't work as expected, since we would be modifying the array we're
  // // traversing with .forEach().
  //
  // // When we're at it, we'll also "clean" the cadModelsNodeFromFbxLoader node,
  // // i.e. remove all nodes which are not useful for us. These are all nodes
  // // other than meshes/groups - typically lights and cameras. Both are usually
  // // just kind of "dummy", i.e. there's no useful information present
  // // in them, and we're better of if we handle appropriate lights and cameras
  // // ourselves.
  //
  // const meshesOrGroups: Array<Mesh | Object3D | Group> = [];
  // const notUsefulNodes: Object3D[] = [];
  //
  // // (note: we can use .forEach() (and not three.js' .traverse()) since
  // // we're only interested in top level children)
  // cadModelsNodeFromFbxLoader.children.forEach (child =>
  // {
  //   // Assumption: Group or Object3D nodes will hold only meshes, not Lights etc.
  //   if ((child instanceof Mesh) || (child.constructor === Object3D) || (child.constructor === Group))
  //   {
  //     meshesOrGroups.push (child);
  //   }
  //   else
  //   {
  //     notUsefulNodes.push (child);
  //   }
  //
  //   return null;
  // });
  //
  // // remove all nodes that are not useful for us
  // notUsefulNodes.forEach (node => node.parent.remove (node));

  // const cadMeshesChildrenNode = new Group();
  // cadMeshesChildrenNode.name = "CAD meshes from FBX loader";
  // // somehow, FBX loader always imports models rotated by 90 degrees... so fix it
  // cadMeshesChildrenNode.rotateX (-Math.PI / 2);
  //
  // // add each gathered mesh to newly created node (this will also detach mesh
  // // from the cadModelsNodeFromFbxLoader node)
  // meshesOrGroups.forEach (meshOrGroup => cadMeshesChildrenNode.add (meshOrGroup));
  //
  // cadModelsNodeFromFbxLoader.add (cadMeshesChildrenNode);

  // somehow, FBX loader always imports models rotated by 90 degrees... so fix it
  cadModelsNodeFromFbxLoader.rotateX (-Math.PI / 2);

  ///////////////////////////////////////////////
  // INITIALIZING USER DATA
  ///////////////////////////////////////////////

  // Initialize necessary .userData properties

  const cadLayers = {};
  cadModelsNodeFromFbxLoader.children.forEach (layerGroup =>
  {
    const cadLayer = layerGroup.userData.cadLayer as CadLayer;

    // not a group with meshes from a layer (probably a dummy mesh group)
    if (!cadLayer)
    {
      return;
    }

    cadLayers[cadLayer.cadLayerName] = cadLayer;
  });

  // FIXME now the cadMeshesNode is directly the cad models node? since we don't allow any extra stuff?
  //const cadMeshesNode = _getCadMeshesChildrenNodeInCadModel (cadModel);
  const cadMeshesNode = cadModelsNodeFromFbxLoader;

  //////////////////
  // TODO: this code block is also in initCadModelRuntimeDataAfterDeserialization(), extract
  const cadStandardMaterialsUuidToInstanceMap = _getCadStandardLayerMaterialsInCadModel (cadModelsNodeFromFbxLoader as CadModel);
  const cadWireframeMaterialsUuidToInstanceMap = _getCadWireframeLayerMaterialsInCadModel (cadModelsNodeFromFbxLoader as CadModel);

  const allCadStandardMeshes = _getAllCadStandardMeshes (cadMeshesNode);
  const allCadWireframeMeshes = _getAllCadWireframeMeshes(cadMeshesNode);

  const cadStandardMeshesUuidToInstanceMap = {};
  allCadStandardMeshes.forEach (cadStandardMesh =>
  {
    cadStandardMeshesUuidToInstanceMap[cadStandardMesh.uuid] = cadStandardMesh;
  });

  const cadWireframeMeshesUuidToInstanceMap = {};
  allCadWireframeMeshes.forEach (cadWireframeMesh =>
  {
    cadWireframeMeshesUuidToInstanceMap[cadWireframeMesh.uuid] = cadWireframeMesh;
  });

  ////////////////////////

  const cadModelUserData: CadModel["userData"] =
    {
      cadModelType: CadModelTypes.CadModelRenderable,

      //cadMeshesChildrenNodeUuid: cadMeshesChildrenNode.uuid,
      cadMeshesChildrenNodeUuid: cadModelsNodeFromFbxLoader.uuid,

      serializationDummyHelperNodeUuid: serializationDummyHelperNode.uuid,

      meshesMerged: optimizeOutputByMeshMerging,

      //cadModelBoundingBox: obtainCadModelBoundingBox (dxfInfo),

      cadMeshesInfoMap: {},

      cadLayers: cadLayers,

      someMeshesHaveTheirOwnColors: someMeshesHaveTheirOwnColors,
      cadMeshColorStyle: someMeshesHaveTheirOwnColors ? CadMeshColorStyle.ByEntity : CadMeshColorStyle.ByLayer,

      // TODO a lot of code is shared in initCadModelRuntimeDataAfterDeserialization, somehow reuse?
      runtimeData:
        {
          //layerCadStandardMaterials : {},
          //layerCadWireframeMaterials: {},

          cadStandardMaterialsUuidToInstanceMap: cadStandardMaterialsUuidToInstanceMap,
          cadWireframeMaterialsUuidToInstanceMap: cadWireframeMaterialsUuidToInstanceMap,
          materialsUuidToInstanceMap: {
            ...cadStandardMaterialsUuidToInstanceMap,
            ...cadWireframeMaterialsUuidToInstanceMap,
          },

          cadMeshesNode: cadMeshesNode,

          allCadStandardMeshes: allCadStandardMeshes,
          allCadWireframeMeshes: allCadWireframeMeshes,

          cadStandardMeshesUuidToInstanceMap: cadStandardMeshesUuidToInstanceMap,
          cadWireframeMeshesUuidToInstanceMap: cadWireframeMeshesUuidToInstanceMap,
          meshesUuidToInstanceMap: {
            ...cadStandardMeshesUuidToInstanceMap,
            ...cadWireframeMeshesUuidToInstanceMap,
          },
        }
    };

  cadModelsNodeFromFbxLoader.userData =
    {
      // just to be sure, we copy over all existing userData properties
      ...cadModelsNodeFromFbxLoader.userData,

      ...cadModelUserData,
    };

  //(cadModelsNodeFromFbxLoader as CadModel).userData.cadModelType = CadModelTypes.CadModelRenderable;



  ///////////////////////////////////////////////

  const cadModelsFromFbxConvertedToCadModel: CadModel = cadModelsNodeFromFbxLoader as CadModel;

  return cadModelsFromFbxConvertedToCadModel;
}

////////////////////////////////////////////////////////////////////////////////
// RUNTIME DATA INITIALIZATION
////////////////////////////////////////////////////////////////////////////////

// /**
//  * Used by CAD converter.
//  *
//  * @param cadModel
//  * @param dxfInfo
//  */
// export function initAdditionalDataForCadModelDuringConversion (
//   {
//     cadModel,
//     //dxfInfo
//   }:
//     {
//       cadModel: CadModel,
//       //dxfInfo: DxfInfo,
//     })
// {
//   //////////////////////////////////////////////
//   // CAD MESHES NODE AND LIST
//   //////////////////////////////////////////////
//
//   const cadMeshesNode = _getCadMeshesChildrenNodeInCadModel (cadModel);
//
//   cadModel.userData.runtimeData =
//     {
//       layerCadStandardMaterials : {},
//       layerCadWireframeMaterials: {},
//
//       cadMeshesNode: cadMeshesNode,
//
//       allCadStandardMeshes: _getAllCadStandardMeshes (cadMeshesNode),
//       allCadWireframeMeshes: [],
//     };
//
//   //////////////////////////////////////////////
//   // INIT VIEWPORT INFO
//   //////////////////////////////////////////////
//
//   // if (
//   //   dxfInfo.tables &&
//   //   dxfInfo.tables.viewPort &&
//   //   dxfInfo.tables.viewPort.viewPorts[0] &&
//   //   (dxfInfo.tables.viewPort.viewPorts[0].viewTarget ||
//   //     dxfInfo.tables.viewPort.viewPorts[0].viewDirectionFromTarget)
//   // )
//   // {
//   //   cadModel.userData.dxfViewpoint = {};
//   //
//   //   if (dxfInfo.tables.viewPort.viewPorts[0].viewTarget)
//   //   {
//   //     //this._cadModels.userData.dxfViewpoint.viewTarget = createVector3FromObject (dxfInfo.tables.viewPort.viewPorts[0].viewTarget);
//   //     cadModel.userData.dxfViewpoint.viewTarget = dxfInfo.tables.viewPort.viewPorts[0].viewTarget;
//   //   }
//   //
//   //   if (dxfInfo.tables.viewPort.viewPorts[0].viewDirectionFromTarget)
//   //   {
//   //     //this._cadModels.userData.dxfViewpoint.viewDirectionFromTarget = createVector3FromObject (dxfInfo.tables.viewPort.viewPorts[0].viewDirectionFromTarget);
//   //     cadModel.userData.dxfViewpoint.viewDirectionFromTarget = dxfInfo.tables.viewPort.viewPorts[0].viewDirectionFromTarget;
//   //   }
//   // }
//
//   //////////////////////////////////////////////
//
//   return cadModel.userData.runtimeData;
// }

/**
 * Function which initializes runtime data needed by CAD model after it has
 * been downloaded from the server deserialized.
 *
 * Used by CAD viewer.
 *
 * @param   cadModel  deserialized CAD model
 */
export function initCadModelRuntimeDataAfterDeserialization (cadModel: CadModel)
{
  const cadMeshesNode = _getCadMeshesChildrenNodeInCadModel (cadModel);

  const cadStandardMaterialsUuidToInstanceMap = _getCadStandardLayerMaterialsInCadModel (cadModel);
  const cadWireframeMaterialsUuidToInstanceMap = _getCadWireframeLayerMaterialsInCadModel (cadModel);

  const allCadStandardMeshes = _getAllCadStandardMeshes (cadMeshesNode);
  const allCadWireframeMeshes = _getAllCadWireframeMeshes(cadMeshesNode);

  const cadStandardMeshesUuidToInstanceMap = {};
  allCadStandardMeshes.forEach (cadStandardMesh =>
  {
    cadStandardMeshesUuidToInstanceMap[cadStandardMesh.uuid] = cadStandardMesh;
  });

  const cadWireframeMeshesUuidToInstanceMap = {};
  allCadWireframeMeshes.forEach (cadWireframeMesh =>
  {
    cadWireframeMeshesUuidToInstanceMap[cadWireframeMesh.uuid] = cadWireframeMesh;
  });


  // also delete dummy serialization mesh node (important to delete after we
  // init material instances maps)
  const dummyNode = cadMeshesNode.getObjectByProperty("uuid", cadModel.userData.serializationDummyHelperNodeUuid);
  if (dummyNode && dummyNode.parent)
  {
    dummyNode.parent.remove (dummyNode);
  }
  console.log("Removed CAD dummy node: ", dummyNode);

  cadModel.userData.runtimeData =
    {
      //layerCadStandardMaterials : _getCadStandardLayerMaterialsInCadModel (cadModel),
      //layerCadWireframeMaterials: _getCadWireframeLayerMaterialsInCadModel (cadModel),

      cadStandardMaterialsUuidToInstanceMap: cadStandardMaterialsUuidToInstanceMap,
      cadWireframeMaterialsUuidToInstanceMap: cadWireframeMaterialsUuidToInstanceMap,
      materialsUuidToInstanceMap: {
        ...cadStandardMaterialsUuidToInstanceMap,
        ...cadWireframeMaterialsUuidToInstanceMap,
      },

      cadStandardMeshesUuidToInstanceMap: cadStandardMeshesUuidToInstanceMap,
      cadWireframeMeshesUuidToInstanceMap: cadWireframeMeshesUuidToInstanceMap,
      meshesUuidToInstanceMap: {
        ...cadStandardMeshesUuidToInstanceMap,
        ...cadWireframeMeshesUuidToInstanceMap,
      },

      cadMeshesNode: cadMeshesNode,

      allCadStandardMeshes: allCadStandardMeshes,
      allCadWireframeMeshes: allCadWireframeMeshes,
    };


  // for each wireframe geometry, record meshes that are using it (if meshes
  // were merged, the value array will contain exactly one mesh)
  const wireframeGeometryToMeshesMap: Map<CadWireframeMeshGeometry, CadWireframeMesh[]> = new Map();
  allCadWireframeMeshes.forEach ((cadWireframeMesh: CadWireframeMesh )=>
  {
    const wireframeGeometry = cadWireframeMesh.geometry;

    if (!wireframeGeometryToMeshesMap.has(wireframeGeometry))
    {
      wireframeGeometryToMeshesMap.set(wireframeGeometry, []);
    }

    const meshesList = wireframeGeometryToMeshesMap.get (wireframeGeometry);

    meshesList.push (cadWireframeMesh);
  });

  // possibly convert edges geometry (actually stored as buffer geometry)
  for (const [wireframeMeshGeometry_, wireframeMeshes_] of wireframeGeometryToMeshesMap)
  {
    const wireframeMeshGeometry = wireframeMeshGeometry_ as CadWireframeMeshGeometry;
    const wireframeMeshes = wireframeMeshes_ as CadWireframeMesh[];

    // if the geometry used for displaying wireframes is EdgesGeometry, it was
    // serialized as BufferGeometry and we need to convert it to EdgesGeometry
    if ((wireframeMeshGeometry.userData.geometryConstructorName === EdgesGeometry.name) && (wireframeMeshGeometry.constructor === BufferGeometry))
    {
      const wireframeMeshGeometryAsEdgesGeometry = new EdgesGeometryFromBufferGeometryDirectly (wireframeMeshGeometry);

      const wireframeMeshGeometryTyped = wireframeMeshGeometryAsEdgesGeometry as CadWireframeMeshGeometry;

      // assign the "new" geometry to each mesh that uses it
      wireframeMeshes.forEach ((wireframeMesh: CadWireframeMesh) =>
      {
        wireframeMesh.geometry = wireframeMeshGeometryTyped;
      });
    }
  }

  // add support for CAD-like rendering (only for standard materials, wireframe
  // materials don't need it)
  Object.values (cadModel.userData.cadLayers)
        .forEach ((cadLayer: CadLayer) =>
        {
          cadLayer.cadLayerMaterialIds.forEach (materialUuid =>
          {
            const cadStandardMaterial = getMaterialByUuid (cadModel, materialUuid) as CadStandardMaterial;
            if (cadStandardMaterial)
            {
              // TODO tmp off
              // @ts-ignore bad typings, each three.js Material has .defines
              //cadStandardMaterial.defines = {};

              // TODO tmp off
              //makeMeshLambertMaterialToRenderCadLike (cadStandardMaterial);
            }
            else
            {
              console.error(`Cannot find material with uuid '${materialUuid}' of layer '${cadLayer.cadLayerName}'. We won't be able to render the material CAD-like.`);

              console.log(cadLayer);

              return;
            }
          });
        });
}

/**
 * Retrieves instance of the material with given UUID from the CAD model.
 *
 * Only used during runtime (visualization).
 */
export function getMaterialByUuid (cadModel: CadModel, materialUuid: string)
{
  if (cadModel.userData && cadModel.userData.runtimeData && cadModel.userData.runtimeData.materialsUuidToInstanceMap)
  {
    const materialInstance = cadModel.userData.runtimeData.materialsUuidToInstanceMap[materialUuid];

    return materialInstance;
  }
  else
  {
    throw new Error(`Cannot retrieve material with uuid '${materialUuid}' - maybe the CAD model is missing runtime material data?`);
  }
}

/**
 * Retrieves scene graph node with CAD meshes from the cad model type.
 */
function _getCadMeshesChildrenNodeInCadModel (cadModel: CadModel)
{
  let cadMeshesNode: Object3D;

  // mesh node is the cad model itself?
  if (cadModel.userData.cadMeshesChildrenNodeUuid === cadModel.uuid)
  {
    cadMeshesNode = cadModel;
  }
  else
  {
    cadMeshesNode = cadModel.children.find (child => child.uuid === cadModel.userData.cadMeshesChildrenNodeUuid);
  }

  if (!cadMeshesNode)
  {
    console.error(`Cannot find CAD meshes node (searched for uuid '${cadModel.userData.cadMeshesChildrenNodeUuid}') among children of CAD model node. CAD model node: `, cadModel);
    throw new Error("Cannot find CAD meshes node in CAD model node.");
  }

  return cadMeshesNode;
}

// TODO make public
/**
 * Collects all CAD (standard) meshes which appear in the CAD model.
 *
 * @see _getCadMeshesChildrenNodeInCadModel
 * @param   cadMeshesNode   three.js scene graph node that holds only CAD meshes (may hold both standard and wireframe meshes)
 */
export function _getAllCadStandardMeshes (cadMeshesNode: Object3D | Group)
{
  const allCadStandardMeshes: CadStandardMesh[] = [];

  cadMeshesNode.traverse ((obj: Object3D) =>
  {
    if (isCadStandardMesh (obj))
    {
      allCadStandardMeshes.push (obj as CadStandardMesh);
    }
  });

  return allCadStandardMeshes;
}

/**
 * Collects all CAD wireframe meshes (i.e. wireframe representations of CAD
 * standard meshes) from the CAD model.
 *
 * @see _getCadMeshesChildrenNodeInCadModel
 * @param   cadMeshesNode   three.js scene graph node that holds only CAD meshes (may hold both standard and wireframe meshes)
 */
function _getAllCadWireframeMeshes (cadMeshesNode: Object3D | Group)
{
  const allCadWireframeMeshes: CadWireframeMesh[] = [];

  cadMeshesNode.traverse ((obj: Object3D) =>
  {
    if (isCadWireframeMesh (obj))
    {
      allCadWireframeMeshes.push (obj as CadWireframeMesh);
    }
  });

  return allCadWireframeMeshes;
}


// /**
//  * Collects three.js instances of all CAD materials used for displaying
//  * meshes in CAD model into a map (dictionary).
//  */
// function _getCadStandardLayerMaterialsInCadModel (cadModel: CadModel)
// {
//   const cadStandardLayerMaterials: LayerCadStandardMaterialsMap = {};
//
//   cadModel.traverse (obj =>
//   {
//     // @ts-ignore
//     const possiblyMaterial = obj.material;
//
//     if (!possiblyMaterial)
//     {
//       return;
//     }
//
//     if (isCadStandardMaterial (possiblyMaterial))
//     {
//       const layerMaterial = possiblyMaterial as CadStandardMaterial;
//
//       if (!cadStandardLayerMaterials[layerMaterial.userData.layerName])
//       {
//         cadStandardLayerMaterials[layerMaterial.userData.layerName] = layerMaterial;
//       }
//     }
//   });
//
//   return cadStandardLayerMaterials;
// }

/**
 * Collects three.js instances of all CAD materials used for displaying
 * meshes in CAD model into a dictionary keyed by material UUIDs.
 */
function _getCadStandardLayerMaterialsInCadModel (cadModel: CadModel)
{
  const cadStandardLayerMaterials: CadStandardMaterialUuidToInstanceMap = {};

  cadModel.traverse (obj =>
  {
    // @ts-ignore
    let possiblyMaterial: any[] = obj.material;

    if (!possiblyMaterial)
    {
      return;
    }

    // be aware that mesh may have multiple materials (not likely in CAD file
    // converted for "full production", but nevertheless it may happen), so if
    // we have only one material, convert to array so we support both cases
    if (!Array.isArray(possiblyMaterial))
    {
      possiblyMaterial = [possiblyMaterial];
    }

    possiblyMaterial.forEach (materialCandidate =>
    {
      if (isCadStandardMaterial (materialCandidate))
      {
        const layerMaterial = materialCandidate as CadStandardMaterial;

        cadStandardLayerMaterials[layerMaterial.uuid] = layerMaterial;
      }
    });
  });

  return cadStandardLayerMaterials;
}

// /**
//  * Collects three.js instances of all CAD materials used for displaying
//  * wireframes of meshes in CAD model into a map (dictionary).
//  */
// function _getCadWireframeLayerMaterialsInCadModel (cadModel: CadModel)
// {
//   const cadWireframeLayerMaterials: LayerCadWireframeMaterialsMap = {};
//
//   cadModel.traverse (obj =>
//   {
//     // @ts-ignore
//     const possiblyMaterial = obj.material;
//
//     if (!possiblyMaterial)
//     {
//       return;
//     }
//
//     if (isCadWireframeMaterial (possiblyMaterial))
//     {
//       const layerWireframeMaterial = possiblyMaterial as CadWireframeMaterial;
//
//       if (!cadWireframeLayerMaterials[layerWireframeMaterial.userData.layerName])
//       {
//         cadWireframeLayerMaterials[layerWireframeMaterial.userData.layerName] = layerWireframeMaterial;
//       }
//     }
//   });
//
//   return cadWireframeLayerMaterials;
// }

/**
 * Collects three.js instances of all CAD materials used for displaying
 * wireframes of meshes in CAD model into a dictionary keyed by material UUIDs.
 */
function _getCadWireframeLayerMaterialsInCadModel (cadModel: CadModel)
{
  const cadWireframeLayerMaterials: CadWireframeMaterialUuidToInstanceMap = {};

  cadModel.traverse (obj =>
  {
    // @ts-ignore
    let possiblyMaterial: any[] = obj.material;

    if (!possiblyMaterial)
    {
      return;
    }

    // be aware that mesh may have multiple materials (not likely in CAD file
    // converted for "full production", but nevertheless it may happen), so if
    // we have only one material, convert to array so we support both cases
    if (!Array.isArray(possiblyMaterial))
    {
      possiblyMaterial = [possiblyMaterial];
    }

    possiblyMaterial.forEach (materialCandidate =>
    {
      if (isCadWireframeMaterial (materialCandidate))
      {
        const layerWireframeMaterial = materialCandidate as CadWireframeMaterial;

        cadWireframeLayerMaterials[layerWireframeMaterial.uuid] = layerWireframeMaterial;
      }
    });
  });

  return cadWireframeLayerMaterials;
}

// /**
//  * Retrieves the instance of the material with the given UUID from the CAD model.
//  */
// export function findCadMaterialInstanceByUuid (cadModel: CadModel, cadMaterialUuid: Uuid)
// {
//   if (!cadMaterialUuid)
//   {
//     throw new Error("Cannot find CAD material instance by UUID - no UUID given.");
//   }
//
//   //
//
//   // TODO maybe don't collect every time we call this, but rather use dictionaries stored somewhere in the model already?
//   // const cadMaterialInstance = [
//   //   ...Object.values (_getCadStandardLayerMaterialsInCadModel (cadModel)),
//   //   ...Object.values (_getCadWireframeLayerMaterialsInCadModel (cadModel)),
//   // ].find ((cadMaterial: CadMaterials) =>
//   // {
//   //   return (cadMaterial.uuid === cadMaterialUuid);
//   // });
//
//   // TODO [mat_refactor] runtime data must be up to date, ensure it somehow (at least drop a note somewhere..)
//   const cadMaterialInstance = [
//     ...Object.values (cadModel.userData.runtimeData.layerCadStandardMaterials),
//     ...Object.values (cadModel.userData.runtimeData.layerCadWireframeMaterials),
//   ].find ((cadMaterial: CadMaterials) =>
//   {
//     return (cadMaterial.uuid === cadMaterialUuid);
//   });
//
//   if (!cadMaterialInstance)
//   {
//     console.error(`Cannot find CAD material instance with uuid '${cadMaterialUuid}'.`);
//   }
//
//   return cadMaterialInstance;
// }

/**
 * Retrieves the instance of the mesh with the given UUID from the CAD model.
 */
export function findCadMeshInstanceByUuid (cadModel: CadModel, cadMeshUuid: Uuid)
{
  if (!cadMeshUuid)
  {
    throw new Error("Cannot find CAD mesh instance by UUID - no UUID given.");
  }

  // TODO add option to search only in standard, or only in wireframe meshes to speed up?

  // TODO [mat_refactor] runtime data must be up to date, ensure it somehow (at least drop a note somewhere..)
  const cadMeshInstance = [
    ...Object.values (cadModel.userData.runtimeData.allCadStandardMeshes),
    ...Object.values (cadModel.userData.runtimeData.allCadWireframeMeshes),
  ].find ((cadMesh: CadMeshes) =>
  {
    return (cadMesh.uuid === cadMeshUuid);
  });

  if (!cadMeshInstance)
  {
    console.error(`Cannot find CAD mesh instance with uuid '${cadMeshUuid}'.`);
  }

  return cadMeshInstance;
}

////////////////////////////////////////////////////////////////////////////////
// SERIALIZATION (CAD CONVERTER ONLY)
////////////////////////////////////////////////////////////////////////////////

/**
 * Serializes (already converted) CAD model into a string.
 *
 * @param cadModel    converted (!!!) CAD model, i.e. after it was processed by CAD converter
 */
export function serializeConvertedCadModel (cadModel: CadModel)
{
  ///////////////////////////////////////////
  // SAFETY CHECKS
  ///////////////////////////////////////////

  if (!cadModel)
  {
    throw new Error("Cannot serialize CAD model - none was given.");
  }

  ///////////////////////////////////////////
  // PREPARATION
  ///////////////////////////////////////////

  // runtime data wouldn't serialize well, so temporarily remove it
  const cadModelRuntimeDataBackup = cadModel.userData.runtimeData;
  delete cadModel.userData.runtimeData;

  ///////////////////////////////////////////
  // SERIALIZATION
  ///////////////////////////////////////////

  let serializedCadModel: SCadModel;
  try
  {
    serializedCadModel = cadModel.toJSON();
  }
  catch (err)
  {
    throw new Error (err);
  }

  console.log("serializedCadModel: ", serializedCadModel);

  let serializedCadModelAsString: SCadModelAsString;
  try
  {
    serializedCadModelAsString = JSON.stringify (serializedCadModel);
    //serializedCadModelAsString = JSON.stringify (serializedCadModel, null, 2);
  }
  catch (err)
  {
    throw new Error (err);
  }

  ///////////////////////////////////////////

  // restore runtime data
  cadModel.userData.runtimeData = cadModelRuntimeDataBackup;

  return serializedCadModelAsString;
}

////////////////////////////////////////////////////////////////////////////////
// DOWNLOAD AND DESERIALIZATION (CAD VIEWER ONLY)
////////////////////////////////////////////////////////////////////////////////

/**
 * Downloads CAD model file and deserializes it into ready-to-use three.js
 * object. The object also has all necessary custom data for our CAD viewer
 * module (e.g. we make sure to add support for flat-shading to
 * all MeshLambertMaterials etc.).
 */
export async function downloadAndDeserializeCadModel (
  {
    cadModelUrl,
  }
)
{
  ////////////////////////////////////////////////
  // DOWNLOAD CAD MODEL JSON AS STRING
  ////////////////////////////////////////////////

  let serializedCadModelAsString: SCadModelAsString;

  try
  {
    serializedCadModelAsString = await _downloadCadModelFile (
      {
        cadModelUrl,
      });
  }
  catch (err)
  {
    throw new Error (err);
  }

  ////////////////////////////////////////////////
  // PARSE TO JSON
  ////////////////////////////////////////////////

  let serializedCadModel: SCadModel;
  try
  {
    serializedCadModel = JSON.parse (serializedCadModelAsString);
  }
  catch (err)
  {
    throw new Error (err);
  }

  ////////////////////////////////////////////////
  // DESERIALIZE INTO THREE.JS OBJECT
  ////////////////////////////////////////////////

  let cadModel: CadModel;

  try
  {
    cadModel = await new Promise<CadModel> ((resolve, reject) =>
    {
      const objectLoader = new ObjectLoader();

      objectLoader.parse (serializedCadModel, (cadModel: CadModel) =>
      {
        resolve (cadModel);
      })
    });
  }
  catch (err)
  {
    throw new Error (err);
  }

  ////////////////////////////////////////////////
  // POST-INITIALIZATION
  ////////////////////////////////////////////////

  initCadModelRuntimeDataAfterDeserialization (cadModel);

  ////////////////////////////////////////////////

  return cadModel;
}

/**
 * Downloads file with the CAD model (as string) from the server.
 */
async function _downloadCadModelFile (
  {
    cadModelUrl,

    onStartCallback,
    onProgressCallback,
  }:
    {
      cadModelUrl: string,

      onStartCallback?: Function,
      onProgressCallback?: Function,
    })
{
  try
  {
    const serializedCadModelAsString = await new Promise<SCadModelAsString> ((resolve, reject) =>
    {
      if (onStartCallback)
      {
        onStartCallback();
      }

      const cadJsonLoader = new FileLoader();

      cadJsonLoader.load (
        cadModelUrl,
        (serializedCadModelAsString: SCadModelAsString) =>
        {
          resolve (serializedCadModelAsString);
        },

        (xhr) =>
        {
          if (onProgressCallback)
          {
            onProgressCallback ({
              loaded: xhr.loaded,
              total: xhr.total,
            });
          }
        },

        (error) =>
        {
          reject (error);
        }
      );
    });

    return serializedCadModelAsString;
  }
  catch (err)
  {
    throw new Error(err);
  }
}

////////////////////////////////////////////////////////////////////////////////
// WIREFRAME MESHES CREATION
////////////////////////////////////////////////////////////////////////////////

// TODO rename, remove the InCadModel from name and maybe move to another file?
/**
 * Creates wireframe representation of given meshes and saves them into
 * runtime data structure of CAD model.
 *
 * @see _createWireframeForMeshInCadModel
 */
export function createWireframesForMeshesInCadModel (
  {
    allCadStandardMeshes,
    cadStandardMaterialsWireframeSiblingsMap,
    wireframeThresholdAngle,
  }:
    {
      allCadStandardMeshes: CadStandardMesh[],
      cadStandardMaterialsWireframeSiblingsMap: Map<CadStandardMaterial,CadWireframeMaterial>,
      wireframeThresholdAngle: number,
    })
{
  // const allCadStandardMeshes = cadModel.userData.runtimeData.allCadStandardMeshes;
  //
  // // safety check
  // if (!allCadStandardMeshes || (allCadStandardMeshes.length === 0))
  // {
  //   convlog.error (`Cannot create wireframes for CAD meshes - array with all CAD standard meshes either doesn't exist or it's empty.`);
  //
  //   // technically, it's not a fatal error, so don't throw Error..
  //   return;
  // }

  allCadStandardMeshes.map (cadMesh =>
  {
    const cadWireframeMaterial = cadStandardMaterialsWireframeSiblingsMap.get (cadMesh.material);

    // FIXME make better error message
    if (!cadWireframeMaterial)
    {
      throw new Error(`Sibling wireframe material couldn't have been retrieved.`);
    }

    return _createWireframeForMeshInCadModel ({
      cadMesh: cadMesh,
      cadWireframeMaterial: cadWireframeMaterial,
      wireframeThresholdAngle: wireframeThresholdAngle,
    });
  });
}

// (old)
// /**
//  * Creates wireframe representation of given meshes and saves them into
//  * runtime data structure of CAD model.
//  *
//  * @see _createWireframeForMeshInCadModel
//  */
// export function createWireframesForMeshesInCadModel (
//   {
//     cadModel,
//     wireframeThresholdAngle,
//   }:
//     {
//       cadModel: CadModel,
//       wireframeThresholdAngle: number,
//     })
// {
//   const allCadStandardMeshes = cadModel.userData.runtimeData.allCadStandardMeshes;
//
//   // safety check
//   if (!allCadStandardMeshes || (allCadStandardMeshes.length === 0))
//   {
//     convlog.error (`Cannot create wireframes for CAD meshes - array with all CAD standard meshes either doesn't exist or it's empty.`);
//
//     // technically, it's not a fatal error, so don't throw Error..
//     return;
//   }
//
//   cadModel.userData.runtimeData.allCadWireframeMeshes = allCadStandardMeshes.map (cadMesh =>
//   {
//     return _createWireframeForMeshInCadModel ({
//       cadMesh: cadMesh,
//       cadModel: cadModel,
//       wireframeThresholdAngle: wireframeThresholdAngle,
//     });
//   });
// }

/**
 * Creates wireframe representation of the given mesh.
 *
 * Pay attention to the .wireframeThresholdAngle property - generally, setting
 * it to small value (such as 1 degree) will ensure that wireframe mesh will
 * always be generated entirely; however, curved surfaces (sphere-like, e.g.
 * some kind of railings, containers, ...) would then contain unnecessary
 * number of lines, and it would look bad (unnatural). Curved surfaces are
 * best represented with higher values of threshold angle (like 50-60 degrees),
 * but on the other hand, setting threshold angle too high may cause some
 * surfaces not to have wireframes be generated entirely. Choose a compromise
 * value.
 *
 * @returns   created wireframe mesh
 */
function _createWireframeForMeshInCadModel (
  {
    cadMesh,
    cadWireframeMaterial,
    wireframeThresholdAngle,
  }:
    {
      cadMesh: CadStandardMesh,
      cadWireframeMaterial: CadWireframeMaterial,
      wireframeThresholdAngle: number,
    })
{
  ///////////////////////////////////////
  // CREATE WIREFRAME
  ///////////////////////////////////////

  const wireframeForCadMesh = createNonMergedCadWireframeMesh ({
    cadWireframeMaterial,
    siblingCadStandardMesh: cadMesh,
    wireframeThresholdAngle,
  });

  ///////////////////////////////////////
  // ATTACH TO SCENE GRAPH
  ///////////////////////////////////////

  // For now, we attach the wireframe mesh as a children of the mesh which
  // is represented by the wireframe. Alternatively, we could attach the
  // wireframe as a child of the standard mesh's parent (i.e. the wireframe
  // mesh would become a sibling of the standard mesh), but I think this is
  // cleaner.

  cadMesh.add (wireframeForCadMesh);

  return wireframeForCadMesh;
}

////////////////////////////////////////////////////////////////////////////////

export function findOriginalOrMergedMesh (cadModel: CadModel, cadMeshInfo: CadMeshInfo, raycastInfo: Intersection): CadMeshWrapper
{
  let foundMesh: CadStandardMesh = null;

  if (cadModel.userData.meshesMerged)
  {
    cadModel.traverse ((cadMesh: CadStandardMesh) =>
    {
      // we have alrady found the mesh, but .traverse has no way of early exit, so do it like this
      if (foundMesh)
      {
        return;
      }

      // TODO we should also include only cad merged meshes in traversal, but
      // since we match by uuid, in practice, it's not necessary

      if (cadMesh.uuid === cadMeshInfo.uuidOfMergedMesh)
      {
        foundMesh = cadMesh;
      }
    });

    console.log ("findOriginalMesh for merged: ", foundMesh, " | cadMeshInfo used for search: ", cadMeshInfo);

    if (!foundMesh)
    {
      return null;
    }

    return new CadMeshWrapper ({
      cadMeshRaycastInfo     : raycastInfo,
      cadMeshInfo            : cadModel.userData.cadMeshesInfoMap[cadMeshInfo.uuid],
      originalOrMergedCadMesh: foundMesh,
    });
  }
  else
  {
    // original mesh is still in the scene graph, find it

    // FIXME rewrite, this is hacky. We should not need to use traverse, we should prepare .cadModel such that they contain only meshes in flat fashion...
    //    or maybe better, pass array of meshes (remember that if we pass original cad models node, there may be nested group hierarchies)

    //let foundMesh = null;

    cadModel.traverse ((cadMesh: CadStandardMesh) =>
    {
      // we have alrady found the mesh, but .traverse has no way of early exit, so do it like this
      if (foundMesh)
      {
        return;
      }

      // TODO we should also inlude only cad standard meshes in traversal, but
      // since we match by uuid, in practice, it's not necessary

      if (cadMesh.uuid === cadMeshInfo.uuid)
      {
        foundMesh = cadMesh;
      }
    });

    if (!foundMesh)
    {
      return null;
    }

    return new CadMeshWrapper ({
      cadMeshRaycastInfo     : raycastInfo,
      cadMeshInfo            : cadModel.userData.cadMeshesInfoMap[cadMeshInfo.uuid],
      originalOrMergedCadMesh: foundMesh,
    });
  }


  /*
  normal mesh: just return mesh
  merged mesh:
  - original mesh uuid
  - merged mesh

   */


}
