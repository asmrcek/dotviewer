
////////////////////////////////////////////////////////////////////////////////
// CONVERSION OPTIONS API
////////////////////////////////////////////////////////////////////////////////

/**
 * Object with options that fully specifies conversion of a "model". Model may
 * consist of point cloud and/or CAD.
 */
import {CadModel} from "./cad/cad_model/CadModel";
import {ModelManifestFile} from "../../../../app/src/types/types";
import {CadConverter} from "./cad/converter/CadConverter";

export type ConversionOptsAPI =
  {
    /**
     * "Internal" name of the model. Should be a "safe string", i.e. without
     * spaces and dangerous characters like :, /, ^ and similar. A good example
     * of safe name is e.g. "museum_hradec_kralove", "factoryAtHill".
     */
    modelName: string;

    /**
     * Name of the model which may be displayed in titles and
     * such (e.g. "Museum Hradec Králové").
     */
    modelPublicName: string;

    /**
     * Directory where the converter will output stuff. If the .outputIntoSubdirectoryNamedAferModel
     * is TRUE, then the actual output directory will be outputDirectory/outputIntoSubdirectoryNamedAferModel/
     *
     * Examples (with absolute paths, but relative ones will work as well):
     *
     * outputDirectory = "C:/users/tonda/converted/"
     * outputIntoSubdirectoryNamedAferModel = false
     * modelName = "myModel"
     * --> converter will output stuff to "C:/users/tonda/converted/".
     *
     * outputDirectory = "C:/users/tonda/converted/"
     * outputIntoSubdirectoryNamedAferModel = true
     * modelName = "myModel"
     * --> converter will output stuff to "C:/users/tonda/converted/myModel/".
     */
    outputDirectory: string;

    /**
     * If TRUE, a sub-directory named after model (.modelName) will be created
     * inside the .outputDirectory, and converter will output everything into
     * such sub-directory.
     *
     * Default is TRUE.
     */
    outputIntoSubdirectoryNamedAferModel?: boolean,

    pointCloudConversionOpts?: PointCloudConversionOptsAPI,

    cadConversionOpts?: CadConversionOptsAPI,

    /**
     * Specifies whether a point cloud conversion (specified
     * by .pointCloudConversionOpts) shall be executed.
     *
     * Default is TRUE.
     */
    convertPointCloud?: boolean,

    /**
     * Specifies whether a CAD conversion (specified by .cadConversionOpts)
     * shall be executed.
     *
     * Default is TRUE.
     */
    convertCad?: boolean,

    /**
     * Specifies whether a manifest file for the whole model shall be created.
     *
     * Default is TRUE.
     */
    generateModelManifest?: boolean,
  };

/**
 * Object with options that fully specifies conversion of a CAD model.
 */
export type CadConversionOptsAPI =
  {
    cadArchiveFilepath: string,

    resolveMeshMaterials?: boolean,
    wireframeThresholdAngle?: number,
    optimizeOutputByMeshMerging?: boolean,

    /**
     * Internal name of the CAD model. May be omitted - in that case, a name
     * of the dxf file of the CAD will be used. So, for example, if the
     * cadDxfFilepath = "factory_cad_high.dxf", then the value will be
     * "factory_cad_high".
     */
    convertedCadModelName?: string,

    /**
     * Name of the CAD model for the purposes of displaying in titles and such.
     * May be omitted.
     */
    convertedCadModelPublicName?: string,

    /**
     * If TRUE, output of CAD conversion will be saved from browser (it will
     * launch "Save as..." dialog). Applicable only when application was
     * compiled for browser (i.e. webdev compilation target).
     */
    saveConvertedCadModelFromBrowser?: boolean,
  };

/**
 * Object with options that fully specifies conversion of a point cloud.
 */
export type PointCloudConversionOptsAPI =
  {
    /**
     * Path to C++ converter program which converts point cloud.
     */
    converterProgramPath?: string,

    /**
     * Path to the source point cloud that should be converted.
     */
    pointCloudInputFilepath: string,

    /**
     * If the source point cloud format isn't LAS/LAZ, then the source point cloud
     * format is a regular txt file (or other format /like PLY/) where each line
     * specifies a single point, and each such line contains several columns,
     * each column corresponds to some attribute (like x, y, z for point position,
     * r, g, b for point color, X, Y, Z for point normal etc.). In that case,
     * the converted point cloud will be in BINARY output format and you should
     * specify which columns from the source point cloud will be included in
     * the converted point cloud.
     *
     * Example:
     * Point cloud source file is a regular text file that contains lines where
     * each line has 9 columns: x, y, z, X, Y, Z, r, g, b.
     *
     * Suppose that in the converted point cloud, you want to include only
     * position and color for each point, so the value will be "xyzsssrgb"
     * (s means "skip the column" - we don't want to include normals, which are
     * located at 4, 5 and 6th column in the source point cloud).
     */
    columnFormatValue?: string,
  };

////////////////////////////////////////////////////////////////////////////////
// MANIFESTS AND MODEL ROOT (CONVERTER OUTPUT)
////////////////////////////////////////////////////////////////////////////////

/**
 * @see ModelManifestFile
 */
export const MODEL_MANIFEST_FILENAME = "manifest.json";

export const CAD_MODEL_MANIFEST_FILENAME = "cadmanifest.json";

/**
 * Filename of the point cloud information file (outputted by Converter Program).
 * Sometimes we also call it "point cloud manifest".
 */
export const POINTCLOUD_INFORMATION_FILENAME = "cloud.js";

export const CAD_MODEL_FILENAME = "cad.json";

/**
 * Name of the sub-directory inside CAD_DIRECTORY_IN_MODEL_ROOT where the
 * file with serialized CAD model will be stored.
 */
export const CAD_MODEL_DATA_DIRECTORY_NAME = "data/";

export const CAD_MODEL_DIRECTORY_IN_MODEL_ROOT = "cad/";

// TODO use throughout the whole app (viewer, converter), webpack configs etc.
export const POINTCLOUD_DIRECTORY_IN_MODEL_ROOT = "pointcloud/";

export type CadModelManifestFile =
  {
    /**
     * Path to the directory where the serialized CAD model file is stored. Path
     * is resolved from the location where CadModelManifestFile file is stored.
     *
     * Default value is "data". You shouldn't name it differently if you don't
     * have a very good reason to.
     */
    cadModelDir: string,

    /**
     * Name of the file with the serialized CAD model, stored in the directory
     * specified by .cadModelDir property.
     *
     * Default value is "cad.json". You shouldn't name it differently if you
     * don't have a very good reason to.
     */
    cadModelFile: string,

    /**
     * Name of the CAD model (for display).
     *
     * Default value is nothing (i.e. undefined).
     */
    cadModelPublicName?: string,

    /**
     * Name of the CAD model (for internal purposes).
     */
    cadModelName: string,

    // TODO add tightBoundingBox, boundingBox like we have in point cloud info?
  };

/**
 * Object returned from the Converter, i.e. from Converter.convertModel().
 *
 * @see Converter#convertModel
 */
export type ConverterResult =
  {
    conversionInfo:
      {
        conversionDuration:
          {
            pointCloudConversionDuration?: number,
            cadConversionDuration?: number,
            totalConversionDuration: number,
          },
      },

    conversionResult:
      {
        cadModel: CadModel,
        cadModelManifestFile: CadModelManifestFile,
        modelManifestFile: ModelManifestFile,

        // this is useful e.g. for webdev app
        cadConverter: CadConverter,

        // we don't return results of point cloud conversion, since converted
        // point cloud consists of hundreds/thousands/even more files
      },
  };
