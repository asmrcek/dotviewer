
////////////////////////////////////////////////////////////////////////////////

import {RenderingUtils} from "../../../../viewer/js/utils/RenderingUtils";
import {PointAttributesDefinitions} from "../../../../viewer/js/point/PointAttributesDefinitions";

/**
 * Interface for accessing 3D viewer instance. Used by the user interface.
 */
class ViewerInterfaceForUi
{
  /**
   *
   * @param {SettingsStore}   settingsStore
   * @param {PointCloudInfo}  pointCloudInfo
   * @param {boolean}         isProduction      TRUE if the app runs in production mode
   */
  constructor ({settingsStore, pointCloudInfo, isProduction})
  {
    // will be initialized later by setter injection
    /**
     * Reference to the viewer class instance.
     *
     * @type {DotviewerAppMain}
     * @private
     */
    this._viewerInstance = null;

    /**
     * Can be set by .setCallbackOnSetViewerInstance().
     *
     * Usually contains initialization of classes that need access
     * to the viewer instance right at the time of their creation.
     *
     * @see .setCallbackOnSetViewerInstance()
     *
     * @type {function}
     * @private
     */
    this._onSetViewerInstanceCallback = null;

    /**
     * Main store of the application.
     *
     * @type {SettingsStore}
     * @private
     */
    this._settingsStore = settingsStore;

    /**
     * Point cloud info object.
     *
     * @type {PointCloudInfo}
     * @private
     */
    this._pointCloudInfo = pointCloudInfo;

    /**
     * TRUE if the app runs in production mode.
     *
     * @type {boolean}
     * @private
     */
    this._isProduction = isProduction;

    // [DEV]
    this._testSettings =
      {
        limitboxVisible: false,
      };
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {boolean}
   */
  isProductionMode()
  {
    return this._isProduction;
  }

  /**
   * [DEV]
   * @returns {Object}
   */
  getTestSettings ()
  {
    return this._testSettings;
  }

  /**
   * @returns {SettingsStore}
   */
  getStore ()
  {
    return this._settingsStore;
  }

  /**
   * Registers callback that will be fired when .setViewerInstance() is fired.
   * That happens when viewer initialization process passes viewer class
   * instance into the .setViewerInstance() method.
   *
   * The callback usually contains initialization of classes that need access
   * to the viewer instance right at the time of their creation.
   *
   * @param {function} onSetViewerInstanceCallback    callback executed when .setViewerInstance() is called
   */
  setCallbackOnSetViewerInstance (onSetViewerInstanceCallback)
  {
    this._onSetViewerInstanceCallback = onSetViewerInstanceCallback;
  }

  /**
   * Setter, called from initialization phase of viewer.
   *
   * @param {DotviewerAppMain} viewerInstance
   */
  setViewerInstance (viewerInstance)
  {
    this._viewerInstance = viewerInstance;

    if (this._onSetViewerInstanceCallback)
    {
      this._onSetViewerInstanceCallback ();
    }
  }

  /**
   * @returns {DotviewerAppMain}
   */
  getViewerInstance ()
  {
    //////////////////////////////
    // SAFETY GUARD
    //////////////////////////////

    if (!this._viewerInstance)
    {
      throw new Error ("Instance of the viewer probably hasn't been set yet. You shouldn't call this method now; you should wait until after viewer finishes initialization.");
    }

    //////////////////////////////

    return this._viewerInstance;
  }

  /**
   * @returns {HTMLElement}
   */
  getViewerElement ()
  {
    return this.getViewerInstance ().masterRenderer.getRendererWrapperElement ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // ATTRIBUTES
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {PointAttributesInfo}
   */
  getAttributesInfo()
  {
    return this._pointCloudInfo.pointCloudAttributesInfo;
    // look into .attributes

    // can compare against PointAttributesDefinitions
  }

  /**
   * @returns {PointAttributesDefinition[]}
   */
  getAttributesList()
  {
    return this.getAttributesInfo().attributes;
  }

  //////////////////////////////////////////////////////////////
  // SPECIFIC ATTRIBUTES
  //////////////////////////////////////////////////////////////

  /**
   * @returns {boolean}
   */
  isPositionAttributePresent()
  {
    return PointAttributesDefinitions.POSITION_CARTESIAN.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isColorAttributePresent()
  {
    return this.getAttributesInfo().containsColors;
  }

  /**
   * @returns {boolean}
   */
  isNormalAttributePresent()
  {
    return this.getAttributesInfo().containsNormals;
  }

  /**
   * @returns {boolean}
   */
  isIntensityAttributePresent()
  {
    return PointAttributesDefinitions.INTENSITY.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isReturnNumberAttributePresent()
  {
    return PointAttributesDefinitions.RETURN_NUMBER.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isNumberOfReturnsAttributePresent()
  {
    return PointAttributesDefinitions.NUMBER_OF_RETURNS.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isPointSourceIdAttributePresent()
  {
    return PointAttributesDefinitions.POINT_SOURCE_ID.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isClassificationAttributePresent()
  {
    return PointAttributesDefinitions.CLASSIFICATION.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isEdgeOfFlightLineAttributePresent()
  {
    return PointAttributesDefinitions.EDGE_OF_FLIGHT_LINE.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isScanAngleRankAttributePresent()
  {
    return PointAttributesDefinitions.SCAN_ANGLE_RANK.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isScanDirectionFlagAttributePresent()
  {
    return PointAttributesDefinitions.SCAN_DIRECTION_FLAG.isPresent;
  }

  /**
   * @returns {boolean}
   */
  isUserDataAttributePresent()
  {
    return PointAttributesDefinitions.USER_DATA.isPresent;
  }

  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns total number of points in the point cloud.
   *
   * @returns {number}
   */
  getPointCount()
  {
    if (this._pointCloudInfo.cloudInfo.points)
    {
      return Number (this._pointCloudInfo.cloudInfo.points);
    }
    // no info available on total number of points
    else
    {
      // return 999 millions, fortunately it's not critical for
      // point count info to be precise, it's used for visual purposes
      // (limit of max number input)
      // Also it's unlikely that any standard device in the near future would be
      // able to display more than 999 millions of points at once...
      return 999000000;
    }
  }

  /**
   * Makes screenshot of the canvas where the point cloud is renderer.
   * The screenshot doesn't contain UI!
   */
  makeScreenshot()
  {
    RenderingUtils.makeScreenshot(this._viewerInstance.masterRenderer.getRendererDomElement());
  }

  //////////////////////////////////////////////////////////////////////////////
  // GRAPHS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a new empty point graph and launches manipulation with it, i.e.
   * the user will be able to pick points from point cloud.
   */
  createPointGraph()
  {
    this._viewerInstance.applicationObjectsManager.startManipulationWithEmptyGraph (
      this._viewerInstance.applicationObjectsManager.createPointGraph()
    );
  }

  /**
   * Creates a new empty distance graph and launches manipulation with it, i.e.
   * the user will be able to pick points from point cloud.
   */
  createDistanceGraph()
  {
    this._viewerInstance.applicationObjectsManager.startManipulationWithEmptyGraph (
      this._viewerInstance.applicationObjectsManager.createDistanceGraph()
    );
  }

  /**
   * Creates a new empty angle graph and launches manipulation with it, i.e.
   * the user will be able to pick points from point cloud.
   */
  createAngleGraph()
  {
    this._viewerInstance.applicationObjectsManager.startManipulationWithEmptyGraph (
      this._viewerInstance.applicationObjectsManager.createAngleGraph()
    );
  }

  /**
   * Creates a new empty area graph and launches manipulation with it, i.e.
   * the user will be able to pick points from point cloud.
   */
  createAreaGraph()
  {
    this._viewerInstance.applicationObjectsManager.startManipulationWithEmptyGraph (
      this._viewerInstance.applicationObjectsManager.createAreaGraph()
    );
  }

  /**
   * Creates a new empty volume graph and launches manipulation with it, i.e.
   * the user will be able to pick points from point cloud.
   */
  createVolumeGraph()
  {
    // creating new plain box volume will place it roughly to the center of
    // the screen, but it would be better if user would be able to pick a
    // point where he want to place it first?
    this._viewerInstance.applicationObjectsManager.createBoxVolumePlain();
  }

  deleteAllMeasurements()
  {
    this._viewerInstance.applicationObjectsManager.destroyAllInstances();
  }

  //////////////////////////////////////////////////////////////////////////////
  // PICKING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {PickedPointInformation}
   */
  getLastPickedPointInformation()
  {
    return this._viewerInstance.picking.getLastPickedPointInformation();
  }

  /**
   * Used by Point Inspection.
   *
   * @returns {boolean}
   */
  isViewChanging()
  {
    return this._viewerInstance.masterCamera.isViewChanging();
  }

  // TODO depr, superseded by .isViewChanging()
  // /**
  //  * Used by Point Inspection.
  //  *
  //  * @returns {boolean}
  //  */
  // isViewNotChangedForLastFewMoments()
  // {
  //   return this._viewerInstance.picking.isViewNotChangedForLastFewMoments();
  // }

  /**
   * @returns {boolean}
   */
  shouldPickPointEveryFrame()
  {
    return this._viewerInstance.picking.shouldPickPointEveryFrame();
  }

  /**
   * Turns on/off picking of a current point under the mouse each frame.
   * Useful for Point inspection mode.
   *
   * @param {boolean} pickPointEveryFrame
   */
  setPickPointEveryFrame (pickPointEveryFrame)
  {
    this._viewerInstance.picking.setPickPointEveryFrame (pickPointEveryFrame);
  }

  // /**
  //  * See Picking.convertAppCoordsToOriginal().
  //  *
  //  * @param   {Vector3} appCoords                       application coordinates (either like they're stored in buffers inside nodes, or after point cloud world matrix transformation)
  //  * @param   {boolean} [pointCloudWorldMatrixApplied]  TRUE if application coordinates were transformed by the point cloud world matrix
  //  * @returns {Vector3}                                 new vector which contains original coordinates
  //  */
  // convertAppCoordsToOriginal (appCoords, pointCloudWorldMatrixApplied)
  // {
  //   return this._viewerInstance.picking.convertAppCoordsToOriginal (appCoords);
  // }
}

////////////////////////////////////////////////////////////////////////////////

export {ViewerInterfaceForUi};

/*

{"colorFiltering":{"weight":1},"depthFiltering":{},"depthClassicFiltering":{},"heightFiltering":{},"rgbHeightFiltering":{},"intensityFiltering":{"weight":0,"inverted":false,"interpolateVisualizationToFilterRange":false,"rangeMin":0,"rangeMax":65535,"rangeMinDataType":0,"rangeMaxDataType":65535},"intensityGradientFiltering":{},"treeDepthFiltering":{},"classificationFiltering":{"weight":0,"inverted":false,"interpolateVisualizationToFilterRange":false,"rangeValues":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]},"returnNumberFiltering":{"weight":0,"inverted":false,"interpolateVisualizationToFilterRange":false,"rangeValues":[0,1,2,3,4,5,6,7]},"sourceFiltering":{"weight":0,"inverted":false,"interpolateVisualizationToFilterRange":false,"rangeMin":0,"rangeMax":65535,"rangeMinDataType":0,"rangeMaxDataType":65535}}

 */