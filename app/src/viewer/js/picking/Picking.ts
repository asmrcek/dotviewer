import {
  Camera,
  Material,
  Matrix4,
  Object3D,
  Raycaster,
  RGBAFormat,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from "three";
import {readPixelColor, viewRenderTarget} from "../utils/RenderingUtils";
import {
  getAttributeInfoForPoint,
} from "../utils/PointAttributesUtils";
import {LineSegmentGlyph} from "../glyphs/LineSegmentGlyph";
import {Glyph} from "../glyphs/Glyph";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {CameraViewState} from "../view/CameraViewState";
import {DebugText} from "../other/DebugText";
import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {PointCloud} from "../pointcloud/PointCloud";
import {MasterCamera} from "../view/MasterCamera";
import {Controller} from "../control/Controller";
import {ThreeJsBufferInfos,} from "../point/ThreeJsBufferInfo";
import {PointCloudInfo} from "../point/PointCloudInfo";
import {PickingCache} from "./PickingCache";
import {
  PickableObject,
  PickedPointInformation,
  PickInfoConfiguration,
  PointInformation
} from "./types";
import {areVectorsQuiteEqual} from "../utils/MathUtils";
import {PointUnderInputDeviceCoordinates} from "./PointUnderInputDeviceCoordinates";
import {isRenderableObject} from "../renderer/types";
import {computeIdFromColor, createPickInfoConfiguration, getSceneOfObject} from "./pickingUtils";
import {DEFAULT_PICKING_RAYCASTER_LINE_PRECISION} from "../app/constants/PickingSettings";
import {
  findIndexInSortedArrayForValue,
  insertObjectToSortedArray
} from "../utils/ArrayUtils";
import {DrawnOverScene} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Handles everything about picking of points from the point cloud and
 * picking of application objects (glyphs, graph nodes, etc.).
 *
 * Also contains methods for mapping from global point index -> octree node,
 * designed such that it can be used with web workers.
 *
 * See the documentation for more info.
 *
 * @see [documentation] picking.md
 */
class Picking
{
  ///////////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////////

  private readonly _applicationWindow: ApplicationWindow;
  private readonly _referenceFrame: Object3D;
  private readonly _pointCloudInfo: PointCloudInfo;
  private readonly _sceneDrawnOver: DrawnOverScene;

  // the following will be set using setter injections:
  private _pointCloud: PointCloud;
  private _masterCamera: MasterCamera;
  private _masterRenderer: MasterRenderer;
  private _appControl: Controller;

  ///////////////////////////////////////////
  // VARIOUS
  ///////////////////////////////////////////

  /**
   * Counter of already used global point indices, in other words, the first
   * global index which can be assigned to a new point.
   *
   * Starts from 1, because 0 is reserved (0 means no point has been picked).
   */
  private _currentPickingIndex = 1;

  /**
   * Array of geometry nodes, always sorted by their ._firstPointIndex
   * increasingly.
   *
   * IMPORTANT: Keep in mind that global point index, and thus also the
   * ._firstPointIndex of each node, is not deterministic and will vary
   * between different application executions (that's because it depends on
   * the loading order of nodes). This doesn't affect the functionality.
   *
   * @see OctreeGeometryNode#_firstPointIndex
   */
  private _nodesSortedByStartIndices: OctreeGeometryNode[] = [];

  ///////////////////////////////////////////
  // RAYCASTER
  ///////////////////////////////////////////

  /**
   * Three.js raycaster which is used for picking of non-pointcloud
   * objects, i.e. application objects like glyphs, nodes of measurements etc.
   */
  private readonly _raycaster = new Raycaster ();

  ///////////////////////////////////////////
  // PICKING BUFFERS AND RENDER TARGETS
  ///////////////////////////////////////////

  /**
   * Contents (pixels) of ._pickingRenderMapTexture, which can be accessed
   * like a normal array. After the contents of the texture are pushed there
   * using glReadPixels, we can detect the pixel under the mouse.
   *
   * @see Picking#_pickingRenderMapTexture
   */
  private _lastColorBuffer: Uint8Array = new Uint8Array;

  /**
   * Each time when we make a new picking map, i.e. we do a pick draw,
   * we increment this counter.
   */
  private _pickingMapVersion = 0;

  /**
   * Texture (off-screen buffer) into which is picking map (= scene where points
   * are rendered not in their colors, but in colors that correspond to their
   * unique id) rendered.
   *
   * Note that we have to update the picking map whenever a view is changed
   * visually. Some actions that change view visually:
   *
   * 1) When projection matrix of camera changes
   *  - e.g. when fov changes
   * 2) When view/model matrix of camera changes
   *  - e.g. when camera position changes
   * 3) When set of currently visible nodes changes
   * 4) When a node loads
   * 3) When limitbox changes.
   * 4) ... etc.
   *
   * It's not necessary to update when window with application is resized,
   * because in that case, camera projection matrix is changed, and we
   * already watch that case.
   */
  private readonly _pickingRenderMapTexture: WebGLRenderTarget;

  // TODO consider overriding functions that change camera matrices so that they flag view change so we don't have to do this
  /**
   * How the camera configuration looked like when the last picking map
   * was captured. Used to determine if a new picking map shall be captured.
   */
  private _cameraConfigurationWhenLastPicked = new CameraViewState ();

  ///////////////////////////////////////////
  // MISC
  ///////////////////////////////////////////

  /**
   * Configuration that includes all point attributes present in the point
   * cloud.
   */
  private readonly _allPointReturnInformationConfiguration: PickInfoConfiguration;

  /**
   * Utility class for picking points under current coordinates of currently
   * active input device. It actually uses methods from this class so we can
   * do without the utility class, but since we use the class throughout the
   * entire application, we do that here as well for consistency.
   */
  private _pointPicker: PointUnderInputDeviceCoordinates;

  /**
   * Information about the last picked point.
   */
  private _lastPickedPoint: PickedPointInformation | null = null;

  /**
   * If TRUE, then the point under mouse will be picked every frame.
   * Useful e.g. for Point inspection mode where we need to have an
   * information about the current point under mouse at all times.
   */
  private _pickPointEveryFrame = false;

  /**
   * If TRUE, we know that we should update picking map (and since we know,
   * we won't have to check for camera configuration etc.).
   *
   * @see Picking#invalidatePickingMap
   */
  private _forceUpdatePickingMap = false;

  /**
   * Cache that contains information about the last N (N = number) picked
   * points.
   */
  private readonly _pickingCache = new PickingCache ();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 applicationWindow,
                 referenceFrame,
                 pointCloudInfo,
                 sceneDrawnOver,
               }:
                 {
                   applicationWindow: ApplicationWindow,
                   referenceFrame: Object3D,
                   pointCloudInfo: PointCloudInfo,
                   sceneDrawnOver: DrawnOverScene,
                 }
  )
  {
    ///////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////

    this._applicationWindow = applicationWindow;
    this._referenceFrame = referenceFrame;
    this._pointCloudInfo = pointCloudInfo;
    this._sceneDrawnOver = sceneDrawnOver;

    // [DEV]
    Picking._instance = this;

    ///////////////////////////////////////////
    // VARIOUS
    ///////////////////////////////////////////

    this._allPointReturnInformationConfiguration = createPickInfoConfiguration (
      Object.values (pointCloudInfo.pointCloudAttributesInfo.attributes)
            .filter (pointAttribute => pointAttribute.attributeDefinition.isImplemented)
    );

    ///////////////////////////////////////////
    // RAYCASTER
    ///////////////////////////////////////////

    this._raycaster.linePrecision = DEFAULT_PICKING_RAYCASTER_LINE_PRECISION;

    ///////////////////////////////////////////
    // PICKING BUFFERS AND RENDER TARGETS
    ///////////////////////////////////////////

    /**
     * Re-initializes the color buffer (picking map) based on the value which
     * provides the rendering window.
     */
    const initLastColorBuffer = () =>
    {
      const pixelCount = this._applicationWindow.getRenderWindowPixelCountRGBA();

      console.assert (pixelCount > 0,
        `Color buffer for picking instructed to be initialized to ${pixelCount}, which may be a mistake.`);

      this._lastColorBuffer = new Uint8Array (pixelCount);
    };

    this._applicationWindow.addResizeCallback (() =>
    {
      // init color buffer only if the new pixel count is bigger than our
      // current color buffer, i.e. new resolution is bigger
      // than the current one (otherwise when it is smaller it is ok,
      // we don't need to fill the entire buffer)
      if (this._applicationWindow.getRenderWindowPixelCountRGBA() > this._lastColorBuffer.length)
      {
        initLastColorBuffer ();
      }
    });

    this._pickingRenderMapTexture = new WebGLRenderTarget (
      // again, render window dimensions are 0 at this time, but that doesn't
      // matter; thanks to the .updateObjectAfterResize() below, the render map
      // will be correctly resized when application (and thus also render)
      // window is initialized (and of course when it will be resized some time)
      this._applicationWindow.renderWindowWidth,
      this._applicationWindow.renderWindowHeight,
      {
        // note: we don't care about min/max filters of the pick texture, since
        // it won't be ever rendered in the 3D - it's used only for reading

        format: RGBAFormat,
      });

    this._applicationWindow.updateObjectAfterResize ((newRenderWindowWidth, newRenderWindowHeight) =>
    {
      this._pickingRenderMapTexture.setSize (newRenderWindowWidth, newRenderWindowHeight);
    });

    this._cameraConfigurationWhenLastPicked = new CameraViewState ();
  }

  //////////////////////////////////////////////////////////////////////////////
  // INITIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Setter injection. Necessary for picking to work, since we need an access
   * to the point cloud world matrix. Must be called (once) before any picking
   * attempt is made.
   */
  setReferenceToPointCloudOctree (pointCloud: PointCloud)
  {
    this._pointCloud = pointCloud;
  }

  /**
   * Setter injection. Necessary for picking to work, just like
   * with .setReferenceToPointCloudOctree().
   */
  setReferenceToMasterCamera (masterCamera: MasterCamera)
  {
    this._masterCamera = masterCamera;
  }

  /**
   * Setter injection.
   */
  setReferenceToMasterRenderer (masterRenderer: MasterRenderer)
  {
    this._masterRenderer = masterRenderer;
  }

  /**
   * Setter injection.
   */
  setReferenceToController (appControl: Controller)
  {
    this._appControl = appControl;

    this._pointPicker = new PointUnderInputDeviceCoordinates (
      {
        appControl: appControl,
        picking: this,
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  getLastPickedPointInformation ()
  {
    return this._lastPickedPoint;
  }

  shouldPickPointEveryFrame ()
  {
    return this._pickPointEveryFrame;
  }

  setPickPointEveryFrame (pickPointEveryFrame: boolean)
  {
    this._pickPointEveryFrame = pickPointEveryFrame;
  }

  getPointCloudWorldMatrix ()
  {
    return this._pointCloud.matrixWorld;
  }

  getCurrentPickingIndex()
  {
    return this._currentPickingIndex;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called each frame. The main task is to potentially update the picking map.
   */
  update ()
  {
    this.checkPickingState ();

    if (this._pickPointEveryFrame)
    {
      // we're not doing anything with the return value which may seem
      // weird - however, we don't need the value now. We need it to be available
      // in the ._lastPickedPoint, which it will.
      this._pointPicker.getPointUnderCurrentCoordinates();
    }
  }

  /**
   * Invalidates the current picking map, i.e. the picking will know that it
   * should update the picking map as soon as it can.
   *
   * Currently, this is used only when some node is being unloaded (disposed of),
   * since it means it's geometry data won't be available anymore.
   */
  invalidatePickingMap()
  {
    this._forceUpdatePickingMap = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // PICKING APPLICATION OBJECTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves object which is under the given coordinate. Search is performed
   * only within given objects.
   *
   * @param   objectPickingCoordinates  coordinates that will be used for object picking
   * @param   objectsToTest             picking will be performed only on these objects
   * @param   pointPickingCoordinates   coordinates that will be used for determining whether intersected object is occluded by the point cloud
   */
  pickApplicationObjectUnderCoordinates (objectPickingCoordinates: Vector2, objectsToTest: PickableObject[], pointPickingCoordinates: Vector2)
  {
    return this._getClosestObjectByRaycasting (objectPickingCoordinates, objectsToTest, pointPickingCoordinates);
  }

  setupRaycaster (webGlNdcCoordinates: Vector2, camera: Camera, rayLinePrecision?: number)
  {
    if (typeof rayLinePrecision !== "undefined")
    {
      this._raycaster.linePrecision = rayLinePrecision;
    }

    this._raycaster.setFromCamera (webGlNdcCoordinates, camera);
  }

  /**
   * Raycasts a given list of objects to find a picked object. Returns
   * the closest intersected object as the picked one.
   *
   * @param   webGlNdcCoordinates       normalized coordinates in WebGL coordinate system
   * @param   objectsToTest             picking will be performed only on these objects
   * @param   pointPickingCoordinates   coordinates that will be used for determining whether intersected object is occluded by the point cloud
   * @param   [rayLinePrecision]        the precision factor of the raycaster when intersecting Line objects
   * @returns                           usually some "high" application object like Graph.Node; Glyph can be returned as well, but that is not often the case; I don't think that Mesh is ever returned. NULL if no objects was picked.
   */
  private _getClosestObjectByRaycasting (
    webGlNdcCoordinates: Vector2,
    objectsToTest: PickableObject[],
    pointPickingCoordinates: Vector2,
    rayLinePrecision?: number
  ): PickableObject | null
  {
    const camera = this._masterCamera.getCameraThree();

    /////////////////////////////////////////
    // RAYCASTER CONFIGURATION
    /////////////////////////////////////////

    const oldRaycasterPrecision = this._raycaster.linePrecision;
    this.setupRaycaster (webGlNdcCoordinates, camera, rayLinePrecision);

    /////////////////////////////////////////
    // RAYCASTING
    /////////////////////////////////////////

    // perform ray vs objects intersection
    const intersections = this._raycaster.intersectObjects (objectsToTest, false);

    // restore the old line precision
    this._raycaster.linePrecision = oldRaycasterPrecision;

    /////////////////////////////////////////
    // EVALUATING RAYCASTING INTERSECTIONS
    /////////////////////////////////////////

    // [DEV]
    //this.intersections = intersections;
    //this.objectsToTest = objectsToTest;
    //console.log("this.intersections: ", this.intersections);
    //console.log("this.objectsToTest: ", this.objectsToTest);

    if (intersections.length > 0)
    {
      let closestIntersectionObject = intersections[0].object;

      ////////////////////////////////////////////////
      // POINTCLOUD OCCLUDES APPLICATION OBJECTS FIX
      ////////////////////////////////////////////////

      const closestObjIsRenderableWithDepthTestOn =
        isRenderableObject(closestIntersectionObject) &&
        (closestIntersectionObject.material as Material).depthTest;

      // If the intersected object has depth test active, then it can be
      // occluded by the point cloud, so we need to check for such occlusion.
      // If it doesn't have depth test active, it's drawn over the point cloud,
      // so we don't need to do anything.
      //
      // However, we check for occlusion only for objects which are NOT in
      // the drawn over scene - because objects in the drawn over scene may
      // have depth test on, but since it's the drawn over scene,
      // then by its very definition they should never be occluded by
      // the pointcloud.
      if (closestObjIsRenderableWithDepthTestOn &&
        (getSceneOfObject(closestIntersectionObject) !== this._sceneDrawnOver)
      )
      {
        if (pointPickingCoordinates)
        {
          let pickedPointPosition;

          // look if we have point in picking cache and if yes, pull its position
          // from the cache
          if (this._pickingCache.isPointInCacheValid (this._pickingMapVersion, pointPickingCoordinates))
          {
            if (this._pickingCache.isSomePointPicked ())
            {
              // IMPORTANT: We probably should be sure that this position
              // is the position of the point with point cloud matrix applied,
              // otherwise computing distance to camera may be wrong
              pickedPointPosition = this._pickingCache.pickedPointPosition;
            }
          }
          // the point isn't in cache, so perform picking
          else
          {
            const pointUnderDeviceInfo = this.pickPointUnderCoordinates (pointPickingCoordinates);

            if (pointUnderDeviceInfo)
            {
              // safety check
              if (pointUnderDeviceInfo.position)
              {
                // pull the position from the info object
                pickedPointPosition = pointUnderDeviceInfo.position;
              }
              else
              {
                console.error (`Picked point info doesn't contain .position, 
              cannot determine distance of point to camera during raycasting.`);
              }
            }
          }

          // if we have position available, it means that some point was picked
          if (pickedPointPosition)
          {
            const pointToCamDistance = pickedPointPosition.distanceTo (camera.position);

            // we're lucky here, since intersection array contains distance from
            // the ray origin to the intersected object, and ray origin is our
            // camera - that means we don't have to compute the distance ourselves
            const objectToCamDistance = intersections[0].distance;

            // the intersected object is actually behind the point (so behind
            // the point cloud), so we'll pretend that no intersection has happened
            if (pointToCamDistance < objectToCamDistance)
            {
              // [DEV]
              console.log (`Point closer to the camera (${pointToCamDistance}) than raycasted object (${objectToCamDistance}), forgetting collision`, closestIntersectionObject);

              return null;
            }
          }
        }
        else
        {
          console.error (`Input device coordinates for point picking not provided.
          Cannot determine whether the intersected object is occluded by the
          point cloud or not.`);
        }
      }

      ////////////////////////////////////////////////
      // LINE SEGMENT GLYPH "STEALING" FIX
      ////////////////////////////////////////////////

      // It can happen that glyphs that use line meshes "steal" intersections
      // from other glyphs behind them. And since picking line segment glyphs
      // isn't that important - it's more important to pick SpriteGlyph etc.
      // that represent e.g. graph nodes, we'll have to check
      // if there are more than 1 intersected objects and if
      // the closest one is LineSegmentGlyph, we'll search if there's some
      // other Glyph intersected; if there is, we take it as the closest
      // intersection
      if (
        (intersections.length > 1) &&
        (closestIntersectionObject.userData.parentApplicationObject && (closestIntersectionObject.userData.parentApplicationObject instanceof LineSegmentGlyph))
      )
      {
        for (let i = 1; i < intersections.length; i++)
        {
          const curObject = intersections[i].object;

          // try to find Glyph that is not a LineSegmentGlyph
          if (
            curObject.userData.parentApplicationObject &&
            (curObject.userData.parentApplicationObject instanceof Glyph) &&
            !(curObject.userData.parentApplicationObject instanceof LineSegmentGlyph)
          )
          {
            closestIntersectionObject = curObject;
          }
        }
      }

      ////////////////////////////////////////////


      // if the object is (probably) Mesh and it has parent application object
      // defined (= probably some xxxGlyph), then return owner of parent
      // application object (owner of Glyph, e.g. Graph)
      if (closestIntersectionObject.userData.parentApplicationObject)
      {
        return closestIntersectionObject.userData.parentApplicationObject;
      }
      else
      {
        console.error (`Raycasting: intersected ${closestIntersectionObject.type},
          it should have a reference to application object (i.e. some point cloud 
          viewer class instance), but it does not have it.`);

        return null;
      }
    }
    else
    {
      return null;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // PICKING POINTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Finds out the point (from point cloud) which is under the mouse.
   *
   * @param   pickingCoordinates            coordinates that will be used for the picking (shall be in WebGL coordinate system)
   * @param   [applyPointcloudWorldMatrix]  if TRUE, then the retrieved point will be transformed by the point cloud world matrix
   */
  pickPointUnderCoordinates (pickingCoordinates: Vector2, applyPointcloudWorldMatrix?: boolean): PointInformation
  {
    const pickedPoint = this._pickPoint (pickingCoordinates, applyPointcloudWorldMatrix);

    return pickedPoint;
  }

  /**
   * Renders the scene in picking colors of the objects and pushes content of
   * the rendered image into the array from which we can read the pixel values.
   */
  private _prepareForPointPick ()
  {
    console.log ("%c will pick", "color: yellow");

    this._masterRenderer.renderPick (this._pickingRenderMapTexture, this._lastColorBuffer);

    this._cameraConfigurationWhenLastPicked.updateMatrixWorldAndProjectionFromObject (this._masterCamera);

    this._pickingMapVersion++;
  }

  /**
   * Retrieves information object about the point from the point cloud which is
   * visible at the pixel that is located at the given coordinates.
   *
   * This method assumes we have have up-to-date off-screen color buffer with
   * picking map.
   *
   * @param   webGlCoordinates            coordinates of the pixel where we will pick point in WebGL coordinate system
   * @param   applyPointcloudWorldMatrix  if TRUE, then the retrieved point will be transformed by the point cloud world matrix
   * @returns                             object with point info
   */
  private _pickPoint (webGlCoordinates: Vector2, applyPointcloudWorldMatrix: boolean = true): PointInformation
  {
    ///////////////////////////////////////////
    // QUERYING THE PICKING CACHE
    ///////////////////////////////////////////

    // try to look into the cache for the point at the given coordinates
    const pointIdFromCache = this._pickingCache.lookForPickedPointId (this._pickingMapVersion, webGlCoordinates);

    const pointFoundInCache = (pointIdFromCache !== -1);

    let pointId: number;

    // point id not found in the cache
    if (!pointFoundInCache)
    {
      const pixelColor = readPixelColor (
        this._lastColorBuffer,
        this._applicationWindow.renderWindowWidth, this._applicationWindow.renderWindowHeight,
        webGlCoordinates.x, webGlCoordinates.y,
      );

      pointId = computeIdFromColor (pixelColor);
    }
    else
    {
      pointId = pointIdFromCache;
    }

    ///////////////////////////////////////////
    // RETRIEVING POINT INFO
    ///////////////////////////////////////////

    let pickedPoint: PointInformation;

    let updateCache = false;

    if (
      // point not in cache - we need to pick the point
      (!pointFoundInCache) ||
      // point found in cache, but world matrix request was different than
      // now, so we need to pick the point again
      (pointFoundInCache && (this._pickingCache.getLastPickedPointInformation () && this._pickingCache.getLastPickedPointInformation().pointCloudWorldMatrixApplied !== applyPointcloudWorldMatrix))
    )
    {
      pickedPoint = this._getPointByIndex (pointId, applyPointcloudWorldMatrix ? this._pointCloud.matrixWorld : undefined);

      updateCache = true;
    }
    else
    {
      pickedPoint = this._pickingCache.getLastPickedPointInformation ();
    }

    ///////////////////////////////////////////
    // UPDATING THE PICKING CACHE
    ///////////////////////////////////////////

    if (updateCache)
    {
      let pickedPointPosition: Vector3;

      if (pickedPoint)
      {
        pickedPointPosition = pickedPoint.position;

        if (!pickedPointPosition)
        {
          console.error (`Cannot properly update picking cache, since picked 
          point info didn't contain .position info.`);
        }
      }
      else
      {
        pickedPointPosition = null;
      }

      this._pickingCache.updatePickingCache (this._pickingMapVersion, webGlCoordinates, pointId, pickedPointPosition, pickedPoint);
    }

    ///////////////////////////////////////////

    const pickingCoordinatesInBrowserCoordinateSystem =
      this._applicationWindow.transformCoordinatesFromRenderToDisplayWindow (webGlCoordinates.x, webGlCoordinates.y);

    this._lastPickedPoint =
      {
        pointInformation     : pickedPoint,

        // TODO Why do we save this?
        positionBrowserCoordX: pickingCoordinatesInBrowserCoordinateSystem[0],
        positionBrowserCoordY: pickingCoordinatesInBrowserCoordinateSystem[1],
      };

    return pickedPoint;
  }

  /**
   * Note: Even though we force updating picking info through `_prepareForPointPick`,
   * seems like it takes some time for stuff to be updated/read because of
   * `gl.readPixels` or something, so this doesn't really guarantee anything.
   * This means that if you depend on the result of this function in some
   * critical calculation, **beware that you may NOT get results which are correct
   * for the current view because the picking buffer has not yet been updated**.
   * This situation may typically happen if you move around the camera a lot
   * and then you execute this function.
   *
   * @returns picked point from the pointcloud which is under the pixel at the center of the screen; `null` if no such point exists
   */
  pickPointAtTheWindowCenter ()
  {
    // force up-to-date picking info
    // ! seems like it takes some time for stuff to be updated/read because of
    // `gl.readPixels` or something, so this doesn't really guarantee anything...
    this._prepareForPointPick();

    const glCoordWindowCenter = new Vector2();

    [glCoordWindowCenter.x, glCoordWindowCenter.y] =
      this._applicationWindow.transformCoordinatesFromDisplayToRenderWindow (
        Math.round(this._applicationWindow.getDisplayWindowSize().width / 2),
        Math.round(this._applicationWindow.getDisplayWindowSize().height / 2)
      );

    const pointAtCenter =
      this.pickPointUnderCoordinates(glCoordWindowCenter);

    return pointAtCenter;
  }

  //////////////////////////////////////////////////////////////////////////////
  // MAKING/INVALIDATING PICKING MAP
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Ensures that we have up-to-date picking map (image) in a framebuffer.
   * It captures the new picking image if it's not up to date and - which is
   * important - if the view is not currently changing to prevent
   * speed fuckups (the limit is something like 500ms, which means that the
   * picking image is taken after 500ms since the view has stopped changing).
   */
  checkPickingState ()
  {
    //DebugText.print ("view changing: " + this._masterCamera.isViewChanging (), "view changing");

    if (this._forceUpdatePickingMap)
    {
      // ok, we know that we shall capture new picking map, but wait a little
      // bit until the camera isn't moving (this way, we prevent multiple force
      // capturing happening almost at the same time... in other words, this
      // way, we're able to batch them, which is more efficient)
      if (!this._masterCamera.isViewChanging ())
      {
        this._forceUpdatePickingMap = false;

        this._prepareForPointPick ();
      }
    }
    else
    {
      // view has not changed for the last few moments?
      if (!this._masterCamera.isViewChanging ())
      {
        if (this._masterCamera.isViewChanged () ||
          !this._cameraConfigurationWhenLastPicked.isMatrixWorldAndProjectionSameAsObjects (this._masterCamera))
        {
          this._prepareForPointPick();
        }
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // MAPPING POINT INDEX -> OCTREE NODE
  //////////////////////////////////////////////////////////////////////////////

  // When we pick a point, we obtain its picking id (number). The point's data
  // is stored in some octree node. We need to be able to find out which node it
  // is, based on that picking id. Then, we'll be also able to read the point's
  // data.

  /**
   * If first global point index hasn't yet been set for the node (i.e. this
   * is the first time the node geometry has been downloaded), it registers
   * the first global point index appearing in the node to sorted
   * array of these indices, which will later allow us to find out for points
   * of this node, given their global indices, that it's inside this
   * octree geometry node. Also increases the global counter of used indices.
   * If the point index has already been set (i.e. this is second+ time the node
   * geometry has been downloaded), nothing happens.
   *
   * @param   octreeNodeWithPoints    octree geometry node we are "registering"
   * @param   numPoints               total number of points inside the node
   * @returns                         first global point index of the node
   */
  registerNodeForPicking (octreeNodeWithPoints: OctreeGeometryNode, numPoints: number)
  {
    if (typeof octreeNodeWithPoints.getFirstPointIndex() === "undefined")
    {
      // first, write info about the starting global point index to
      // the octree node
      octreeNodeWithPoints.setFirstPointIndex (this.getCurrentPickingIndex());

      insertObjectToSortedArray (
        this._nodesSortedByStartIndices,
        octreeNodeWithPoints,
        (node) => node.getFirstPointIndex()
      );

      // also, now that we have already created an object which contains current
      // point index (i.e. the first unused), the function will increase the
      // point index counter by an amount of points from the node; this way,
      // the next NodeFileProcessingWorker will know from which number it shall
      // start indexing points
      this._currentPickingIndex += numPoints;
    }
    // else:
    // node has been already registered for picking in the past
    // (since this method is called again with the same node, it means that
    // the node's geometry was unloaded/disposed of meanwhile)

    return octreeNodeWithPoints.getFirstPointIndex();
  }

  /**
   * Retrieves the node where the point with the given global point index is
   * stored.
   *
   * @param   pointIndex      global point index of the point
   * @returns                 node where point is stored, or NULL if nothing was picked
   */
  private _findNodeWherePointIndexBelongs (pointIndex: number): OctreeGeometryNode | null
  {
    // index 0 is reserved for "nothing picked"
    if (pointIndex === 0)
    {
      return null;
    }

    const foundNodePos = findIndexInSortedArrayForValue (
      this._nodesSortedByStartIndices,
      pointIndex,
      (node) => node.getFirstPointIndex()
    );

    if (foundNodePos === -1)
    {
      return null;
    }

    return this._nodesSortedByStartIndices[foundNodePos];
  }

  //////////////////////////////////////////////////////////////////////////////
  // POINT RETRIEVAL
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves information about the point with given global index. Used by
   * picking.
   *
   * @param   globalPointIndex        global index of the point, usually obtained from decoding a pixel color into float from picking image and converting it to integer
   * @param   pointCloudWorldMatrix   if provided, a matrix which will be used to transform position attribute; usually a point cloud world matrix
   * @param   returnInfoConfig        object that specifies which point attributes will be included in response returned by this function
   */
  _getPointByIndex (globalPointIndex: number, pointCloudWorldMatrix?: Matrix4, returnInfoConfig = this._allPointReturnInformationConfiguration): PointInformation | null
  {
    /////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////

    const octreeNodeWithPoint = this._findNodeWherePointIndexBelongs (globalPointIndex);

    // the point with given id is not mapped to any node (currently, this
    // happens when 0 is passed, which means we have picked empty space)
    if (!octreeNodeWithPoint)
    {
      return null;
    }

    // this shouldn't happen since we took care to invalidate picking map when
    // the node was unloaded/disposed of, but you'll never know..
    if (!octreeNodeWithPoint.isLoaded())
    {
      console.warn("Node with point was already unloaded, cannot access data of the point.");

      return null;
    }

    const pointCloudWorldMatrixApplied = Boolean (pointCloudWorldMatrix);

    /////////////////////////////////////////////////
    // RETRIEVING DATA ABOUT POINT
    /////////////////////////////////////////////////

    const localPointIndexInNode = globalPointIndex - octreeNodeWithPoint.getFirstPointIndex();

    const returnInfo: PointInformation =
      {
        // this should be present in all returned definition of point information
        globalPointIndex: globalPointIndex,

        pointCloudWorldMatrixApplied: pointCloudWorldMatrixApplied,

        octreeNodeWithPoint: octreeNodeWithPoint,

        positionRaw: getAttributeInfoForPoint (ThreeJsBufferInfos.position.activePointAttribute, octreeNodeWithPoint, localPointIndexInNode) as Vector3,

        // (to shut up type checker; will be initialized in the for cycle below)
        position: null,
      };

    // we assume that all .bufferInfosOfAttributesToInclude in returnInfoConfig
    // exist in the point cloud
    returnInfoConfig.bufferInfosOfAttributesToInclude.forEach (curBufferInfo =>
    {
      returnInfo[curBufferInfo.threeJsBufferName] = getAttributeInfoForPoint (curBufferInfo.activePointAttribute, octreeNodeWithPoint, localPointIndexInNode);
    });

    /////////////////////////////////////////////////
    // TRANSFORMATION
    /////////////////////////////////////////////////

    if (pointCloudWorldMatrix)
    {
      if (returnInfo[ThreeJsBufferInfos.position.threeJsBufferName])
      {
        returnInfo[ThreeJsBufferInfos.position.threeJsBufferName].applyMatrix4 (pointCloudWorldMatrix);

        returnInfo.positionOriginal = this.convertAppCoordsToOriginal (returnInfo[ThreeJsBufferInfos.position.threeJsBufferName], pointCloudWorldMatrixApplied);
      }

      // note: don't transform normals with point cloud world matrix,
      // it doesn't make sense (they just represent directions, i.e. they're
      // "free vectors" or whatever it's called in linear algebra)
    }

    /////////////////////////////////////////////////

    return returnInfo;
  }

  //////////////////////////////////////////////////////////////////////////////
  // COORDINATES TRANSFORM (ORIGINAL <-> APPLICATION)
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Version of _transformFromOriginalToApplicationCoordinates() which uses
   * Three.js vectors and thus can be used directly as an inverse to
   * the _transformFromApplicationToOriginalCoordinates().
   *
   * Converts original coordinates (like they're written in source file
   * /and thus also node source files/, e.g. in "piskovna.bin", "autzen.las"
   * etc.) to the application coordinates (like they're written in the
   * node buffers). If the flag for transforming with point cloud world matrix
   * is set to true, then returned application coordinates won't be the ones
   * that are stored in the buffers - they will be transformed further. That
   * is useful e.g. for development: since all objects in scene are affected
   * by the world matrix (not just the points - there are glyphs etc.),
   * it's nice to have the coordinates for points, glyphs etc. in the same
   * coordinate space.
   *
   * @param   originalCoordinates         original coordinates
   * @param   offset                      offset of the whole point cloud
   * @param   applyPointCloudWorldMatrix  TRUE if we shall transform the computed application coordinates with point cloud world matrix before returning
   * @returns                             new vector which contains application coordinates
   */
  convertOriginalCoordsToApp (originalCoordinates: Vector3, offset: Vector3, applyPointCloudWorldMatrix: boolean = false): Vector3
  {
    ////////////////////////////////
    // SAFETY CHECK
    ////////////////////////////////

    if (!this._pointCloud)
    {
      throw new Error (`You forgot to pass reference to the point cloud octree
      into the picking instance.`);
    }

    ////////////////////////////////
    // CONVERSION
    ////////////////////////////////

    // note: to compute the application coordinates, we don't the inverse
    // equation to the one in loaders, since in loaders, we read the numbers
    // from files and numbers are stored there in binary form, so it's a little
    // different

    const appCoordinates = originalCoordinates.clone ().add (offset);

    if (applyPointCloudWorldMatrix)
    {
      appCoordinates.applyMatrix4 (this._pointCloud.matrixWorld);
    }

    return appCoordinates;
  }

  /**
   * Transforms application coordinates back to the original
   * coordinates. Returns a new vector.
   *
   * If pointCloudWorldMatrixApplied is FALSE, then the input is application
   * coordinates in their "raw" form, i.e. exactly how they're stored in the
   * buffers (how they were written into them by node loader), no
   * transformations applied.
   *
   * If pointCloudWorldMatrixApplied is TRUE, then the input is application
   * coordinates too, but they're no longer "raw", since they were further
   * transformed by the point cloud world matrix.
   *
   * @param   appCoords                     application coordinates (either like they're stored in buffers inside nodes, or after point cloud world matrix transformation)
   * @param   pointCloudWorldMatrixApplied  TRUE if application coordinates were transformed by the point cloud world matrix
   * @returns                               new vector which contains original coordinates
   */
  convertAppCoordsToOriginal (appCoords: Vector3, pointCloudWorldMatrixApplied: boolean = false): Vector3
  {
    if (pointCloudWorldMatrixApplied)
    {
      // TODO maybe cache the inversion matrix (remember last frame when recomputed)? Or rather recompute on each view change somewhere else, and have it stored in referenceFrame.userData?
      // yes, it's weird that we use inversion of the reference frame
      // (it's the parent of the point cloud), but it's correct
      return appCoords.clone ().applyMatrix4 (new Matrix4 ().getInverse (this._referenceFrame.matrixWorld));
    }
    else
    {
      // TODO save offset into picking instance
      return appCoords.clone ().sub (this._pointCloudInfo.getPointcloudOffset());
    }
  }

  /**
   * [DEV] Method for testing correctness of coordinate transformation methods.
   *
   * Usage:
   * Hover with mouser over some point in the point cloud, and then invoke
   * this method (e.g. using the console).
   */
  _dev_transformCoordTest ()
  {
    const pointUnderMouse = this._pointPicker.getPointUnderCurrentCoordinates();
    const pointUnderMouseWorldMatrixApplied = this._pointPicker.getPointUnderCurrentCoordinates (true);

    if (!pointUnderMouse || !pointUnderMouseWorldMatrixApplied)
    {
      console.log ("no point picked");
      return;
    }

    ////////////////////////////////////////////////
    // COORDINATES - NO WORLD MATRIX APPLIED
    ////////////////////////////////////////////////

    const appCoords = pointUnderMouse.position.clone ();

    const origCoords = this.convertAppCoordsToOriginal (appCoords, pointUnderMouse.pointCloudWorldMatrixApplied);

    const computedAppCoords = this.convertOriginalCoordsToApp (origCoords, this._pointCloudInfo.getPointcloudOffset (), pointUnderMouse.pointCloudWorldMatrixApplied);

    const computedAppCoordsEqualsRealAppCoords = areVectorsQuiteEqual (appCoords, computedAppCoords);

    ////////////////////////////////////////////////
    // COORDINATES - WORLD MATRIX APPLIED
    ////////////////////////////////////////////////

    const appCoordsWorldMatrixApplied = pointUnderMouseWorldMatrixApplied.position.clone ();

    const origCoordsWorldMatrixApplied = this.convertAppCoordsToOriginal (appCoordsWorldMatrixApplied, pointUnderMouseWorldMatrixApplied.pointCloudWorldMatrixApplied);

    const computedAppCoordsWorldMatrixApplied = this.convertOriginalCoordsToApp (origCoordsWorldMatrixApplied, this._pointCloudInfo.getPointcloudOffset (), pointUnderMouseWorldMatrixApplied.pointCloudWorldMatrixApplied);

    const computedAppCoordsEqualsRealAppCoordsWorldMatrixApplied = areVectorsQuiteEqual (appCoordsWorldMatrixApplied, computedAppCoordsWorldMatrixApplied);

    ////////////////////////////////////////////////
    // TEST OUTPUT
    ////////////////////////////////////////////////

    const computedOriginalCoordsEqualEachOther = areVectorsQuiteEqual (origCoordsWorldMatrixApplied, origCoords);

    const testResult = computedAppCoordsEqualsRealAppCoords && computedAppCoordsEqualsRealAppCoordsWorldMatrixApplied && computedOriginalCoordsEqualEachOther;

    console.log ("%c ------", "color: magenta");

    console.log (`%c RESULT: ${testResult ? "OK" : "failed"}`, testResult ? "color: lime" : "color: red");
    console.log ("");

    console.log ("Point under mouse info: ", pointUnderMouse);
    console.log ("%c App coord              : ", "color: aqua", pointUnderMouse.position.toArray ().toString ());
    console.log ("%c Orig coord             : ", "color: aqua", origCoords.toArray ().toString ());
    console.log ("%c App coord (Orig -> App): ", "color: aqua", computedAppCoords.toArray ().toString ());

    console.log ("%c .......", "color: gray");

    console.log ("Point under mouse info /world matrix applied/: ", pointUnderMouseWorldMatrixApplied);
    console.log ("%c App coord /world matrix applied/              : ", "color: yellow", pointUnderMouseWorldMatrixApplied.position.toArray ().toString ());
    console.log ("%c Orig coord /world matrix applied/             : ", "color: yellow", origCoordsWorldMatrixApplied.toArray ().toString ());
    console.log ("%c App coord (Orig -> App) /world matrix applied/: ", "color: yellow", computedAppCoordsWorldMatrixApplied.toArray ().toString ());

    console.log ("%c ------", "color: magenta");
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] Creates an image from picking buffer and opens that image.
   * Useful for debugging.
   *
   * @param   forcePickingBefore  TRUE if we shall make a new picking pass before viewing the picking image
   */
  private _dev_viewPickingImage (forcePickingBefore: boolean = false)
  {
    if (forcePickingBefore)
    {
      this._prepareForPointPick();
    }

    viewRenderTarget (this._pickingRenderMapTexture);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  static _instance: Picking;
}

////////////////////////////////////////////////////////////////////////////////

export {Picking};
