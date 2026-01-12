import {Enums} from "../enums/Enums.js";
import {PointCloudMaterial} from "./PointCloudMaterial.js";
import {DepthPointCloudMaterialStoreTemplate} from "../store/DepthPointCloudMaterialStoreTemplate";
import {Store} from "../store/Store";

////////////////////////////////////////////////////////////////////////////////

/**
 * Material which is used for rendering a depth map of the point cloud.
 */
class DepthPointCloudMaterial extends PointCloudMaterial
{
  /**
   *
   * @param {PointCloud}          pointCloud
   * @param {PointCloudMaterial}  mainPointCloudMaterial
   * @param {MasterCamera}        masterCamera
   * @param {ApplicationWindow}   applicationWindow
   * @param {SettingsStore}       store
   */
  constructor ({pointCloud, mainPointCloudMaterial, masterCamera, applicationWindow, store})
  {
    /////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////

    if (!mainPointCloudMaterial)
    {
      throw new Error ("Main point cloud material must be defined before the depth material.");
    }

    /////////////////////////////////////
    // PREPARING DEPTH MATERIAL SETTINGS
    /////////////////////////////////////

    const storeDepth = new Store({
      storeDefinitionTemplate: new DepthPointCloudMaterialStoreTemplate(),
    });

    // For depth material, we want to have its
    // specific-material settings to be constant, or in other words, to
    // not subscribe to global material settings changes.
    // This will ensure that e.g. even when the user turns the EDL on, the depth
    // material will still work, because its EDL setting is constantly set to
    // false and don't react to changes made in the global settings.

    // [shadowmap]
    // const depthMaterialSettings =
    //   {
    //     useEDL: false,
    //     pointColorType: "DEPTH_CLASSIC",
    //   };

    const materialSettingsOverride =
      {
        useEDL:
          {
            // TODO we cannot change from instance which is good, but it can be still changed from store
            // TODO Add something like .isConstant to store template?
            onlyObserve: true,
            observedPropertyDefinition: storeDepth.getObservableStore ().materialSettings.useEDL,
          },

        pointShape:
          {
            onlyObserve: true,
            observedPropertyDefinition: storeDepth.getObservableStore ().materialSettings.pointShape,
          },

        pointColorType:
          {
            onlyObserve: true,
            observedPropertyDefinition: storeDepth.getObservableStore ().materialSettings.pointColorType,
          },
      };

    /////////////////////////////////////
    // INSTANTIATE
    /////////////////////////////////////

    super (
      {
        pointCloud: pointCloud,
        settingsOverride:
          {
            // depth material renderer-specific setting are constant and do not subscribe
            materialSettingsOverride: materialSettingsOverride,
          },
        // not used currently, but leave it here for the future
        uniformsFromAnotherMaterial: mainPointCloudMaterial.uniforms,

        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        store: store,
      }
    );

    /////////////////////////////////////
    // SHARE VISIBLE NODES INFO
    /////////////////////////////////////

    // it's a special case, the visibleNodes shall be shared with the
    // main point cloud every time
    this.uniforms.visibleNodes = mainPointCloudMaterial.uniforms.visibleNodes;
  }

  isDepthMaterial()
  {
    return true;
  }

  updateMaterial (pointCloud, visibleNodes, camera, renderer)
  {
    // unlike the method in superclass, we don't update visibility, because we
    // reuse the visibleNodes from the main point cloud material

    this.tryUpdateShaderSource();
  }
}

////////////////////////////////////////////////////////////////////////////////

export {DepthPointCloudMaterial};
