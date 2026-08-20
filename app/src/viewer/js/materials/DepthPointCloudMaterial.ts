import {PointCloudMaterial} from "./PointCloudMaterial";
import {
  PointColorType,
  PointShape
} from "../../../types/enums";
import {
  useEDLSelector,
  pointShapeSelector,
  pointColorTypeSelector,
  StateSelector
} from "../../../store/selectors";
import {MasterCamera} from "../view/MasterCamera";
import {PointCloud} from "../pointcloud/PointCloud";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {SelectorsOverride} from "../../../store/StoreWatcher";
import {Store} from "redux";
import {MainPointCloudMaterial} from "./MainPointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////

/**
 * Constructor options for sub-classes of PointCloudMaterial.
 */
export type IAuxilliaryPointCloudMaterialOpts =
{
  pointCloud: PointCloud,
  mainPointCloudMaterial: MainPointCloudMaterial,
  masterCamera: MasterCamera,
  applicationWindow: ApplicationWindow,
  store: Store,
};

////////////////////////////////////////////////////////////////////////////////

/**
 * Material which is used for rendering a depth map of the point cloud.
 */
class DepthPointCloudMaterial extends PointCloudMaterial
{
  private readonly __name = "DepthPointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      pointCloud,
      mainPointCloudMaterial,
      masterCamera,
      applicationWindow,
      store}
      : IAuxilliaryPointCloudMaterialOpts
  )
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

    // For depth material, we want to have its
    // specific-material settings to be constant, or in other words, to
    // not subscribe to global material settings changes.
    // This will ensure that e.g. even when the user turns the EDL on, the depth
    // material will still work, because its EDL setting is constantly set to
    // false and don't react to changes made in the global settings.
    const selectorsOverride: SelectorsOverride = new Map(
      [
        [useEDLSelector, false],
        [pointShapeSelector, PointShape.CIRCLE],
        [pointColorTypeSelector, PointColorType.DEPTH],
      ] as [StateSelector, any][]
    );

    /////////////////////////////////////
    // INSTANTIATE
    /////////////////////////////////////

    super (
      {
        pointCloud,
        masterCamera,
        applicationWindow,
        store,
        selectorsOverride,
        // not used currently, but leave it here for the future
        uniformsFromAnotherMaterial: mainPointCloudMaterial.uniforms,
      }
    );

    /////////////////////////////////////
    // SHARE VISIBLE NODES INFO
    /////////////////////////////////////

    // it's a special case, the uVisibleNodesTexture shall be shared with the
    // main point cloud every time
    this.uniforms.uVisibleNodesTexture = mainPointCloudMaterial.uniforms.uVisibleNodesTexture;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  isMainMaterial()
  {
    return false;
  }

  updateMaterial ()
  {
    // unlike the method in superclass, we don't update visibility, because we
    // reuse the visibleNodes from the main point cloud material
    this.tryUpdateShaderSource();
  }
}

////////////////////////////////////////////////////////////////////////////////

export {DepthPointCloudMaterial};
