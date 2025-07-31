import argparse from "argparse";
import {ConversionOptsAPI} from "../../converter/types";

const ArgumentParser = argparse.ArgumentParser;

////////////////////////////////////////////////////////////////////////////////
// CLI ARGUMENTS PARSER INIT
////////////////////////////////////////////////////////////////////////////////

// The CLI argument parsing is quite clunky, mainly the mapToConverterOptions().
// I think we should use another library for argument parsing, but whatever,
// it's alright for now.

export const converterNodeCliArgumentsParser = new ArgumentParser ({
  version: "1.0.0",
  addHelp: true,
  description: "Launches conversion of model with point cloud and/or CAD into Dotviewer runtime format.",
});

export function mapToConverterOptions (converterCliArguments: any)
{
  const a = converterCliArguments;

  const conversionOpts: ConversionOptsAPI =
    {
      modelName: a.model_name,
      modelPublicName: a.model_public_name,
      outputDirectory: a.output_directory,
      outputIntoSubdirectoryNamedAferModel: (a.output_into_subdirectory_named_after_model ? a.output_into_subdirectory_named_after_model == "true" : undefined),

      pointCloudConversionOpts:
        {
          converterProgramPath: a.pointcloud_converter_program_path,
          pointCloudInputFilepath: a.pointcloud_input_path,
          columnFormatValue: a.pointcloud_column_format,
        },

      cadConversionOpts:
        {
          cadDxfFilepath: a.cad_dxf_filepath,
          cadFbxFilepath: a.cad_fbx_filepath,

          convertedCadModelName: a.cad_model_name,
          convertedCadModelPublicName: a.cad_model_public_name,

          resolveMeshMaterials: (a.cad_resolve_mesh_materials ? a.cad_resolve_mesh_materials == "true" : undefined),
          optimizeOutputByMeshMerging: (a.cad_optimize_output_by_mesh_merging ? a.cad_optimize_output_by_mesh_merging == "true" : undefined),
          wireframeThresholdAngle: a.cad_wireframe_threshold_angle ? Number (a.cad_wireframe_threshold_angle) : undefined,
        },

      convertPointCloud: (a.convert_pointcloud ? a.convert_pointcloud == "true" : undefined),
      convertCad: (a.convert_cad ? a.convert_cad == "true" : undefined),
      generateModelManifest: (a.generate_model_manifest ? a.generate_model_manifest == "true" : undefined),
    };

  // delete options which are undefined
  Object.keys (conversionOpts).forEach (key =>
  {
    if (typeof conversionOpts[key] === "undefined")
    {
      delete conversionOpts[key];
    }
  });

  return conversionOpts;
}

////////////////////////////////////////////////////////////////////////////////
// GENERAL (MODEL) CONVERSION OPTS
////////////////////////////////////////////////////////////////////////////////

converterNodeCliArgumentsParser.addArgument(
  [ "-n", "--model-name" ],
  {
    help: "Name of the model (e.g. 'my_model'). Don't use spaces and characters like <, >, :, / etc., stick to english alphabet and numbers.",
    required: true,
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--model-public-name"],
  {
    help: "Name of the model which may be used in titles and such. You can use non-english alphabet and spaces, even weird characters like <, >, (, ) etc.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "-o", "--output-directory"],
  {
    help: "Output directory for the conversion. May be additionally adjusted by '--output-into-subdirectory-named-after-model'.",
    required: true,
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--output-into-subdirectory-named-after-model"],
  {
    help: "If specified, a sub-directory named after '--model-name' will be created in output directory, and the conversion will be actually outputted into this sub-directory.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--convert-pointcloud" ],
  {
    help: "Specifies whether a point cloud of the model will be converted. Default is TRUE.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--convert-cad" ],
  {
    help: "Specifies whether a CAD of the model will be converted. Default is TRUE.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--generate-model-manifest" ],
  {
    help: "Specifies whether a model manifest file will be created. Default is TRUE.",
  }
);

////////////////////////////////////////////////////////////////////////////////
// POINT CLOUD CONVERSION OPTS
////////////////////////////////////////////////////////////////////////////////

converterNodeCliArgumentsParser.addArgument(
  [ "--pointcloud-converter-program-path" ],
  {
    help: "Path to C++ converter program which converts point cloud. Required.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--pointcloud-input-path" ],
  {
    help: "Path to the source point cloud that should be converted.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--pointcloud-column-format" ],
  {
    help: "Layout of columns in the source point cloud. Required only for non LAS/LAZ files, i.e. for txt, ply, xyz etc. Examples: 'xyzsssrgb' - first columns 1-3 in source file describe position, we don't care about columns 4-6, and columns 7-9 describe color. The converted point cloud will contain position and color attributes. Other possible chars in format: 'i' for intensity, 'X' and 'Y' and 'Z' for normals.",
  }
);

////////////////////////////////////////////////////////////////////////////////
// CAD CONVERSION OPTS
////////////////////////////////////////////////////////////////////////////////

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-model-name" ],
  {
    help: "Name of the CAD model (e.g. 'my_cad_model'). Don't use spaces and weird characters, use only english alphabet. If omitted, it will have same name as base name of the CAD's DXF file.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-model-public-name" ],
  {
    help: "Name of the CAD model that may be in titles and such, e.g. 'My Cad Model'.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-dxf-filepath" ],
  {
    help: "Path to the DXF file of the CAD.",
    required: true,
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-fbx-filepath" ],
  {
    help: "Path to the FBX file of the CAD.",
    required: true,
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-resolve-mesh-materials" ],
  {
    help: "If specified, conversion of CAD will try to match meshes to layers. Default is TRUE. You should leave this at default value.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-wireframe-threshold-angle" ],
  {
    help: "Number in degrees that is used for generating wireframe CAD meshes. Default is 1 degree. You should leave this at default value.",
  }
);

converterNodeCliArgumentsParser.addArgument(
  [ "--cad-optimize-output-by-mesh-merging" ],
  {
    help: "If specified, the converted CAD will be optimized for faster rendering. Default is TRUE. You should leave this at default value.",
  }
);
