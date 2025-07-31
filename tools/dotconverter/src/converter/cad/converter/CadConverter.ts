import {downloadStringAsTextFile} from "../../../../../../app/src/viewer/js/utils/MiscUtils";
import {
  createCadMeshInfo
} from "../materials/cadMaterialUtils";
import {
  CadModel,
  serializeConvertedCadModel,
} from "../cad_model/CadModel";
import {
  _findSharedGeometriesAmongMeshes,
  mergeMeshesWithSameMaterial
} from "./cadMeshMerging";
import path from "path";
import {
  convlog,
  logActionStart,
  logActionEnd
} from "../../../other/logging/converterLogging";
import {
  CAD_MODEL_DATA_DIRECTORY_NAME,
  CAD_MODEL_FILENAME,
  CAD_MODEL_MANIFEST_FILENAME
} from "../../types";

/// #if __PREPROC__IS_ELECTRON_APP
import fs from "fs";
import fse from "fs-extra";

import {promisify} from "util";
const readFileAsync = promisify(fs.readFile);
/// #endif

import {__CONVERTER_APP_INFO__} from "../../../globals";
import {CadModelManifestFile} from "../../types";
import {
  CadArchive,
  LayerInfoInCadArchiveFile,
  LayersInfoInCadArchiveFile
} from "./types";

import JSZip from "jszip";
import {
  CAD_ARCHIVE_EXTENSION,
  CAD_EXPORT_DATA_DIRECTORY_IN_CAD_ARCHIVE,
  LAYER_INFO_FILE_IN_CAD_ARCHIVE_PATH,
  LAYER_INFO_IN_CAD_ARCHIVE_FILENAME
} from "./constants";
import {CadFbxSceneGraphParser} from "./CadFbxSceneGraphParser";
import {removeEmptyNodesFromCadModel} from "./cadConverterUtils";

// S-STRS, A-FLOR-LEVL objects are fucked up in ZAO. Maybe because objects are named?

////////////////////////////////////////////////////////////////////////////////

/*
This is how we can fit view to CAD model:
- the first two lines makes it sure we will actually see the CAD (we need to work out nears/fars detection for CAD)
- third line adds CAD to the scene
- fourth line fits CAD to view

reduxActions.changeCurrentCameraNavigationCameraActiveType("perspective");

reduxActions.changeCurrentCameraNavigationCameraNearOrtho(-400000);
reduxActions.changeCurrentCameraNavigationCameraFarOrtho(400000);
reduxActions.changeCurrentCameraNavigationCameraFarPerspective(400000);
app.masterCamera.fitObjectToScreen({fittedObject: cadModel});

//app.scenePointCloud.children[0].add (cadModel); // already added by CadRendering

 */


// []: Write instantiation of CadRendering more nicely (DotviewerAppMain.ts)
// [small]: turn on dithering for standard materials
// [small]: Because we fixed incorrect normals during mesh merging, we can remove all usages
//    of MeshBasicMaterial for (semi)transaprent surfaces. Use only Lambert material.
// [small]: TODO cadMeshMerging.ts, function _replaceSharedGeometriesWithUniques() - maybe we should pass all meshes to the function, not just subset.
//    even meshes with different materials may theoretically share the same geometry.
// [small]: Set winston to log all levels (i.e. also verbose, silly and stuff... at least for now)
// [medium]: Make mesh reconstruction fully work (incorporate support into raycasting methods).
//    CadMeshWrapper.ts and others

// [big]: Make module that encapsulates CAD visualization, make it as independent as possible on dotviewer, ideally not dependent (although it would be probably impossible)
//        CadRendering.ts - I already written some ideas here.
//    []: Think about how to handle picking for CAD. Think how it could be handled if both point cloud and CAD is visible.
//          I.e., which would get priority if both are visible? Point cloud points? CAD points? The closest from the two? Dunno...
//            --> Also, we would need 2 picking maps. And generalize picking so it returns/saves: picked cloud point, picked CAD point, and the nearer of those.
//                  For stuff like measuring, how would we choose which picked point to use? We would have an option like favorCad (take picked point from CAD - if available, of course), favorPointCloud (take picked point from point cloud - if available, of course), favorCloser (take the closer from the two).
//          Maybe we should do picking in CAD also via picking map and not via raycasting.
//             (the only complication would be computing hit point. we would need to do additional little raycast to the picked triangle)
//        ---> !!! For now, we should steer off big editations of picking in dotviewer.
//             So forbid measurements in CAD files.
//             Allow changing camera target though, and allow "mesh query", i.e. similar to point query - on mouse over/click, it will display mesh info (name, picked coordinates, layer)
//    []:

// [Cam near/far] -- AFTER fixing centering (fitting) view to CAD
//    Tune camera near/far. Seems like CAD models are fucking huge, and near of 1000 looks like near 1.
//    Probably somehow compute dynamically depending on CAM dist to model, or set near higher right away?
//    Note: This also causes z-fighting when meshes are not merged and some mesh is highlighted.

// TODO - medium stuff:
// CadStandardMeshGeometry, CadWireframeMeshGeometry: if geometries have no names, we probably shouldn't assign automatic names to them.
//    That's because we don't want to display to the user names like "CAD standard geometry of layer 'A-WALL'".
//    The same applies to meshes.

//  Think about mesh merging and picking in CAD.
//  - In our new cad converter, we have already merged meshes per layer available. We don't need to merge them ourselves.
//    (however, maybe check for that - that we really have a merged mesh and not several meshes)
//  - How about picking? Since we cannot retain any info on individual objects, picking of objects is quite useless.
//     Probably only useful picking action would be query "to which layer belongs the thing under mouse",
//     and that is easy - we just detect which of layer mesh was picked.
//     .. Also, we don't have to highlight underlying object (although it would be nicer - look into draw groups what they represent, whether they do represent individual objects or what)
//        -> we can just highlight the picked (intersected) triangle/face as to highlight which the user is querying. Yeah,
//           will probably do that, since that would be fastest.

////////////////////////////////////////////////////////////////////////////////

class CadConverter
{
  ////////////////////////////
  // CAD MODELS SCENE
  ////////////////////////////

  private _cadModel: CadModel;

  private _cadArchive: CadArchive;

  private _cadFbxSceneGraphParser: CadFbxSceneGraphParser;

  ////////////////////////////
  // MISC
  ////////////////////////////

  /**
   * This object will hold runtime data of the converted CAD model (so it will be
   * available AFTER the conversion is over). This object isn't currently
   * used anyhow, but it may be useful as it will still contain
   * individual (original) meshes in .allCadStandardMeshes and in
   * .allCadWireframeMeshes even if we have performed mesh merging (that's
   * because even though we have merged meshes together, we have never updated
   * neither runtimeData.allCadStandardMeshes, nor runtimeData.allCadWireframeMeshes).
   */
  private _runtimeDataOfConvertedCadModelBackup: CadModel["userData"]["runtimeData"];

  ////////////////////////////

