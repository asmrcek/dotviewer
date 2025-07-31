import React, {Component, ReactComponentElement, RefObject} from "react";

import {
  ConversionOptions, ConversionTypesInUi,
  getConversionTypeInUiForConversionTypeInState
} from "./ConversionOptions/ConversionOptions";
import {ModelInformation} from "./ModelInformation/ModelInformation";
import {PointCloudConversionOptions} from "./PointCloudConversionOptions/PointCloudConversionOptions";
import {CadConversionOptions} from "./CadConversionOptions/CadConversionOptions";
import {
  conversionResultTypeSelector,
  conversionTypeSelector
} from "./ConversionOptions/ducks/selectors";
import {
  ConversionMetadata, ConversionResultTypes,
  ConversionTypes,
  ConvertedModelInfo,
  DotconverterState
} from "../../store/state/types";
import {bindActionCreators, Dispatch} from "redux";

import {connect} from "react-redux";

import {Converter} from "../../../converter/Converter";
import update from "immutability-helper";
import {LastConvertedModelsInfos} from "./LastConvertedModelsInfos/LastConvertedModelsInfos";
import {ConverterResult} from "../../../converter/types";
import {getLogFilename} from "../../../other/logging/converterLogging";
import {EXAMPLE_POINTCLOUD_TO_CONVERT_PATH__ELECTRON_APP} from "../../../targets/electron/constants";

import {toast} from "react-toastify";

//import uuid from "uuid/v4";
import { v4 as uuid} from 'uuid';
import {changeModelUuid} from "./ModelInformation/ducks/actions";
import {ConversionControl} from "./ConversionControl/ConversionControl";
import {WaitOverlay} from "./ConversionControl/WaitOverlay/WaitOverlay";
import {LogOutput} from "./ConversionControl/LogOutput/LogOutput";
import {ConversionSpinnerLoader} from "./ConversionSpinnerLoader/ConversionSpinnerLoader";
import {
  modelNameSelector,
  modelTitleSelector, outputDirectorySelector
} from "./ModelInformation/ducks/selectors";
import {
  columnFormatSelector,
  inputFilePointCloudSelector
} from "./PointCloudConversionOptions/ducks/selectors";
import {inputFileCadSelector} from "./CadConversionOptions/ducks/selectors";
import {addLastConvertedModelInfo} from "./LastConvertedModelsInfos/ducks/actions";
import {CONVERTER_LOG_FOLDER_DIR} from "../../../other/constants";

import path from "path";
import {getElectronAppPath} from "../../../../../../utils/ElectronUtils";

import electron from "electron";
import {getAbsolutePathInElectronApp} from "../../../other/utils/utils";

import successSound from "../../../../assets/sound/success.oga";
import failureSound from "../../../../assets/sound/failure.oga";
import {__CONVERTER_APP_INFO__} from "../../../globals";
// import {GeoOrthoPhotoConversionOptions} from "./GeoOrthoPhotoConversionOptions/GeoOrthoPhotoConversionOptions";

////////////////////////////////////////////////////////////////////////////////

// it's useful, but FUCKING surprising
const PLAY_SOUNDS = false;

/**
 * Instance of the converter which will do conversions for us.
 */
const converter = new Converter();

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    // possibly some other props not related to redux state
  };

type ConversionScreenState =
  {
    conversionInProgress: boolean,
  };

/**
 * Represents the screen for conversion of CAD and/or point cloud. This is the
 * main screen of the application.
 */
class ConversionScreen extends Component<Props,ConversionScreenState>
{
  //private _conversionControlRef: RefObject<Curak> = React.createRef();

  private _logOutputComponentReference: LogOutput;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    console.log("conversion screen ctor called");

    console.log(">>>> electron app path: ", getElectronAppPath(electron));

