import {
  Box3,
  Vector3,
} from "three";
import {
  ensureCorrectDirectoryFilepathFormat
} from "../utils/StringUtils";
import {PointAttributesInfo} from "./PointAttributesInfo";
import {
  PointCloudManifestFile
} from "./PointCloudManifestFile";
import {Store} from "redux";
import {stateManager} from "../../../init/init";
import {StateManager} from "../../../store/StateManager";
import {ModelInfo} from "../../../init/ModelInfo";

////////////////////////////////////////////////////////////////////////////////

// FIXME privatize variables

/**
 * General information about the point cloud. Contains references to point cloud
 * definition JSON, to scene settings, to information about present point
 * attributes, bounding boxes, path to octree nodes files etc.
 */
class PointCloudInfo
{
  ////////////////////////////////////////////////////////////////
  // APP REFERENCES
  ////////////////////////////////////////////////////////////////

  // FIXME [MODEL_INFO] probably only temporary

  modelInfo: ModelInfo;

  /**
   * The main store used in the application. It holds all settings and stuff.
   */
  private _store: Store;

  ////////////////////////////////////////////////////////////////
  // CLOUD FILE JSON INFO
  ////////////////////////////////////////////////////////////////

  /**
   * Reference to the point cloud info file JSON.
   */
  cloudInfo: PointCloudManifestFile;

  /**
   * Is the point cloud in LAS/LAZ format?
   */
  isLasz: boolean;

  ////////////////////////////////////////////////////////////////
  // BOUNDING BOX
  ////////////////////////////////////////////////////////////////

  /**
   * Bounding box of the point cloud (always written in the info file),
   * modified by the .offset.
   *
   * @see PointCloudManifestFile.boundingBox
   */
  boundingBox: Box3;

  /**
   * Tight bounding box of the point cloud.
   * (which may/or may not? be written in the file), modified by the .offset.
   *
   * @see PointCloudManifestFile.tightBoundingBox
   */
  tightBoundingBox: Box3;

  /**
   * Offset added to boundingBox and tightBoundingBox after their values are
   * read from the point cloud info file. It equals to -min of .boundingBox.
   */
  offset: Vector3;

  ///////////////////////////////////////////////////////////////////
  // GENERAL INFO
  ///////////////////////////////////////////////////////////////////

  /**
   * @see PointCloudManifestFile.octreeDir
   */
  pointCloudOctreeNodesDirectoryName: string;

  /**
   * Information container with all attributes used by points in
   * the point cloud. Also contains information about sum of all attribute
   * sizes etc.
   */
  pointCloudAttributesInfo: PointAttributesInfo;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 modelInfo,
                 pointCloudManifestFile,
                 stateManager,
               }:
                 {
                   modelInfo: ModelInfo,
                   pointCloudManifestFile: PointCloudManifestFile,
                   stateManager: StateManager,
                 }
  )
  {
    ////////////////////////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////////////////////////

    if (!pointCloudManifestFile)
    {
      throw new Error("Point cloud info object hasn't been given.");
    }

    ////////////////////////////////////////////////////////////////
    // CLOUD FILE JSON INFO
    ////////////////////////////////////////////////////////////////

    this.modelInfo = modelInfo;

    this.cloudInfo = pointCloudManifestFile;
    this.isLasz = (pointCloudManifestFile.pointAttributes === "LAS") || (pointCloudManifestFile.pointAttributes === "LAZ");

    ////////////////////////////////////////////////////////////////
    // BOUNDING BOX
    ////////////////////////////////////////////////////////////////

    const fileBoundingBoxMin = new Vector3 (
      pointCloudManifestFile.boundingBox.lx,
      pointCloudManifestFile.boundingBox.ly,
      pointCloudManifestFile.boundingBox.lz,
    );

    const fileBoundingBoxMax = new Vector3 (
      pointCloudManifestFile.boundingBox.ux,
      pointCloudManifestFile.boundingBox.uy,
      pointCloudManifestFile.boundingBox.uz
    );

    this.boundingBox = new Box3 (fileBoundingBoxMin, fileBoundingBoxMax);

    if (pointCloudManifestFile.tightBoundingBox)
    {
      const fileTightBoundingBoxMin = new Vector3 (
        pointCloudManifestFile.tightBoundingBox.lx,
        pointCloudManifestFile.tightBoundingBox.ly,
        pointCloudManifestFile.tightBoundingBox.lz
      );

      const fileTightBoundingBoxMax = new Vector3 (
        pointCloudManifestFile.tightBoundingBox.ux,
        pointCloudManifestFile.tightBoundingBox.uy,
        pointCloudManifestFile.tightBoundingBox.uz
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

    this.pointCloudOctreeNodesDirectoryName = ensureCorrectDirectoryFilepathFormat (pointCloudManifestFile.octreeDir);

    /**
     * Information container with all attributes used by points in
     * the point cloud. Also contains information about all attribute
     * sizes etc.
     */
    this.pointCloudAttributesInfo = new PointAttributesInfo (pointCloudManifestFile);

    ///////////////////////////////////////////////////////////////////

    //stateManager._initializeVisualizationSettings (this.pointCloudAttributesInfo);
  }

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZATION ---
////////////////////////////////////////////////////////////////////////////////

  setReferenceToStore (store: Store)
  {
    this._store = store;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getStore()
  {
    return this._store;
  }

  /**
   * Returns offset of the whole point cloud. Used for transforming coordinates
   * from application coordinates to original coordinates and back.
   */
  getPointcloudOffset()
  {
    return this.offset;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns size of the pointcloud's tight bounding box diagonal; you can treat this as an approximate size of the pointcloud for various computations/approximations
   */
  getPointCloudDiagonalLength()
  {
    return this.tightBoundingBox.max.distanceTo (this.tightBoundingBox.min);
  }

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
