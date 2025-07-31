import {Color, Group, Mesh} from "three";
import {
  CadWireframeMaterial,
  createCadWireframeMaterial
} from "../materials/CadWireframeMaterial";
import {
  CadStandardMaterial,
  createCadStandardMaterial,
} from "../materials/CadStandardMaterial";
import {
  convertRgbToCssColor,
} from "../materials/cadMaterialUtils";
import {CadLayer, ColorRgb} from "../layers/CadLayer";
import {isIntegerNumber, representsRgbColorChannel} from "./cadConverterUtils";
import {
  ADSKAssetReference,
  FbxTree,
} from "../lib/fbx-loader/types";
import {convlog} from "../../../other/logging/converterLogging";
import {NodeWithObjectsFromAllFbxFiles} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that encompasses stuff about creating and parsing CAD materials.
 */
class CadMaterialResolver
{
  ////////////////////////////
  // (LAYER) MATERIALS
  ////////////////////////////

  /**
   * Map that contains mapping between CAD standard material instances and
   * corresponding CAD wireframe material instances.
   */
  cadStandardMaterialsWireframeSiblingsMap: Map<CadStandardMaterial,CadWireframeMaterial> = new Map();

  /**
   * Maps UUID of CAD standard materials to their instances.
   */
  cadStandardMaterialsUuidToInstanceMap: Map<string,CadStandardMaterial> = new Map();

  /**
   * Maps UUID of CAD wireframe materials to their instances.
   */
  cadWireframeMaterialsUuidToInstanceMap: Map<string,CadWireframeMaterial> = new Map();

  /**
   * Maps UUID of all CAD materials to their instances.
   */
  cadMaterialsUuidToInstanceMap: Map<string,CadStandardMaterial|CadWireframeMaterial> = new Map();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // empty
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Creates both standard and wireframe material for a layer.
   *
   * The method returns only CAD standard material. The wireframe material can
   * be easily retrieved by using the CAD standard material as a key into
   * the .cadStandardMaterialsWireframeSiblingsMap.
   *
   * @returns   CAD standard material
   */
  createCadMaterialsForLayer (
    {
      layerColor,
      layerName,
    }:
      {
        layerColor: ColorRgb,
        layerName: string,
      }
  )
  {
    ////////////////////////////////////////////
    // STANDARD MATERIAL CREATION
    ////////////////////////////////////////////

    const cadStandardMaterial = createCadStandardMaterial ({
      color             : new Color (convertRgbToCssColor(layerColor)),
      layerName         : layerName,
    });

    this.cadStandardMaterialsUuidToInstanceMap.set (cadStandardMaterial.uuid, cadStandardMaterial);
    this.cadMaterialsUuidToInstanceMap.set (cadStandardMaterial.uuid, cadStandardMaterial);

    ////////////////////////////////////////////
    // LAYER WIREFRAME MATERIAL CREATION
    ////////////////////////////////////////////

    // create a corresponding wireframe material as well
    const cadWireframeMaterial = createCadWireframeMaterial ({
      siblingCadStandardMaterial: cadStandardMaterial,
    });

    this.cadWireframeMaterialsUuidToInstanceMap.set (cadWireframeMaterial.uuid, cadWireframeMaterial);
    this.cadMaterialsUuidToInstanceMap.set (cadWireframeMaterial.uuid, cadWireframeMaterial);

    ////////////////////////////////////////////
    // REGISTER WIREFRAME AS SIBLING OF STANDARD
    ////////////////////////////////////////////

    this.cadStandardMaterialsWireframeSiblingsMap.set(cadStandardMaterial, cadWireframeMaterial);

    ////////////////////////////////////////////

    // yes, we'll only return CAD standard layer material
    return cadStandardMaterial;
  }