    // @ts-ignore
    window.electronDbg = electron;
    // @ts-ignore
    window.getElectronAppPath = getElectronAppPath;
  }

  state =
    {
      // FIXME this should be moved to redux store? well we cannot switch to any other screen so it's not necessary and it wouldn't be fucked up, but still... think about it
      conversionInProgress: false,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  launchConversion = async () =>
  {
    //console.log("this props: ", this.props);

    // FIXME generate uuid elsewhere and dispatch changeModelUuid? maybe when changing model name/title? or leave it here?
    // generate unique model id
    const modelUuid = uuid();

    //this.props.changeModelUuid (modelUuid);

    this.changeConversionInProgress (true);

    const logOutputComponent = this._logOutputComponentReference;

    // wipe out the current contents of log component
    if (logOutputComponent)
    {
      logOutputComponent.clearText();

      logOutputComponent.scrollIntoView();
    }

    const conversionStartDate = new Date();


    const logPath: string = getAbsolutePathInElectronApp (path.join (CONVERTER_LOG_FOLDER_DIR, getLogFilename(conversionStartDate)));

    let result: ConverterResult;
    let conversionOkay: boolean;

    // FIXME grab params from redux state
    try
    {
      /////////////////////////////////////////
      // CONVERSION
      /////////////////////////////////////////

      // result = await this.props.converter.convertModel ({
      //   modelName: "test_model",
      //   modelPublicName: "Test model",
      //   outputDirectory: "C:/curak/output",
      //   outputIntoSubdirectoryNamedAferModel: true,
      //
      //   cadConversionOpts:
      //     {
      //       //cadArchiveFilepath: "file:///C:/curak/cad_archive_test.zip",
      //
      //       //cadArchiveFilepath: "C:/curak/cad_archive_test.zip",
      //       //cadArchiveFilepath: "C:/curak/test_new.zip",
      //       //cadArchiveFilepath: "C:/curak/revit_cad_export__sample_tonda_regions_and_surfaces.zip",
      //       //cadArchiveFilepath: "C:/projects/web/job/dotviewer/application/cad_models/revit_cad_export__HK.zip",
      //       cadArchiveFilepath: "C:/projects/web/job/dotviewer/application/cad_models/revit_cad_export__ZAO_obal_ciste_3D_pohled_3D_cely_objekt_ZAO.zip",
      //       //
      //
      //       //cadArchiveFilepath: "C:/curak/cad_archive_test_wholefile.zip",
      //       //cadArchiveFilepath: "C:/curak/cad_test_orig_file.zip",
      //       //cadArchiveFilepath: "C:/curak/zao_test.zip",
      //
      //     },
      //
      //   convertPointCloud: false,
      //   convertCad: true,
      //   // false for now
      //   generateModelManifest: true,
      // });
      //
      // console.log("Conversion successful, result: ", result);
      //
      // conversionOkay = true;

      result = await converter.convertModel ({
        modelName: this.props.modelInformation.modelName,
        modelPublicName: this.props.modelInformation.modelTitle,
        outputDirectory: this.props.modelInformation.outputDirectory,
        outputIntoSubdirectoryNamedAferModel: true,

        // cadConversionOpts:
        //   {
        //     //cadArchiveFilepath: "file:///C:/curak/cad_archive_test.zip",
        //
        //     //cadArchiveFilepath: "C:/curak/cad_archive_test.zip",
        //     //cadArchiveFilepath: "C:/curak/test_new.zip",
        //     //cadArchiveFilepath: "C:/curak/revit_cad_export__sample_tonda_regions_and_surfaces.zip",
        //     //cadArchiveFilepath: "C:/projects/web/job/dotviewer/application/cad_models/revit_cad_export__HK.zip",
        //     cadArchiveFilepath: "C:/projects/web/job/dotviewer/application/cad_models/revit_cad_export__ZAO_obal_ciste_3D_pohled_3D_cely_objekt_ZAO.zip",
        //     //
        //
        //     //cadArchiveFilepath: "C:/curak/cad_archive_test_wholefile.zip",
        //     //cadArchiveFilepath: "C:/curak/cad_test_orig_file.zip",
        //     //cadArchiveFilepath: "C:/curak/zao_test.zip",
        //
        //   },

        convertPointCloud: Boolean (this.props.pointCloudConversionOptions.inputFilePointCloud),
        pointCloudConversionOpts:
          {
            pointCloudInputFilepath: this.props.pointCloudConversionOptions.inputFilePointCloud,
            columnFormatValue: this.props.pointCloudConversionOptions.columnFormat,
          },

        //convertCad: Boolean (this.props.cadConversionOptions),
        // false for now
        convertCad: false,

        // false for now
        generateModelManifest: false,
      });

      console.log("Conversion successful, result: ", result);

      /////////////////////////////////////////
      // CONVERSION RESULT TYPE GENERATION
      /////////////////////////////////////////

      // Generate web/standalone app if necessary...

      const {runnableFileInOutputDirectory} = await generateConversionResult ({
        conversionType: this.props.conversionOptions.conversionType,
        conversionResultType: this.props.conversionOptions.conversionResultType,
        outputDirectory: this.props.modelInformation.outputDirectory,
        modelName: this.props.modelInformation.modelName,
      });

      /////////////////////////////////////////
      // CONVERSION INFO
      /////////////////////////////////////////

      const convertedModelInfo = this._createConvertedModelInfo ({
        modelUuid: modelUuid,
        conversionDuration: result.conversionInfo.conversionDuration,
        conversionLogPath: logPath,
        conversionStartDate: conversionStartDate.getTime(),
        runnableFileInOutputDirectory: runnableFileInOutputDirectory,
      });

      console.log("convertedModelInfo: ", convertedModelInfo);

      /////////////////////////////////////////
      // RESULT
      /////////////////////////////////////////

      this.props.addLastConvertedModelInfo (convertedModelInfo);

      conversionOkay = true;
    }
    catch (err)
    {
      conversionOkay = false;

      console.error("Conversion failed. ", err);
    }

    // save the conversion log automatically to disk
    if (logOutputComponent)
    {
      await logOutputComponent.exportLogToFileAndSaveToDisk (logPath);
    }

    this.changeConversionInProgress (false);

    if (conversionOkay)
    {
      toast.success("Conversion finished successfully!");

      try
      {
        // FIXME we can pull outside and not instantiate every time

        if (PLAY_SOUNDS)
        {
          const successSoundPlayer = new Audio (successSound);
          successSoundPlayer.play();
        }

        // FIXME it doesn't work when we just switch to another window :( maybe try document.visibilityState or something other...
        // if the document (app) isn't visible (e.g. minimized), pulsate the
        // document title (this may will grab attention of the user)
        if (document.hidden)
        {
          console.log("Document is hidden, will pulsate.");

          const origTitle = document.title;
          const inter = setInterval (() =>
          {
            document.title = "Conversion done!";

            setTimeout(() =>
            {
              document.title = origTitle;
            }, 1000);
          }, 2000);

          const handleVisibilityChange = () =>
          {
            // if document (app) becomes visible again, stop title pulsating
            if (!document.hidden)
            {
              console.log("CLEARING PULSATION");

              clearInterval (inter);

              document.removeEventListener("visibilitychange", handleVisibilityChange);
            }
          };

          document.addEventListener("visibilitychange", handleVisibilityChange, false);
        }
        else
        {
          console.log("doc not hidden, wont pulsate");
        }

      }
      catch (err)
      {
        console.error("Errorw hile playing sound: ", err);
      }

    }
    else
    {
      if (PLAY_SOUNDS)
      {
        const failureSoundPlayer = new Audio (failureSound);
        failureSoundPlayer.play();
      }

      toast.error("Conversion failed.");
    }
  };

  private _createConvertedModelInfo (
    {
      modelUuid,

      conversionStartDate,
      conversionDuration,
      conversionLogPath,

      runnableFileInOutputDirectory,
    }:
      {
        modelUuid: DotconverterState["conversion"]["modelInformation"]["modelUuid"],

        conversionStartDate: ConversionMetadata["conversionStartDate"],
        conversionDuration: ConversionMetadata["conversionDuration"],
        conversionLogPath: ConversionMetadata["conversionLogPath"],

        runnableFileInOutputDirectory: ConversionMetadata["runnableFileInOutputDirectory"],
      })
  {
    const convertedModelInfo: ConvertedModelInfo =
      {
        conversionMetadata:
          {
            converterAppVersion      : __CONVERTER_APP_INFO__.appVersion,
            conversionStartDate      : conversionStartDate,
            conversionStartDateString: new Date (conversionStartDate).toISOString(),
            conversionDuration       : conversionDuration,
            conversionLogPath        : conversionLogPath,

            runnableFileInOutputDirectory: runnableFileInOutputDirectory,
          },
        conversionOptions: this.props.conversionOptions,
        modelInformation:
          {
            ...this.props.modelInformation,
            modelUuid: modelUuid,
          },
        pointCloudConversionOptions: this.props.pointCloudConversionOptions,
        cadConversionOptions: this.props.cadConversionOptions,
      };

    return convertedModelInfo;
  }

  private _generateWebApp()
  {
    // TODO implement
  }

  private _generateStandaloneApp()
  {
    // TODO implement
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  private _setLogOutputComponentRef = (element) =>
  {
    this._logOutputComponentReference = element;
  };

  changeConversionInProgress = (inProgress: boolean) =>
  {
    this.setState((prevState) =>
    {
      return update (prevState,
        {
          conversionInProgress:
            {
              $set: inProgress,
            },
        });
    });
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const displayPointCloudConversionOptions = (this.props.conversionOptions.conversionType[ConversionTypes.POINTCLOUD]);
    const displayCadConversionOptions = (this.props.conversionOptions.conversionType[ConversionTypes.CAD]);
    const displayGeoOrthoPhotoConversionOptions = (this.props.conversionOptions.conversionType[ConversionTypes.GEO_ORTHO_PHOTO]);

    return (
      <>
        <LastConvertedModelsInfos />

        <ConversionOptions />

        <ModelInformation />

        {
          displayPointCloudConversionOptions &&
          <PointCloudConversionOptions />
        }

        {
          displayCadConversionOptions &&
          <CadConversionOptions />
        }

        {/*{*/}
        {/*  displayGeoOrthoPhotoConversionOptions &&*/}
        {/*  <GeoOrthoPhotoConversionOptions />*/}
        {/*}*/}

        {
          displayGeoOrthoPhotoConversionOptions &&
          null
        }

        <ConversionControl
          setLogOutputComponentRef={this._setLogOutputComponentRef}
          conversionInProgress={this.state.conversionInProgress}
          launchConversion={this.launchConversion}
        />

        <WaitOverlay visible={this.state.conversionInProgress}>
          <ConversionSpinnerLoader/>
        </WaitOverlay>
      </>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Generates appropriate conversion result type - in other words, generates
 * web/desktop application bootstrapped with converted model if necessary.
 */
async function generateConversionResult (
  {
    conversionType,
    conversionResultType,
    outputDirectory,
    modelName,
  }:
    {
      conversionType: DotconverterState["conversion"]["conversionOptions"]["conversionType"],
      conversionResultType: DotconverterState["conversion"]["conversionOptions"]["conversionResultType"],
      outputDirectory: DotconverterState["conversion"]["modelInformation"]["outputDirectory"],
      modelName: DotconverterState["conversion"]["modelInformation"]["modelName"],
    }
): Promise<{
  runnableFileInOutputDirectory?: ConversionMetadata["runnableFileInOutputDirectory"],
}>
{
  const conversionTypeInUi = getConversionTypeInUiForConversionTypeInState (conversionType);

  switch (conversionResultType)
  {
    /////////////////////////////////////////////////////////////////////
    // ONLY CONVERSION
    /////////////////////////////////////////////////////////////////////

    case ConversionResultTypes.CONVERSION_ONLY:
    {
      // Nothing to do there, the conversion result type is
      // the conversion (converted files) itself.

      return {
        runnableFileInOutputDirectory: undefined,
      };
    }
      break;

    /////////////////////////////////////////////////////////////////////
    // WEB APP
    /////////////////////////////////////////////////////////////////////

    case ConversionResultTypes.WEB_APP:
    {
      const runnableFileInOutputDirectory = path.join (outputDirectory, `${modelName}.html`);

      // TODO take (copy) web app template of appropriate conversionType (will need to do another switch, on ConversionTypes) and insert converted files into it...
      // TODO the web template's HTML file shall be renamed to ${modelName}.html and be present at the ${outputDirectory}/${modelName}.html
      // TODO (throw error /dont catch/ if something fucks up)

      console.log("TODO generate web app");

      switch (conversionTypeInUi)
      {
        case ConversionTypesInUi.POINTCLOUD_AND_CAD_UITYPE:
        {

        }
          break;

        case ConversionTypesInUi.POINTCLOUD_UITYPE:
        {

        }
          break;

        case ConversionTypesInUi.CAD_UITYPE:
        {

        }
          break;

        case ConversionTypesInUi.GEO_ORTHO_PHOTO_UITYPE:
        {

        }
          break;
      }

      return {
        runnableFileInOutputDirectory: runnableFileInOutputDirectory,
      };
    }
      break;

    /////////////////////////////////////////////////////////////////////
    // DESKTOP APP
    /////////////////////////////////////////////////////////////////////

    case ConversionResultTypes.STANDALONE_APP:
    {
      const runnableFileInOutputDirectory = path.join (outputDirectory, `${modelName}-win32-x64`, `${modelName}.exe`);

      // TODO take web app template off appropriate conversionType (like in the previous case)
      // TODO then bootstrap that into generic standalone app template
      // TODO make sure the generic standalone app template's exe is located at ${modelName}-win32-x64/${modelName}.exe (will need to rename copied exe and folder)
      // TODO (throw error /dont catch/ if something fucks up)

      console.log("TODO generate standalone app");

      switch (conversionTypeInUi)
      {
        case ConversionTypesInUi.POINTCLOUD_AND_CAD_UITYPE:
        {

        }
          break;

        case ConversionTypesInUi.POINTCLOUD_UITYPE:
        {

        }
          break;

        case ConversionTypesInUi.CAD_UITYPE:
        {

        }
          break;

        case ConversionTypesInUi.GEO_ORTHO_PHOTO_UITYPE:
        {

        }
          break;
      }

      return {
        runnableFileInOutputDirectory: runnableFileInOutputDirectory,
      };
    }
      break;

    /////////////////////////////////////////////////////////////////////
    // ERROR
    /////////////////////////////////////////////////////////////////////

    default:
    {
      console.error("Unknown conversion result type.");

      return {
        runnableFileInOutputDirectory: undefined,
      };
    }
      break;
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  conversionOptions:
    {
      conversionType: ReturnType<typeof conversionTypeSelector>,
      conversionResultType: ReturnType<typeof conversionResultTypeSelector>,
    },

  modelInformation:
    {
      modelName: ReturnType<typeof modelNameSelector>,
      modelTitle: ReturnType<typeof modelTitleSelector>,
      outputDirectory: ReturnType<typeof outputDirectorySelector>,
    },

  pointCloudConversionOptions:
    {
      inputFilePointCloud: ReturnType<typeof inputFilePointCloudSelector>,
      columnFormat: ReturnType<typeof columnFormatSelector>,
    },

  cadConversionOptions:
    {
      inputFileCad: ReturnType<typeof inputFileCadSelector>,
    },
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    conversionOptions:
      {
        conversionType      : conversionTypeSelector (state),
        conversionResultType: conversionResultTypeSelector (state),
      },

    modelInformation:
      {
        modelName: modelNameSelector (state),
        modelTitle: modelTitleSelector (state),
        outputDirectory: outputDirectorySelector (state),
      },

    pointCloudConversionOptions:
      {
        inputFilePointCloud: inputFilePointCloudSelector (state),
        columnFormat: columnFormatSelector (state),
      },

    cadConversionOptions:
      {
        inputFileCad: inputFileCadSelector (state),
      },
  };
}

interface DispatchFromProps
{
  // changeInputFilePointCloud: typeof changeInputFilePointCloud;
  // changeColumnFormat: typeof changeColumnFormat;
  // changeValidInputs: typeof changeValidInputs;

  //changeModelUuid: typeof changeModelUuid;

  addLastConvertedModelInfo: typeof addLastConvertedModelInfo;
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  //return {};

  return bindActionCreators (
    {
      addLastConvertedModelInfo,
    }, dispatch);
}

type Props = StateFromProps & DispatchFromProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const ConversionScreenContainer = connect(mapStateToProps, mapDispatchToProps)(ConversionScreen);

export {ConversionScreenContainer as ConversionScreen};
