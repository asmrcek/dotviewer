// TODO delete the file

/**
 * This is entry point for WebDev converter, i.e. the converter that runs
 * directly in the browser window. When the conversion is finished, the
 * produced CAD model is loaded by 3D viewer app (the viewer is loaded through
 * an iframe). It's not possible to convert point cloud in webdev converter,
 * since converted point cloud consists of MANY files which must be present
 * somewhere on the disk (unlike converted CAD model, which is a single file,
 * and can be hold in memory /thus also passed around/).
 *
 * Typically, you don't use this kind of converter, since running conversion
 * in a browser is slow. However, it's useful for the actual development of the
 * converter itself, since we can still access converter class and all its
 * variables.
 *
 * IMPORTANT:
 * The 3D viewer app which is loaded into iframe must have been compiled for
 * developer audience (that's not same as dev build).
 */

////////////////////////////////////////////////////////////////////////////////

import {ModelManifestFile} from "../../../../../app/src/types/types";
import {PointCloudManifestFile} from "../../../../../app/src/viewer/js/point/PointCloudManifestFile";
import {CadModelManifestFile} from "../../converter/types";
import {CadModel} from "../../converter/cad/cad_model/CadModel";
import {CadConverter} from "../../converter/cad/converter/CadConverter";
import {Converter} from "../../converter/Converter";
import {
  EXAMPLE_CAD_DXF_TO_CONVERT_PATH__WEBDEV_APP,
  EXAMPLE_CAD_FBX_TO_CONVERT_PATH__WEBDEV_APP
} from "./constants";

////////////////////////////////////////////////////////////////////////////////

export type WebDevConverterInfoForViewer =
  {
    pathToViewerHtml: string,

    modelManifestFile: ModelManifestFile,
    cadManifestFile?: CadModelManifestFile,
    pointCloudManifestFile?: PointCloudManifestFile,
    cadModel: CadModel,
  };

////////////////////////////////////////////////////////////////////////////////

//const cadConverter = new CadConverter();

const converter = new Converter();

// @ts-ignore
window.converter = converter;

converter.convertModel ({
  modelName                           : "test_model_regions",
  modelPublicName                     : "Test Model Regions",
  outputDirectory                     : "./",
  outputIntoSubdirectoryNamedAferModel: true,

  // not possible to convert point cloud in webdev
  pointCloudConversionOpts: undefined,

  cadConversionOpts:
    {
      cadDxfFilepath: EXAMPLE_CAD_DXF_TO_CONVERT_PATH__WEBDEV_APP,
      cadFbxFilepath: EXAMPLE_CAD_FBX_TO_CONVERT_PATH__WEBDEV_APP,

      convertedCadModelName      : "cad_regions",
      convertedCadModelPublicName: "CAD regions",

      resolveMeshMaterials        : true,
      optimizeOutputByMeshMerging: true,

      saveConvertedCadModelFromBrowser: false,
    },

  // not possible to convert point cloud in webdev
  convertPointCloud    : false,

  convertCad           : true,
  generateModelManifest: true,
}).then (converterResult =>
{
  // @ts-ignore
  window.cadConverter = converterResult.cadConverter;

  const webDevConverterInfoForViewer: WebDevConverterInfoForViewer =
    {
      pathToViewerHtml: "../../../../build/dotviewer.html?webdevConverter=true", // FIXME

      modelManifestFile: converterResult.modelManifestFile,
      cadManifestFile: converterResult.cadModelManifestFile,
      cadModel: converterResult.cadModel,
    };

  loadViewerToIframe (webDevConverterInfoForViewer);
}).catch (err =>
{
  console.error ("(webdev) Conversion of CAD model has failed. Error info: ", err);
});



// cadConverter.createCadModel ({
//   cadDxfFilepath: "../../../../../cad_models/sample_tonda_regions_and_surfaces.dxf",
//   cadFbxFilepath: "../../../../../cad_models/sample_tonda_regions_and_surfaces.fbx",
//
//   saveConvertedCadModelAsFile: false,
//   saveConvertedCadModelFromBrowser: false,
// }).then (res =>
// {
//   const webDevConverterInfoForViewer: WebDevConverterInfoForViewer =
//     {
//       pathToViewerHtml: "../../../../build/dotviewer.html?webdevConverter=true", // FIXME
//
//       modelManifestFile: res.modelManifestFile,
//       cadManifestFile: res.cadModelManifestFile,
//       cadModel: res.cadModel,
//     };
//
//   loadViewerToIframe (webDevConverterInfoForViewer);
// }).catch (err =>
// {
//   console.error ("(webdev) Conversion of CAD model has failed. Error info: ", err);
// });

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Loads 3D viewer application into dynamically created iframe element which is
 * inserted into the document.
 */
function loadViewerToIframe (webDevConverterInfoForViewer: WebDevConverterInfoForViewer)
{
  console.log("-------------------------");
  console.log("Iframe with viewer app will now be loaded.");

  const iframeElem = document.createElement("iframe");
  iframeElem.src = webDevConverterInfoForViewer.pathToViewerHtml;

  iframeElem.width = String (window.innerWidth);
  iframeElem.height = String (window.innerHeight);

  iframeElem.style.border = "0";
  iframeElem.style.position = "absolute";
  iframeElem.style.left = "0";
  iframeElem.style.top = "0";

  document.body.style.overflow = "none";

  // This is extremely important, otherwise viewer app won't be able to load
  // the model.
  // @ts-ignore
  window.webDevConverterInfoForViewer = webDevConverterInfoForViewer;

  iframeElem.addEventListener("load", () =>
  {
    // @ts-ignore
    window.viewerWindow = iframeElem.contentWindow;

    console.log("Iframe with viewer app loaded.");
  });

  document.body.appendChild (iframeElem);
}
