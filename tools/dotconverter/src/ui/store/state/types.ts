
export type DotconverterState =
  {
    license?:
      {
        /**
         * License key associated with the app.
         */
        licenseKey?: string,
      },

    nonPersistentData?:
      {
        lastConvertedModelsInfosUi?:
          {
            [modelUuid: string]: ConvertedModelInfoUi,
          },

        pathExistenceInfo?:
          {
            [filePath: string]: boolean,
          },

        geoOrthoPhotoConversion:
          {
            pixelSizeSource: GeoOrthoPhotoPixelSizeSource,
            usedTiffWorldFile?: string,
          },
      },

    webAppPreview:
      {
        validInputs:
          {
            webAppPreviewInputsValid: boolean,
          },

        webAppPreviewOptions:
          {
            nameWebAppPreview?: string,
            inputFileWebAppPreview: string,

            previousRoutePathWebAppPreview?: string,
            openPreviewImmediately: boolean,
          },
      },

    conversion:
      {
        /**
         * Object with information about validity of user-inputted fields.
         */
        validInputs:
          {
            conversionInputsValid: boolean,

            /**
             * Flag telling us whether point cloud options (name etc.) are valid.
             */
            pointCloudInputsValid: boolean,

            /**
             * Flag telling us whether CAD options (name etc.) are valid.
             */
            cadInputsValid: boolean,

            /**
             * Flag telling us whether geo-orthophoto options are valid.
             */
            geoOrthoPhotoInputsValid: boolean,
          },

        conversionOptions:
          {
            /**
             * Dictionary where keys are conversion types and values indicate
             * whether the concrete conversion type should be included in the
             * conversion. If key for some conversion type is false or missing,
             * it isn't included.
             */
            conversionType:
              {
                [conversionType in ConversionTypes]?: boolean
              },

            conversionResultType: ConversionResultTypes,
          },

        modelInformation:
          {
            /**
             * Generated automatically.
             */
            modelUuid: string,

            /**
             * (internal) Name of the model, e.g. "my_model".
             */
            modelName: string,

            /**
             * (public) Name of the model aka title, e.g. "My awesome $$$ model"
             */
            modelTitle: string,

            /**
             * Output directory for the converted model, i.e. for the result of
             * the whole conversion.
             */
            outputDirectory: string,
          }

        pointCloudConversionOptions?:
          {
            /**
             * Path to the source point cloud file, i.e. the point cloud that
             * shall be converted.
             */
            inputFilePointCloud: string,

            /**
             * Column format of the source point cloud file (only for plain text
             * files).
             */
            columnFormat?: string,
          },

        cadConversionOptions?:
          {
            inputFileCad: string,
          },

        geoOrthoPhotoConversionOptions?:
          {
            /**
             * RGB layer.
             */
            inputFileGeoOrthoPhoto: string,

            /**
             * How much 1px in image is meters in reality. May have different
             * values for X and Y (rectangular pixels), but usually it will have
             * same values for both (standard, square pixels).
             */
            pixelSizeGeoOrthoPhoto: [number,number],
          },

        lastConvertedModelsInfos: ConvertedModelsInfosJson,
      },
  };

/**
 * JSON where keys are model uuids and values are corresponding converted model
 * infos.
 */
export type ConvertedModelsInfosJson =
  {
    [modelUuid: string]: ConvertedModelInfo,
  };

/**
 * Information about (successful) conversion such as all conversion settings and
 * metadata like when the conversion happened etc.
 */
export type ConvertedModelInfo =
  {
    conversionMetadata: ConversionMetadata,
    conversionOptions: DotconverterState["conversion"]["conversionOptions"],
    modelInformation: DotconverterState["conversion"]["modelInformation"],
    pointCloudConversionOptions?: DotconverterState["conversion"]["pointCloudConversionOptions"],
    cadConversionOptions?: DotconverterState["conversion"]["cadConversionOptions"],

    // TODO geoOrthoPhotoConversionOptions, union of geoOrthoPhotoConversionOptions from conversion + pixel size?
  };

export type ConvertedModelInfoUi =
  {
    /**
     * TRUE if the more detailed info for the model is displayed.
     */
    expanded: boolean,
  };

export type ConversionMetadata =
  {
    /**
     * Version of the application that was used to convert the model.
     */
    converterAppVersion: string,

    /**
     * The time when the conversion started (Date.now()).
     */
    conversionStartDate: number,

    /**
     * The time when the conversion started, in human-readable form, e.g.
     * something like "15 May 2019 22:36".
     */
    conversionStartDateString: string,

    /**
     * The information about duration of the conversion, in ms.
     */
    conversionDuration:
      {
        pointCloudConversionDuration?: number,
        cadConversionDuration?: number,
        totalConversionDuration: number,
      },

    /**
     * Path (absolute) to a "runnable" file of the conversion.
     * The value depends on result type of the conversion:
     *
     * For conversion only app, it's nothing.
     * For web apps, it's the path to HTML which executes the web app.
     * For standalone apps, it's the path to EXE which executes the desktop app.
     *
     * @example
     * (suppose the model is named "factory" and output directory was "C:\models")
     *
     * web app: "C:\models\factory.html"
     * standalone app (Electron): "C:\models\factory-win32-x64/factory.exe"
     *
     * @see ConversionResultTypes
     */
    runnableFileInOutputDirectory?: string,

    /**
     * Path to the conversion log (such log is automatically saved by
     * the app.)
     */
    conversionLogPath: string,
  };

/**
 * Enums for different types of conversions that the app is capable of.
 */
export enum ConversionTypes
{
  /**
   * Conversion of a point cloud into a runtime format for Dotviewer.
   */
  POINTCLOUD = "POINTCLOUD",

  /**
   * Conversion of a CAD into a runtime format for Dotviewer.
   */
  CAD = "CAD",

  /**
   * Conversion of orthographic photo (geotiff image) into a runtime format for
   * the Geotiff Explorer.
   */
  GEO_ORTHO_PHOTO = "GEO_ORTHO_PHOTO",
}

/**
 * Enums for different forms in which the app can output the result of
 * the conversion.
 */
export enum ConversionResultTypes
{
  /**
   * The output will be just the files converted to an appropriate runtime format.
   */
  CONVERSION_ONLY = "CONVERSION_ONLY",

  /**
   * The output will be a web application bootstrapped with the converted files.
   * Such web application can be run and display the result (but beware of
   * browser security, you need to run the app on some kind of server since
   * browsers forbid loading stuff from disk).
   */
  WEB_APP = "WEB_APP",

  /**
   * The output will be a standalone desktop application bootstrapped with the
   * converted files. Such application can be run and display the result.
   *
   * Conceptually, it's a web application, but bundled inside
   * an Electron app (Electron enables us to load files from disk).
   */
  STANDALONE_APP = "STANDALONE_APP",
}

/**
 * Pixel size for geo-orthophoto conversion purposes may come from various
 * sources, e.g. it may be automatically detected from an input file, or it may
 * be set from TIFF World file etc.
 */
export enum GeoOrthoPhotoPixelSizeSource
{
  FROM_INPUT_FILE = "FROM_INPUT_FILE",
  FROM_TIFF_WORLD_FILE = "FROM_TIFF_WORLD_FILE",
  MANUAL_INPUT = "MANUAL_INPUT",
}
