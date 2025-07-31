/**
 * This is CLI node.js app that is able to launch Dotconverter.
 */

// You can test CLI app with the following command:
// node dotconverter --model-name test_model_podelusy_and_regions --model-public-name 'Test Model Podelusy and Regions' --output-directory ./ --output-into-subdirectory-named-after-model true --convert-pointcloud true --convert-cad true --pointcloud-converter-program-path ./extra_resource/pointcloud_converter_program/windows_x64/PotreeConverter.exe --pointcloud-input-path ./extra_resource/examples_to_convert/pointclouds/podelusy_teren_dotviewer.txt --pointcloud-column-format xyzXYZ --cad-dxf-filepath ./extra_resource/examples_to_convert/cads/sample_tonda_regions_and_surfaces.dxf --cad-fbx-filepath ./extra_resource/examples_to_convert/cads/sample_tonda_regions_and_surfaces.fbx

////////////////////////////////////////////////////////////////////////////////

import {Converter} from "../../converter/Converter";
import {
  EXAMPLE_CAD_DXF_TO_CONVERT_PATH__NODEJS_APP,
  EXAMPLE_CAD_FBX_TO_CONVERT_PATH__NODEJS_APP,
  EXAMPLE_POINTCLOUD_TO_CONVERT_PATH__NODEJS_APP,
  POINTCLOUD_CONVERTER_PROGRAM_PATH__NODEJS_APP
} from "./constants";
import {
  converterNodeCliArgumentsParser,
  mapToConverterOptions
} from "./cliArgumentsParsing";

////////////////////////////////////////////////////////////////////////////////

// Parse CLI arguments and transform them into options object that can be
// passed into our converter.
const args = converterNodeCliArgumentsParser.parseArgs();
const converterOpts = mapToConverterOptions (args);

const converter = new Converter();

// Launch the conversion.
try
{
  converter.convertModel (converterOpts);
}
catch (err)
{
  console.error (err);
}

////////////////////////////////////////////////////////////////////////////////

// (this is how we can invoke the conversion directly from code - don't delete):

// try
// {
//   converter.convertModel ({
//     modelName: "test_model_podelusy_and_regions",
//     modelPublicName: "Test Model Podelusy and Regions",
//     outputDirectory: "./",
//     outputIntoSubdirectoryNamedAferModel: true,
//
//     pointCloudConversionOpts:
//       {
//         converterProgramPath: POINTCLOUD_CONVERTER_PROGRAM_PATH,
//         pointCloudInputFilepath: EXAMPLE_POINTCLOUD_TO_CONVERT_PATH,
//         columnFormatValue: "xyzXYZ",
//       },
//
//     cadConversionOpts:
//       {
//         cadDxfFilepath: EXAMPLE_CAD_DXF_TO_CONVERT_PATH,
//         cadFbxFilepath: EXAMPLE_CAD_FBX_TO_CONVERT_PATH,
//
//         convertedCadModelName: "cad_regions",
//         convertedCadModelPublicName: "CAD regions",
//
//         resolveMeshMaterials: true,
//         optimizeOutputByMeshMerging: true,
//       },
//
//     convertPointCloud: true,
//     convertCad: false,
//     generateModelManifest: false,
//   });
// }
// catch (err)
// {
//   console.error (err);
// }
