import {
  _getAllCadStandardMeshes, convertOutputGroupFromFbxLoaderToCadModel,
  createWireframesForMeshesInCadModel
} from "../cad_model/CadModel";
import {CadMaterialResolver} from "./CadMaterialResolver";
import {convlog, logActionEnd, logActionStart} from "../../../other/logging/converterLogging";
import {
  addMaterialToCadLayer,
  CadLayer,
  ColorRgb,
  createCadLayer
} from "../layers/CadLayer";
import {CadStandardMesh, isCadStandardMesh} from "../meshes/CadStandardMesh";
import {explodeMeshWithGroups} from "./cadMeshMerging";
import {convertRgbToCssColor} from "../materials/cadMaterialUtils";
import {CadStandardMaterial} from "../materials/CadStandardMaterial";
import {Color, Group, LoaderUtils, Mesh, Object3D} from "three";
import {
  FbxLoaderResult,
} from "../lib/fbx-loader/types";
import {FBXLoader} from "../lib/fbx-loader/FBXLoader";
import {traverseWithPossibleTermination} from "./cadConverterUtils";
import {
  CadArchive, CadLayerInfo,
  FbxSceneGraphOfLayer,
  NodeWithObjectsFromAllFbxFiles
} from "./types";
import {BufferGeometryUtils} from "../lib/BufferGeometryUtils";

import {delayForUiLoggingToCatchUp} from "../../../other/logging/converterLogging";

