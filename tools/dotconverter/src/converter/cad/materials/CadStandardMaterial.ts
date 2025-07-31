import {
  makeMeshLambertMaterialToRenderCadLike,
  forceMaterialUpdate,
  getOpacityForCadLayer, getRgbFromHexColor,
  isCadLayerSemiTransparent
} from "./cadMaterialUtils";
import {
  CAD_MATERIALS_RENDERING_SIDE,
  CadMaterial,
  CadMaterialEnumTypes
} from "./types";
import {
  Color,
  MeshBasicMaterial,
  MeshLambertMaterial
} from "three";
import {CadMaterialResolver} from "../converter/CadMaterialResolver";
import {Uuid} from "../../../../../../app/src/types/types";
import {
  MeshLambertMaterialParameters
} from "three/three-core";

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MATERIAL - TYPES
////////////////////////////////////////////////////////////////////////////////

// It may be a little bit confusing that here are so much variables and types
// with the "same" materials. Maybe it could have been done in a cleaner way,
// dunno, anyway, with the current setup, if you decide to for example change
// three.js material, you will need to just change the appropriate one
// const variable and two type variables (which are always "grouped" in
// a single place).

// If you ever decide to change the type of material from
// MeshLambertMaterial (to e.g. MeshPhongMaterial), be sure to also check
// stuff revolving around flat shading, i.e. setCadStandardMaterialFlatShading()
// and others - they would probably need to be modified

/**
 * Underlying three.js material constructor that is used for instantiating (shaded)
 * materials in our app. We need this declaration so we can instantiate
 * the materials as the underlying type.
 *
 * @see CadStandardMaterialThreeJsType
 */
const CadStandardMaterialThreeJs = MeshLambertMaterial;

/**
 * Underlying three.js material type that is used for (shaded) materials
 * in our app. We need this declaration so we can later create type for our
 * custom CAD standard material.
 *
 * Notice the intersection with CadMaterial. That's important for signalizing
 * that we want to "inherit" stuff declared in CadMaterial.
 */
type CadStandardMaterialThreeJsType = MeshLambertMaterial & CadMaterial;

/**
 * Just an alias for options (parameters) object that is passed into
 * CadStandardMaterialThreeJs constructor function.
 */
type CadStandardMaterialThreeJsParametersType = MeshLambertMaterialParameters;

////////////////////////////////////////////////////////
// CAD STANDARD MATERIAL - IMPLEMENATION
////////////////////////////////////////////////////////

// (important to use "interface" keyword here)
/**
 * Material used for displaying objects in a CAD model.
 *
 * Can (should) be constructed via .createCadStandardMaterial() factory method.
 *
 * @see createCadStandardMaterial
 */
export interface CadStandardMaterial extends CadStandardMaterialThreeJsType
  {
    // IMPORTANT: Put only serializable properties to .userData!!!

    // Note: it's vital to include CadMaterial["userData"] in the type
    // definition, otherwise it wouldn't "inherit" properties
    // from CadMaterial.userData.
    userData: CadMaterial["userData"] &
      {
        cadMaterialEnumType: CadMaterialEnumTypes.CadStandardMaterial,

        /**
         * The name of the CAD layer, for example "A-FLOR".
         */
        layerName: string,

        /**
         * Contains UUIDs of all meshes that use this material.
         */
        meshesUsingMaterialUuids: Uuid[],

        /**
         * Whether the material should be rendered as flat shaded. Applicable
         * and present only for materials that are of MeshLambertMaterial
         * instance.
         */
        flatShadingRendering?: boolean,

        /**
         * TRUE if the material had flat shading support added,
         * i.e. addFlatShadingSupportToMeshLambertMaterial() was called on the
         * material. Used as a development check.
         *
         * Applicable and present only for materials that are of
         * MeshLambertMaterial instance.
         *
         * @sse addFlatShadingSupportToMeshLambertMaterial
         */
        __flatShadingRenderingSupportAdded?: boolean,
      }
  }

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MATERIAL - IMPLEMENTATION
////////////////////////////////////////////////////////////////////////////////

/***
 * Should be called only from _createLayerMaterial() during the conversion
 * process.
 *
 * @see CadMaterialResolver#createCadMaterialsForLayer
 */
