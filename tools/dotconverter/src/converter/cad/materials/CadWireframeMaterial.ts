import {
  CAD_MATERIALS_RENDERING_SIDE,
  CAD_WIREFRAME_MATERIAL_LIGHTNESS_MODIFICATION,
  CadMaterial,
  CadMaterialEnumTypes,
} from "./types";
import {CadStandardMaterial} from "./CadStandardMaterial";
import {Color, LineBasicMaterial, LineBasicMaterialParameters} from "three";
import {convlog} from "../../../other/logging/converterLogging";
import {Uuid} from "../../../../../../app/src/types/types";
import {ColorHex} from "../layers/CadLayer";

////////////////////////////////////////////////////////////////////////////////
// CAD WIREFRAME MATERIAL - TYPES
////////////////////////////////////////////////////////////////////////////////

const CadWireframeMaterialThreeJs = LineBasicMaterial;

type CadWireframeMaterialThreeJsType = LineBasicMaterial & CadMaterial;

type CadWireframeMaterialThreeJsParametersType = LineBasicMaterialParameters;

/**
 * Material used for displaying lines (wireframes) in a CAD model. It contains
 * far less custom properties that its "sibling" CAD standard material. That's
 * because material color resolving process assigns CAD standard
 * materials to meshes; CAD wireframe materials are created after this process,
 * based on the assigned CAD standard materials. The CAD standard material is
 * the "main", more "important" material. If we ever need an information from
 * it, we can use the .siblingMaterialUuid property to retrieve the sibling
 * CAD standard material instance and retrieve the desired property value
 * from it.
 *
 * Can be constructed via .createCadWireframeMaterial() factory method.
 *
 * @see createCadWireframeMaterial
 */
export interface CadWireframeMaterial extends CadWireframeMaterialThreeJsType
  {
    userData: CadMaterial["userData"] &
      {
        cadMaterialEnumType: CadMaterialEnumTypes.CadWireframeMaterial,

        /**
         * The name of the CAD layer, for example "A-FLOR".
         */
        layerName: string,

        /**
         * Contains UUIDs of all meshes that use this material.
         */
        meshesUsingMaterialUuids: Uuid[],

        /**
         * Watch out, the color of wireframe material differs from the color of
         * sibling CAD standard material a little bit - for further details,
         * see .createCadWireframeMaterial() factory method.
         *
         * @see createCadWireframeMaterial
         */
        colorOriginal: ColorHex,
      }
  }

////////////////////////////////////////////////////////////////////////////////
// CAD WIREFRAME MATERIAL - IMPLEMENTATION
////////////////////////////////////////////////////////////////////////////////

/***
 * Should be called only from _createLayerMaterial() during the conversion
 * process.
 *
 * @see CadMaterialResolver#createCadMaterialsForLayer
 */
export function createCadWireframeMaterial (
  {
    siblingCadStandardMaterial,
  }:
    {
      /**
       * CAD standard material which we'll use as a basis for creating this
       * wireframe material. Well, in fact, we mainly need its color and nothing
       * much more.
       */
      siblingCadStandardMaterial: CadStandardMaterial,
    })
{
  ////////////////////////////////////////////////
  // SAFETY CHECK
  ////////////////////////////////////////////////

  if (!siblingCadStandardMaterial)
  {
    throw new Error("Cannot create CAD wireframe material - sibling CAD standard material not passed.");
  }

  ////////////////////////////////////////////////
  // WIREFRAME COLOR TUNING
  ////////////////////////////////////////////////

  // When flat shading and wireframe is both on, wireframe lines aren't
  // distinguishable from meshes because they have same color. We shall
  // darken/lighten line colors so they became visible.
  const colorForWireframeNormalized = new Color (siblingCadStandardMaterial.color)
    .offsetHSL(0,0, CAD_WIREFRAME_MATERIAL_LIGHTNESS_MODIFICATION)
    .getHex();

  ////////////////////////////////////////////////
  // THREE.JS MATERIAL INSTANTIATION
  ////////////////////////////////////////////////

  const materialParametersThreeJs: CadWireframeMaterialThreeJsParametersType =
    {
      color: colorForWireframeNormalized,
      side: CAD_MATERIALS_RENDERING_SIDE,

      // note: no potential opacity or transparency for wireframe material
      // (unlike is the case with CadStandardMaterial)
    };

  const material = new CadWireframeMaterialThreeJs (materialParametersThreeJs);

  ////////////////////////////////////////////////
  // DECORATING WITH OUR CUSTOM PROPERTIES
  ////////////////////////////////////////////////

  (material as CadWireframeMaterial).userData =
    {
      cadMaterialEnumType: CadMaterialEnumTypes.CadWireframeMaterial,

      siblingMaterialUuid: siblingCadStandardMaterial.uuid,

      layerName: siblingCadStandardMaterial.userData.layerName,

      meshesUsingMaterialUuids: [],

      colorOriginal: colorForWireframeNormalized,
    };

  // This wireframe material is a sibling material of the passed
  // standard material, so write such the info also inside that material.
  if (!siblingCadStandardMaterial.userData.siblingMaterialUuid)
  {
    siblingCadStandardMaterial.userData.siblingMaterialUuid = material.uuid;
  }
  else
  {
    convlog.error ("Sibling CAD standard material has already some sibling material assigned. This is weird.");
  }

  ////////////////////////////////////////////////

  material.needsUpdate = true;

  return material as CadWireframeMaterial;
}

/**
 * Checks if the given cad material instance is of CAD wireframe material type.
 * You can think of this function as an instanceof operator.
 */
export function isCadWireframeMaterial (potentialCadWireframeMaterial: any)
{
  return (potentialCadWireframeMaterial && potentialCadWireframeMaterial.userData && (potentialCadWireframeMaterial.userData.cadMaterialEnumType === CadMaterialEnumTypes.CadWireframeMaterial));
}