class CadFbxSceneGraphParser
{
  private _cadMaterialResolver: CadMaterialResolver;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor()
  {

  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  async parseFbxOfLayersAndObtainCadModel (
    {
      cadArchive,
      wireframeThresholdAngle,
      optimizeOutputByMeshMerging,
      makeGeometryIndexed = false,
    }:
      {
        cadArchive: CadArchive,
        wireframeThresholdAngle: number,
        optimizeOutputByMeshMerging: boolean,

        /**
         * If TRUE, the geometry of meshes will be converted to an indexed
         * geometry. This saves some memory (and potentially increases runtime
         * performance a little bit).
         *
         * For example, here are file sizes of produced CAD model of
         * the CAD file "sample_tonda_regions_and_surfaces.dwg":
         *
         * non-indexed geometry, unzipped: 36 660 KB
         * non-indexed geometry, zipped:    3 586 KB
         * indexed geometry, unzipped:     26 685 KB
         * indexed geometry, zipped:        2 932 KB
         *
         * By the way, the size of FBX files (from CAD archive exported by
         * Dotconverter add-in) and some original file info:
         * sum of layer FBX files:          2 449 KB
         * original DWG file:               2 022 KB
         * DWG file converted to DXF:       9 847 KB
         *
         * However, the ratios are not always that favorable. "HK.dxf" model (40 MB),
         * whose sum of FBX files is around 1.8 MB, takes around 120 MB with
         * non-indexed geometry, 90 MB with indexed, and both around 9 MB zipped.
         */
        makeGeometryIndexed?: boolean,
      }
  )
  {
    //////////////////////////////////////////////
    // PARSE CAD ARCHIVE FOR FBX SCENE GRAPHS
    //////////////////////////////////////////////

    // safety check
    if (!cadArchive.layers || (Object.keys(cadArchive.layers).length === 0))
    {
      convlog.error("No layers info in CAD archive.");

      throw new Error("No layers info in CAD archive.");
    }

    await logActionStart (convlog, "parsing_fbx_to_obtain_layer_scene_graphs", "Parsing FBX files in CAD archive to get scene graphs");

    const cadMaterialResolver = new CadMaterialResolver();
    this._cadMaterialResolver = cadMaterialResolver;

    const {
      cadLayers,
      fbxSceneGraphs,
      someMeshesHaveTheirOwnColors,
    } = await this._parseCadArchiveForLayerFbxSceneGraphs (
      {
        cadMaterialResolver,
        cadArchive,
      });

    const nodeWithObjectsFromAllFbxFiles: NodeWithObjectsFromAllFbxFiles = new Group();
    nodeWithObjectsFromAllFbxFiles.add (...fbxSceneGraphs);

    console.log("nodeWithObjectsFromAllFbxFiles: ", nodeWithObjectsFromAllFbxFiles);

    await logActionEnd (convlog, "parsing_fbx_to_obtain_layer_scene_graphs");

    //////////////////////////////////////////////
    // RETRIEVING ALL MESHES
    //////////////////////////////////////////////

    const allCadStandardMeshes = _getAllCadStandardMeshes (nodeWithObjectsFromAllFbxFiles);

    //////////////////////////////////////////////
    // MAKING INDEXED GEOMETRY?
    //////////////////////////////////////////////

    if (makeGeometryIndexed)
    {
      await logActionStart (convlog, "making_geometry_indexed", "Making indexed geometry for meshes");

      allCadStandardMeshes.forEach ((mesh: CadStandardMesh) =>
      {
        if (mesh.geometry.attributes.index)
        {
          convlog.warn(`The geometry of mesh with uuid '${mesh.uuid}' is already indexed. Won't attempt to merge vertices to create an indexed geometry.`);
        }
        else
        {
          const indexedGeometry = BufferGeometryUtils.mergeVertices (mesh.geometry);
          mesh.geometry = indexedGeometry;
        }
      });

      await logActionEnd (convlog, "making_geometry_indexed");
    }

    //////////////////////////////////////////////
    // WIREFRAME MESHES GENERATION
    //////////////////////////////////////////////

    // TODO turn off
    await logActionStart (convlog, "wireframe_meshes_creation", "Creating wireframes for meshes");

    createWireframesForMeshesInCadModel ({
      allCadStandardMeshes: allCadStandardMeshes,
      cadStandardMaterialsWireframeSiblingsMap: cadMaterialResolver.cadStandardMaterialsWireframeSiblingsMap,
      wireframeThresholdAngle: wireframeThresholdAngle,
    });

    await logActionEnd (convlog, "wireframe_meshes_creation");

    //////////////////////////////////////////////
    // MISC
    //////////////////////////////////////////////

    const serializationDummyHelperNode = cadMaterialResolver.createSerializationDummyNodeForLayerMainMaterials ({
      nodeWithObjectsFromAllFbxFiles,
      cadLayers,
      cadMaterialResolver,
    });

    //////////////////////////////////////////////
    // CONVERT TO CAD MODEL TYPE
    //////////////////////////////////////////////

    const cadModel = convertOutputGroupFromFbxLoaderToCadModel (
      {
        serializationDummyHelperNode: serializationDummyHelperNode,
        someMeshesHaveTheirOwnColors: someMeshesHaveTheirOwnColors,
        cadModelsNodeFromFbxLoader: nodeWithObjectsFromAllFbxFiles,
        optimizeOutputByMeshMerging: optimizeOutputByMeshMerging,
      }
    );

    //////////////////////////////////////////////

    return cadModel;
  }

  /**
   * Imports a single FBX (which contains all objects of given layer) using
   * three.js FBX Loader and obtains three.js scene graph with CAD objects
   * as three.js meshes and geometries. The meshes will have materials assigned,
   * but they will be "dummy" ones, since exported FBX doesn't have color
   * information available for materials.
   *
   * @returns   three.js scene graph node with meshes from some particular layer, and object with parsing info of FBX
   */
  private _parseFbx (
    {
      cadFbxFile,
      cadLayer,
    }:
      {
        cadFbxFile: ArrayBuffer,
        cadLayer: CadLayer,
      })
  {
    const layerName = cadLayer.cadLayerName;

    //////////////////////////////////////////////
    // PARSE FBX
    //////////////////////////////////////////////

    const fbxLoader = new FBXLoader (undefined, layerName);

    let fbxLoaderResult: FbxLoaderResult;
    try
    {
      const resourceDirectory = LoaderUtils.extractUrlBase ("./");

      fbxLoaderResult = fbxLoader.parse (cadFbxFile, resourceDirectory);
    }
    catch (err)
    {
      convlog.error(`Failed to parse FBX file of CAD model for layer '${layerName}'. Error: '${err.toString()}'`);

      throw new Error (err);
    }

    ///////////////////////////////////////
    // THROW OUT LAYERS WITH NO CAD OBJECTS
    ///////////////////////////////////////

    // It may happen that some layers (most usually layer 0) have actually
    // no objects in them. Throw these layers out.

    if (!fbxLoaderResult.fbxTree.Objects.Geometry)
    {
      return null;
    }

    ///////////////////////////////////////
    // CONVERT GROUP TO OUR TYPE
    ///////////////////////////////////////

    const fbxSceneGraphUntyped = fbxLoaderResult.parsedFbxResult;
    (fbxSceneGraphUntyped as FbxSceneGraphOfLayer).userData.cadLayer = cadLayer;
    const fbxSceneGraph = fbxSceneGraphUntyped as FbxSceneGraphOfLayer;

    console.log (`FBX scene graph of layer '${layerName}': `, fbxSceneGraph);
    console.log (`FBX tree of layer '${layerName}': `, fbxLoaderResult.fbxTree);

    return {
      fbxSceneGraph: fbxSceneGraph,
      fbxTree: fbxLoaderResult.fbxTree,
    };
  }


  /**
   * For each layer in CAD archive, we parse its FBX file to obtain three.js
   * scene graph for that layer (will contain objects that belong to that layer).
   * We also create internal data structure that will represent each particular
   * layer.
   *
   * @returns list of FBX scene graphs of all layers, and list of objects that represent layers
   */
  async _parseCadArchiveForLayerFbxSceneGraphs (
    {
      cadMaterialResolver,
      cadArchive,
    }:
      {
        cadMaterialResolver: CadMaterialResolver,
        cadArchive: CadArchive,
      })
  {
    ////////////////////////////////////////////////
    // PREPARATION
    ////////////////////////////////////////////////

    // CAD file have generally 2 (probably more, but whatever) coloring modes.
    // The first one is "by layer", which means that objects "inherit" color
    // of the layer into which they belong. The second one is "by object" / "by entity",
    // sometimes we also use the term "own color", and it means that an object
    // specifies its own color which may be (and usually is) different from the
    // color of the layer into which it belongs.
    let someMeshesHaveTheirOwnColors = false;

    const cadLayers: CadLayer[] = [];

    const fbxSceneGraphs: FbxSceneGraphOfLayer[] = [];

    ////////////////////////////////////////////////
    // OBTAIN SCENE GRAPHS AND INIT LAYER OBJECTS
    ////////////////////////////////////////////////

    // TODO debug: collect layers with same main layer material color into map
    const clrMap = new Map();
    Object.keys (cadArchive.layers).forEach ((layerName: string) =>
    {
      const color = cadArchive.layers[layerName].layerColor.toString();

      if (clrMap.has(color))
      {
        clrMap.get(color).push (layerName);
      }
      else
      {
        clrMap.set(color, [layerName]);
      }
    });
    console.log("Layers with same clrs: ", clrMap);


    let layerCnt = 0;

    const allowedLayers =
      [
        "A-FLOR-LEVL",
        "M-HVAC-CDFF", // ok

        // fucks it
        //"P-PIPE",
        //"E-LITE-EQPM",
        //"Q-SPCQ",
      ];

    for (const layerName of Object.keys (cadArchive.layers))
    {
      // // TODO tmp:
      // if (layerName !== "A-FLOR-LEVL")
      // {
      //   return;
      // }

      // layer cnt 12+, 6+, 4+, 3+: still fucked up
      // 2+: ok

      // if (layerName === "A-GLAZ-CWMG")
      // {
      //   return;
      // }

      // TODO off
      // if (!allowedLayers.includes(layerName))
      // {
      //   return;
      // }

      // okay
      // if (layerCnt++ >= 2)
      // {
      //   if (layerName !== "A-FLOR-LEVL")
      //   {
      //     return;
      //   }
      // }

      const layerInfo: CadLayerInfo = cadArchive.layers[layerName];

      ///////////////////////////////////////
      // INIT LAYER AND ITS MAIN MATERIAL
      ///////////////////////////////////////

      // Create main layer CAD material (this material will be used for coloring
      // CAD objects "by layer").
      const layerMainMaterial = cadMaterialResolver.createCadMaterialsForLayer ({
        layerName : layerName,
        layerColor: layerInfo.layerColor,
      });

      // create CAD layer object
      const cadLayer = createCadLayer ({
        cadLayerName        : layerName,
        cadLayerColor       : layerInfo.layerColor,
        mainCadLayerMaterial: layerMainMaterial,
      });

      // Don't add layer to list of created layers yet - it may happen that the
      // layer doesn't contain any objects (we need to parse FBX file to know
      // it).

      ///////////////////////////////////////
      // PARSE FBX OF CURRENT LAYER
      ///////////////////////////////////////

      convlog.info(`... parsing FBX file of layer '${layerName}'.`);

      const fbxFile = layerInfo.fbxFile;

      const fbxParseResult = this._parseFbx ({
        cadLayer : cadLayer,
        cadFbxFile: fbxFile,
      });

      if (!fbxParseResult)
      {
        convlog.info(`Layer '${layerName}' contains no geometry records in its FBX tree, so there are probably no objects in it. Removing it from further processing.`);

        continue;
      }

      // Ok, scene graph of FBX that corresponds to the current layer contains
      // some objects. We can add the layer to list of cad layers and continue
      // with processing.
      cadLayers.push (cadLayer);

      const fbxSceneGraph = fbxParseResult.fbxSceneGraph;
      const fbxTree = fbxParseResult.fbxTree;

      ///////////////////////////////////////
      // REMOVE IRRELEVANT OBJECTS
      ///////////////////////////////////////

      // we don't need to do anything with returned irrelevant objects, but
      // it may be useful to print them
      const irrelevantObjects = this._removeIrrelevantObjectsFromFbxSceneGraph ({
        fbxSceneGraph: fbxSceneGraph,
        layerName    : layerName,
      });

      //console.log ("Irrelevant objects from FBX scene graph: ", irrelevantObjects);

      ///////////////////////////////////////
      // COLLECT ALL CAD MESHES
      ///////////////////////////////////////

      const cadStandardMeshes: CadStandardMesh[] = [];
      fbxSceneGraph.traverse (obj =>
      {
        if (isCadStandardMesh (obj))
        {
          cadStandardMeshes.push (obj as CadStandardMesh);
        }
      });

      ///////////////////////////////////////
      // INIT LAYER RENDERING MATERIALS
      ///////////////////////////////////////

      let cadStandardMaterialsFromAdskAssets: CadStandardMaterial[];

      if (fbxTree && fbxTree.Objects && fbxTree.Objects.Object)
      {
        const rgbOfADSKAssetMaterials = cadMaterialResolver.gatherRgbColorsOfMaterialsInADSKAssetReferences({
          fbxTree,
          cadLayer,
        });

        if (rgbOfADSKAssetMaterials)
        {
          cadStandardMaterialsFromAdskAssets = rgbOfADSKAssetMaterials.map ((rgbColor: ColorRgb) =>
          {
            // if the material color is the same as the color of the layer's main
            // material, we won't create main material (we already created it)
            if (layerMainMaterial.color.getHex() === new Color (convertRgbToCssColor(rgbColor)).getHex ())
            {
              return layerMainMaterial;
            }
            else
            {
              const renderingMaterial = cadMaterialResolver.createCadMaterialsForLayer ({
                layerColor: rgbColor,
                layerName : layerName,
              });

              addMaterialToCadLayer (cadLayer, renderingMaterial);

              return renderingMaterial;
            }
          });
        }
      }
      else
      {
        convlog.warn (`FBX tree doesn't contain references (names) to rendering materials in expected location. This may result in incorrect material assignment, particularly with objects that are not colored by-layer, but by-object (by-entity).`);
      }

      ///////////////////////////////////////
      // EXPLODING AND MATERIAL ASSIGNMENT
      ///////////////////////////////////////

      // We explode meshes that have groups in their .geometry into individual
      // meshes. We also assign appropriate material to each mesh (regardless of
      // exploding or not).

      cadStandardMeshes.forEach ((mesh: CadStandardMesh) =>
      {
        const hasGroups = mesh.geometry.groups && (mesh.geometry.groups.length > 0);
        const hasSingleGroup = hasGroups && (mesh.geometry.groups.length === 1);
        const hasMultipleGroups = hasGroups && !hasSingleGroup;

        if (hasMultipleGroups)
        {
          explodeMeshWithGroups (
            {
              mesh             : mesh,
              meshMaterials    : cadStandardMaterialsFromAdskAssets,
              layerMainMaterial: layerMainMaterial,
            }
          );
        }
        else if (hasSingleGroup || !hasGroups)
        {
          // single group - wipe it out, it's same as the whole mesh geometry
          if (hasSingleGroup)
          {
            mesh.geometry.groups = [];

            if (cadStandardMaterialsFromAdskAssets)
            {
              if (cadStandardMaterialsFromAdskAssets.length !== 1)
              {
                convlog.error (`This is weird, mesh has only one group, but parsed materials from ADSK assets do not contain 1 material, it contains '${cadStandardMaterialsFromAdskAssets.length}' materials. This may be an error in code logic. Any way, will assign the first material from ADSK assets.`);
              }

              mesh.material = cadStandardMaterialsFromAdskAssets[0];
            }
            else
            {
              convlog.warn(`No material(s) found in ADSK assets references in FBX tree. Using main layer material for mesh with single group.`);

              mesh.material = layerMainMaterial;
            }
          }

          // no groups - easy, just assign main layer material!
          if (!hasGroups)
          {
            mesh.material = layerMainMaterial;
          }
        }
        else
        {
          const err = `Unexpected situation about mesh groups, cannot continue. You may need to edit the code. Group state variables: (hasGroups = '${hasGroups}', hasSingleGroup = '${hasSingleGroup}', hasMultipleGroups = '${hasMultipleGroups}')`;

          convlog.error(err);
          throw new Error (err);
        }

        if (mesh.material !== layerMainMaterial)
        {
          someMeshesHaveTheirOwnColors = true;
        }
      });

      fbxSceneGraphs.push (fbxSceneGraph);

      await delayForUiLoggingToCatchUp();
    }

    /*
    Object.keys (cadArchive.layers).forEach ((layerName: string) =>
    {
      // // TODO tmp:
      // if (layerName !== "A-FLOR-LEVL")
      // {
      //   return;
      // }

      // layer cnt 12+, 6+, 4+, 3+: still fucked up
      // 2+: ok

      // if (layerName === "A-GLAZ-CWMG")
      // {
      //   return;
      // }

      // TODO off
      // if (!allowedLayers.includes(layerName))
      // {
      //   return;
      // }

      // okay
      // if (layerCnt++ >= 2)
      // {
      //   if (layerName !== "A-FLOR-LEVL")
      //   {
      //     return;
      //   }
      // }

      const layerInfo = cadArchive.layers[layerName];

      ///////////////////////////////////////
      // INIT LAYER AND ITS MAIN MATERIAL
      ///////////////////////////////////////

      // Create main layer CAD material (this material will be used for coloring
      // CAD objects "by layer").
      const layerMainMaterial = cadMaterialResolver.createCadMaterialsForLayer ({
        layerName : layerName,
        layerColor: layerInfo.layerColor,
      });

      // create CAD layer object
      const cadLayer = createCadLayer ({
        cadLayerName        : layerName,
        cadLayerColor       : layerInfo.layerColor,
        mainCadLayerMaterial: layerMainMaterial,
      });

      // Don't add layer to list of created layers yet - it may happen that the
      // layer doesn't contain any objects (we need to parse FBX file to know
      // it).

      ///////////////////////////////////////
      // PARSE FBX OF CURRENT LAYER
      ///////////////////////////////////////

      convlog.info(`... parsing FBX file of layer '${layerName}'.`);

      const fbxFile = layerInfo.fbxFile;

      const fbxParseResult = this._parseFbx ({
        cadLayer : cadLayer,
        cadFbxFile: fbxFile,
      });

      if (!fbxParseResult)
      {
        convlog.info(`Layer '${layerName}' contains no geometry records in its FBX tree, so there are probably no objects in it. Removing it from further processing.`);

        return;
      }

      // Ok, scene graph of FBX that corresponds to the current layer contains
      // some objects. We can add the layer to list of cad layers and continue
      // with processing.
      cadLayers.push (cadLayer);

      const fbxSceneGraph = fbxParseResult.fbxSceneGraph;
      const fbxTree = fbxParseResult.fbxTree;

      ///////////////////////////////////////
      // REMOVE IRRELEVANT OBJECTS
      ///////////////////////////////////////

      // we don't need to do anything with returned irrelevant objects, but
      // it may be useful to print them
      const irrelevantObjects = this._removeIrrelevantObjectsFromFbxSceneGraph ({
        fbxSceneGraph: fbxSceneGraph,
        layerName    : layerName,
      });

      //console.log ("Irrelevant objects from FBX scene graph: ", irrelevantObjects);

      ///////////////////////////////////////
      // COLLECT ALL CAD MESHES
      ///////////////////////////////////////

      const cadStandardMeshes: CadStandardMesh[] = [];
      fbxSceneGraph.traverse (obj =>
      {
        if (isCadStandardMesh (obj))
        {
          cadStandardMeshes.push (obj as CadStandardMesh);
        }
      });

      ///////////////////////////////////////
      // INIT LAYER RENDERING MATERIALS
      ///////////////////////////////////////

      let cadStandardMaterialsFromAdskAssets: CadStandardMaterial[];

      if (fbxTree && fbxTree.Objects && fbxTree.Objects.Object)
      {
        const rgbOfADSKAssetMaterials = cadMaterialResolver.gatherRgbColorsOfMaterialsInADSKAssetReferences({
          fbxTree,
          cadLayer,
        });

        if (rgbOfADSKAssetMaterials)
        {
          cadStandardMaterialsFromAdskAssets = rgbOfADSKAssetMaterials.map ((rgbColor: ColorRgb) =>
          {
            // if the material color is the same as the color of the layer's main
            // material, we won't create main material (we already created it)
            if (layerMainMaterial.color.getHex() === new Color (convertRgbToCssColor(rgbColor)).getHex ())
            {
              return layerMainMaterial;
            }
            else
            {
              const renderingMaterial = cadMaterialResolver.createCadMaterialsForLayer ({
                layerColor: rgbColor,
                layerName : layerName,
              });

              addMaterialToCadLayer (cadLayer, renderingMaterial);

              return renderingMaterial;
            }
          });
        }
      }
      else
      {
        convlog.warn (`FBX tree doesn't contain references (names) to rendering materials in expected location. This may result in incorrect material assignment, particularly with objects that are not colored by-layer, but by-object (by-entity).`);
      }

      ///////////////////////////////////////
      // EXPLODING AND MATERIAL ASSIGNMENT
      ///////////////////////////////////////

      // We explode meshes that have groups in their .geometry into individual
      // meshes. We also assign appropriate material to each mesh (regardless of
      // exploding or not).

      cadStandardMeshes.forEach ((mesh: CadStandardMesh) =>
      {
        const hasGroups = mesh.geometry.groups && (mesh.geometry.groups.length > 0);
        const hasSingleGroup = hasGroups && (mesh.geometry.groups.length === 1);
        const hasMultipleGroups = hasGroups && !hasSingleGroup;

        if (hasMultipleGroups)
        {
          explodeMeshWithGroups (
            {
              mesh             : mesh,
              meshMaterials    : cadStandardMaterialsFromAdskAssets,
              layerMainMaterial: layerMainMaterial,
            }
          );
        }
        else if (hasSingleGroup || !hasGroups)
        {
          // single group - wipe it out, it's same as the whole mesh geometry
          if (hasSingleGroup)
          {
            mesh.geometry.groups = [];

            if (cadStandardMaterialsFromAdskAssets)
            {
              if (cadStandardMaterialsFromAdskAssets.length !== 1)
              {
                convlog.error (`This is weird, mesh has only one group, but parsed materials from ADSK assets do not contain 1 material, it contains '${cadStandardMaterialsFromAdskAssets.length}' materials. This may be an error in code logic. Any way, will assign the first material from ADSK assets.`);
              }

              mesh.material = cadStandardMaterialsFromAdskAssets[0];
            }
            else
            {
              convlog.warn(`No material(s) found in ADSK assets references in FBX tree. Using main layer material for mesh with single group.`);

              mesh.material = layerMainMaterial;
            }
          }

          // no groups - easy, just assign main layer material!
          if (!hasGroups)
          {
            mesh.material = layerMainMaterial;
          }
        }
        else
        {
          const err = `Unexpected situation about mesh groups, cannot continue. You may need to edit the code. Group state variables: (hasGroups = '${hasGroups}', hasSingleGroup = '${hasSingleGroup}', hasMultipleGroups = '${hasMultipleGroups}')`;

          convlog.error(err);
          throw new Error (err);
        }

        if (mesh.material !== layerMainMaterial)
        {
          someMeshesHaveTheirOwnColors = true;
        }
      });

      fbxSceneGraphs.push (fbxSceneGraph);


    });*/

    ////////////////////////////////////////////////

    console.log("ending fbx parsing... ", Date.now());

    return {
      cadLayers,
      fbxSceneGraphs,
      someMeshesHaveTheirOwnColors,
    };
  }

  /**
   * Removes "irrelevant" objects from scene graph. We consider object
   * relevant if it's Mesh, Group or Object3D. All other types are considered as
   * irrelevant. In practice, this removes objects like AmbientLight, Camera and
   * similar which may be present (because FBX loader parsed them from FBX file).
   *
   * @returns array with irrelevant objects (for debug purposes)
   */
  private _removeIrrelevantObjectsFromFbxSceneGraph (
    {
      fbxSceneGraph,
      layerName,
    }:
      {
        fbxSceneGraph: Object3D,
        layerName: string,
      }
  )
  {
    const irrelevantObjects: Object3D[] = [];

    traverseWithPossibleTermination (
      {
        threeObject: fbxSceneGraph,
        callback: (obj: Object3D) =>
        {
          // preserve original name, but append info about the layer from which
          // the FBX scene graph comes from
          obj.name = `${obj.name}__layer_${layerName}`;

          // allow only Meshes or Groups (also include Object3D, there should't
          // be any, but it may happen that we may get some /instead of Group/)
          if ((obj.constructor !== Mesh) && (obj.constructor !== Group) && (obj.constructor !== Object3D))
          {
            irrelevantObjects.push (obj);

            // When this is an irrelevant object, all its children are irrelevant
            // as well. So return false to indicate we don't want traversal to
            // continue into children.
            return false;
          }
          else
          {
            return true;
          }
        },
      }
    );

    // remove irrelevant objects from the scene graph
    for (const irrelevantObj of irrelevantObjects)
    {
      irrelevantObj.parent.remove (irrelevantObj);
    }

    // we'll return list of irrelevant objects in the end (may be useful for
    // debugging)
    return irrelevantObjects;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CadFbxSceneGraphParser};
