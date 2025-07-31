import {
  POINT_CLOUD_PATH_DEFAULT, } from "../viewer/js/app/constants";
//import {__APP_INFO__} from "../globals";
import {displayErrorInSplashScreen} from "../ui/js/Ui";
import {
  AppAudienceTypes} from "../types/enums";
import {
  fetchFileAsync,
  FileDownloadDataTypes
} from "../viewer/js/utils/NetUtils";
import {stateManager} from "./init";
import {PointCloudInfo} from "../viewer/js/point/PointCloudInfo";
import {PointCloudManifestFile} from "../viewer/js/point/PointCloudManifestFile";
import {CadInfo} from "../../../tools/dotconverter/src/converter/cad/cad_model/CadInfo";
import {
  CadModel,
  downloadAndDeserializeCadModel
} from "../../../tools/dotconverter/src/converter/cad/cad_model/CadModel";
import {
  CAD_MODEL_MANIFEST_FILENAME,
  CadModelManifestFile
} from "../../../tools/dotconverter/src/converter/types";
import {__APP_INFO__} from "../globals";
import path from "path";

import queryString from "query-string";
import {ModelManifestFile} from "../types/types";
import {ModelType} from "../types/enums";
import {WebDevConverterInfoForViewer} from "../../../tools/dotconverter/src/targets/webdev";
import {CadRendering} from "../viewer/js/cad/rendering/CadRendering";
import {
  MODEL_MANIFEST_FILENAME,
  POINTCLOUD_INFORMATION_FILENAME
} from "../../../tools/dotconverter/src/converter/types";

////////////////////////////////////////////////////////////////////////////////

export type ApplicationUrlQueryParams =
  {
    modelDirectory?: string,

    // for backward-compatibility with old dev-launcher, can be deleted
    // when we update the dev launcher
    pointcloud?: string,

    webdevConverter?: boolean,
  };

////////////////////////////////////////////////////////////////////////////////

class ModelInfo
{
  //////////////////////////////////////
  // MANIFEST FILES
  //////////////////////////////////////

  /**
   * Manifest file for the model.
   */
  modelManifestFile?: ModelManifestFile;

  /**
   * Manifest file for the point cloud of the model.
   */
  pointCloudManifestFile?: PointCloudManifestFile;

  /**
   * Manifest file for the CAD of the model.
   */
  cadManifestFile?: CadModelManifestFile;

  preloadedModelManifestFile?: ModelManifestFile;
  preloadedPointCloudManifestFile?: PointCloudManifestFile;
  preloadedCadManifestFile?: CadModelManifestFile;
  preloadedCadModel?: CadModel;

  //////////////////////////////////////
  // MODEL PATHS INFO
  //////////////////////////////////////

  /**
   * Directory which contains all data for the currently loaded (visualized)
   * model.
   */
  modelBaseDir: string;

  /**
   * Directory which contains all data related to point cloud of the model.
   */
  pointcloudDir?: string;

  /**
   * Directory which contains all data related to CAD of the model.
   */
  cadDir?: string;

  /**
   * File path to the CAD of the model.
   */
  cadModelFilePath?: string;

  //////////////////////////////////////
  // INFO
  //////////////////////////////////////

  /**
   * Type of the currently loaded (visualized) model. Depends on whether the
   * model contains point cloud and/or CAD.
   */
  modelType: ModelType;

  /**
   * TRUE if the currently loaded (visualized) model contains a point cloud.
   */
  pointCloudAvailable: boolean;

  /**
   * TRUE if the currenty loaded (visualized) model contains a CAD model.
   */
  cadAvailable: boolean;

  //////////////////////////////////////
  // POINT CLOUD / CAD INFOS
  //////////////////////////////////////

  pointCloudInfo?: PointCloudInfo;
  cadInfo?: CadInfo;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  // FIXME use path.join() for constructing paths