export function createCadStandardMaterial (
  {
    color,
    layerName,
  }:
    {
      color: Color,

      /**
       * The material ALWAYS "belongs" to some CAD layer. Note that we may have
       * two (three, four, ...) materials with the same color, but of different
       * CAD layers.
       *
       * For example, consider a material with red color. One such
       * red material may belong to layer A-WALL, and another to layer A-DOOR.
       * Even if the color of both materials is the same, we cannot have only
       * one material; In other words, if we have objects in some layer (A-WALL)
       * that are red, and another objects in another layer (A-DOOR) that are
       * also red, they cannot use the same material! Each color must have its
       * "own" material in the layer it belongs to. This is so because of the
       * mesh merging optimization - merging is done "by material" (meshes with
       * the same materials are merged together), and we cannot have meshes
       * that come from different layers meshed together (we wouldn't then be
       * able to show/hide appropriate objects of a layer since there may would
       * be "alien" meshes from another layers).
       */
      layerName: string,
    })
{
  ////////////////////////////////////////////////
  // THREE.JS MATERIAL INSTANTIATION
  ////////////////////////////////////////////////

  const isTransparent = isCadLayerSemiTransparent (layerName);

  let materialParametersThreeJs:
    CadStandardMaterialThreeJsParametersType =
    {
      color: color,
      // important to also set emissive color (AKA ambient color in CAD terms) so
      // we get CAD-like rendering
      emissive: color,
      side : CAD_MATERIALS_RENDERING_SIDE,

      // improves visuals by removing the appearance of "banding"
      dithering: true,

      opacity    : getOpacityForCadLayer (layerName),
      transparent: isTransparent,

      // Trying to solve z-fighting between triangles drawn using this material
      // and lines (of CadWireframeMaterial material) that cause lines to be "dashed"
      polygonOffset      : true,
      // (positive value pushes polygon further away)
      polygonOffsetFactor: 1,
      polygonOffsetUnits : 1,
    };

  const material = new CadStandardMaterialThreeJs (materialParametersThreeJs);

  ////////////////////////////////////////////////
  // NOTE: ADDITION OF TEXTURE
  ////////////////////////////////////////////////

  // Note:
  // (this is how we can attach a texture to the material, not used currently, but may be useful..)
  // (_materialTexture should be obtained by importing appropriate image and loading it using three.js' TextureLoader)
  // material.map = _materialTexture;
  // material.map.wrapS = 1002;
  // material.map.wrapT = 1002;
  // material.map.needsUpdate = true;
  // material.needsUpdate = true;

  ////////////////////////////////////////////////
  // DECORATING WITH OUR CUSTOM PROPERTIES
  ////////////////////////////////////////////////

  (material as CadStandardMaterial).userData =
    {
      cadMaterialEnumType: CadMaterialEnumTypes.CadStandardMaterial,

      layerName: layerName,

      // (will be assigned later, in .createCadWireframeMaterial())
      siblingMaterialUuid: null,

      meshesUsingMaterialUuids: [],

      // Only for MeshLambertMaterials! We also set false as the initial value,
      // since we have experienced problems setting it to true initially.
      // Luckily, changing rendering mode runtime works as expected, so it's
      // not a problem.
      flatShadingRendering: (material instanceof MeshLambertMaterial) ?
        false :
        undefined,
    };

  // FIXME maybe delete from here and just leave it in initCadModelRuntimeDataAfterDeserialization()?
  //material.defines = {};

  // add flat shading support to the material if it's Lambert material
  // (lambert material doesn't support flat shading natively)
  // if (material instanceof MeshLambertMaterial)
  // {
  //   // FIXME call the general patching function instead (render-as-cad-like func)
  //   addFlatShadingSupportToMeshLambertMaterial (material);
  // }

  ////////////////////////////////////////////////

  const rgbValues = getRgbFromHexColor (material.color.getHex());

  // name will be something like "CV__230_129_61"
  material.name = `${layerName}__${rgbValues.r}_${rgbValues.g}_${rgbValues.b}`;

  ////////////////////////////////////////////////

  material.needsUpdate = true;

  return material as CadStandardMaterial;
}

// TODO continue with refactoring. I think we're finishing finally! Also test if it still works.
// TODO Shading looks off. Multiplication by *0.3 in shader isn't same as setting .emissiveIntensity to 0.3, why? Try to find out.
// TODO: panning in ortho mode (dotviewer) is "slow"
/**
 * Turns on/off flat shading of the passed CAD standard material.
 *
 * This function should be only called during runtime (not during conversion!).
 */
export function setCadStandardMaterialFlatShading (cadMaterial: CadStandardMaterial, flatShadingRendering: boolean)
{
  if (!isCadStandardMaterial (cadMaterial))
  {
    console.error("Cannot set flat shading rendering on material because it's not of CadStandardMaterial type.");

    return;
  }

  if (cadMaterial as any instanceof MeshBasicMaterial)
  {
    // nothing, mesh basic material has always flat shading on (that's how it
    // works)
  }
  else if (cadMaterial as any instanceof MeshLambertMaterial)
  {
    // dev safety check
    if (!cadMaterial.userData.__flatShadingRenderingSupportAdded)
    {
      console.warn("You forgot to call .addFlatShadingSupportToMeshLambertMaterial() on the material, the flat-shading won't work.");
    }

    if (cadMaterial.userData.flatShadingRendering !== flatShadingRendering)
    {
      cadMaterial.userData.flatShadingRendering = flatShadingRendering;

      if (!cadMaterial.defines)
      {
        console.error("CAD material doesn't have .defines defined.");
        return;
      }

      if (flatShadingRendering)
      {
        cadMaterial.defines.CUSTOM_FLAT_SHADING = "";
      }
      else
      {
        delete cadMaterial.defines.CUSTOM_FLAT_SHADING;
      }

      forceMaterialUpdate (cadMaterial);
    }
  }
  // MeshPhongMaterial and friends - they all support flat shading via the
  // three.js .flatShading property
  else
  {
    cadMaterial.flatShading = flatShadingRendering;
  }
}

/**
 * Checks if the given CAD material instance is of CadLayerMaterial type.
 * You can think of this function as an instanceof operator.
 */
export function isCadStandardMaterial (potentialCadMaterial: any)
{
  return (potentialCadMaterial.userData && (potentialCadMaterial.userData.cadMaterialEnumType === CadMaterialEnumTypes.CadStandardMaterial));
}
