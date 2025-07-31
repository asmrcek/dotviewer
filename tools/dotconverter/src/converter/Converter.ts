import {CadConverter} from "./cad/converter/CadConverter";
import {PointCloudConverter} from "./pointcloud/PointCloudConverter";
import {
  CAD_MODEL_DIRECTORY_IN_MODEL_ROOT, CadModelManifestFile,
  ConversionOptsAPI, ConverterResult, MODEL_MANIFEST_FILENAME,
  POINTCLOUD_DIRECTORY_IN_MODEL_ROOT
} from "./types";
import path from "path";
import fse from "fs-extra";
import sanitize from "sanitize-filename";
import {ModelManifestFile} from "../../../../app/src/types/types";
import {__CONVERTER_APP_INFO__} from "../globals";
import {DotconverterCompilationTarget} from "../../utils/types";

/// #if __PREPROC__IS_ELECTRON_APP
// (TODO probably not needed anymore)
// import electron from "electron";
// const remote = electron.remote;
// const app = remote.getGlobal('app');
/// #endif

import {CadModel} from "./cad/cad_model/CadModel";
import {
  convlog
} from "../other/logging/converterLogging";
import {POINTCLOUD_CONVERTER_PROGRAM_PATH_AT_EXTRA_RESOURCE_DIR} from "./constants";
import {POINTCLOUD_CONVERTER_PROGRAM_PATH__ELECTRON_APP} from "../targets/electron/constants";

////////////////////////////////////////////////////////////////////////////////

/**
 * This is the main class from which we execute the conversion of model
 * (model = point cloud and/or CAD) into runtime format suitable for
 * 3D viewer app. The class itself doesn't do any conversions - these tasks are
 * delegated to appropriate converter classes.
 *
 * It's also capable of producing standalone 3D viewer applications that are
 * bootstrapped to load converter models.
 */
