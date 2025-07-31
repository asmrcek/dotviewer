import {
  ConversionResultTypes,
  ConversionTypes,
  DotconverterState,
  GeoOrthoPhotoPixelSizeSource
} from "./types";

////////////////////////////////////////////////////////////////////////////////

export const defaultDotconverterState: DotconverterState =
  {
    nonPersistentData:
      {
        lastConvertedModelsInfosUi:
          {

          },

        pathExistenceInfo:
          {

          },

        geoOrthoPhotoConversion:
          {
            // doesn't matter, will be properly set by UI
            pixelSizeSource: GeoOrthoPhotoPixelSizeSource.MANUAL_INPUT,
          },
      },

    webAppPreview:
      {
        validInputs:
          {
            webAppPreviewInputsValid: false,
          },

        webAppPreviewOptions:
          {
            nameWebAppPreview: "",
            inputFileWebAppPreview: "",

            previousRoutePathWebAppPreview: "",
            openPreviewImmediately: false,
          },
      },

    conversion:
      {
        validInputs:
          {
            conversionInputsValid: true,
            pointCloudInputsValid: true,
            cadInputsValid: true,
            geoOrthoPhotoInputsValid: true,
          },

        conversionOptions:
          {
            conversionType:
              {
                // TODO init geo ortho photo type a well?
                [ConversionTypes.POINTCLOUD]: true,
                //[ConversionTypes.CAD]       : true,
              },

            conversionResultType: ConversionResultTypes.CONVERSION_ONLY,
          },

        // TODO choose better default values

        modelInformation:
          {
            modelUuid: "(to_be_generated)",
            // modelName: "my_model_name",
            // modelTitle: "My awesome model",

            // better to leave empty to force people to write the names
            modelName: "",
            modelTitle: "",

            outputDirectory: "C:\\projects\\web\\job",
          },

        pointCloudConversionOptions:
          {
            inputFilePointCloud: "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            columnFormat: "",
          },

        cadConversionOptions:
          {
            inputFileCad: "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
          },

        geoOrthoPhotoConversionOptions:
          {
            inputFileGeoOrthoPhoto: "",
            pixelSizeGeoOrthoPhoto: [0,0],
          },

        lastConvertedModelsInfos:
          {
            // "36d1124c-98f9-49f9-b5ec-a8feb69fb473": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044226722,
            //     "conversionStartDateString": "2019-05-28T11:50:26.722Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 1300908,
            //       "totalConversionDuration": 1300908
            //     },
            //     "runnableFileInOutputDirectory": "C:\\programs\\mp3_directcut\\mp3DirectCut_dummy_copy.exe",
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-50-26.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType": {
            //       [ConversionTypes.POINTCLOUD]: true,
            //       [ConversionTypes.CAD]       : true,
            //     },
            //     "conversionResultType": "STANDALONE_APP" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "my_model_name",
            //     "modelTitle": "My awesome model",
            //     "outputDirectory": "C:\\projects\\web\\job\\XXX",
            //     "modelUuid": "36d1124c-98f9-49f9-b5ec-a8feb69fb473"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": "xyzrgb"
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01cad.zip"
            //   }
            // },
            // "b3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 13986,
            //       "cadConversionDuration": 19986,
            //       "totalConversionDuration": 33972
            //     },
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //         [ConversionTypes.CAD]       : true,
            //       },
            //     "conversionResultType": "CONVERSION_ONLY" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel2",
            //     "modelTitle": "Super modeeel",
            //     "outputDirectory": "C:\\projects\\web\\job",
            //     "modelUuid": "b3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": ""
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt"
            //   }
            // },
            //
            // "p3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 13986,
            //       "totalConversionDuration": 13986
            //     },
            //     "runnableFileInOutputDirectory": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\build\\dotviewer_standard\\dotviewer.html",
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //       },
            //     "conversionResultType": "WEB_APP" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel2",
            //     "modelTitle": "Super modeeel web",
            //     "outputDirectory": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\build\\dotviewer_standard",
            //     "modelUuid": "p3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01p.txt",
            //     "columnFormat": ""
            //   },
            // },
            // "h3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 19000986,
            //       "totalConversionDuration": 19000986
            //     },
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //         [ConversionTypes.CAD]       : true,
            //       },
            //     "conversionResultType": "CONVERSION_ONLY" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel4",
            //     "modelTitle": "Super modeeel4",
            //     "outputDirectory": "C:\\projects\\web\\job",
            //     "modelUuid": "h3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": ""
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Scad.txt"
            //   }
            // },
            // "j3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 13986,
            //       "totalConversionDuration": 13986
            //     },
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //         [ConversionTypes.CAD]       : true,
            //       },
            //     "conversionResultType": "CONVERSION_ONLY" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel2",
            //     "modelTitle": "Super modeeel",
            //     "outputDirectory": "C:\\projects\\web\\job",
            //     "modelUuid": "j3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": ""
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\cadagain.txt"
            //   }
            // },
            // "k3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 13986,
            //       "totalConversionDuration": 13986
            //     },
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //         [ConversionTypes.CAD]       : true,
            //       },
            //     "conversionResultType": "CONVERSION_ONLY" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel2",
            //     "modelTitle": "Super modeeel",
            //     "outputDirectory": "C:\\projects\\web\\job",
            //     "modelUuid": "k3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": ""
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\caaaaad.txt"
            //   }
            // },
            // "l3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 13986,
            //       "totalConversionDuration": 13986
            //     },
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //         [ConversionTypes.CAD]       : true,
            //       },
            //     "conversionResultType": "CONVERSION_ONLY" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel2",
            //     "modelTitle": "Super modeeel",
            //     "outputDirectory": "C:\\projects\\web\\job",
            //     "modelUuid": "l3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": ""
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\cadStudna_01.zip"
            //   }
            // },
            // "m3f62c72-d39e-44c8-b823-63430fc02732": {
            //   "conversionMetadata": {
            //     "converterAppVersion": "1.0.0",
            //     "conversionStartDate": 1559044359253,
            //     "conversionStartDateString": "2019-05-28T11:52:39.253Z",
            //     "conversionDuration": {
            //       "pointCloudConversionDuration": 13986,
            //       "totalConversionDuration": 13986
            //     },
            //     "conversionLogPath": "C:\\projects\\web\\job\\dotviewer\\application\\browser\\tools\\dotconverter\\build\\desktop_unpackaged\\data\\logs\\conversion_log__28-May-2019--13-52-39.txt"
            //   },
            //   "conversionOptions": {
            //     "conversionType":
            //       {
            //         [ConversionTypes.POINTCLOUD]: true,
            //         [ConversionTypes.CAD]       : true,
            //       },
            //     "conversionResultType": "CONVERSION_ONLY" as any
            //   },
            //   "modelInformation": {
            //     "modelName": "supermodel2",
            //     "modelTitle": "Super modeeel",
            //     "outputDirectory": "C:\\projects\\web\\job",
            //     "modelUuid": "m3f62c72-d39e-44c8-b823-63430fc02732"
            //   },
            //   "pointCloudConversionOptions": {
            //     "inputFilePointCloud": "C:\\projects\\web\\job\\dotviewer\\another_pointclouds\\source\\txt\\Studna_01.txt",
            //     "columnFormat": ""
            //   },
            //   "cadConversionOptions": {
            //     "inputFileCad": "C:\\projects\\web\\job\\dotviewer\\cad\\source\\txt\\Studna_01cad.txt"
            //   }
            // },
          },
      },
  };