  /**
   * TRUE if we're inside node.js-like environment (e.g. Node.js itself, but
   * also Electron).
   */
  private readonly _nodeJsLikeEnvironment: boolean = true;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // currently empty
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // CAD MODEL CREATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a CAD model based on the given options.
   *
   * It's better if you don't call this method directly and rather invoke it
   * from the main Converter class (Converter.convertModel() ), since CadConverter
   * doesn't create model manifest file (which is necessary for model to load
   * in our 3D viewer app).
   *
   * @see Converter#convertModel
   * @returns   CAD model as three.js object that can be rendered (and also serialized!), CAD manifest file
   */
  async createCadModel (
    {
      // --- INPUT ---
      cadArchiveFilepath,

      // --- CONVERSION ---
      resolveMeshMaterials = true,
      wireframeThresholdAngle = 1,
      optimizeOutputByMeshMerging = true,

      // --- OUTPUT ---
      convertedCadModelName,
      convertedCadModelPublicName,

      convertedCadModelOutputRootDirectory,

      saveConvertedCadModelAsFile = true,
      saveConvertedCadModelFromBrowser = false,
    }: {
      /**
       * URL to the CAD archive (file exported from Revit add-in).
       */
      cadArchiveFilepath: string,


      /**
       * If TRUE, converter will try to match meshes in CAD model to corresponding
       * layers. If successful, it will make meshes to have appropriate colors.
       *
       * If omitted, it defaults to TRUE. You normally don't want to set this
       * option to false because then all meshes will have dummy default (gray)
       * material and you won't be able to turn layers on/off, but it may be
       * useful for development.
       */
      resolveMeshMaterials?: boolean,

      /**
       * We generate wireframe meshes for all CAD meshes in the CAD model, and
       * this option specifies angle threshold used in that process.
       *
       * If omitted, it defaults to 1 degree. You shouldn't modify it if you
       * don't have a very good reason to, since setting this higher than 1 degree
       * may result in an incomplete wireframe mesh.
       */
      wireframeThresholdAngle?: number,

      /**
       * If TRUE, meshes that share same materials (i.e. typically those that are
       * in the same layer) will be merged into one big mesh. This is
       * a performance optimization which allows us to achieve high framerate.
       *
       * If omitted, it defaults to TRUE. You shouldn't set it to FALSE since
       * then the framerate will suck (it will be like 10 FPS). However, setting
       * it to FALSE may be useful during development/debugging.
       */
      optimizeOutputByMeshMerging?: boolean,


      /**
       * Internal name of the CAD model.
       *
       * If omitted, it will default to the base name of the DXF file (so if the
       * DXF file is "my_cad_model.dxf", it will default to "my_cad_model").
       *
       * @see CadConverter#_outputConvertedCadModel
       */
      convertedCadModelName?: string,

      // FIXME rename to title or something like that? so it matches implementation in UI
      /**
       * Name of the CAD model for purposes of displaying (for example, in
       * titles and such), e.g. "Muzeum Hradec Králové".
       *
       * May be omitted.
       *
       * @see CadConverter#_outputConvertedCadModel
       */
      convertedCadModelPublicName?: string,

      /**
       * @see CadConverter#_outputConvertedCadModel
       */
      convertedCadModelOutputRootDirectory: string,


      /**
       * If omitted, it will default to TRUE.
       *
       * @see CadConverter#_outputConvertedCadModel
       */
      saveConvertedCadModelAsFile?: boolean,

      /**
       * If omitted, it will default to FALSE.
       *
       * @see CadConverter#_outputConvertedCadModel
       */
      saveConvertedCadModelFromBrowser?: boolean,
    }
  )
  {
    //////////////////////////////////////////////////////////////
    // CONVERSION
    //////////////////////////////////////////////////////////////

    await logActionStart (convlog, "cad_model_creation", "CAD model creation");

    let cadModel = await this._convertCadModel ({
      cadArchiveFilepath,
      wireframeThresholdAngle,
      optimizeOutputByMeshMerging,
    });

    //////////////////////////////////////////////////////////////
    // OUTPUT
    //////////////////////////////////////////////////////////////

    const convertedCadModelName_inferred = path.basename (cadArchiveFilepath, `.${CAD_ARCHIVE_EXTENSION}`);

    const {cadModelManifestFile} = await this._outputConvertedCadModel ({
      convertedCadModel: cadModel,

      convertedCadModelName: convertedCadModelName || convertedCadModelName_inferred,
      convertedCadModelPublicName: convertedCadModelPublicName,

      outputRootDirectory: convertedCadModelOutputRootDirectory,

      saveAsFile: saveConvertedCadModelAsFile,
      saveFromBrowser: saveConvertedCadModelFromBrowser,
    });

    const duration = await logActionEnd (convlog, "cad_model_creation");

    convlog.info("\n\n");

    //////////////////////////////////////////////
    // VISUALIZATION
    //////////////////////////////////////////////

    // TODO Maybe kill this entire block? It would be better if we load CAD files from disk/web location in DOtviewer always, even when we decide we want to visualize now the converted CAD model (in iframe)
    // TODO: This will can be killed if we manage to execute/server Dotviewer through http-server from within Electron.

    if (!this._nodeJsLikeEnvironment)
    {
      // Remove runtime data from CAD model, but remember it, as it may be useful
      // for development/debugging.
      this._runtimeDataOfConvertedCadModelBackup = cadModel.userData.runtimeData;

      // Note: the runtime data was wiped out before the cad model as serialized,
      // and later "revived". In other words, serialized cad model doesn't
      // contain runtime data.

      // However, now we delete it again. Why is that? It's because if we, for
      // example, decide to display converted CAD model in Electron desktop app
      // after the conversion by passing the object itself to the Dotviewer app
      // (instead of letting the app load the CAD model from disk), it's better
      // that the CAD model doesn't contain runtime data, since Dotviewer app
      // initializes runtime data after deserialization. We would need to add
      // a bunch of another ifs to ensure that it won't initialize runtime data
      // and it would just complicate the code. So we delete it (and let
      // Dotviewer init runtime data from info in CAD model like normally).

      delete cadModel.userData.runtimeData;

      console.debug("Original CAD standard meshes: ", this._runtimeDataOfConvertedCadModelBackup.allCadStandardMeshes);
      console.debug("Original CAD wireframe meshes: ", this._runtimeDataOfConvertedCadModelBackup.allCadWireframeMeshes);
    }

    //////////////////////////////////////////////

    return {
      conversionInfo:
        {
          duration: duration,
        },

      conversionResult:
        {
          cadModel,
          cadModelManifestFile,
        },
    };
  }

  //////////////////////////////////////////////////////////////////////////////
  // CONVERSION PROCESS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a runtime format for CAD model suitable for visualization from
   * provided CAD archive file. The archive file contains several FBX files
   * (each FBX file represents one layer, e.g. "layer_CV.fbx" contains objects
   * that belong to CV layer) and JSON with information about layers (layer
   * names and their colors).
   *
   * @returns   CAD model as three.js object that can be rendered (and also serialized!)
   */
  private async _convertCadModel (
    {
      cadArchiveFilepath,
      wireframeThresholdAngle,
      optimizeOutputByMeshMerging,
    }:
      {
        cadArchiveFilepath: string,
        wireframeThresholdAngle: number,
        optimizeOutputByMeshMerging: boolean,
      })
  {
    //logActionStart (convlog, "cad_model_conversion", "CAD model conversion");

    ///////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////

    if (!cadArchiveFilepath || !fse.pathExistsSync (cadArchiveFilepath))
    {
      const err = `Cannot process CAD model - path to CAD archive file hasn't been given or it's invalid (given path: '${cadArchiveFilepath}'). Please provide a valid filepath for CAD archive file.`;

      convlog.error(err);

      throw new Error(err);
    }

    ///////////////////////////////////////////
    // INFO
    ///////////////////////////////////////////

    convlog.info ("***** CAD MODEL CONVERSION INFO *****\n");
    convlog.info ("--- Conversion input options ---");
    convlog.info(`CAD archive file: '${cadArchiveFilepath}'`);
    convlog.info(`Wireframe meshes generation - threshold angle: ${wireframeThresholdAngle}°`);
    convlog.info(`Optimize by mesh merging: ${optimizeOutputByMeshMerging}`);
    convlog.info("---\n");

    ///////////////////////////////////////////
    // DOWNLOAD CAD ARCHIVE
    ///////////////////////////////////////////

    await logActionStart (convlog, "loading_cad_archive", "Loading CAD archive file");

    const cadArchive = await this._loadAndParseCadArchiveFromDisk (
      {
        cadArchiveFilepath,
      });
    this._cadArchive = cadArchive;

    await logActionEnd (convlog, "loading_cad_archive");

    ///////////////////////////////////////////
    // PARSE FBX FILES AND OBTAIN CAD MODEL
    ///////////////////////////////////////////

    this._cadFbxSceneGraphParser = new CadFbxSceneGraphParser();

    this._cadModel = await this._cadFbxSceneGraphParser.parseFbxOfLayersAndObtainCadModel ({
      cadArchive,
      wireframeThresholdAngle,
      optimizeOutputByMeshMerging,
    });

    ///////////////////////////////////////////
    // MESH INFO CREATION AND MERGING
    ///////////////////////////////////////////

    await logActionStart (convlog, "mesh_info_creation_and_merging", "Mesh info creation and mesh merging");

    this._createMeshInfoAndOptimizeMeshes ({
      cadModel: this._cadModel,
      optimizeOutputByMeshMerging: optimizeOutputByMeshMerging,
    });

    await logActionEnd (convlog, "mesh_info_creation_and_merging");

    ///////////////////////////////////////////
    // CLEANING CAD SCENE GRAPH
    ///////////////////////////////////////////

    await logActionStart (convlog, "cleaning_cad_scene_graph", "Cleaning scene graph (removing empty nodes)");

    const removedNodes = removeEmptyNodesFromCadModel (this._cadModel);

    convlog.info(`Removed ${removedNodes.length} empty nodes from the CAD scene graph.`);
    console.log("The following empty nodes from CAD scene graph were removed: ", removedNodes);

    await logActionEnd (convlog, "cleaning_cad_scene_graph");

    //////////////////////////////////////////////

    //logActionEnd (convlog, "cad_model_conversion");

    return this._cadModel;
  }

  /////////////////////////////////////////////////////////////
  // CAD FILES DOWNLOAD
  /////////////////////////////////////////////////////////////

  /**
   * Loads CAD archive file and parses it into our internal data structure.
   *
   * @returns CAD archive internal data structure
   */
  private async _loadAndParseCadArchiveFromDisk (
    {
      cadArchiveFilepath,
    }:
      {
        cadArchiveFilepath: string,
      })
  {
    /////////////////////////////////////////////
    // LOAD AND UNZIP ARCHIVE
    /////////////////////////////////////////////

    const zip = await CadConverter.loadAndUnzipCadArchive ({
      cadArchiveFilepath,
    });

    // same as zip variable, but the root is
    // now at CAD_EXPORT_DATA_DIRECTORY_IN_CAD_ARCHIVE directory
    const cadDataZip = zip.folder (CAD_EXPORT_DATA_DIRECTORY_IN_CAD_ARCHIVE);

    /////////////////////////////////////////////
    // EXTRACT LAYER INFO
    /////////////////////////////////////////////

    let layerInfoInCadArchiveFileAsString: string;
    try
    {
      layerInfoInCadArchiveFileAsString = await cadDataZip.file (LAYER_INFO_IN_CAD_ARCHIVE_FILENAME).async ("text");
    }
    catch (err)
    {
      convlog.error (`Cannot retrieve layer info file from CAD archive.`);

      throw new Error (err);
    }

    const layerInfoInCadArchiveFile: LayersInfoInCadArchiveFile = JSON.parse (layerInfoInCadArchiveFileAsString);

    convlog.info(`Layer info in CAD archive: ${JSON.stringify(layerInfoInCadArchiveFile, null, 2)}`);

    /////////////////////////////////////////////
    // INIT CAD ARCHIVE OBJECT (LAYERS INIT)
    /////////////////////////////////////////////

    const cadArchive: CadArchive =
      {
        layers: {},
      };

    // important to use for..of instead of foreach, otherwise await would not
    // work as expected
    for (const layerName of Object.keys (layerInfoInCadArchiveFile))
    {
      const curLayerInfoInCadArchiveFile: LayerInfoInCadArchiveFile = layerInfoInCadArchiveFile[layerName];

      let fbxFile: ArrayBuffer;
      try
      {
        fbxFile = await cadDataZip.file (curLayerInfoInCadArchiveFile.layerFile).async ("arraybuffer");
      }
      catch (err)
      {
        convlog.error (`Cannot retrieve FBX file '${curLayerInfoInCadArchiveFile.layerFile}' from CAD archive.`);

        continue;
      }

      cadArchive.layers[layerName as string] =
        {
          layerName: layerName,
          layerColor: curLayerInfoInCadArchiveFile.layerColor,
          fbxFile: fbxFile,
        };
    }

    return cadArchive;
  }

  /////////////////////////////////////////////////////////////
  // MESH INFO AND OPTIMIZATION
  /////////////////////////////////////////////////////////////

  // A-FLOR-LEVL geo: Import Symbol location <Not Shared> [2876]_[2790] Geometry
  // temp2.find(geo => geo.name.includes("[2876]_[2790]"))
  // 108 elements in position, starting with -75.7317123413086, -186.94386291503906, 1.4074803590774536, -75.7317123413086, -193.98475646972656, 1.4074803590774536, -25.592926025390625
  // count 36 (item size 3)

  // geo: 49D9DFB8-A69A-4921-B25F-C9679CD28B12
  // mat: 4648EE22-CE88-4C6A-A896-58012764E785
  // bounding: 25.34

  /*
  -75.7317123413086
1
:
-186.94386291503906
2
:
1.4074803590774536
3
:
-75.7317123413086
4
:
-193.98475646972656
5
:
1.4074803590774536
6
:
-25.592926025390625
7
:
-193.98475646972656
8
:
-0.6496062874794006
9
:
-75.7317123413086
10
:
-186.94386291503906
11
:
1.4074803590774536
12
:
-25.592926025390625
13
:
-193.98475646972656
14
:
-0.6496062874794006
15
:
-25.592926025390625
16
:
-186.94386291503906
17
:
-0.6496062874794006
18
:
-25.592926025390625
19
:
-193.98475646972656
20
:
-1.142146348953247
21
:
-75.7317123413086
22
:
-193.98475646972656
23
:
0.9149402976036072
24
:
-75.7317123413086
25
:
-186.94386291503906
26
:
0.9149402976036072
27
:
-25.592926025390625
28
:
-193.98475646972656
29
:
-1.142146348953247
30
:
-75.7317123413086
31
:
-186.94386291503906
32
:
0.9149402976036072
33
:
-25.592926025390625
34
:
-186.94386291503906
35
:
-1.142146348953247
36
:
-25.592926025390625
37
:
-193.98475646972656
38
:
-0.6496062874794006
39
:
-75.7317123413086
40
:
-193.98475646972656
41
:
1.4074803590774536
42
:
-75.7317123413086
43
:
-193.98475646972656
44
:
0.9149402976036072
45
:
-25.592926025390625
46
:
-193.98475646972656
47
:
-0.6496062874794006
48
:
-75.7317123413086
49
:
-193.98475646972656
50
:
0.9149402976036072
51
:
-25.592926025390625
52
:
-193.98475646972656
53
:
-1.142146348953247
54
:
-25.592926025390625
55
:
-186.94386291503906
56
:
-0.6496062874794006
57
:
-25.592926025390625
58
:
-193.98475646972656
59
:
-0.6496062874794006
60
:
-25.592926025390625
61
:
-193.98475646972656
62
:
-1.142146348953247
63
:
-25.592926025390625
64
:
-186.94386291503906
65
:
-0.6496062874794006
66
:
-25.592926025390625
67
:
-193.98475646972656
68
:
-1.142146348953247
69
:
-25.592926025390625
70
:
-186.94386291503906
71
:
-1.142146348953247
72
:
-75.7317123413086
73
:
-186.94386291503906
74
:
0.9149402976036072
75
:
-75.7317123413086
76
:
-186.94386291503906
77
:
1.4074803590774536
78
:
-25.592926025390625
79
:
-186.94386291503906
80
:
-0.6496062874794006
81
:
-75.7317123413086
82
:
-186.94386291503906
83
:
0.9149402976036072
84
:
-25.592926025390625
85
:
-186.94386291503906
86
:
-0.6496062874794006
87
:
-25.592926025390625
88
:
-186.94386291503906
89
:
-1.142146348953247
90
:
-75.7317123413086
91
:
-193.98475646972656
92
:
1.4074803590774536
93
:
-75.7317123413086
94
:
-186.94386291503906
95
:
1.4074803590774536
96
:
-75.7317123413086
97
:
-186.94386291503906
98
:
0.9149402976036072
99
:
-75.7317123413086
100
-193.98475646972656
101
:
1.4074803590774536
102
:
-75.7317123413086
103
:
-186.94386291503906
104
:
0.9149402976036072
105
:
-75.7317123413086
106
:
-193.98475646972656
107
:
0.9149402976036072
   */

  /**
   * Creates an information object for each CAD mesh that holds important
   * information about the mesh - this object is used mainly for picking
   * purposes, i.e. we use it to display picked mesh e.g. in highlighted color.

   * If passed optimization flag is true, we also merge meshes with the same
   * material (same layer) into one large mesh and create mapping info that
   * allows us to map triangles of merged mesh back to original meshes
   * (using that info, it's possible to dynamically reconstruct any
   * individual mesh from the big merged mesh, which is useful for said
   * highlighting during picking; if optimization is false, the mapping "points"
   * to original meshes, and we don't need to do a dynamic reconstruction, since
   * all meshes still exists as individual objects).
   */
  private _createMeshInfoAndOptimizeMeshes (
    {
      cadModel,
      optimizeOutputByMeshMerging,
    }:
      {
        cadModel: CadModel,
        optimizeOutputByMeshMerging: boolean,
      }
  )
  {
    // // TODO tmp off
    // return;

    // const sharedMap = _findSharedGeometriesAmongMeshes (cadModel.userData.runtimeData.allCadStandardMeshes);
    //
    // console.log("SHARED MESHES GEO MAP:");
    //
    // //const withLevl = [];
    //
    // for (const [sharedGeo,meshes] of sharedMap)
    // {
    //   const meshNames = meshes.map(mesh => mesh.name);
    //   const meshNamesStr = meshNames.join(",\n");
    //
    //   if (meshes.some(mesh => mesh.name.includes("A-FLOR-LEVL")))
    //   {
    //     console.log (sharedGeo);
    //     console.log (meshes);
    //   }
    //
    //   //console.log(sharedGeo, ": " + meshNamesStr);
    // }
    //
    // console.log("the map:");
    // console.log(sharedMap);



    if (optimizeOutputByMeshMerging)
    {
      // merge meshes into one big mesh (mesh info will be created during mesh
      // merging process)
      mergeMeshesWithSameMaterial ({
        allCadStandardMeshes: cadModel.userData.runtimeData.allCadStandardMeshes,
        allCadWireframeMeshes: cadModel.userData.runtimeData.allCadWireframeMeshes,
        cadMeshesNode: cadModel.userData.runtimeData.cadMeshesNode,
        cadModel: cadModel,
      });
    }
    else
    {
      // just create mesh info for each mesh

      createCadMeshInfo ({
        cadModel: cadModel,
        cadMeshes: cadModel.userData.runtimeData.allCadStandardMeshes,
      });

      createCadMeshInfo ({
        cadModel: cadModel,
        cadMeshes: cadModel.userData.runtimeData.allCadWireframeMeshes,
      });
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // CONVERSION OUTPUT
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Saves the converted CAD model and CAD manifest to the disk. If in browser
   * environment, it may instead launch "Save as..." dialog with files.
   */
  private async _outputConvertedCadModel (
    {
      convertedCadModel,

      convertedCadModelName,
      convertedCadModelPublicName,

      outputRootDirectory,

      saveAsFile,
      saveFromBrowser = false,
    }: {
      convertedCadModel: CadModel,

      /**
       * Should be named after the CAD model, e.g. "tovarna", "hk_museum" and
       * such. The name should be safe, i.e. contain only safe characters - english
       * alphabet, no spaces, no special characters and such; in other words,
       * choose a name like you would choose for a file.
       */
      convertedCadModelName: string,

      /**
       * Name of the CAD model. May be displayed in titles and such. It's
       * better if you provide such a name, but it's not required. The name
       * can be an arbitrary string (with spaces and regional characters), but
       * try to keep it short, e.g. "Abandoned factory",
       * "Hradec Králové muzeum".
       */
      convertedCadModelPublicName: string,

      /**
       * Root directory where a directory with the entire converted CAD model
       * will be saved.
       */
      outputRootDirectory: string,

      /**
       * If TRUE, converted CAD model will be saved in its serialized form as
       * a file to the disk. Applicable only for node.js/Electron environment.
       */
      saveAsFile: boolean,

      /**
       * If TRUE, web browser dialog with the converted CAD model file in its
       * serialized form will be launched. Applicable only for web browser
       * environment.
       *
       * Note: Beware that if the serialized file is big (dunno, > 10 MB?), the
       * operation may not succeed (allocation error).
       */
      saveFromBrowser: boolean,
    },
  )
  {
    await logActionStart (convlog, "saving_cad_model", "Saving CAD model");

    //////////////////////////////////////////////////////////////
    // PATHS/NAMES CONSTRUCTION
    //////////////////////////////////////////////////////////////

    // e.g. "C:/models/hk_museum/cad/data/cad.json"
    // (where outputRootDirectory = "C:/models/hk_museum/cad/")
    const cadModelFileFullPath = path.join (
      outputRootDirectory,
      CAD_MODEL_DATA_DIRECTORY_NAME,
      CAD_MODEL_FILENAME,
    );

    // e.g. "C:/models/hk_museum/cad/cadmanifest.json"
    // (where outputRootDirectory = "C:/models/hk_museum/cad/")
    const cadModelManifestFileFullPath = path.join (
      outputRootDirectory,
      CAD_MODEL_MANIFEST_FILENAME,
    );

    //////////////////////////////////////////////////////////////
    // SERIALIZE CONVERTED CAD MODEL
    //////////////////////////////////////////////////////////////

    const serializedCadModelAsString = serializeConvertedCadModel (convertedCadModel);

    //////////////////////////////////////////////////////////////
    // CREATE AND SERIALIZE CAD MANIFEST
    //////////////////////////////////////////////////////////////

    const cadModelManifestFile = this._createCadModelManifest (
      {
        cadModelName      : convertedCadModelName,
        cadModelPublicName: convertedCadModelPublicName,
      });

    // stringify into human-readable JSON, we don't need those few extra bytes
    // and it would be more pleasant to inspect human-readable JSONs
    const serializedCadModelManifestFile = JSON.stringify (cadModelManifestFile, null, 2);

    //////////////////////////////////////////////////////////////
    // OUTPUT
    //////////////////////////////////////////////////////////////

    if (saveAsFile)
    {
      try
      {
        fse.outputFile (cadModelManifestFileFullPath, serializedCadModelManifestFile);
      }
      catch (err)
      {
        const errMsg = `Cannot save CAD model manifest to disk to location '${cadModelManifestFileFullPath}'. Error: '${err.toString()}'`;

        convlog.error(errMsg);

        throw new Error (errMsg);
      }

      try
      {
        fse.outputFile (cadModelFileFullPath, serializedCadModelAsString);
      }
      catch (err)
      {
        const errMsg = `Cannot save CAD model to disk to location '${cadModelFileFullPath}'. Error: '${err.toString()}'`;

        convlog.error(errMsg);

        throw new Error (errMsg);
      }
    }

    if (saveFromBrowser)
    {
      if (this._nodeJsLikeEnvironment)
      {
        console.warn ("Cannot save from browser - the app runs in node.js environment. This isn't a problem, it just means you mistakenly passed an invalid option.");
      }
      else
      {
        console.log (`Saving converted CAD model and CAD manifest from browser. Please be aware that this operation may fail if the converted model is too big.`);

        downloadStringAsTextFile (serializedCadModelManifestFile, CAD_MODEL_MANIFEST_FILENAME);
        downloadStringAsTextFile (serializedCadModelAsString, CAD_MODEL_FILENAME);
      }
    }

    await logActionEnd (convlog, "saving_cad_model");

    //////////////////////////////////////////////////////////////

    return {
      cadModelManifestFile: cadModelManifestFile,
      cadModel: convertedCadModel,
    };
  }

  /**
   * Creates a CAD model manifest.
   *
   * @returns object that represent CAD model manifest file
   */
  private _createCadModelManifest (
    {
      cadModelName,
      cadModelPublicName,
    }:
      {
        cadModelName: string,
        cadModelPublicName: string,
      })
  {
    const cadModelManifestFile: CadModelManifestFile =
      {
        cadModelName: cadModelName,
        cadModelPublicName: cadModelPublicName,

        cadModelDir       : CAD_MODEL_DATA_DIRECTORY_NAME,
        cadModelFile      : CAD_MODEL_FILENAME,
      };

    if (!cadModelPublicName)
    {
      delete cadModelManifestFile.cadModelPublicName;
    }

    return cadModelManifestFile;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Loads CAD archive file from disk, unzips it and also verifies it's actually
   * a CAD archive.
   *
   * @returns JSZip instance with CAD archive
   */
  private static async loadAndUnzipCadArchive (
    {
      cadArchiveFilepath,
    }:
      {
        cadArchiveFilepath: string,
      }
  ): Promise<JSZip>
  {
    /////////////////////////////////////////////
    // LOAD ZIP FILE ARCHIVE
    /////////////////////////////////////////////

    let zipFile: Buffer;
    try
    {
      zipFile = await fse.readFile (cadArchiveFilepath);
    }
    catch (err)
    {
      convlog.error (`Cannot load zip file '${cadArchiveFilepath}'. Error: '${err.toString()}'`);

      throw new Error (err);
    }

    /////////////////////////////////////////////
    // UNZIP ARCHIVE
    /////////////////////////////////////////////

    const zip: JSZip = new JSZip ();

    try
    {
      await zip.loadAsync (zipFile.buffer);
    }
    catch (err)
    {
      convlog.error (`Cannot unzip content of file '${cadArchiveFilepath}'. Error: '${err.toString()}'`);

      throw new Error (err);
    }

    /////////////////////////////////////////////
    // VERIFY IT'S A CAD ARCHIVE
    /////////////////////////////////////////////

    // We now check the existence of layer info file JSON in
    // the cad export directory in the zip. This may be treated as
    // a validity check whether the CAD archive is really a CAD archive.
    const containsLayerInfo: boolean = Object.keys (zip.files).some ((filename: string) =>
    {
      return (filename === LAYER_INFO_FILE_IN_CAD_ARCHIVE_PATH);
    });

    if (!containsLayerInfo)
    {
      const errorMsg = `CAD archive file '${cadArchiveFilepath}' doesn't contain layer info file JSON at '${LAYER_INFO_FILE_IN_CAD_ARCHIVE_PATH}'. The CAD archive is either not a CAD archive, or the layer info file is missing. Please provide a valid CAD archive with layer info file.`;

      convlog.error (errorMsg);

      console.log("CAD archive: ", zip);

      throw new Error (errorMsg);
    }

    return Promise.resolve (zip);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CadConverter};
