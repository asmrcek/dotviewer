import fs from "fs";

import electron from 'electron';
const remote = electron.remote;
const app = remote.getGlobal('app');

import isDev from 'electron-is-dev';
import {
  getElectronAppPath,
  getElectronExtraResourcesPath
} from "../../../../../../utils/ElectronUtils";
import {CONVERTER_EXTRA_RESOURCE_DIR_NAME} from "../../../../config/config_variables";
import {Converter} from "../../../converter/Converter";
import {
  EXAMPLE_CAD_DXF_TO_CONVERT_PATH__ELECTRON_APP,
  EXAMPLE_CAD_FBX_TO_CONVERT_PATH__ELECTRON_APP,
  EXAMPLE_POINTCLOUD_TO_CONVERT_PATH__ELECTRON_APP,
  POINTCLOUD_CONVERTER_PROGRAM_PATH__ELECTRON_APP
} from "../constants";

import path from "path";

////////////////////////////////////////////////////////////////////////////////


// function loadViewerToIframe2 (pathToViewerHtml)
// {
//   console.log("-------------------------");
//   console.log("Iframe with viewer app will now be loaded.");
//
//   const iframeElem = document.createElement("iframe");
//   iframeElem.src = pathToViewerHtml;
//
//   iframeElem.width = String (window.innerWidth);
//   iframeElem.height = String (window.innerHeight);
//
//   iframeElem.style.border = "0";
//   iframeElem.style.position = "absolute";
//   iframeElem.style.left = "0";
//   iframeElem.style.top = "0";
//
//   document.body.style.overflow = "none";
//
//   // This is extremely important, otherwise viewer app won't be able to load
//   // the model.
//   // @ts-ignore
//   //window.webDevConverterInfoForViewer = webDevConverterInfoForViewer;
//
//   iframeElem.addEventListener("load", () =>
//   {
//     // @ts-ignore
//     //window.viewerWindow = iframeElem.contentWindow;
//
//     console.log("Iframe with viewer app loaded.");
//   });
//
//   document.body.appendChild (iframeElem);
// }
//
// //loadViewerToIframe2 ("C:/projects/web/job/dotviewer/application/browser/test2.html");
// loadViewerToIframe2 ("C:/projects/web/job/dotviewer/application/browser/dist/cad.html");

// production is true when we run packaged app via exe, it seems
if (isDev) {
  console.log('Running in development');
} else {
  console.log('Running in production');
}



// (commented out now we're prottyping UI)
// console.log("%c RESOURCE PATH: ", "color: blue", getElectronExtraResourcesPath (electron, CONVERTER_EXTRA_RESOURCE_DIR_NAME));
// console.log("App path: ", getElectronAppPath (electron));
// console.log("process cwd: ", process.cwd());
// console.log("dirname: ", __dirname);
//
// const elem = document.createElement("div");
// elem.innerHTML = "Click to convert!";
// document.body.appendChild(elem);
//
// elem.addEventListener("click", convert);
//
// const converter = new Converter();
//
// function convert()
// {
//   console.log("Output dir resolved: ", path.resolve ("./"));
//
//   try
//   {
//     converter.convertModel ({
//       modelName                           : "test_model_podelusy_and_regions",
//       modelPublicName                     : "Test Model Podelusy and Regions",
//       outputDirectory                     : "./",
//       outputIntoSubdirectoryNamedAferModel: true,
//
//       pointCloudConversionOpts:
//         {
//           converterProgramPath   : POINTCLOUD_CONVERTER_PROGRAM_PATH__ELECTRON_APP,
//           pointCloudInputFilepath: EXAMPLE_POINTCLOUD_TO_CONVERT_PATH__ELECTRON_APP,
//           columnFormatValue      : "xyzXYZ",
//         },
//
//       cadConversionOpts:
//         {
//           cadDxfFilepath: EXAMPLE_CAD_DXF_TO_CONVERT_PATH__ELECTRON_APP,
//           cadFbxFilepath: EXAMPLE_CAD_FBX_TO_CONVERT_PATH__ELECTRON_APP,
//
//           convertedCadModelName      : "cad_regions",
//           convertedCadModelPublicName: "CAD regions",
//
//           resolveMeshMaterials        : true,
//           optimizeOutputByMeshMerging: true,
//         },
//
//       convertPointCloud    : true,
//       convertCad           : true,
//       generateModelManifest: true,
//     });
//   }
//   catch (err)
//   {
//     console.error (err);
//   }
// }

import "../../../ui/index";