  constructor ()
  {
    if (__APP_INFO__.isDevBuild)
    {
      // @ts-ignore
      window.modelInfo = this;
    }

    if (__APP_INFO__.appAudienceType === AppAudienceTypes.DEVELOPER)
    {
      console.log("Running application in developer audience mode.");

      const urlQueryParams = this._parseUrlQueryParams ();

      // if URL query contains path to model directory, assign it
      if (urlQueryParams.modelDirectory || urlQueryParams.pointcloud)
      {
        this.modelBaseDir = urlQueryParams.modelDirectory || urlQueryParams.pointcloud;

        console.log(`Path to model specified in URL query: '${this.modelBaseDir}'`);
      }
      // no path to directory in URL query - use path from source code
      else
      {
        this.modelBaseDir = POINT_CLOUD_PATH_DEFAULT;

        console.log(`No path to model specified in URL query. Using model path from source code: '${this.modelBaseDir}'`);
      }

      if (urlQueryParams.webdevConverter === true)
      {
        console.log("Webdev converter active.");

        // @ts-ignore
        const webDevConverterInfoForViewer: WebDevConverterInfoForViewer = window.parent.webDevConverterInfoForViewer;

        // @ts-ignore
        if (webDevConverterInfoForViewer === "undefined")
        {
          throw new Error ("Bootstrap info for viewer not available (contains reference to converted cad model, manifest files as objects etc.). You have probably forgot to attach it to window.");
        }
        else
        {
          this.preloadedCadManifestFile = webDevConverterInfoForViewer.cadManifestFile;
          this.preloadedModelManifestFile = webDevConverterInfoForViewer.modelManifestFile;
          this.preloadedPointCloudManifestFile = webDevConverterInfoForViewer.pointCloudManifestFile;
          this.preloadedCadModel = webDevConverterInfoForViewer.cadModel;
        }
      }
    }
    else if (__APP_INFO__.appAudienceType === AppAudienceTypes.CONVERTER)
    {
      console.log("Running application in converter audience mode.");

      const urlQueryParams = this._parseUrlQueryParams ();

      if (urlQueryParams.webdevConverter === true)
      {
        throw new Error("Webdev converter only works for developer audience.");
      }

      if (urlQueryParams.modelDirectory || urlQueryParams.pointcloud)
      {
        this.modelBaseDir = urlQueryParams.modelDirectory || urlQueryParams.pointcloud;

        console.log(`Path to model specified in URL query: '${this.modelBaseDir}'`);
      }
      else
      {
        throw new Error ("No path to model specified in URL query.");
      }
    }
    else if (__APP_INFO__.appAudienceType === AppAudienceTypes.STANDALONE)
    {
      const urlQueryParams = this._parseUrlQueryParams ();
      if (urlQueryParams.webdevConverter === true)
      {
        throw new Error("Webdev converter only works for developer audience.");
      }

      console.log("__APP_INFO__: ", __APP_INFO__);
      this.modelBaseDir = __APP_INFO__.modelBaseDirectory;
    }
    else if (__APP_INFO__.appAudienceType === AppAudienceTypes.WEB)
    {
      throw new Error("TODO web");

      // don't assign modelBaseDirectory, web audience always obtains path to model from URL (there's model ID in the URL)
      // or maybe here is the right place to query DB whether the current user has access to the model?
    }
    else
    {
      throw new Error("Unknown app audience type.");
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getModelBaseDirectory()
  {
    return this.modelBaseDir;
  }

  getPointcloudDirectory()
  {
    return this.pointcloudDir;
  }

  getCadDirectory()
  {
    return this.cadDir;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Parses URL query parameters from the given URL. If omitted, the current
   * URL is parsed.
   *
   * @param   url   url that will be parsed for parameters and their values
   */
  _parseUrlQueryParams (url: string = window.location.search)
  {
    const urlQueryParams: ApplicationUrlQueryParams = queryString.parse (url);

    return urlQueryParams;
  }

  //////////////////////////////////////////////////////////////////////////////
  // MANIFEST FILES LOADING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Loads model manifest file which contains basic information about the model,
   * i.e. whether it contains point cloud and CAD. Then it parses the file and
   * assigns variables such as directory where point cloud model is stored,
   * directory where CAD model is stored, whether the model contains point cloud
   * and/or CAD etc.
   *
   * For backwards compatibility, if the model manifest file isn't found, we
   * treat the model as if it having point cloud only and proceed to look for
   * the point cloud manifest file (aka "point cloud info file", i.e. the one
   * usually named "cloud.js").
   */
  async loadManifestFiles ()
  {
    //////////////////////////////////
    // MODEL MANIFEST
    //////////////////////////////////

    // Dotviewer isn't capable of just displaying point cloud, it can also
    // display CAD models, and maybe other stuff in the future. Because of it,
    // we introduced a "model manifest" file which encompasses info about
    // the "model", and whether it contains point cloud, CAD etc. However, to
    // ensure backwards-compatibility, i.e. ability to use Dotviewer simply
    // as enhanced point cloud viewer, it's not required that a model has a
    // model manifest file. In that case, we take it as that the model is
    // a regular point cloud.

    if (this.preloadedModelManifestFile)
    {
      this.modelManifestFile = this.preloadedModelManifestFile;
    }
    else
    {
      const modelManifestFilePath = path.join (this.modelBaseDir, MODEL_MANIFEST_FILENAME);

      try
      {
        this.modelManifestFile = await fetchFileAsync (modelManifestFilePath);
      }
      catch (err)
      {
        console.warn (`No model manifest file found at '${modelManifestFilePath}'.`);
      }
    }

    //////////////////////////////////
    // MODEL TYPE DETECTION
    //////////////////////////////////

    // TODO pass .modelType variable to app, save to store, whatever - but we need it globally

    if (this.modelManifestFile)
    {
      if (this.modelManifestFile.cadDirectory && this.modelManifestFile.pointCloudDirectory)
      {
        this.modelType = ModelType.POINTCLOUD_AND_CAD;
      }
      else if (this.modelManifestFile.cadDirectory && !this.modelManifestFile.pointCloudDirectory)
      {
        this.modelType = ModelType.CAD;
      }
      else if (!this.modelManifestFile.cadDirectory && this.modelManifestFile.pointCloudDirectory)
      {
        this.modelType = ModelType.POINTCLOUD;
      }
      else
      {
        // no cad, no point cloud - such type doesn't exist!
        throw new Error ("Unknown model type");
      }
    }
    else
    {
      // if manifest file isn't available, the model can only be a point cloud
      this.modelType = ModelType.POINTCLOUD;
    }

    this.pointCloudAvailable = (this.modelType === ModelType.POINTCLOUD) || (this.modelType === ModelType.POINTCLOUD_AND_CAD);
    this.cadAvailable = (this.modelType === ModelType.CAD) || (this.modelType === ModelType.POINTCLOUD_AND_CAD);

    //////////////////////////////////
    // POINT CLOUD MANIFEST
    //////////////////////////////////

    if (this.pointCloudAvailable)
    {
      if (this.modelManifestFile)
      {
        // if the model manifest is available, look for point cloud manifest
        // in the appropriate sub-directory
        this.pointcloudDir = path.join (this.modelBaseDir, this.modelManifestFile.pointCloudDirectory);
      }
      else
      {
        // if the model manifest isn't available, point cloud manifest should
        // be in the given path
        this.pointcloudDir = this.modelBaseDir;
      }

      //let pointCloudManifestFile: PointCloudManifestFile;

      if (this.preloadedPointCloudManifestFile)
      {
        this.pointCloudManifestFile = this.preloadedPointCloudManifestFile;
      }
      else
      {
        const pointCloudManifestFilePath = path.join (this.pointcloudDir, POINTCLOUD_INFORMATION_FILENAME);

        try
        {
          // (when testing on very old browsers, like Chrome < 43, rather use this): await NetFileLoader.downloadFile(pointCloudManifestFilePath, "json");
          this.pointCloudManifestFile = await fetchFileAsync (pointCloudManifestFilePath);
        }
        catch (err)
        {
          console.error (`Cannot retrieve point cloud info file at '${pointCloudManifestFilePath}'.
              Unfortunately, it's not possible to continue further without it.
              Please check that it exists.`);

          throw new Error (err);
        }
      }

      // FIXME state manager variable, where it is?
      this.pointCloudInfo = new PointCloudInfo ({
        modelInfo: this,
        pointCloudManifestFile: this.pointCloudManifestFile,
        stateManager,
      });
    }

    //////////////////////////////////
    // CAD MODEL MANIFEST + DOWNLOAD
    //////////////////////////////////

    if (this.cadAvailable)
    {
      this.cadDir = path.join (this.modelBaseDir, this.modelManifestFile.cadDirectory);

      if (this.preloadedCadManifestFile)
      {
        this.cadManifestFile = this.preloadedCadManifestFile;
      }
      else
      {
        const cadManifestFilePath = path.join (this.cadDir, CAD_MODEL_MANIFEST_FILENAME);

        try
        {
          this.cadManifestFile = await fetchFileAsync (cadManifestFilePath);
        }
        catch (err)
        {
          console.error (`Cannot retrieve CAD model manifest file at '${cadManifestFilePath}'.
              Unfortunately, it's not possible to continue further without it.
              Please check that it exists.`);

          throw new Error (err);
        }
      }

      this.cadInfo = new CadInfo ({
        cadManifestFile: this.cadManifestFile,
      });

      // TODO shouldn't this be present in CadInfo?
      this.cadModelFilePath = path.join (this.cadDir, this.cadInfo.getCadModelManifest().cadModelDir, this.cadInfo.getCadModelManifest().cadModelFile);
    }
  }

  ///////////

  // must be called after loadModelInfoFiles() is called
  async obtainCadModel()
  {
    // safety check
    if (!this.cadAvailable)
    {
      console.error("CAD isn't available for the model.");

      throw new Error ("CAD isn't available for the model.");
    }

    let cadModel: CadModel;

    if (this.preloadedCadModel)
    {
      cadModel = this.preloadedCadModel;
    }
    else
    {
      try
      {
        cadModel = await downloadAndDeserializeCadModel ({
          cadModelUrl: this.cadModelFilePath,
        });
      }
      catch (err)
      {
        console.error (`Cannot download and/or deserialize CAD model at '${this.cadModelFilePath}'.
              Unfortunately, it's not possible to continue further without it.
              Please check that it exists.`);

        throw new Error (err);
      }
    }

    console.log("cad model: ", cadModel);

    console.log("%c To put CAD model into same scene as point cloud, execute window.dev_centerCadAlongPointCloud() from console.", "color: yellow");

    // FIXME revive condition
    //if (__APP_INFO__.isDevBuild)
    {
      // @ts-ignore
      window.cadModel = cadModel;

      console.log("assigned to window cadmodel: ", window.cadModel);
    }

    return cadModel;
  }

  ///////////

  getModelManifestFile()
  {

  }

  getPointcloudDataFile()
  {

  }

  getCadDataFile()
  {

  }
}

////////////////////////////////////////////////////////////////////////////////

export {ModelInfo};
