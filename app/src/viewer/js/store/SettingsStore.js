import {Store} from "./Store";
import {PointAttributesDefinitions} from "../point/PointAttributesDefinitions";
import {Enums} from "../enums/Enums";
import {DisplayQualitySettingsUtils} from "../../../ui/js/other/Settings/DisplayQualitySettings";

////////////////////////////////////////////////////////////////////////////////

class SettingsStore extends Store
{
  constructor ({storeDefinitionTemplate, serializedStore})
  {
    super ({...arguments[0]});

    ///////////////////////////////////////
    // ADDITIONAL INIT
    ///////////////////////////////////////

    // We need to assign correct display and material settings based on the
    // visual quality preset specified in the store.
    // If the preset is custom, then nothing will be changed, but when the
    // preset is anything other, we will set corresponding display and
    // material settings in store to appropriate values depending on preset
    // definition. The good thing about this is that if we decide to
    // change definitions of quality presets, we can do it and we don't have to
    // care about updating serialized stores of point clouds that use a quality
    // presets since appropriate values are pulled here runtime.
    // In other words, when display preset is custom, the values are left
    // untouched, but when it's anything other, relevant values from store
    // are ignored and overwritten by preset values.
    DisplayQualitySettingsUtils.setDisplayQualityFromPreset (
      this.getObservableStore().displaySettings.displayQuality.getValue(),
      this,
    );

    ///////////////////////////////////////

    SettingsStore._instance = this;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // FILTERING SETTINGS DEFAULTS INIT
  //////////////////////////////////////////////////////////////////////////////

  // TODO this should be called from within viewer when we have info about attributes in the point cloud
  // TODO It's not very clean to have it in the Store class since it's a store-template specific function
  //      So think about how to move this into the store definition somehow?
  /*
  Maybe something like:

  storeDefinition:
  {
    storeDefinition: {...}

    callbacksExecutedWhenPointCloudInfoIsKnown:
    [
      initFilteringSettings (){...},
    ]
  }

  And then in Store.js, have method like fireCallbacksThatShouldBeExecuteWhenPointCloudInfoIsKnow(),
  which will pass point cloud info to callbacks
  from storeDefinition.callbacksExecutedWhenPointCloudInfoIsKnown
   */

  /**
   *
   * @param {PointAttributesInfo} pointAttributesInfo
   */
  initDefaultFilteringSettings (pointAttributesInfo)
  {
    const attributesInPointcloud = pointAttributesInfo.attributes;

    /////////////////////////////////////
    // TODO testing
    /////////////////////////////////////

    //const mockInfoLion = "[{\"size\":4,\"range\":{\"min\":0,\"max\":4294967295},\"_enumName\":\"DATA_TYPE_UINT32\"},{\"size\":1,\"range\":{\"min\":0,\"max\":255},\"_enumName\":\"DATA_TYPE_UINT8\"},{\"size\":1,\"range\":{\"min\":0,\"max\":255},\"_enumName\":\"DATA_TYPE_UINT8\"},{\"size\":4,\"range\":{\"min\":-1,\"max\":1},\"_enumName\":\"DATA_TYPE_FLOAT\"}]";
    //const mockInfoAutzen =  "[{\"size\":4,\"range\":{\"min\":0,\"max\":4294967295},\"_enumName\":\"DATA_TYPE_UINT32\"},{\"size\":2,\"range\":{\"min\":0,\"max\":65535},\"_enumName\":\"DATA_TYPE_UINT16\"},{\"size\":1,\"range\":{\"min\":0,\"max\":7},\"_enumName\":\"DATA_TYPE_UINT8_BIT_0_TO_2\"},{\"size\":1,\"range\":{\"min\":0,\"max\":7},\"_enumName\":\"DATA_TYPE_UINT8_BIT_3_TO_5\"},{\"size\":1,\"range\":{\"min\":0,\"max\":1},\"_enumName\":\"DATA_TYPE_UINT8_BIT_6\"},{\"size\":1,\"range\":{\"min\":0,\"max\":1},\"_enumName\":\"DATA_TYPE_UINT8_BIT_7\"},{\"size\":1,\"range\":{\"min\":0,\"max\":255},\"_enumName\":\"DATA_TYPE_UINT8\"},{\"size\":1,\"range\":{\"min\":0,\"max\":255},\"_enumName\":\"DATA_TYPE_UINT8\"},{\"size\":1,\"range\":{\"min\":0,\"max\":255},\"_enumName\":\"DATA_TYPE_UINT8\"},{\"size\":2,\"range\":{\"min\":0,\"max\":65535},\"_enumName\":\"DATA_TYPE_UINT16\"},{\"size\":2,\"range\":{\"min\":0,\"max\":65535},\"_enumName\":\"DATA_TYPE_UINT16\"},{\"size\":4,\"range\":{\"min\":-1,\"max\":1},\"_enumName\":\"DATA_TYPE_FLOAT\"}]";

    // TODO autzen - testing
    // const attributesInPointcloud =
    //   [
    //     //POSITION_CARTESIAN:
    //       {
    //         typeInput:
    //           {
    //             size: 4,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 4294967295,
    //               },
    //           },
    //       },
    //
    //     //POINT_INDEX:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.POINT_INDEX,
    //
    //         typeInput:
    //           {
    //             size: 4,
    //             range:
    //               {
    //                 min: -1,
    //                 max: 1,
    //               },
    //           },
    //       },
    //
    //     //COLOR_PACKED:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.RGB,
    //         typeInput: {
    //           size: 1,
    //           range:
    //             {
    //               min: 0,
    //               max: 255,
    //             },
    //         },
    //
    //       },
    //
    //     //NORMAL:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.NORMAL,
    //
    //         typeInput: {
    //           size: 4,
    //           range:
    //             {
    //               min: -1,
    //               max: 1,
    //             },
    //         },
    //       },
    //
    //     //INTENSITY:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.INTENSITY,
    //
    //         typeInput:
    //           {
    //             size: 2,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 65535,
    //               },
    //           },
    //       },
    //
    //
    //
    //     //RETURN_NUMBER:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.RETURN_NUMBER,
    //         typeInput:
    //           {
    //             size: 1,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 7,
    //               },
    //           },
    //       },
    //
    //     //NUMBER_OF_RETURNS:
    //       {
    //         // (doesn't exist yet)
    //         //colorEnum: Enums.MaterialSettings.pointColorType.NUMBER_OF_RETURNS,
    //         typeInput:
    //           {
    //             size: 1,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 7,
    //               },
    //
    //           },
    //       },
    //
    //     //SCAN_DIRECTION_FLAG:
    //       {
    //         // (doesn't exist yet)
    //         //colorEnum: Enums.MaterialSettings.pointColorType.SCAN_DIRECTION_FLAG,
    //
    //         typeInput: {
    //           size: 1,
    //           range: {
    //             min: 0,
    //             max: 1,
    //           },
    //
    //         },
    //       },
    //
    //     //EDGE_OF_FLIGHT_LINE:
    //       {
    //         // (doesn't exist yet)
    //         //colorEnum2: Enums.MaterialSettings.pointColorType.EDGE_OF_FLIGHT_LINE,
    //
    //         typeInput: {
    //           size: 1,
    //           range: {
    //             min: 0,
    //             max: 255,
    //           },
    //
    //         },
    //       },
    //
    //     //CLASSIFICATION:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.CLASSIFICATION,
    //
    //         typeInput:
    //           {
    //             size: 1,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 255,
    //               },
    //
    //           },
    //       },
    //
    //     //SCAN_ANGLE_RANK:
    //       {
    //         // (doesn't exist yet)
    //         //colorEnum: Enums.MaterialSettings.pointColorType.SCAN_ANGLE_RANK,
    //
    //         typeInput:
    //           {
    //             size: 1,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 255,
    //               },
    //
    //           },
    //       },
    //
    //     //USER_DATA:
    //       {
    //         // (doesn't exist yet)
    //         //colorEnum: Enums.MaterialSettings.pointColorType.USER_DATA,
    //
    //         typeInput:
    //           {
    //             size: 2,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 65535,
    //               },
    //
    //           },
    //       },
    //
    //     //POINT_SOURCE_ID:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.SOURCE,
    //         typeInput:
    //           {
    //             size: 2,
    //             range:
    //               {
    //                 min: 0,
    //                 max: 65535,
    //               },
    //
    //           },
    //       },
    //
    //     //COLOR_LASZ:
    //       {
    //         colorEnum: Enums.MaterialSettings.pointColorType.RGB,
    //
    //         typeInput:
    //           {
    //             size: 4,
    //             range:
    //               {
    //                 min: -1,
    //                 max: 1,
    //               },
    //
    //           },
    //       },
    //   ];

    /////////////////////////////////////

    // like in PointCloudInfo.js, _generateFilteringSettingsForAttributes()

    // Caution: Init default settings only for those filtering settings that
    // are not set in the store, i.e. only those that are undefined.
    // We don't want to inadvertently overwrite previously stored settings.

    const filteringSettings = this._observableStore.filteringSettings;
    const colorTypes = Enums.MaterialSettings.pointColorType;

    const attributesToTheirFilteringSettingsMap = new Map (
      [
        // for all existing point attributes:
        //["reference to attribute enum", "reference to corresponding filtering settings from store"],
        [colorTypes.RGB, null],
        [colorTypes.DEPTH, filteringSettings.depthFiltering],
        [colorTypes.DEPTH_CLASSIC, filteringSettings.depthClassicFiltering],
        [colorTypes.HEIGHT, filteringSettings.heightFiltering],
        [colorTypes.RGB_HEIGHT, filteringSettings.rgbHeightFiltering],
        [colorTypes.INTENSITY, filteringSettings.intensityFiltering],
        [colorTypes.INTENSITY_GRADIENT, filteringSettings.intensityGradientFiltering],
        [colorTypes.TREE_DEPTH, filteringSettings.treeDepthFiltering],
        [colorTypes.POINT_INDEX, null], // filtering type none
        [colorTypes.CLASSIFICATION, filteringSettings.classificationFiltering],
        [colorTypes.RETURN_NUMBER, filteringSettings.returnNumberFiltering],
        [colorTypes.SOURCE, filteringSettings.sourceFiltering],
        [colorTypes.NORMAL, null],
        [colorTypes.COMPOSITE, null],
      ]
    );

    // We will iterate through all attributes in the point cloud, look
    //      into .attributesToTheirFilteringSettingsMap to which filtering
    //      settings they correspond to.
    //      When filtering settings are grabbed from map, we verify that they
    //      have undefined values (i.e. were not set previously). If they have
    //      some values, we skip it. If they have undefined, we will generate
    //      default filtering values based on attribute info.

    // Note that we will NOT add any additional fields to attributes or filtering
    // settings enums! (We cannot add reference to filtering settings to attributes
    // enums since filtering settings don't exist at the time when attributes
    // enums are created; adding reference to attributes enums to filtering
    // settings is possible, but why do that? We don't need it.

    ///////////////////////////////////////////////////////
    // INITIALIZING DEFAULT SETTINGS
    ///////////////////////////////////////////////////////

    // color attribute has no filtering defined, but it's special, we want
    // to assign default weight 1 to it (and default weight 0 to all other
    // attributes, which will result into "standard" situation where no
    // attribute is filtered, and only color is visualized)
    if (pointAttributesInfo.containsColors &&
      (typeof filteringSettings.colorFiltering.weight.getValue() === "undefined")
    )
    {
      filteringSettings.colorFiltering.weight.setValue (1.0);
    }

    // TODO init weight also for height filter etc.

    for (let attribute of attributesInPointcloud)
    {
      /////////////////////////

      // attribute hasn't yet a color enum assigned
      if (!attribute.colorEnum)
      {
        continue;
      }

      /////////////////////////

      const curFilteringSettings = attributesToTheirFilteringSettingsMap.get (attribute.colorEnum);

      if (typeof curFilteringSettings === "undefined")
      {
        console.error(`Filtering settings for attribute not found. Color type of attribute: `, attribute.colorEnum, "| filteringSettings: ", filteringSettings);
        throw new Error("Filtering settings for attribute not found.");
      }

      if (curFilteringSettings === null)
      {
        // no filtering for this attribute exists
        continue;
      }

      /////////////////////////

      const undefinedSettings = Object.values (curFilteringSettings)
                                      .map (storePropertyDefinition => storePropertyDefinition.rawValue)
                                      .filter (value => typeof value === "undefined");

      const cntUndefinedSettings = undefinedSettings.length;
      if (cntUndefinedSettings === 0)
      {
        console.log("All settings defined for filtering. Skipping it. attribute.colorEnum: ", attribute.colorEnum);
        continue;
      }

      const filteringType = curFilteringSettings.info.filteringType;

      if (filteringType !== Enums.FilteringTypes.NONE)
      {
        //////////////////////////////////////
        // INITIALIZING WEIGHT AND INVERTED
        //////////////////////////////////////

        // as the default, all attributes have zero weight and are not inverted
        curFilteringSettings.weight.setValue (0.0);
        curFilteringSettings.inverted.setValue (false);
        curFilteringSettings.interpolateVisualizationToFilterRange.setValue (false);

        //////////////////////////////////////
        // INITIALIZING RANGE OR RANGE VALUES
        //////////////////////////////////////

        // We have to find out whether the attribute shall be filtered by
        // range, or by specified range values, and appropriately initialize its
        // default settings.

        switch (filteringType)
        {
          case Enums.FilteringTypes.RANGE:
          {
            curFilteringSettings.rangeMinDataType.setValue(attribute.typeInput.range.min);
            curFilteringSettings.rangeMaxDataType.setValue(attribute.typeInput.range.max);

            // just copy min and max range of the attribute data type
            curFilteringSettings.rangeMin.setValue(attribute.typeInput.range.min);
            curFilteringSettings.rangeMax.setValue(attribute.typeInput.range.max);
          }
            break;

          case Enums.FilteringTypes.RANGE_VALUES:
          {
            // default range values will be all possible values, we will now
            // generate them

            const rangeValues = [];

            let attrRangeMin = attribute.typeInput.range.min;
            let attrRangeMax = attribute.typeInput.range.max;

            // special case - even though the classification can have
            // up to 256 values (0-255), only up to 16 (0-15)
            // are used in practice (at least for the LAS format that we support;
            // more values /like 64/ are used for higher LAS formats, but we
            // don't support them, yet)

            // TODO replace when going to app
            //if (attribute === PointAttributesDefinitions.CLASSIFICATION)
            if (attribute.colorEnum === Enums.MaterialSettings.pointColorType.CLASSIFICATION)
            {
              attrRangeMax = 15;
            }

            // +1 because the range is given as inclusive
            // (both min and max in the range)
            const cntRangeValues = (attrRangeMax - attrRangeMin) + 1;

            for (let i = 0, curRangeValue = attrRangeMin; i < cntRangeValues; i++, curRangeValue++)
            {
              rangeValues[i] = curRangeValue;
            }

            curFilteringSettings.rangeValues.setValue(rangeValues);

            //console.log("curAttributeFilteringSettings[Enums.FilteringSettingsPropertyNames.rangeValues]: ", curAttributeFilteringSettings[Enums.FilteringSettingsPropertyNames.rangeValues]);
          }
            break;

          default:
          {
            throw new Error ("Unknown filtering type.");
          }
            break;
        }
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////

  /**
   *
   * @param {PointCloud} pointCloud
   */
  updateIntensityRangeInFilteringSettings (pointCloud)
  {
    const intensityRange = this._getIntensityRangeInModel (pointCloud);

    // we have found "real" range for intensity data type in the point cloud,
    // so update it
    this.getObservableStore().filteringSettings.intensityFiltering.rangeMinDataType.setValue(intensityRange.min);
    this.getObservableStore().filteringSettings.intensityFiltering.rangeMaxDataType.setValue(intensityRange.max);
    this.getObservableStore().filteringSettings.intensityFiltering.rangeMin.setValue(intensityRange.min);
    this.getObservableStore().filteringSettings.intensityFiltering.rangeMax.setValue(intensityRange.max);
  }

  // TODO intensity in LAZ is defined as uint16, but it can be also in BIN,
  // TODO and in that case, we have to read from info file or estimate range
  // TODO for LAS/Z, it seems that sometimes intensity is also just 0-255, weird...
  /**
   * Sets maximum intensity value which will be visualized. Either read from
   * the cloud info file, or resolved by looking to the values of intensities
   * in the root node. The obvious shortcoming is that range of intensities
   * in the root node may not necessarily span the "real" range of intensities,
   * i.e. other nodes
   *
   * @param {PointCloud} pointCloud
   * @private
   */
  _getIntensityRangeInModel (pointCloud)
  {
    console.log ("findIntensityRange");

    if (!PointAttributesDefinitions.INTENSITY.isPresent)
    {
      console.warn (`Intensity attribute not present in the point cloud.`);

      return {
        min: 0,
        max: 0,
      };
    }

    const modelMinIntensity = 0;
    let modelMaxIntensity = 255;

    // Note: We programmatically alter only maximum intensity value.
    //       Minimum value is always 0.
    // TODO this is not entirely true, absolute minimum is always 0, but "baseMin" could be higher

    // FIXME we shall set absolute min/max here, not base min/max - that is ALWAYS set by the user in GUI
    // TODO a little update: we may want to create something like .recommendedMaxIntensity and don't set absolute min/max, because what if we set maxIntensity to 255 (because the root node contained only intensities <= 255), but other nodes have intensities higher?

    const modelMaxIntensityFromInfo = pointCloud.pointCloudInfo.cloudInfo.maxIntensity;

    // cloud info file contain information about intensity
    if (typeof modelMaxIntensityFromInfo !== "undefined")
    {
      modelMaxIntensity = modelMaxIntensityFromInfo;
    }
    // does not contain info about intensity, try to estimate by inspecting the root node
    else
    {
      const root = pointCloud.octreeGeometryInfo.root;

      if (root && root.loaded)
      {
        const geometryAttributes = pointCloud.octreeGeometryInfo.root.geometry.attributes;

        if (geometryAttributes.intensity)
        {
          const intensityValues = geometryAttributes.intensity.array;

          let maxFoundIntensity = 0;
          for (let i = 0; i < intensityValues.length; i++)
          {
            maxFoundIntensity = Math.max (maxFoundIntensity, intensityValues[i]);
          }

          if (maxFoundIntensity <= 1)
          {
            // we consider intensity to be in a float range [0,1])
            modelMaxIntensity = 1;
          }
          else if (maxFoundIntensity <= 256)
          {
            // we consider intensity to be in a uint8 range [0,255]
            modelMaxIntensity = 255;
          }
          else
          {
            // we consider intensity to be in a uint16 range [0,65535]
            modelMaxIntensity = 65535;
          }
        }
        else
        {
          console.error(`Cannot estimate intensity range - intensity attribute not found in the node. 
          This is weird, intensity should be present in the point cloud. Setting it to 255.`);

          //modelMaxIntensity = 255;
        }

        // else even if we have checked that point should have this attribute,
        // the clearly don't have it, so nothing we can do here. The intensity
        // just doesn't exist. This should never happen, but you never know.
      }
      else
      {
        console.warn (`Maximum intensity value could not have been 
        resolved - root node not initialized or loaded. This should not happen. 
        For now, setting it to 255.`);
        //modelMaxIntensity = 255;
      }
    }

    return {
      min: modelMinIntensity,
      max: modelMaxIntensity,
    };
  }

}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 *
 * @type {SettingsStore}
 * @private
 */
SettingsStore._instance = null;

////////////////////////////////////////////////////////////////////////////////

export {SettingsStore};
