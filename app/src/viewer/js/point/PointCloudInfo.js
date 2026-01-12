import {
  Box3,
  Vector3,
} from "three";
import {StringUtils} from "../utils/StringUtils.js";
import {PointAttributesInfo} from "../point/PointAttributesInfo.js";
import {SettingsStoreTemplate} from "../store/SettingsStoreTemplate";
import {SettingsStore} from "../store/SettingsStore";

////////////////////////////////////////////////////////////////////////////////

/**
 * JSON downloaded from the server which contains information about
 * the point cloud.
 *
 * TODO
 *
 * @typedef   {Object}  CloudInfo
 */

// TODO don't delete this part of doc, may be useful
/**
 * Holds variables which would be otherwise global, the "less important" stuff
 * like point cloud path etc.
 *
 * ---
 *
 * Relationship between various paths - example:
 *
 * Format:  pointCloudOctreeNodesDirectoryPath/pointCloudOctreeNodesDirectoryPath/BASE_NODE_DIRECTORY/
 * Example: "../pointclouds/development/pointcloud_data/data/r/"
 *          (pointCloudDirectoryPath = "../pointclouds/development/pointcloud_data/"
 *          (pointCloudOctreeNodesDirectoryPath = "data/"
 *          (BASE_NODE_DIRECTORY = "r/"
 *
 * @typedef   {Object}  GlobalInfoXXX
 * @property  {number}  currentFrame                        counter of frames which has elapsed since the application start
 * @property  {string}  pointCloudDirectoryPath             file path (url) to the directory where the pointcloud is stored (e.g. "../pointclouds/development/pointcloud_data/")
 * @property  {string}  pointCloudInfoFilePath              url of the pointcloud info file (e.g. "../pointclouds/development/pointcloud_data/cloud.js")
 * @property  {string}  pointCloudSceneSettingsPath         url of the scene settings for the pointcloud (e.g. "../pointclouds/development/pointcloud_data/scene_settings.json")
 * @property  {string}  pointCloudOctreeNodesDirectoryName  e.g. "data/"
 */

/**
 * General information about the point cloud. Contains references to point cloud
 * definition JSON, to scene settings, to information about present point
 * attributes, bounding boxes, path to octree nodes files etc.
 */
