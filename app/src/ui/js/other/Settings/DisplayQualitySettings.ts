
import {ValueAndNameConvertors} from "./ValueAndNameConvertors";
import {
  DisplayQualityPresets,
  PointShape,
  PointSizeType
} from "../../../../types/enums";
import {
  changeDisplayMaxVisiblePoints,
  changeDisplayMinNodePixelSize,
  changeDisplayResolutionCoeff, changePointShape, changePointSizeType,
  changeUseEdl
} from "../../../../store/actions";
import {reduxActionsUiOld} from "../../../../store/StateManager";

////////////////////////////////////////////////////////////////////////////////

// FIXME wont work anymore, must be fixed to account for redux store

/**
 * Utility methods for display settings. Currently used to set appropriate
 * values for display settings (and material settings, since some properties
 * displayed in Display Settings Window are actually material settings)
 * settings based on a given display quality preset.
 *
 * @namespace
 */
const DisplayQualitySettingsUtils =
  {
    /**
     * Display quality preset definition for UI. Some properties are named
     * differently than in viewer, and some also use different value ranges
     * (more suitable for UI). The preset definition is specified from the
     * "UI view". To use values provided in presets in viewer, it's necessary
     * to convert them (that's what ValueAndNameConvertors.js is for).
     *
     * @typedef   {Object.<string,*>}   DisplayQualityPresetDefinition
     * @property  {EnumValue}           pointQuality          aka point shape,
     * @property  {EnumValue}           pointSizeType
     * @property  {number}              levelOfDetail         aka min node pixel size, UI displays it normalized (0 to 1} based on specified low and min limit for min node pixel size
     * @property  {number}              maxVisiblePoints      similar to max visible points, but UI displays it in millions (viewer works with exact number)
     * @property  {boolean}             shading               aka EDL
     * @property  {number}              resolution            similar to resolution coefficient, but only a single number (assumes same coefficient in both X and Y)
     */

    /**
     * @type {Object.<DisplayQualityPreset,DisplayQualityPresetDefinition>}
     */
    QUALITY_PRESETS:
      {
        [DisplayQualityPresets.HIDEOUS_QUALITY]:
          {
            pointQuality: PointShape.SQUARE,
            pointSizeType: PointSizeType.FIXED,
            levelOfDetail: 0.0,
            maxVisiblePoints: 0.5,
            shading: false,
            resolution: 0.3,
          },

        [DisplayQualityPresets.VERY_LOW_QUALITY]:
          {
            pointQuality: PointShape.SQUARE,
            pointSizeType: PointSizeType.FIXED,
            levelOfDetail: 0.2,
            maxVisiblePoints: 1.0,
            shading: false,
            resolution: 0.4,
          },

        [DisplayQualityPresets.LOW_QUALITY]:
          {
            pointQuality: PointShape.SQUARE,
            pointSizeType: PointSizeType.ADAPTIVE,
            levelOfDetail: 0.3,
            maxVisiblePoints: 1.5,
            shading: false,
            resolution: 0.5,
          },

        [DisplayQualityPresets.MEDIUM_QUALITY]:
          {
            pointQuality: PointShape.CIRCLE,
            pointSizeType: PointSizeType.ADAPTIVE,
            levelOfDetail: 0.45,
            maxVisiblePoints: 2.0,
            shading: false,
            resolution: 1.0,
          },

        [DisplayQualityPresets.HIGH_QUALITY]:
          {
            pointQuality: PointShape.PARABOLOID,
            pointSizeType: PointSizeType.ADAPTIVE,
            levelOfDetail: 0.55,
            maxVisiblePoints: 3.0,
            shading: false,
            resolution: 1.0,
          },

        [DisplayQualityPresets.HIGH_QUALITY_EDL_ON_IN_CONVERTER]:
          {
            // This entire preset is used only when the user (actually author
            // of the bootstrapped visualization app produced by dotconveter)
            // sets "EDL on" option in dotconverter. The option is typically set
            // for pointclouds which contain no colors (for pointclouds with
            // colors, EDL doesn't provide many benefits, although you can
            // do that - EDL will work). Often, these pointclouds represent
            // some kind of factories and are very dense.
            //
            // When these pointclouds are rendered with EDL on and ortho camera,
            // then using paraboloid point shape (which we normally use
            // in high preset) degrades performance quite noticeably when
            // the camera is "inside" the pointcloud (e.g. inside the factory).
            // Ideally, we should find the reason why that happens in ortho and
            // fix that, but until then, we decrease the point shape quality
            // one level down to the circle shape which brings the performance up
            // to the usual levels.
            //
            // This isn't such a bad fix as it may seem,
            // since pointclouds without colors don't benefit visually that much
            // from paraboloid shape.
            pointQuality: PointShape.CIRCLE,

            pointSizeType: PointSizeType.ADAPTIVE,
            levelOfDetail: 0.55,
            maxVisiblePoints: 3.0,
            // !
            shading: true,
            resolution: 1.0,
          },

        [DisplayQualityPresets.VERY_HIGH_QUALITY]:
          {
            pointQuality: PointShape.PARABOLOID,
            pointSizeType: PointSizeType.ADAPTIVE,
            levelOfDetail: 0.65,
            maxVisiblePoints: 4.0,
            shading: true,
            resolution: 1.0,
          },

        [DisplayQualityPresets.BEAUTIFUL_QUALITY]:
          {
            pointQuality: PointShape.SPLAT,
            pointSizeType: PointSizeType.ADAPTIVE,
            levelOfDetail: 0.8,
            maxVisiblePoints: 5.0,
            shading: true,
            resolution: 1.0,
          },
      },

    /**
     * Changes values of relevant display and material properties in store
     * based on given quality preset.
     *
     * @param {DisplayQualityPreset}  qualityPreset   quality preset to activate
     * @param {Store}                 store
     */
    setDisplayQualityFromPreset (qualityPreset, store)
    {
      if (qualityPreset === DisplayQualityPresets.CUSTOM_QUALITY)
      {
        // nothing needs to be done here, since the quality is custom,
        // corresponding values from store will be used

        // (Although we can potentially check for HW support here as well and
        // modify those values if necessary, see the comment below)
      }
      else
      {
        // Here we can check if all display settings of the preset are
        // e.g. supported by HW and if not, we can assign "worse" setting,
        // for example we may find out that the device cannot render the splat
        // point shape, so we assign the paraboloid shape instead.
        // Keep in mind that this method is called from both viewer and UI;
        // The viewer calls this at startup, and UI calls this in .render()
        // method of Display Settings content window. This means that if you
        // do some HW checks, you should cache it.

        // For now, we assume that every feature is supported :o) So we can
        // just "copy" quality preset settings to appropriate variables in
        // store.

        // we'll be setting values in store directly, so don't forget to
        // use .setValue() when assigning
        //const observableStore = store.getObservableStore();

        //const observableStore = store;

        const converter = ValueAndNameConvertors.settingsDisplayWindow;
        
        const qualityPresetDef = this.QUALITY_PRESETS[qualityPreset];

        // Don't forget to convert values from UI "data type" to
        // viewer "data type". Be careful, we do this manually, so we have to
        // remember which properties have different "data definition".

        // (better to update EDL and display resolution as first ones, otherwise
        // the image may "jump" for a little while sometimes, at least in Firefox 61)

        reduxActionsUiOld.changeUseEdl (qualityPresetDef.shading);
        //observableStore.materialSettings.useEDL.setValue (qualityPresetDef.shading);
        //reduxActionsUiOld.changeDisplayResolutionCoeff (converter.resolution.valueConversion.uiToViewer (qualityPresetDef.resolution).toArray());
        reduxActionsUiOld.changeDisplayResolutionCoeff (converter.resolution.valueConversion.uiToViewer (qualityPresetDef.resolution));
        //observableStore.displaySettings.displayResolutionCoeff.setValue (converter.resolution.valueConversion.uiToViewer (qualityPresetDef.resolution));

        reduxActionsUiOld.changePointShape (qualityPresetDef.pointQuality);
        //observableStore.materialSettings.pointShape.setValue (qualityPresetDef.pointQuality);
        reduxActionsUiOld.changePointSizeType (qualityPresetDef.pointSizeType);
        //observableStore.materialSettings.pointSizeType.setValue (qualityPresetDef.pointSizeType);
        reduxActionsUiOld.changeDisplayMinNodePixelSize (converter.levelOfDetail.valueConversion.uiToViewer (qualityPresetDef.levelOfDetail));
        //observableStore.displaySettings.displayMinNodePixelSize.setValue (converter.levelOfDetail.valueConversion.uiToViewer (qualityPresetDef.levelOfDetail));
        reduxActionsUiOld.changeDisplayMaxVisiblePoints (converter.maxVisiblePoints.valueConversion.uiToViewer (qualityPresetDef.maxVisiblePoints));
        //observableStore.displaySettings.displayMaxVisiblePoints.setValue (converter.maxVisiblePoints.valueConversion.uiToViewer (qualityPresetDef.maxVisiblePoints));
      }
    },
  };

////////////////////////////////////////////////////////////////////////////////

export {DisplayQualitySettingsUtils};
