import {
  ClipMode,
  DisplayQualityPresets,
  EdlPassType,
  GlyphScaleMode,
  NavigationType,
  OrthoCameraNearType,
  PointColorType,
  PointShape,
  PointSizeType
} from "../../../../types/enums";
import {AppState} from "../AppState";
import {
  USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE
} from "../../types/camera/cameraTypes";
import {USE_DEFAULT_LIMITBOX} from "../../types/volumes/boxVolumeTypes";

////////////////////////////////////////////////////////////////////////////////

// FIXME move elsewhere?
export const CAMERA_FAR_MAX_FOR_AUTOMATIC_DETECTION = 150000;

////////////////////////////////////////////////////////////////////////////////

export const defaultAppState: AppState =
  {
    ui:
      {

      },

    viewer:
      {

      },

    serializedObjects:
      {
        cameraViewStates: {},
        boxVolumesPlain: {},
      },

    options:
      {
        generalSettings:
          {
            glyphScaleMode: GlyphScaleMode.ADAPT_TO_CAMERA_DISTANCE,
            showHelpBar: true,
            showStatusIndicator: true,
          },

        cameraSettings:
          {
            general:
              {
                cameraTargetVisible: true,
                cameraIsFlipYZ: true,
                cameraWarnAboutTargetNear: true,
                cameraOrthoNearType: OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE,
              },

            currentCameraNavigation: USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE,
          },

        // ! the limitbox settings are weird, the visible and active status
        // is tracked correctly in it (fortunately!), but matrix is always
        // identity (the initial matrix of the default limitbox)...
        limitboxSettings: USE_DEFAULT_LIMITBOX,

        // [DEV] just for testing, works!
        // limitboxSettings:
        //   {
        //     active: true,
        //     visible: true,
        //     uuid: generateObjectUuid(),
        //     type: SerializedObjectsTypes.LIMITBOX,
        //     description: "testing lbox",
        //     name: "lboxTest",
        //     matrix: [5.693968178644611, -0.9551718045271981, 0.6459353563380822, 0, 0.5264474574867729, 4.647919058076913, 2.2324001143341956, 0, -0.6864778985712076, -1.6539871435654092, 3.6055332818848727, 0, -0.03181759784567368, 2.04462170406123, -1.0268137586962642, 1],
        //   },

        navigationSettings:
          {
            general:
              {
                navigationType: NavigationType.ORBIT_NAVIGATION,
              },

            orbitNav:
              {
                panSpeedMouse: 1.0,
                panSpeedKeyboard: 2.61,
                rotationSpeed: 1.0,
                dollySpeed: 0.95,
              },

            flyNav:
              {
                panSpeedMouse: 1.0,
                panSpeedKeyboard: 0.1,
                rotationSpeed: 1.0,
              },

            dragNav:
              {
                panSpeedKeyboard: 2.61,
                rotationSpeed: 1.0,
                dollySpeed: 0.1,
              },
          },


        displaySettings:
          {
            // TODO extract to .viewer property?
            // will be overriden run-time based on real browser window dimension
            // and .displayResolutionCoeff
            renderWindowWidth: 1024,
            renderWindowHeight: 768,

            // This `window.dotconverter_edl_turned_on` variable may be available
            // and set when the app has been bootstrapped ("produced by") by
            // dotconverter. If it's set, we use different high quality settings
            // as the default. Just a reminder: these settings are only used
            // if the user, or to be more precise the author of the bootstrapped
            // app, has not overridden app config and the app is not accessed
            // via "share link URL" (which contains app config override in
            // the URL).
            displayQuality: window.dotconverter_edl_turned_on ? DisplayQualityPresets.HIGH_QUALITY_EDL_ON_IN_CONVERTER : DisplayQualityPresets.HIGH_QUALITY,
            displayResolutionCoeff: [1,1],
            displayBackgroundColor: [0.039, 0.039, 0.039, 1.0],

            displayMaxVisiblePoints: 3000000,
            displayMinNodePixelSize: 100,

            pointColorGamma: 1.0,
            pointColorContrast: 0.0,
            pointColorBrightness: 0.0,
          },

        devSettings:
          {
            devLockVisibleNodes: false,
            devShowOctreeBoundingBox: false,
          },

        // Watch out, setting stuff like point shape and size type will have
        // no effect if .displayQuality preset is set to something other than
        // custom preset.
        // ! actually, watch out for changing anything at all - for example
        // settings point shape to splats causes the app, for some reason,
        // to not render correctly (regardless of `displayQuality` preset used)
        // (note: strangely and fortunately, changing the point shape runtime to
        // splats works...)
        materialSettings:
          {
            //pointShape: PointShape.PARABOLOID,
            pointShape: PointShape.SQUARE,

            pointSizeType: PointSizeType.ADAPTIVE,
            //pointSizeType: PointSizeType.FIXED,

            useLogarithmicDepthBuffer: false,

            // FIXME rename to minPointSize etc.
            minSize: 1.0,
            maxSize: 50.0,

            pointSize: 1.0,
            opacity: 1.0,
            pointColorType: PointColorType.COMPOSITE,
            useSinglePointColor: false,

            // yellow
            singlePointColor: [1.0,1.0,0.0,1.0],

            // TODO move to limitbox?
            clipMode: ClipMode.OUTSIDE,

            useEDL: !true,
            edlPassType: EdlPassType.STANDARD,

            // 0.01-0.2 is reasonable, 0.1 looks nice
            edlStrength: 0.05,

            edlStrengthAmplified: false,

            // 1-5 range seems reasonable; 2 is nice
            edlRadius: 3.2,

            edlNeighborCount: 4,
          },

        visualizationSettings:
          {
            // [testing]

            // height:
            //   {
            //     coloringInfo:
            //       {
            //         coloringWeight: 1.0,
            //       },
            //
            //     filteringInfo:
            //       {
            //         filteringActive: true,
            //         filterRangeDef: [0, 10],
            //       },
            //   },

            // color:
            //   {
            //     coloringInfo:
            //       {
            //         coloringWeight: 0.2,
            //       },
            //
            //     filteringInfo: JSON.parse(JSON.stringify(defaultVisualizationSettings.color.filteringInfo)),
            //   },
            //
            // classification:
            //   {
            //     coloringInfo:
            //       {
            //         coloringWeight: 0.8,
            //       },
            //
            //     filteringInfo:
            //       {
            //         filteringActive: true,
            //         filterValuesDef:
            //           {
            //             [ClassificationClasses.CREATED_NEVER_CLASSIFIED]: true,
            //             [ClassificationClasses.UNCLASSIFIED]: true,
            //             [ClassificationClasses.GROUND]: true,
            //             [ClassificationClasses.LOW_VEGETATION]: true,
            //             [ClassificationClasses.MEDIUM_VEGETATION]: true,
            //             [ClassificationClasses.HIGH_VEGETATION]: true,
            //             [ClassificationClasses.BUILDING]: true,
            //             [ClassificationClasses.LOW_POINT_NOISE]: true,
            //             [ClassificationClasses.MODEL_KEY_POINT_MASS_POINT]: true,
            //             [ClassificationClasses.WATER]: true,
            //             [ClassificationClasses.OVERLAP_POINTS]: true,
            //           },
            //       },
            //   },
          },

      },
  };
