import {
  ClipMode,
  DisplayQualityPresets, EdlPassType,
  GlyphScaleMode,
  NavigationType, OrthoCameraNearType,
  PointColorType,
  PointShape,
  PointSizeType
} from "../../../types/enums";
import {SColor} from "../../../types/types";
import {
  CameraNavigationViewState,
  TYPE_USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE
} from "../types/camera/cameraTypes";
import {SLimitbox} from "../types/volumes/boxVolumeTypes";
import {VisualizationSettings} from "../types/visualization/visualizationTypes";
import {
  SBoxVolumePlain,
  TYPE_USE_DEFAULT_LIMITBOX
} from "../types/volumes/boxVolumeTypes";
import {SerializedObjectsGroup} from "../types/types";
import {
  DragNavigationSettings,
  FlyNavigationSettings,
  OrbitNavigationSettings
} from "../types/navigation/navigationTypes";
import {SVector2} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * This file contains type definition of the application state.
 */

// Note: Please try keep the definition as short as possible, i.e. extract
// supporting types to other files.

////////////////////////////////////////////////////////////////////////////////

/**
 * Definition of the application definition.
 */
export type AppState =
{
  // ui-specific state definition (which windows are opened etc.)
  // these will not be serialized, probably
  ui:
    {},

  // viewer-specific definition - IS IT NEEDED?
  viewer:
    {},

  serializedObjects:
    {
      cameraViewStates: SerializedObjectsGroup<CameraNavigationViewState>,
      boxVolumesPlain: SerializedObjectsGroup<SBoxVolumePlain>,

      // TODO measurements etc.
    },

  // general options
  options:
    {
      generalSettings:
        {
          glyphScaleMode: GlyphScaleMode,

          // TODO move elsewhere? not really viewer opt, probably something like ui-options
          showHelpBar: boolean,
          showStatusIndicator: boolean,
        },

      cameraSettings:
        {
          general:
            {
              /**
               * If `true`, then the camera target symbol is visible.
               */
              cameraTargetVisible: boolean,

              /**
               * Specifies whether it's necessary to flip Y/Z axes for rendering.
               * Why do we even have this? This is a relict from old version of
               * Potree. It's probably because the converter program saves height
               * into Z... or maybe it doesn't do that on purpose and it's just
               * because the files have usually height at Z? Anyways OpenGL/WebGL
               * has height in Y (or at least, that's the convention and we use it),
               * so we usually need to flip it. Otherwise, our point cloud
               * would "stand on its side".
               */
              cameraIsFlipYZ: boolean,

              /**
               * When we're very near to the camera target, zooming in becomes
               * slower and slower, generally whole navigation becomes "slow", which
               * is because of the fact that camera target is (must) be always in
               * front of the camera. So, if this option is on, a warning will
               * be displayed for the user that he's too near so he know that the
               * experienced "slowdown" is to be expected.
               */
              cameraWarnAboutTargetNear: boolean,

              /**
               * How near plane of the orthographic camera is set.
               */
              cameraOrthoNearType: OrthoCameraNearType,
            },

          /**
           * Currently active camera view definition. Note that when we change
           * active view definition by choosing a view definition from .cameraViewStates,
           * that definition is not mutated in any way! We will just transfer its
           * properties' values. That's because we want to prevent overwriting
           * of saved view definition. The user must explicitly save (overwrite)
           * the view definition from UI (not implemented yet, though).
           *
           * If null (TYPE_USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE) is set,
           * then default view definition will be used.
           */
          currentCameraNavigation: CameraNavigationViewState | TYPE_USE_DEFAULT_CAMERA_NAVIGATION_VIEW_STATE,
        },

      limitboxSettings: SLimitbox | TYPE_USE_DEFAULT_LIMITBOX,

      navigationSettings:
        {
          general:
            {
              navigationType: NavigationType,
            },

          orbitNav: OrbitNavigationSettings,
          flyNav: FlyNavigationSettings,
          dragNav: DragNavigationSettings,
        },


      displaySettings:
        {
          renderWindowWidth: number,
          renderWindowHeight: number,

          displayQuality: DisplayQualityPresets,
          displayResolutionCoeff: SVector2,
          displayBackgroundColor: SColor,

          displayMaxVisiblePoints: number,
          displayMinNodePixelSize: number,

          pointColorGamma: number,
          pointColorContrast: number,
          pointColorBrightness: number,
        },

      devSettings:
        {
          devLockVisibleNodes: boolean,
          devShowOctreeBoundingBox: boolean,
        },

      materialSettings:
        {
          pointShape: PointShape,
          pointSizeType: PointSizeType,

          useLogarithmicDepthBuffer: boolean,

          minSize: number,
          maxSize: number,
          pointSize: number,

          opacity: number,

          pointColorType: PointColorType,

          useSinglePointColor: boolean,
          singlePointColor: SColor,

          // TODO move to limitbox?
          clipMode: ClipMode,

          useEDL: boolean,
          edlPassType: EdlPassType,
          edlStrength: number,
          // if set, `edlStrength` which is actually used in EDL algorithm will
          // be multiplied (see `EdlAndSplatPassMaterial.ts`)
          edlStrengthAmplified: boolean,
          edlRadius: number,
          edlNeighborCount: number,
        },

      visualizationSettings: VisualizationSettings,
    },
};