  /**
   * When we export FBX file from Revit using our Dotconverter Revit add-in,
   * Revit writes "references" to all used materials to the FBX tree. References
   * doesn't contain color of these materials, but fortunately, color of
   * materials is written in their
   * names (e.g. "ProxyObject_Render Material 192-64-123"), and those names are
   * written in references! So it's possible to retrieve RGB of each used
   * material. For FBX files where objects are colored "by layer", this is
   * useless since we know color of the layer (material in the reference will
   * have the same color), however, for FBX files where objects are colored
   * "by object" / "by entity", i.e. objects specify their own color and do not
   * inherit color of their layer, it's very important since we can match these
   * materials to objects. The individual objects are stored "mashed up" together
   * in single or several geometries, however, the geometry contains .groups
   * property which specifies material index - and guess what, the material index
   * tells us which material from references does the object shall use for its "by object"
   * coloring!
   *
   * Note:
   * The only problematic thing is how we should "arrange" materials from
   * references into array (remember, .groups from geometry have material index
   * number which we use to index the array).
   * Initially, I have sorted the material references
   * lexicographically (since references are stored by ID numbers, it means sorting
   * IDs increasingly), but that didn't work out very well. After switching to
   * reverse lexicographical sort (i.e. sort IDs decreasingly), materials are
   * assigned correctly.
   *
   * @returns list of RGB color for each material in references
   */
  gatherRgbColorsOfMaterialsInADSKAssetReferences(
    {
      fbxTree,
      cadLayer,
    }:
      {
        fbxTree: FbxTree,
        cadLayer: CadLayer,
      }
  ): ColorRgb[]
  {
    const layerName = cadLayer.cadLayerName;

    ////////////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////////////

    // Verify that keys in the location where material references are stored
    // are actually integer numbers.

    Object.keys (fbxTree.Objects.Object).forEach (key =>
    {
      const keyIsIntegerNumber = isIntegerNumber (key);

      if (!keyIsIntegerNumber)
      {
        const errorMsg = `Key '${key}' in fbxTree.Objects.Object isn't an integer number. This will be problematic for layer rendering materials resolving.`;

        convlog.error (errorMsg);

        console.log ("fbxTree.Objects.Object: ", fbxTree.Objects.Object);

        throw new Error (errorMsg);
      }
    });

    ////////////////////////////////////////////////////
    // SORT REFERENCES
    ////////////////////////////////////////////////////

    // IMPORTANT: sort from largest to smallest ID, otherwise materials are assigned wrongly.. dunno why!
    const sortedADSKAssetReferences: ADSKAssetReference[] = Object.keys (fbxTree.Objects.Object)
                                                                  // note: a, b are guaranteed to be actually numbers
                                                                  .sort ((a: string, b: string) => -(parseFloat (a) - parseFloat (b)))
                                                                  .map (name => fbxTree.Objects.Object[name]);

    ////////////////////////////////////////////////////
    // FILTER OUT NON-MATERIAL REFERENCES
    ////////////////////////////////////////////////////

    // The references contain also other stuff which doesn't interest us, so
    // filter that out.

    const materialADSKAssetReferences: ADSKAssetReference[] = sortedADSKAssetReferences.filter ((ref: ADSKAssetReference) =>
    {
      // Dotconverter Revit add-in renames materials so they're
      // named similarly like this (see comments further below)
      return (ref.attrName.includes("ProxyObject_DotconverterMaterial"))
    });

    ////////////////////////////////////////////////////
    // PARSE RGB COLOR OF MATERIAL
    ////////////////////////////////////////////////////

    if (materialADSKAssetReferences.length > 0)
    {
      const rgbOfMaterialsFromAdskAssets: ColorRgb[] = materialADSKAssetReferences.map ((adskMaterialAssetReference: ADSKAssetReference) =>
      {
        // attrName is e.g. "ProxyObject_DotconverterMaterial__76_57_0__3", where:
        // "ProxyObject_" is a constant string always appearing
        // "DotconverterMaterial__76_57_0__3" is a name of material written by our Dotconverter add-in
        // "76_57_0" encodes color of the material (76 is red, 57 is green, 0 is blue)
        // the "3" isn't important, that just here to differentiate materials with
        // same colors so all material have unique names
        const materialName = adskMaterialAssetReference.attrName;
        const rgbInMaterialName: string = materialName.split("__")[1];

        if (!rgbInMaterialName)
        {
          const errorMsg = `Unexpected material name structure in ADSK asset reference - '${materialName}', cannot parse RGB from it.`;

          convlog.error (errorMsg);
          throw new Error (errorMsg);
        }

        const rgbInMaterialNameSplitted: string[] = rgbInMaterialName.split("_");

        const redAsString: string = rgbInMaterialNameSplitted[0];
        const greenAsString: string = rgbInMaterialNameSplitted[1];
        const blueAsString: string = rgbInMaterialNameSplitted[2];

        if (!representsRgbColorChannel (redAsString) ||
          !representsRgbColorChannel (greenAsString) ||
          !representsRgbColorChannel (blueAsString)
        )
        {
          const errorMsg = `Invalid RGB value in material name in ADSK asset reference - '${materialName}', cannot parse color from it.`;

          convlog.error (errorMsg);
          throw new Error (errorMsg);
        }

        const R: number = parseFloat (redAsString);
        const G: number = parseFloat (greenAsString);
        const B: number = parseFloat (blueAsString);

        return [R, G, B] as ColorRgb;
      });

      return rgbOfMaterialsFromAdskAssets;
    }
    else
    {
      convlog.info (`No materials saved in ADSK asset references. Objects in the layer '${layerName}' can thus be colored only by layer color, not by object color.`);

      return null;
    }
  }

  /**
   * We need to create a dummy mesh that contains main layer standard and
   * wireframe materials, because it may happen that those main materials are
   * actually not used by any meshes (when meshes are colored by-object, i.e.
   * by-entity). In that case, main layer materials don't get serialized
   * (since they're not attached to any mesh). But that's a problem for us,
   * so we attach it to a hidden dummy mesh to ensure they are serialized
   * for sure.
   *
   * The method modifies the passed node.
   */
  createSerializationDummyNodeForLayerMainMaterials (
    {
      nodeWithObjectsFromAllFbxFiles,
      cadLayers,
      cadMaterialResolver,
    }:
      {
        nodeWithObjectsFromAllFbxFiles: NodeWithObjectsFromAllFbxFiles,
        cadLayers: CadLayer[],
        cadMaterialResolver: CadMaterialResolver,
      })
  {
    const serializationDummyHelperNode = new Group();
    nodeWithObjectsFromAllFbxFiles.add (serializationDummyHelperNode);

    serializationDummyHelperNode.visible = false;
    serializationDummyHelperNode.name = "serializationDummyHelperNode";

    const allMainLayerMaterials: (CadStandardMaterial|CadWireframeMaterial)[] = [];

    cadLayers.forEach ((cadLayer: CadLayer) =>
    {
      const mainLayerMaterial: CadStandardMaterial = cadMaterialResolver.cadStandardMaterialsUuidToInstanceMap.get (cadLayer.mainCadLayerMaterialId);
      const mainLayerWireframeMaterial: CadWireframeMaterial = cadMaterialResolver.cadStandardMaterialsWireframeSiblingsMap.get (mainLayerMaterial);

      allMainLayerMaterials.push (mainLayerMaterial);
      allMainLayerMaterials.push (mainLayerWireframeMaterial);
    });

    // assign main layer materials to dummy mesh
    const dummySerializationMeshForMaterials = new Mesh(undefined, allMainLayerMaterials);

    serializationDummyHelperNode.add (dummySerializationMeshForMaterials);

    return serializationDummyHelperNode;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CadMaterialResolver};