class PointCloudInfo
{
  /**
   *
   * @param {CloudInfo}     cloudInfo
   * @param {SettingsStore} settingsStore
   */
  constructor (cloudInfo, settingsStore)
  {
    ////////////////////////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////////////////////////

    if (!cloudInfo)
    {
      throw new Error("Point cloud info object hasn't been given.");
    }

    if (!settingsStore)
    {
      throw new Error("Settings store hasn't been given.");
    }

    ////////////////////////////////////////////////////////////////
    // CLOUD FILE JSON INFO
    ////////////////////////////////////////////////////////////////

    /**
     * Reference to the cloud.js JSON.
     *
     * @type {CloudInfo}
     */
    this.cloudInfo = cloudInfo;

    /**
     * Is the point cloud in LAS/LAZ format?
     *
     * @type {boolean}
     */
    this.isLasz = (cloudInfo.pointAttributes === "LAS") || (cloudInfo.pointAttributes === "LAZ");

    ////////////////////////////////////////////////////////////////
    // BOUNDING BOX
    ////////////////////////////////////////////////////////////////

    const fileBoundingBoxMin = new Vector3 (
      cloudInfo.boundingBox.lx,
      cloudInfo.boundingBox.ly,
      cloudInfo.boundingBox.lz,
    );

    const fileBoundingBoxMax = new Vector3 (
      cloudInfo.boundingBox.ux,
      cloudInfo.boundingBox.uy,
      cloudInfo.boundingBox.uz
    );

    /**
     * Bounding box of the pointcloud (always written in the info file),
     * modified by the .offset.
     *
     * By the way: Cubic AABB in Convertor Program = bounding box
     *
     * @type {Box3}
     */
    this.boundingBox = new Box3 (fileBoundingBoxMin, fileBoundingBoxMax);

    /**
     * Tight bounding box of the pointcloud.
     * (which may/or may not? be written in the file), modified by the .offset.
     *
     * By the way: AABB in Convertor Program = tight bounding box
     *
     * @type {Box3}
     */
    this.tightBoundingBox = null;

    if (cloudInfo.tightBoundingBox)
    {
      const fileTightBoundingBoxMin = new Vector3 (
        cloudInfo.tightBoundingBox.lx,
        cloudInfo.tightBoundingBox.ly,
        cloudInfo.tightBoundingBox.lz
      );

      const fileTightBoundingBoxMax = new Vector3 (
        cloudInfo.tightBoundingBox.ux,
        cloudInfo.tightBoundingBox.uy,
        cloudInfo.tightBoundingBox.uz
      );

      this.tightBoundingBox = new Box3 (fileTightBoundingBoxMin, fileTightBoundingBoxMax);
    }
    else
    {
      this.tightBoundingBox = this.boundingBox.clone();
    }

    //////////////////////////
    // ADDING AN OFFSET
    //////////////////////////

    /**
     * Offset added to boundingBox and tightBoundingBox after their values are
     * read from the point cloud info file. It equals to -.min of .boundingBox.
     *
     * @type {Vector3}
     */
    this.offset = new Vector3 (
      // we want -min
      -this.boundingBox.min.x,
      -this.boundingBox.min.y,
      -this.boundingBox.min.z
    );

    this.boundingBox.min.add (this.offset);
    this.boundingBox.max.add (this.offset);

    this.tightBoundingBox.min.add (this.offset);
    this.tightBoundingBox.max.add (this.offset);

    ///////////////////////////////////////////////////////////////////
    // GENERAL INFO
    ///////////////////////////////////////////////////////////////////

    /**
     * @type {string}
     */
    this.pointCloudOctreeNodesDirectoryName = StringUtils.ensureCorrectDirectoryFilepathFormat (cloudInfo.octreeDir);

    /**
     * Information container with all attributes used by points in
     * the point cloud. Also contains information about all attribute
     * sizes etc.
     *
     * @type {PointAttributesInfo}
     */
    this.pointCloudAttributesInfo = new PointAttributesInfo (cloudInfo);

    ///////////////////////////////////////////////////////////////////
    // MAIN STORE FOR THE APPLICATION
    ///////////////////////////////////////////////////////////////////

    /**
     * The main store used in the application. It holds all settings and stuff.
     *
     * @type {SettingsStore}
     * @private
     */
    this._store = settingsStore;

    // [DEV]
    window.store = this._store;

    ////////////////////////////////////////////////
    // GENERATING (SOME) DEFAULT SETTINGS
    ////////////////////////////////////////////////

    // TODO verify that only filtering settings that aren't defined are initialized to defaults
    this._store.initDefaultFilteringSettings (this.pointCloudAttributesInfo);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {SettingsStore}
   */
  getStore()
  {
    return this._store;
  }

  /**
   * Returns offset of the whole point cloud. Used for transforming coordinates
   * from application coordinates to original coordinates and back.
   *
   * @returns {Vector3}
   */
  getPointcloudOffset()
  {
    return this.offset;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // VERIFICATION OF HW CAPABILITIES
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Verifies that features which require specific HW requirements can be
   * actually turned on - if not, it prevents them from activating.
   */
  verifyHwCapabilities ()
  {
    // FIXME make functional, temporarily off since not important

    // if (this.materialSettings.useEDL === Preferences.MaterialSettings.useEDL.true)
    // {
    //   if (!masterRenderer._supportedFeatures.EDL)
    //   {
    //     console.error ("Unfortunately, your hardware cannot render using EDL (probably because either OES_texture_float or EXT_frag_depth extensions are not supported by your HW). EDL won't be turned on.");
    //
    //     this.materialSettings.useEDL = Preferences.MaterialSettings.useEDL.false;
    //   }
    // }
    //
    // if (this.materialSettings.interpolate === Preferences.MaterialSettings.interpolate.true)
    // {
    //   if (!masterRenderer._supportedFeatures.INTERPOLATION)
    //   {
    //     console.error ("Unfortunately, your hardware cannot handle point interpolation (your HW must support at least 8 varying vectors). Interpolation of point shapes won't be turned on.");
    //
    //     this.materialSettings.interpolate = Preferences.MaterialSettings.interpolate.false;
    //   }
    // }
    //
    // if (this.materialSettings.weighted === Preferences.MaterialSettings.weighted.true)
    // {
    //   if (!masterRenderer._supportedFeatures.SPLATS)
    //   {
    //     console.error ("Unfortunately, your hardware cannot render using weighted splats (probably because either OES_texture_float or EXT_frag_depth extensions are not supported by your HW). Interpolation of point shapes won't be turned on.");
    //
    //     this.materialSettings.weighted = Preferences.MaterialSettings.weighted.false;
    //   }
    // }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointCloudInfo};
