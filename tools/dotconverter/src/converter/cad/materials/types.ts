import {
  CadStandardMaterial
} from "./CadStandardMaterial";
import {Color, DoubleSide, Material} from "three";
import {CadWireframeMaterial} from "./CadWireframeMaterial";
import {Uuid} from "../../../../../../app/src/types/types";

////////////////////////////////////////////////////////////////////////////////
// GENERIC CAD MATERIAL - TYPE
////////////////////////////////////////////////////////////////////////////////

// (important to use the "interface" keyword in this case)
/**
 * Common interface of both of our CAD materials. You can think of this as
 * a "parent class" of theirs.
 *
 * @see CadStandardMaterial
 * @see CadWireframeMaterial
 */
export interface CadMaterial extends Material
{
  userData:
    {
      cadMaterialEnumType: CadMaterialEnumTypes,

      /**
       * UUID of the so-called sibling material. If the material instance
       * is CadStandardMaterial type, then sibling material is the instance of
       * CadWireframeMaterial type which has same color and properties as the
       * CadStandardMaterial type instance (and vice-versa).
       *
       * The null value is allowed because in the factory method for our
       * custom CadStandardMaterial, we don't have yet access to the sibling
       * CadWireframeMaterial instance - it doesn't exist yet (it will be
       * created immediately after based on the CadStandardMaterial). So null
       * is used to signalize that the UUID will be assigned later (in this case,
       * i.e. in CadStandardMaterial, it will be assigned by factory method of
       * CadWireframeMaterial). Could have made the property optional instead,
       * but I think this is cleaner.
       *
       * @see CadStandardMaterial
       * @see CadWireframeMaterial
       * @see createCadStandardMaterial
       * @see createCadWireframeMaterial
       */
      siblingMaterialUuid: Uuid | null,

      // (currently off, since currently each material corresponds to some CAD
      // layer)
      // /**
      //  * TRUE if the material corresponds to some CAD layer. Currently, this
      //  * is always the case.
      //  */
      // isLayerMaterial?: boolean,
    },
}

/**
 * Types of our custom CAD materials. Since we use instances of three.js
 * material classes for CAD materials, we cannot use instanceof operator to find
 * the type of material at runtime. Instead, all CAD materials have special
 * property that is equal to one of these types that identify the specific
 * CAD material type.
 *
 * @see CadStandardMaterial
 * @see CadWireframeMaterial
 */
export enum CadMaterialEnumTypes
{
  CadStandardMaterial = "CadStandardMaterial",
  CadWireframeMaterial = "CadWireframeMaterial",
}

////////////////////////////////////////////////////////////////////////////////
// ALL POSSIBLE CAD MATERIALS
////////////////////////////////////////////////////////////////////////////////

export type CadMaterials = CadStandardMaterial | CadWireframeMaterial;

////////////////////////////////////////////////////////////////////////////////
// CONSTANTS
////////////////////////////////////////////////////////////////////////////////

/**
 * Three.js material rendering style. We use double sided, since CAD meshes
 * may be viewed from both sides.
 */
export const CAD_MATERIALS_RENDERING_SIDE = DoubleSide;

/**
 * We need to modify color used for wireframe a little bit, otherwise
 * during rendering of both standard meshes (using flat shading) and
 * wireframe meshes, wireframe meshes would not be distinguishable from flat
 * shaded meshes.
 *
 * The color used for wireframe is obtained by changing lightness component
 * of layer color (in HSL color model), and this value says how much the
 * lightness will change. Only a little change is necessary.
 */
export const CAD_WIREFRAME_MATERIAL_LIGHTNESS_MODIFICATION = -0.05;

/**
 * Color of the special Unknown Layer which is assigned to meshes for which
 * we're unable to find their corresponding layer.
 */
export const UKNOWN_LAYER_COLOR_AS_HEX = new Color().setRGB(0.7, 0.7, 0.7).getHex(); // light gray