class Converter
{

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
   * The most important method - call it with appropriate options to convert
   * the model.
   */
  async convertModel (
    {
      modelName,
      modelPublicName,
      outputDirectory,
      outputIntoSubdirectoryNamedAferModel = true,

      pointCloudConversionOpts,
      cadConversionOpts,

      convertPointCloud = true,
      convertCad = true,
      generateModelManifest = true,
    }: ConversionOptsAPI)
  {
    //////////////////////////////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////////////////////////////

    if (convertPointCloud && !pointCloudConversionOpts)
    {
      throw new Error("Incorrect conversion options - it was specified that point cloud should be converted, but options for point cloud conversion weren't given.");
    }

    if (convertCad && !cadConversionOpts)
    {
      throw new Error("Incorrect conversion options - it was specified that CAD should be converted, but options for CAD conversion weren't given.");
    }

    if (modelName !== sanitize (modelName))
    {
      throw new Error(`Cannot proceed with the conversion - the given name of the model '${modelName}' isn't a safe string, which would likely cause a myriad of problems. Please adjust the name. It shouldn't contain characters like <, >, :, /, &, #, spaces etc.`);
    }

    // FIXME: This will not work for Node.js CLI app.
    if (convertPointCloud && !pointCloudConversionOpts.converterProgramPath)
    {
      console.warn(`Point cloud converter program path not specified, using the default one '${POINTCLOUD_CONVERTER_PROGRAM_PATH__ELECTRON_APP}'.`);

      pointCloudConversionOpts.converterProgramPath = POINTCLOUD_CONVERTER_PROGRAM_PATH__ELECTRON_APP;
    }

    //////////////////////////////////////////////////////////
    // PATHS CONSTRUCTION
    //////////////////////////////////////////////////////////

    let modelRootDirectory = outputIntoSubdirectoryNamedAferModel ?
      path.join (outputDirectory, modelName)
      : outputDirectory;

    if (__CONVERTER_APP_INFO__.compilationTarget === DotconverterCompilationTarget.desktop)
    {
      // TODO this was probably error, we don't want to output into electron root...
      //modelRootDirectory = path.join (getElectronAppPath (electron) , modelRootDirectory);
    }
    else if (__CONVERTER_APP_INFO__.compilationTarget === DotconverterCompilationTarget.node)
    {
      // TODO this was probably error, we don't want to output into node script root...
      //modelRootDirectory = path.join (__dirname, modelRootDirectory);
    }

    try
    {
      await fse.ensureDir (modelRootDirectory);
    }
    catch (err)
    {
      convlog.error (`Cannot ensure output directory for the model conversion at '${modelRootDirectory}'`);

      throw new Error (err);
    }

    //////////////////////////////////////////////////////////
    // INFO - PREPARATION
    //////////////////////////////////////////////////////////

    let compilationModeInfoString = __CONVERTER_APP_INFO__.compilationMode;

    // for electron desktop apps, we also want to know whether app is packaged
    if (__CONVERTER_APP_INFO__.compilationTarget === DotconverterCompilationTarget.desktop)
    {
      if (__CONVERTER_APP_INFO__.isPackagedElectronApp)
      {
        compilationModeInfoString += ` (packaged)`;
      }
      else
      {
        compilationModeInfoString += ` (unpackaged)`;
      }
    }

    //////////////////////////////////////////////////////////
    // INFO - PRINT
    //////////////////////////////////////////////////////////

    convlog.info("---");
    convlog.info("Converter launched.");
    convlog.info("---");
    convlog.info(`App compilation target: '${__CONVERTER_APP_INFO__.compilationTarget}'`);
    convlog.info(`App compilation mode: '${compilationModeInfoString}'`);

    // if (cwd)
    // {
    //   console.log(`Current working directory (cwd): '${cwd}'`);
    // }

    convlog.info("---");
    convlog.info("Specified options for conversion -->");
    convlog.info(`Model name: '${modelName}'`);
    convlog.info(`Model public name: '${modelPublicName}'`);
    convlog.info(`Output directory: '${outputDirectory}'`);
    convlog.info(`   Output into subdirectory named after model: '${outputIntoSubdirectoryNamedAferModel}'`);
    convlog.info(`   (the real output directory aka model root will be): '${modelRootDirectory}'`);
    convlog.info(`Execute point cloud conversion: '${convertPointCloud}'`);
    convlog.info(`   Point cloud conversion options: '${pointCloudConversionOpts && JSON.stringify (pointCloudConversionOpts, null, 2)}'`);
    convlog.info(`Execute CAD conversion: '${convertCad}'`);
    convlog.info(`   CAD conversion options: '${cadConversionOpts && JSON.stringify (cadConversionOpts, null, 2)}'`);
    convlog.info(`Generate model manifest file: '${generateModelManifest}'`);
    convlog.info("---");

    //////////////////////////////////////////////////////////
    // LAUNCH CONVERSIONS
    //////////////////////////////////////////////////////////

    //////////////////////////////////
    // CAD
    //////////////////////////////////

    let cadModel: CadModel;
    let cadModelManifestFile: CadModelManifestFile;

    let cadConverter: CadConverter;

    let cadConversionDuration: number;

    if (convertCad)
    {
      cadConverter = new CadConverter();

      try
      {
        const cadConversionResult = await cadConverter.createCadModel ({
          cadArchiveFilepath: cadConversionOpts.cadArchiveFilepath,

          resolveMeshMaterials: cadConversionOpts.resolveMeshMaterials,
          wireframeThresholdAngle: cadConversionOpts.wireframeThresholdAngle,
          optimizeOutputByMeshMerging: cadConversionOpts.optimizeOutputByMeshMerging,

          convertedCadModelName: cadConversionOpts.convertedCadModelName,
          convertedCadModelPublicName: cadConversionOpts.convertedCadModelPublicName,

          convertedCadModelOutputRootDirectory: path.join (modelRootDirectory, CAD_MODEL_DIRECTORY_IN_MODEL_ROOT),

          // don't save into file if it's webdev app, otherwise save
          saveConvertedCadModelAsFile: true,

          saveConvertedCadModelFromBrowser: cadConversionOpts.saveConvertedCadModelFromBrowser,
        });

        cadConversionDuration = cadConversionResult.conversionInfo.duration;

        cadModel = cadConversionResult.conversionResult.cadModel;
        cadModelManifestFile = cadConversionResult.conversionResult.cadModelManifestFile;
      }
      catch (err)
      {
        convlog.error(`Conversion of CAD failed, error: ${err.toString}`);

        throw new Error (err);
      }
    }

    //////////////////////////////////
    // POINT CLOUD
    //////////////////////////////////

    let pointCloudConversionDuration: number;

    if (convertPointCloud)
    {
      const pointCloudConverter = new PointCloudConverter();

      try
      {
        const pointCloudConversionResult = await pointCloudConverter.convertPointCloud ({
          converterProgramPath: pointCloudConversionOpts.converterProgramPath,
          pointCloudInputFilepath: pointCloudConversionOpts.pointCloudInputFilepath,
          outputDirectory: path.join (modelRootDirectory, POINTCLOUD_DIRECTORY_IN_MODEL_ROOT),
          columnFormatValue: pointCloudConversionOpts.columnFormatValue,
        });

        pointCloudConversionDuration = pointCloudConversionResult.conversionInfo.duration;
      }
      catch (err)
      {
        convlog.error(`Conversion of point cloud failed, error: ${err.toString()}`);

        throw new Error (err);
      }
    }

    //////////////////////////////////
    // MODEL MANIFEST
    //////////////////////////////////

    let modelManifestFile: ModelManifestFile;

    if (generateModelManifest)
    {
      const modelManifestFullPath = path.join (modelRootDirectory, MODEL_MANIFEST_FILENAME);

      modelManifestFile = this._createModelManifest({
        modelName: modelName,
        modelPublicName: modelPublicName,

        hasCad: Boolean (cadConversionOpts),
        hasPointCloud: Boolean (pointCloudConversionOpts),
      });

      // serialize into human-readable JSON
      const serializedModelManifestFile: string = JSON.stringify (modelManifestFile, null, 2);

      try
      {
        await fse.outputFile (modelManifestFullPath, serializedModelManifestFile);
      }
      catch (err)
      {
        const errMsg = `Cannot save model manifest file to location '${modelManifestFullPath}'. Error: '${err}'`;

        convlog.error (errMsg);

        throw new Error (errMsg);
      }
    }

    //////////////////////////////////////////////////////////

    convlog.info ("Converter has finished the conversion.");

    const converterResult: ConverterResult =
      {
        conversionInfo:
          {
            conversionDuration:
              {
                pointCloudConversionDuration: pointCloudConversionDuration ? Math.floor (pointCloudConversionDuration) : undefined,
                cadConversionDuration: cadConversionDuration ? Math.floor (cadConversionDuration) : undefined,
                totalConversionDuration: Math.floor (Number (pointCloudConversionDuration || 0) + Number (cadConversionDuration || 0)),
              },
          },

        conversionResult:
          {
            cadModel: cadModel,
            cadModelManifestFile: cadModelManifestFile,
            modelManifestFile: modelManifestFile,

            cadConverter: cadConverter,

            // we don't return results of point cloud conversion, since converted
            // point cloud consists of hundreds/thousands/even more files
          },
      };

    return converterResult;
  }

  /**
   * Creates an object that represents model manifest file of the model.
   */
  private _createModelManifest (
    {
      modelName,
      modelPublicName,

      hasPointCloud,
      hasCad,
    }:
      {
        modelName: string,
        modelPublicName?: string,

        hasPointCloud: boolean,
        hasCad: boolean,
      })
  {
    const modelManifestFile: ModelManifestFile =
      {
        modelName: modelName,
        modelPublicName: modelPublicName,

        cadDirectory: CAD_MODEL_DIRECTORY_IN_MODEL_ROOT,
        pointCloudDirectory: POINTCLOUD_DIRECTORY_IN_MODEL_ROOT,
      };

    if (!modelPublicName)
    {
      delete modelManifestFile.modelPublicName;
    }

    if (!hasCad)
    {
      delete modelManifestFile.cadDirectory;
    }

    if (!hasPointCloud)
    {
      delete modelManifestFile.pointCloudDirectory;
    }

    return modelManifestFile;
  }

  private _bootstrapIntoViewerApplication()
  {
    // TODO copy application stub into correct dir so it's bootstrapped with converted model (point cloud and/or CAD)
  }
}

////////////////////////////////////////////////////////////////////////////////

export {Converter};
