
////////////////////////////////////////////////////////////////////////////////

import {
  makeScreenshot,
  RenderingUtils
} from "../../../../viewer/js/utils/RenderingUtils";
import {
  CLASSIFICATION,
  EDGE_OF_FLIGHT_LINE,
  INTENSITY,
  NUMBER_OF_RETURNS,
  POINT_SOURCE_ID,
  POSITION_CARTESIAN,
  RETURN_NUMBER,
  SCAN_ANGLE_RANK,
  SCAN_DIRECTION_FLAG,
  USER_DATA,
  POSITION_CARTESIAN_LASZ,
} from "../../../../viewer/js/point/PointAttributesDefinitions";
import {StoreWatcher} from "../../../../store/StoreWatcher";

/**
 * Interface for accessing 3D viewer instance. Used by the user interface.
 */
class ViewerInterfaceForUi
{
  /**
   *
   * @param {Store}   store
   * @param {PointCloudInfo}  [pointCloudInfo]
   * @param {boolean}         isProduction      TRUE if the app runs in production mode
   */
  constructor ({store, pointCloudInfo, isProduction})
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
     * @type {Store}
     * @private
     */
    this._store = store;

    this._storeWatcher = new StoreWatcher (store);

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


  getStore ()
  {
    return this._store;
  }

  getStoreWatcher()
  {
    return this._storeWatcher;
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
    if (this._pointCloudInfo)
    {
      return this._pointCloudInfo.getPointCloudAttributesInfo();
    }
    else
    {
      return null;
    }

    // look into .attributes

    // can compare against PointAttributesDefinitions
  }

  // FIXME rename, it's a dict now
  getAttributesDict()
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
    return this.getAttributesInfo().isAttributePresent (POSITION_CARTESIAN) || this.getAttributesInfo().isAttributePresent (POSITION_CARTESIAN_LASZ);
    //return this.getAttributesMap().get (POSITION_CARTESIAN).isPresent;
    //return POSITION_CARTESIAN.isPresent;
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
    //return INTENSITY.isPresent;
    //return this.getAttributesMap().get (INTENSITY).isPresent;
    return this.getAttributesInfo().isAttributePresent (INTENSITY);
  }

  /**
   * @returns {boolean}
   */
  isReturnNumberAttributePresent()
  {
    //return RETURN_NUMBER.isPresent;
    //return this.getAttributesMap().get (RETURN_NUMBER).isPresent;
    return this.getAttributesInfo().isAttributePresent (RETURN_NUMBER);
  }

  /**
   * @returns {boolean}
   */
  isNumberOfReturnsAttributePresent()
  {
    //return NUMBER_OF_RETURNS.isPresent;
    //return this.getAttributesMap().get (NUMBER_OF_RETURNS).isPresent;
    return this.getAttributesInfo().isAttributePresent (NUMBER_OF_RETURNS);
  }

  /**
   * @returns {boolean}
   */
  isPointSourceIdAttributePresent()
  {
    //return POINT_SOURCE_ID.isPresent;
    //return this.getAttributesMap().get (POINT_SOURCE_ID).isPresent;
    return this.getAttributesInfo().isAttributePresent (POINT_SOURCE_ID);
  }

  /**
   * @returns {boolean}
   */
  isClassificationAttributePresent()
  {
    //return CLASSIFICATION.isPresent;
    //return this.getAttributesMap().get (CLASSIFICATION).isPresent;
    return this.getAttributesInfo().isAttributePresent (CLASSIFICATION);
  }

  /**
   * @returns {boolean}
   */
  isEdgeOfFlightLineAttributePresent()
  {
    //return EDGE_OF_FLIGHT_LINE.isPresent;
    //return this.getAttributesMap().get (EDGE_OF_FLIGHT_LINE).isPresent;
    return this.getAttributesInfo().isAttributePresent (EDGE_OF_FLIGHT_LINE);
  }

  /**
   * @returns {boolean}
   */
  isScanAngleRankAttributePresent()
  {
    //return SCAN_ANGLE_RANK.isPresent;
    //return this.getAttributesMap().get (SCAN_ANGLE_RANK).isPresent;
    return this.getAttributesInfo().isAttributePresent (SCAN_ANGLE_RANK);
  }

  /**
   * @returns {boolean}
   */
  isScanDirectionFlagAttributePresent()
  {
    //return SCAN_DIRECTION_FLAG.isPresent;
    //return this.getAttributesMap().get (SCAN_DIRECTION_FLAG).isPresent;
    return this.getAttributesInfo().isAttributePresent (SCAN_DIRECTION_FLAG);
  }

  /**
   * @returns {boolean}
   */
  isUserDataAttributePresent()
  {
    //return USER_DATA.isPresent;
    //return this.getAttributesMap().get (USER_DATA).isPresent;
    return this.getAttributesInfo().isAttributePresent (USER_DATA);
  }

  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns total number of points in the point cloud.
   *
   * @returns {number}
   */
  getPointCount()
  {
    if (this._pointCloudInfo)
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
    else
    {
      return 0;
    }
  }

  /**
   * Makes screenshot of the canvas where the point cloud is renderer.
   * The screenshot doesn't contain UI!
   */
  makeScreenshot()
  {
    makeScreenshot(this._viewerInstance.masterRenderer.getRendererDomElement());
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
