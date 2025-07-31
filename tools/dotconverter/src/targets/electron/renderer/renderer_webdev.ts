/**
 * This is entry point for the so-called webdev converter - when the conversion
 * is finished, the converted CAD model is passed by 3D viewer app (the viewer is
 * loaded through an iframe), i.e. 3D viewer app will receive the converted CAD
 * model from the memory.
 *
 * It's possible to convert point cloud in webdev converter, but since converted
 * point cloud consists of MANY files which must be present somewhere on the disk
 * (unlike converted CAD model, which is a single file), it's not possible to
 * pass point cloud as in-memory object like we do with CAD model.
 *
 * Typically, you don't use this kind of converter, it's better to use either
 * the node.js or the regular desktop version of the converter and then launch
 * 3D viewer app (by passing the produced manifest file) - it will load model
 * from disk. However, this webdev app is useful for the actual development of
 * the CAD portion of converter, since we can still access converter class
 * and all its variables.
 *
 * IMPORTANT:
 * The 3D viewer app which is loaded into the iframe must have been compiled for
 * developer audience (that's not the same as dev build).
 */

////////////////////////////////////////////////////////////////////////////////

import {PointCloudManifestFile} from "../../../../../../app/src/viewer/js/point/PointCloudManifestFile";
import {CadModelManifestFile} from "../../../converter/types";
import {Converter} from "../../../converter/Converter";
import {ModelManifestFile} from "../../../../../../app/src/types/types";
import {CadModel} from "../../../converter/cad/cad_model/CadModel";
import {
  EXAMPLE_CAD_DXF_TO_CONVERT_PATH__ELECTRON_APP,
  EXAMPLE_CAD_FBX_TO_CONVERT_PATH__ELECTRON_APP
} from "../constants";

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

  // possible to convert point cloud in webdev, but we don't do that
  pointCloudConversionOpts: undefined,

  cadConversionOpts:
    {
      cadDxfFilepath: EXAMPLE_CAD_DXF_TO_CONVERT_PATH__ELECTRON_APP,
      cadFbxFilepath: EXAMPLE_CAD_FBX_TO_CONVERT_PATH__ELECTRON_APP,

      convertedCadModelName      : "cad_regions",
      convertedCadModelPublicName: "CAD regions",

      resolveMeshMaterials        : true,
      optimizeOutputByMeshMerging: true,

      saveConvertedCadModelFromBrowser: false,
    },

  // possible to convert point cloud in webdev, but we don't do that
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
