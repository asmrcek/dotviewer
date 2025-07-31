import {
  getOpacityForCadLayer,
  isCadLayerSemiTransparent
} from "../materials/cadMaterialUtils";
import {DxfLayerNames} from "../lib/dxf-parser/types";
import {CadMaterialEnumTypes} from "../materials/types";
import {CadStandardMaterial} from "../materials/CadStandardMaterial";
import {Uuid} from "../../../../../../app/src/types/types";
import {CadModel, getMaterialByUuid} from "../cad_model/CadModel";

////////////////////////////////////////////////////////////////////////////////
// CAD LAYER - TYPES
////////////////////////////////////////////////////////////////////////////////

// TODO move to types.ts

/**
 * RGB color as array. Each chanell is defined as number between 0 and 255,
 * inclusive.
 */
export type ColorRgb = [number, number, number];

/**
 * RGB color defined as a hexadecimal number.
 */
export type ColorHex = number;

// we will create CadLayer objects and attach them probably to the root scene node (to .userData)
export type CadLayer =
  {
    isCadLayer: true,

    /**
     * Name of the layer, e.g. "A-WALL".
     */
    cadLayerName: string,

    /**
     * Whether the layer is visible or not.
     */
    visible: boolean,

    /**
     * Color of the layer (as RGB).
     * Will be used for initialization of the main layer material.
     */
    cadLayerColor: ColorRgb,

    /**
     * Flag whether the layer is transparent or not.
     * Will be used for initialization of the main layer material.
     */
    transparent: boolean,

    /**
     * Opacity of the layer (1.0 for non-transparent).
     * Will be used for initialization of the main layer material.
     */
    opacity: number,

    /**
     * ID of the main layer material. The main layer material is the material
     * which is used for rendering of objects that belong to this layer and
     * which do not have its own color.
     *
     * Note: Remember that a CAD layer does not equal a CAD material! As was
     * mentioned, objects may specify their own color, in which case they are
     * not colored by the color of their layer.
     *
     */
    mainCadLayerMaterialId: Uuid,

    /**
     * IDs of all materials that are used for rendering of objects that belong
     * to this layer. It always contains the ID of the main cad layer material
     * (the one which is used for rendering of objects that don't have its own
     * color, i.e. Revit would report that they're styled "ByLayer"), and then
     * it contains IDs of materials that are used for rendering of objects that
     * belong to the layer, but which have their own color (i.e. Revit would
     * report that they're styled "ByObject").
     *
     * When we change visibility of the layer, we need to show/hide all materials
     * from this array.
     *
     * Example:
     * We have a layer named "CV". Its RGB color is [255,0,0] (i.e. red).
     *
     * When the layer is created, a main layer material colored in red will be
     * created. Its ID will be stored in .mainCadLayerMaterialId, and also
     * appended to (so-far) empty array .cadLayerMaterialIds.
     *
     * Later, during the CAD parsing, we find out that some objects from the
     * CV layer have its own color defined; let's say that some of these objects
     * are colored in green (i.e. [0,255,0]) and some in blue (i.e. [0,0,255]).
     * Thus, a 2 more materials will be created - "green" material, and
     * "blue" material. IDs of these will be appended to the .cadLayerMaterialIds.
     *
     * In the end, .cadLayerMaterialIds will contain ID of the red
     * material (the main one), ID of the green material and ID of the blue
     * material.
     *
     * Note:
     * You may think that if we, for example, have an object 1 in layer CV
     * that specifies its own color as red, and object 2 in layer EQ that
     * specifies its own color also as red, that it's sufficient just to create
     * one red material and assign it to both objects.
     * But we cannot do that! That would break our application
     * in case we do mesh merging optimization (which we always do). Both
     * object 1 (from CV layer) and object 2 (from EQ layer) would be merged
     * together (merging is done by materials, i.e. meshes with same materials
     * are merged together), which will mean that we no longer can control
     * objects individually, and that's a problem if we want to e.g. hide objects
     * only from CV layer. It just wouldn't be possible - the merged object
     * contains also object 2 (from EQ) layer, so by hiding it, we would not only
     * correctly hide the object 1 (from CV), but incorrectly also object 2 (from EQ).
     */
    cadLayerMaterialIds: Uuid[],
  };

////////////////////////////////////////////////////////////////////////////////
// CAD LAYER - IMPLEMENTATION
////////////////////////////////////////////////////////////////////////////////

export function createCadLayer (
  {
    cadLayerName,
    cadLayerColor,
    mainCadLayerMaterial,
  }:
    {
      cadLayerName: string,
      cadLayerColor: ColorRgb,
      mainCadLayerMaterial: CadStandardMaterial,
    })
{
  const cadLayer: CadLayer =
    {
      isCadLayer: true,

      // for now, make all layers initially always visible
      visible: true,

      cadLayerName: cadLayerName,
      cadLayerColor: cadLayerColor,

      // FIXME remove the need for casting to DxfLayerNames
      transparent: isCadLayerSemiTransparent (cadLayerName as DxfLayerNames),
      opacity: getOpacityForCadLayer (cadLayerName as DxfLayerNames),

      cadLayerMaterialIds: [mainCadLayerMaterial.uuid],
      mainCadLayerMaterialId: mainCadLayerMaterial.uuid,
    };

  return cadLayer;
}

export function addMaterialToCadLayer (cadLayer: CadLayer, cadMaterial: CadStandardMaterial)
{
  // add only if not already present in the list
  if (!cadLayer.cadLayerMaterialIds.includes(cadMaterial.uuid))
  {
    cadLayer.cadLayerMaterialIds.push (cadMaterial.uuid);
  }

  console.log(`Adding material '${cadMaterial.uuid}' to cad layer '${cadLayer.cadLayerName}'`, cadMaterial);
}

/**
 * Checks if the given object is a CadLayer object.
 * You can think of this function as an instanceof operator.
 */
export function isCadLayer (potentialCadLayer: any)
{
  return Boolean (potentialCadLayer && potentialCadLayer.isCadLayer);
}

//////////////////////


export function getCadStandardMaterialsOfCadLayer (cadModel: CadModel, cadLayer: CadLayer)
{
  if (cadModel && cadModel.userData && cadModel.userData.runtimeData && cadModel.userData.runtimeData.cadStandardMaterialsUuidToInstanceMap)
  {
    throw new Error("Cannot retrieve material instances of CAD layer - runtime data in CAD model not available.");
  }

  const cadStandardMaterialsInstances = cadLayer.cadLayerMaterialIds.map (materialUuid =>
  {
    return cadModel.userData.runtimeData.cadStandardMaterialsUuidToInstanceMap[materialUuid];
  });

  return cadStandardMaterialsInstances;
}

export function getAllMeshUuidsOfCadLayer (cadModel: CadModel, cadLayer: CadLayer)
{
  const cadStandardMaterialsInstances = getCadStandardMaterialsOfCadLayer (cadModel, cadLayer);

  const meshUuids: string[] = [];

  cadStandardMaterialsInstances.forEach ((cadStandardMaterial: CadStandardMaterial) =>
  {
    meshUuids.push (...cadStandardMaterial.userData.meshesUsingMaterialUuids);
  });

  return meshUuids;
}

export function getCadStandardMeshesOfCadLayer (cadModel: CadModel, cadLayer: CadLayer)
{
  const meshUuids = getAllMeshUuidsOfCadLayer (cadModel, cadLayer);

  // TODO
  //cadModel.userData.runtimeData.
}
