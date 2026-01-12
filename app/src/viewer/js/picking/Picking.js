import {
  Vector2,
  Vector3,
  Vector4,
  Matrix4,
  Box3,
  Object3D,
  Raycaster,
  WebGLRenderTarget,

  RGBAFormat,
} from "three";
import {PointAttributesBufferNames} from "../point/PointAttributesDefinitions.js";
import {MiscUtils} from "../utils/MiscUtils.js";
import {RenderingUtils} from "../utils/RenderingUtils.js";
import {PointAttributesUtils} from "../utils/PointAttributesUtils.js";
import {LineSegmentGlyph} from "../glyphs/LineSegmentGlyph.js";
import {Glyph} from "../glyphs/Glyph";

import {MasterRenderer} from "../renderer/MasterRenderer";
import {CameraConfiguration} from "../view/CameraConfiguration";
import {DebugText} from "../other/DebugText";

////////////////////////////////////////////////////////////////////////////////

/**
 * Handles everything about picking of points from the point cloud and
 * picking of application objects (glyphs, graph nodes, etc.).
 *
 * Also contains methods for mapping from global point index -> octree node,
 * designed such that it can be used with web workers.
 */
class Picking
{
  /**
   * @param {ApplicationWindow} applicationWindow   reference to the application window
   * @param {Object3D}          referenceFrame      reference frame of the point cloud
   * @param {CloudInfo}         pointCloudInfo
   */
  constructor ({applicationWindow, referenceFrame, pointCloudInfo})
  {
    ///////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////

    /**
     * @type {ApplicationWindow}
     * @private
     */
    this._applicationWindow = applicationWindow;

    /**
     * @type {Object3D}
     * @private
     */
    this._referenceFrame = referenceFrame;

    /**
     * @type {CloudInfo}
     * @private
     */
    this._pointCloudInfo = pointCloudInfo;

    /**
     * (will be set outside of a constructor by a setter)
     *
     * @type {PointCloud}
     * @private
     */
    this._pointcloud = null;

    /**
     * (will be set outside of a constructor by a setter)
     *
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = null;

    // [DEV], for various utility methods
    Picking._instance = this;

    ///////////////////////////////////////////
    // VARIOUS
    ///////////////////////////////////////////

    /**
     * Counter of already used global point indices, in other words, the first
     * global index which can be assigned to a new point.
     *
     * Starts from 1, because 0 is reserved (0 means no point has been picked).
     *
     * @type {number}
     * @private
     */
    this._currentPickingIndex = 1;

    /**
     * Array of geometry nodes, always sorted by their .firstPointIndex
     * increasingly.
     *
     * IMPORTANT: Keep in mind that global point index, and thus also the
     * .firstPointIndex of each node, is not deterministic and will vary
     * between different application executions (that's because it depends on
     * the loading order of nodes). This doesn't affect the functionality.
     *
     * @type {OctreeGeometryNode[]|null}
     * @private
     */
    this._nodesSortedByStartIndices = [];

    ///////////////////////////////////////////
    // RAYCASTER
    ///////////////////////////////////////////

    /**
     * Three.js raycaster which is used for picking of non point cloud
     * objects, i.e. application objects like glyphs, nodes of measurements etc.
     *
     * @type {Raycaster}
     * @private
     */
    this._raycaster = new Raycaster ();
    this._raycaster.linePrecision = Picking.Settings.DEFAULT_RAYCASTER_LINE_PRECISION;

    ///////////////////////////////////////////
    // PICKING BUFFERS AND RENDER TARGETS
    ///////////////////////////////////////////

    /**
     * Contents (pixels) of _pickingRenderMapTexture, which can be accessed
     * like a normal array. After the contents of the texture are pushed there
     * using glReadPixels, we can detect the pixel under the mouse.
     *
     * @type {Uint8Array}
     * @private
     */
    this._lastColorBuffer = null;

    /**
     * Each time when we make a new picking map, i.e. we do a pick draw,
     * we increment this counter.
     *
     * @type {number}
     * @private
     */
    this._pickingMapVersion = 0;

    /**
     * Re-initializes the color buffer (picking map) based on the value which
     * provides the rendering window.
     */
    const initLastColorBuffer = () =>
    {
      const pixelCount = this._applicationWindow.renderWindowPixelCountRGBA;

      console.assert (pixelCount > 0,
        `Color buffer for picking instructed to be initialized to ${pixelCount}, which may be a mistake.`);

      this._lastColorBuffer = new Uint8Array (pixelCount);
    };
    // not really needed, since correct color buffer length will be initialized
    // after we initialize application window (which is being done long after
    // this picking instance is created) thanks to the .addResizeCallback()
    // below; however, we leave it here to be safe
    initLastColorBuffer ();

    this._applicationWindow.addResizeCallback (() =>
    {
      // init color buffer only if the new pixel count is bigger than our
      // current color buffer, i.e. new resolution is bigger
      // than the current one (otherwise when it is smaller it is ok,
      // we don't need to fill the entire buffer)
      if (this._applicationWindow.renderWindowPixelCountRGBA > this._lastColorBuffer.length)
      {
        initLastColorBuffer ();
      }
    });

    /**
     * Texture (off-screen buffer) into which is pick draw (= scene where points
     * are rendered not in their colors, but in colors that correspond to their
     * unique id) rendered.
     *
     * Note that we have to update the picking map on multiple occasions, and
     * we must cover all of them:
     *
     * 1) When projection matrix of camera changes
     *  - e.g. when fov changes
     * 2) When view/model matrix of camera changes
     *  - e.g. when cam position changes
     * 3) When view changes somehow visually
     *  3.1) When set of currently visible nodes changes
     *   - even if camera stays the same, it can happen that a new node finishes
     *     its loading and "suddenly" appear
     *  3.2) When limitbox changes
     *
     * It's not necessary to update when window with application is resized,
     * because in that case, camera projection matrix is changed, and we
     * already watch that case.
     *
     * @type {WebGLRenderTarget}
     * @private
     */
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
    this._applicationWindow.updateObjectAfterResize (this._pickingRenderMapTexture.setSize.bind (this._pickingRenderMapTexture));

    /**
     * How the camera configuration looked like when the last picking map
     * was captured. Used to determine if a new picking map shall be captured.
     *
     * @type {CameraConfiguration}
     * @private
     */
    this._cameraConfigurationWhenLastPicked = new CameraConfiguration();

    ///////////////////////////////////////////
    // MISC
    ///////////////////////////////////////////

    /**
     * @typedef   {Object}            PickedPointInformation
     * @property  {PointInformation}  pointInformation
     * @property  {number}            positionBrowserCoordX
     * @property  {number}            positionBrowserCoordY
     */

    /**
     *
     * Current point under the mouse.
     *
     * @type {?PickedPointInformation}
     * @private
     */
    this._lastPickedPoint = null;

    /**
     * If TRUE, then the point under mouse will be picked every frame.
     * Useful e.g. for Point inspection mode where we need to have an
     * information about the current point under mouse at all times.
     *
     * @type {boolean}
     * @private
     */
    this._pickPointEveryFrame = false;

    /**
     *
     * @type {Picking.PickingCache}
     * @private
     */
    this._pickingCache = new this.PickingCache();
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {PickedPointInformation}
   */
  getLastPickedPointInformation()
  {
    return this._lastPickedPoint;
  }

  /**
   * @returns {boolean}
   */
  shouldPickPointEveryFrame()
  {
    return this._pickPointEveryFrame;
  }

  /**
   * @param {boolean} pickPointEveryFrame
   */
  setPickPointEveryFrame (pickPointEveryFrame)
  {
    this._pickPointEveryFrame = pickPointEveryFrame;
  }

  /**
   * @returns {Matrix4}
   */
  getPointCloudWorldMatrix()
  {
    return this._pointcloud.matrixWorld;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // INITIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Necessary for picking to work, since we need an access to the
   * point cloud world matrix. Must be called (once) before any picking
   * attempt is made.
   *
   * @param {PointCloud} pointCloud
   */
  setReferenceToPointCloudOctree (pointCloud)
  {
    this._pointcloud = pointCloud;
  }

  /**
   * Necessary for picking to work, just like with .setReferenceToPointCloudOctree().
   *
   * @param {MasterCamera} masterCamera
   */
  setReferenceToMasterCamera (masterCamera)
  {
    this._masterCamera = masterCamera;
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called each frame. The main task is to potentially update picking map.
   *
   * @param {MasterRenderer}  masterRenderer
   * @param {Control}         appControl
   */
  update (masterRenderer, appControl)
  {
    this.checkPickingState (masterRenderer);

    if (this._pickPointEveryFrame)
    {
      this.pickPointUnderCoordinates (appControl.mouse.getPointPickingCoordinates())
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // PICKING APPLICATION OBJECTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves object which is under the given coordinate. Search is performed
   * only within given objects.
   *
   * @param   {Vector2} objectPickingCoordinates  coordinates that will be used for object picking
   * @param   {*[]}     objectsToTest             picking will be performed only on these objects
   * @param   {Camera}  camera                    three.js camera
   * @param   {Vector2} pointPickingCoordinates   coordinates that will be used for determining whether intersected object is occluded by the point cloud
   * @returns {Object}
   */
  pickApplicationObjectUnderCoordinates (objectPickingCoordinates, objectsToTest, camera, pointPickingCoordinates)
  {
    return this._getClosestObjectByRaycasting (objectPickingCoordinates, objectsToTest, camera, pointPickingCoordinates);
  }

  setupRaycaster (webGlNdcCoordinates, camera, rayLinePrecision)
  {
    /////////////////////////////////////////
    // RAYCASTER CONFIGURATION
    /////////////////////////////////////////

    //const oldRaycasterPrecision = this._raycaster.linePrecision;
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
   * @param   {Vector2} webGlNdcCoordinates       normalized coordinates in WebGL coordinate system
   * @param   {*[]}     objectsToTest             picking will be performed only on these objects
   * @param   {Camera}  camera                    three.js camera
   * @param   {Vector2} pointPickingCoordinates   coordinates that will be used for determining whether intersected object is occluded by the point cloud
   * @param   {number}  [rayLinePrecision]        the precision factor of the raycaster when intersecting Line objects; ov
   * @returns {Object}                            usually some "high" application object like Graph.Node; Glyph can be returned as well, but that is not often the case; I don't think that Mesh is ever returned
   */
  _getClosestObjectByRaycasting (webGlNdcCoordinates, objectsToTest, camera, pointPickingCoordinates, rayLinePrecision)
  {
    /////////////////////////////////////////
    // RAYCASTER CONFIGURATION
    /////////////////////////////////////////

    const oldRaycasterPrecision = this._raycaster.linePrecision;
    this.setupRaycaster (webGlNdcCoordinates, camera, rayLinePrecision);

    /////////////////////////////////////////
    // RAYCASTING
    /////////////////////////////////////////

    // FIXME if we pass array of Object3D, their desendants won't be ever tested
    // if the object is Object3D, we'll also intersect its descendants
    const intersectAlsoDescendants = objectsToTest instanceof Object3D;

    // TODO debug
    //const intersectAlsoDescendants = true;

    // perform ray vs objects intersection
    const intersections = this._raycaster.intersectObjects (objectsToTest, intersectAlsoDescendants);

    // restore the old line precision
    this._raycaster.linePrecision = oldRaycasterPrecision;

    /////////////////////////////////////////
    // EVALUATING RAYCASTING INTERSECTIONS
    /////////////////////////////////////////

    // [DEV] TODO debug
    this.intersections = intersections;
    this.objectsToTest = objectsToTest;

    //console.log("this.intersections: ", this.intersections);
    //console.log("this.objectsToTest: ", this.objectsToTest);

    if (intersections.length > 0)
    {
      let closestIntersectionObject = intersections[0].object;

      ////////////////////////////////////////////////
      // POINTCLOUD OCCLUDES APPLICATION OBJECTS FIX
      ////////////////////////////////////////////////

      // if the intersected object has depth test active, then it can be
      // occluded by the point cloud
      // (otherwise it's drawn over it and we don't need to do anything)
      if (closestIntersectionObject.material.depthTest)
      {
        if (pointPickingCoordinates)
        {
          let pickedPointPosition;

          // look if we have point in picking cache and if yes, pull its position
          // from the cache
          if (this._pickingCache.isPointInCacheValid (this._pickingMapVersion, pointPickingCoordinates))
          {
            if (this._pickingCache.isSomePointPicked())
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
            const pointUnderMouseInfo = this.pickPointUnderCoordinates (pointPickingCoordinates);

            if (pointUnderMouseInfo)
            {
              // safety check
              if (pointUnderMouseInfo.position)
              {
                // pull the position from the info object
                pickedPointPosition = pointUnderMouseInfo.position;
              }
              else
              {
                console.error(`Picked point info doesn't contain .position, 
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

            // the intersected object is actually behind the point cloud,
            // so we'll pretend that no intersection has happened
            if (pointToCamDistance < objectToCamDistance)
            {
              // [DEV]
              console.log("point closer than raycasted object, forgetting collision", closestIntersectionObject);

              return null;
            }
          }
        }
        else
        {
          console.error(`Mouse coordinates for point picking not provided.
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
      // if there are more than 1 intersected objects and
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

      if (intersectAlsoDescendants)
      {
        return closestIntersectionObject;
      }
      else
      {
        // if the object is (probably) Mesh and it has parent application object
        // defined (= probably some xxxGlyph), then return owner of parent
        // application object (owner of Glyph, e.g. Graph)
        if (closestIntersectionObject.userData.parentApplicationObject)
        {
          return closestIntersectionObject.userData.parentApplicationObject;

          // TODO commented out, since glyphs don't receive events this way, they report their owner object (nodes usually)
          /*
          if (closestIntersectionObject.userData.parentApplicationObject.ownerObject)
          {
            return closestIntersectionObject.userData.parentApplicationObject.ownerObject;
          }
          // parent app object has no owner, so at least return the app object
          else
          {
            return closestIntersectionObject.userData.parentApplicationObject;
          }*/
        }
        else
        {
          console.error (`Raycasting: intersected ${closestIntersectionObject.type},
          it should have a reference to application object (i.e. some point cloud 
          viewer class instance), but it does not have it.`);

          return null;
        }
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
   * @param   {Vector2}           pickingCoordinates            coordinates that will be used for the picking (shall be in WebGL coordinate system)
   * @param   {boolean}           [applyPointcloudWorldMatrix]  if TRUE, then the retrieved point will be transformed by the point cloud world matrix
   * @returns {PointInformation}
   */
  pickPointUnderCoordinates (pickingCoordinates, applyPointcloudWorldMatrix)
  {
    ////////////////////////////////
    // SAFETY CHECK
    ////////////////////////////////

    console.assert (Boolean(this._pointcloud),
      `You forgot to set reference to the point cloud octree into the picking instance.`);

    ////////////////////////////////
    // PICKING
    ////////////////////////////////

    const pickedPoint = this._pickPoint (pickingCoordinates, applyPointcloudWorldMatrix);

    return pickedPoint;
  }

  /**
   * Renders the scene in picking colors of the objects and pushes content of
   * the rendered image into the array from which we can read the pixel values.
   *
   * @param   {MasterRenderer} masterRenderer   reference to the Master renderer which will actually render the scene and save the rendered image
   * @private
   */
  _prepareForPointPick (masterRenderer)
  {
    ////////////////////////////////
    // SAFETY CHECK
    ////////////////////////////////

    console.assert (Boolean(this._masterCamera),
      `You forgot to set reference to the master camera into the picking instance.`);

    ////////////////////////////////

    masterRenderer._renderPick (this._pickingRenderMapTexture, this._lastColorBuffer);

    this._cameraConfigurationWhenLastPicked.updateMatrixWorldAndProjection(this._masterCamera.getCameraThree());

    this._pickingMapVersion++;
  }

  /**
   * Retrieves information object about the point from the point cloud which is
   * visible at the pixel that is located at the given coordinates.
   *
   * This method must be called only if we have up-to-date offscreen color
   * buffer with picking colors (i.e. we must have the most current picking
   * image ready).
   *
   * @param   {Vector2}           webGlCoordinates            coordinates of the pixel where we will pick point in WebGL coordinate system
   * @param   {boolean}           applyPointcloudWorldMatrix  if TRUE, then the retrieved point will be transformed by the point cloud world matrix
   * @returns {PointInformation}                              object with point info
   * @private
   */
  _pickPoint (webGlCoordinates, applyPointcloudWorldMatrix = true)
  {
    ///////////////////////////////////////////
    // QUERYING THE PICKING CACHE
    ///////////////////////////////////////////

    // try to look into the cache for the point at the given coordinates
    const pointIdFromCache = this._pickingCache.lookForPickedPointId (this._pickingMapVersion, webGlCoordinates);

    const pointFoundInCache = (pointIdFromCache !== -1);

    let pointId;

    // point id not found in the cache
    if (!pointFoundInCache)
    {
      const pixelColor = RenderingUtils.readPixelColor (
        this._lastColorBuffer,
        this._applicationWindow.renderWindowWidth, this._applicationWindow.renderWindowHeight,
        webGlCoordinates.x, webGlCoordinates.y,
      );

      pointId = Picking._computeIdFromColor (pixelColor);
    }
    else
    {
      pointId = pointIdFromCache;
    }

    ///////////////////////////////////////////
    // RETRIEVING POINT INFO
    ///////////////////////////////////////////

    let pickedPoint;

    let updateCache = false;

    if (
      // point not in cache - we need to pick the point
      (!pointFoundInCache) ||
      // point found in cache, but world matrix request was different than
      // now, so we need to pick the point again
      (pointFoundInCache && (this._pickingCache.getLastPickedPointInformation() && this._pickingCache.getLastPickedPointInformation().pointCloudWorldMatrixApplied !== applyPointcloudWorldMatrix))
    )
    {
      pickedPoint = this._getPointByIndex (pointId, applyPointcloudWorldMatrix ? this._pointcloud.matrixWorld : undefined);

      updateCache = true;
    }
    else
    {
      pickedPoint = this._pickingCache.getLastPickedPointInformation();
    }

    // TODO It may be best that we always query all point attributes in the returnInfoConfig argument of the ._getPointByIndex(),
    // TODO then we won't need to perform the ._getPointByIndex() call again if the point is found in the cache, we could just return (cloned?) returnInfoConfig
    //const pickedPoint = this._getPointByIndex (pointId, applyPointcloudWorldMatrix ? this._pointcloud.matrixWorld : undefined);

    ///////////////////////////////////////////
    // UPDATING THE PICKING CACHE
    ///////////////////////////////////////////

    if (updateCache)
    {
      let pickedPointPosition;

      if (pickedPoint)
      {
        pickedPointPosition = pickedPoint.position;

        if (!pickedPointPosition)
        {
          console.error(`Cannot properly update picking cache, since picked 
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

    // TODO ok, this works... clean up a little
    // TODO we have to think how to handle point inspection when it's turned on from ui...
    //      probably add it to the main loop, where we will perform picking if it's on (it's necesarry to call .pickPointUnderCoordinates so the point is saved into ._lastPickedPoint)
    //      then in UI, it can get (through viewer-ui interface) this info and display it
    const pickingCoordinatesInBrowserCoordinateSystem =
      this._applicationWindow.transformCoordinatesFromRenderToDisplayWindow (webGlCoordinates.x, webGlCoordinates.y);

    // TODO clean
    // TODO record the position browser coordinates also to point information?
    this._lastPickedPoint =
      {
        pointInformation: pickedPoint,
        positionBrowserCoordX: pickingCoordinatesInBrowserCoordinateSystem[0],
        positionBrowserCoordY: pickingCoordinatesInBrowserCoordinateSystem[1],
      };

    return pickedPoint;
  }

  //////////////////////////////////////////////////////////////////////////////
  // MAKING/INVALIDATING PICKING MAP
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Ensures that we have up-to-date picking image in a framebuffer.
   * It captures the new picking image if it's not up to date and - which is
   * important - if the view is not currently changing to prevent
   * speed fuckups (the limit is something like 500ms, which means that the
   * picking image is taken after 500ms since the view has stopped changing).
   *
   * @param {MasterRenderer}  masterRenderer      reference to the Master renderer
   */
  checkPickingState (masterRenderer)
  {
    //DebugText.print("view changing: " + this._masterCamera.isViewChanging(), "view changing");

    // view has not changed for the last few moments?
    if (!this._masterCamera.isViewChanging())
    {
      if (this._masterCamera.isViewChanged() ||
        !this._cameraConfigurationWhenLastPicked.isMatrixWorldAndProjectionSame(this._masterCamera.getCameraThree()))
      {
        // matrices differ
        console.log("%c will pick", "color: yellow");

        this._prepareForPointPick (masterRenderer);
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // MAPPING POINT INDEX -> OCTREE NODE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Registers the first global point index appearing in the node to sorted
   * array of these indices, which will later allow us to find out for points
   * of this node, given their global indices, that it's inside this
   * octree geometry node.
   *
   * Also increases the global counter of used indices.
   *
   * @param {number}                startPointIndexingFrom  the first global point index appearing in the node; the first point in the node will have this index, the second point will have index + 1 and so on
   * @param {number}                numPoints               total number of points inside the node
   * @param {OctreeGeometryNode}    octreeNodeWithPoints    octree geometry node we are "registering"
   */
  registerNodeForPicking (startPointIndexingFrom, numPoints, octreeNodeWithPoints)
  {
    // first, write info about the starting global point index to
    // the octree node
    octreeNodeWithPoints.firstPointIndex = startPointIndexingFrom;

    this._insertNodeToSortedArray (octreeNodeWithPoints);

    // also, now that we have already created an object which contains current
    // point index (i.e. the first unused), the function will increase the
    // point index counter by an amount of points from the node; this way,
    // the next worker will know from which number it shall start indexing
    // points
    this._currentPickingIndex += numPoints;
  }

  /**
   * Inserts the given octree geometry node into the array of nodes that is
   * sorted increasingly by their .firstPointIndex values (the array is still
   * sorted in a valid manner after the insertion is done, of course).
   *
   * This array is then used during picking to find out to which node the
   * picked point belongs.
   *
   * Example:
   * To understand it better, imagine the sorted array with nodes like this:
   *
   * (the sorted array actually contains references to node objects through
   * which we access the .firstPointIndex values, but for the sake of clarity,
   * we included the values of example .firstPointIndex values right into the
   * array)
   *
   * arr = [0, 2, 3571, 7896, 16579]
   *
   * insert node with .firstPointIndex = 2600
   * -> arr = [0, 2, 2600, 3571, 7896, 16579]
   *
   * insert node with .firstPointIndex = 17800
   * -> arr = [0, 2, 2600, 3571, 7896, 16579, 17800]
   *
   * insert node with .firstPointIndex = 2
   * -> arr = [0, 2, 2600, 3571, 7896, 16579], i.e. no change!
   *
   * @param   {OctreeGeometryNode}  geometryNode    node which we want to insert into the sorted array of nodes by their indices
   * @private
   */
  _insertNodeToSortedArray (geometryNode)
  {
    if (this._nodesSortedByStartIndices.length === 0)
    {
      this._nodesSortedByStartIndices.push (geometryNode);

      return;
    }

    // this is where global point indices start for the inserted node
    const nodeFirstGlobalPointIndex = geometryNode.firstPointIndex;

    // find where into the sorted array we should insert the node, depending
    // on the global point indices start
    const foundNodePos = this._findNodePosInSortedArrayForPointIndex (nodeFirstGlobalPointIndex);

    // insert the node to the sorted array
    if (this._nodesSortedByStartIndices[foundNodePos].firstPointIndex !== nodeFirstGlobalPointIndex)
    {
      this._nodesSortedByStartIndices.splice (foundNodePos + 1, 0, geometryNode);
    }
    // else: if the node at found position is starting at
    // the  nodeFirstGlobalPointIndex, we actually won't do anything,
    // because we don't need to! The node is already in the array
  }

  /**
   * Finds the position of node in the array of nodes sorted by their start
   * indices where the pointIndex belongs. It's basically a binary search.
   *
   * Used during picking to determine to which node the picked point belongs.
   *
   * Examples:
   * To understand it better, imagine the sorted array with nodes like this:
   *
   * (the sorted array actually contains references to node objects through
   * which we access the .firstPointIndex values, but for the sake of clarity,
   * we included the values of example .firstPointIndex values right into the
   * array)
   *
   * arr = [0, 2, 3571, 7896, 16579]
   *
   * pointIndex = 2000
   * -> method would return 1, since point index 2000 belongs to the node
   * at the [1] (such node contains indices from 2 to 3570)
   *
   * pointIndex = 7896
   * -> method would return 3, since point index 7896 belongs to the node
   * at the [3] (such node contains indices from 7896 to 16578)
   *
   * pointIndex = 99000
   * -> method would return 4, since point index 99000 belongs to the node
   * at the [4] (such node contains indices from 16579 to ... well, it doesn't
   * matter for us now which is the last index in the node).
   *
   *
   * @param   {number}  pointIndex  global point index for which we search the node where it belongs
   * @returns {number}              position (!!!) of the node in the sorted array where the given pointIndex belongs to
   * @private
   */
  _findNodePosInSortedArrayForPointIndex (pointIndex)
  {
    const arr = this._nodesSortedByStartIndices;

    let low = 0;
    let high = arr.length - 1;
    let med;

    while (low < high)
    {
      // note: since we could only get values up to 2^32 - 1, we shouldn't hit
      // overflow with low + high (the famous bug known e.g. from Java binary
      // search implementation)
      // note 2: bit shifting faster than Math.floor ((low + high) / 2)
      med = (low + high) >> 1;

//        console.log(`
//      low: ${low} \n
//      high: ${high} \n
//      med: ${med} \n
//      `);

      if (pointIndex < arr[med].firstPointIndex)
      {
        //console.log(`pointIndex = ${pointIndex} < arr[med] = ${arr[med]}, going left <-`);

        high = med - 1;
        continue;
      }

      // if the indices are equal, we can return the position right away,
      // because the node at med position is the node where the given point
      // index belongs to
      if (pointIndex === arr[med].firstPointIndex)
      {
        return med;
      }

      if (pointIndex > arr[med].firstPointIndex)
      {
        //console.log(`pointIndex = ${pointIndex} > arr[med] = ${arr[med]}, going right ->`);
        low = med + 1;
        continue;
      }
    }

    // (now, we are examining subarray with just 1 element)

    if (pointIndex >= arr[low].firstPointIndex)
    {
      //console.log(`returning low`);

      return low;
    }

    if (pointIndex < arr[low].firstPointIndex)
    {
      //console.log(`returning low-1`);

      return low - 1;
    }
  }

  /**
   * Retrieves the node where the point with the given global point index is
   * stored.
   *
   * @param   {number}              pointIndex      global point index of the point
   * @returns {!OctreeGeometryNode}                 node where point is stored, or NULL if nothing was picked
   * @private
   */
  _findNodeWherePointIndexBelongs (pointIndex)
  {
    // index 0 is reserved for "nothing picked"
    if (pointIndex === 0)
    {
      return null;
    }

    return this._nodesSortedByStartIndices[this._findNodePosInSortedArrayForPointIndex(pointIndex)];
  }

  //////////////////////////////////////////////////////////////////////////////
  // POINT RETRIEVAL
  //////////////////////////////////////////////////////////////////////////////

  // TODO update docs (stuff about pointCloudWorldMatrix)
  /**
   * Retrieves information about the point with given global index.
   * Used by picking.
   *
   * @param   {number}                                globalPointIndex          global index of the point, usually obtained from decoding a pixel color into float from picking image and converting it to integer
   * @param   {Matrix4}                               [pointCloudWorldMatrix]   matrix which will be used to transform attributes where it makes sense (i.e. position, normals); usually a point cloud world matrix
   * @param   {PointReturnInformationConfiguration}   [returnInfoConfig]        object that specifies which point attributes will be included in response returned by this function
   * @returns {?PointInformation}
   */
  _getPointByIndex (globalPointIndex, pointCloudWorldMatrix, returnInfoConfig = Picking._allPointReturnInformationConfiguration)
  {
    // [DEV] debug
    //console.log(returnInfoConfig);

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

    /////////////////////////////////////////////////
    // RETRIEVING DATA ABOUT POINT
    /////////////////////////////////////////////////

    /**
     *
     * @type {PointInformation}
     */
    const returnInfo =
      {
        // this should be present in all returned types of point information
        globalPointIndex: globalPointIndex,

        pointCloudWorldMatrixApplied: Boolean (pointCloudWorldMatrix),

        octreeNodeWithPoint: octreeNodeWithPoint,
      };

    // returnInfo.globalPointIndex = globalPointIndex;
    // returnInfo.pointCloudWorldMatrixApplied = Boolean (pointCloudWorldMatrix);
    //
    // // TODO debug
    // returnInfo["octreeNodeWithPoint"] = octreeNodeWithPoint;

    const localPointIndexInNode = globalPointIndex - octreeNodeWithPoint.firstPointIndex;

    for (let curBuffer of returnInfoConfig.attributeBufferNames)
    {
      const pointAttribute = curBuffer.activePointAttribute;

      const attributeDataStartInBuffer = Picking._computeAttributeDataStartSeparateBuffers (pointAttribute, localPointIndexInNode);

      const attributeData = PointAttributesUtils.getAttributeInfoObjectForPoint (pointAttribute, octreeNodeWithPoint.geometry, attributeDataStartInBuffer);

      returnInfo[curBuffer._enumName] = attributeData;
    }

    returnInfo.positionRaw = returnInfo[PointAttributesBufferNames.position._enumName].clone();

    /////////////////////////////////////////////////
    // TRANSFORMATION
    /////////////////////////////////////////////////

    if (pointCloudWorldMatrix)
    {
      // TODO debug
      //debugger;
      //returnInfo["positionRaw"] = returnInfo[PointAttributesBufferNames.position._enumName].clone();

      // TODO this is rather temporary: returning position or normal info, we convert it to world space (if world matrix is given)
      // TODO later it would be possible to config which info we want to retrieve

      if (returnInfo[PointAttributesBufferNames.position._enumName])
      {
        returnInfo[PointAttributesBufferNames.position._enumName].applyMatrix4 (pointCloudWorldMatrix);

        returnInfo.positionOriginal = this.convertAppCoordsToOriginal (returnInfo[PointAttributesBufferNames.position._enumName], Boolean (pointCloudWorldMatrix));
      }

      // note: don't transform normals with point cloud world matrix,
      // it doesn't make sense (they just represent directions, i.e. they're
      // free vectors or whatever it's called in linear algebra(
    }

    /////////////////////////////////////////////////
    // RETURNING INFO OBJECT
    /////////////////////////////////////////////////

    // TODO [DEV] highlights last picked point
    //this._pointcloud.material.uniforms.uHoveredPointIndex.value = returnInfo[PointAttributesBufferNames.pointIndex._enumName];

    return returnInfo;
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] Creates an image from picking buffer and opens that image.
   * Useful for debugging.
   *
   * @param   {boolean}         [forcePickingBefore]  TRUE if we shall make a new picking pass before viewing the picking image
   * @param   {MasterRenderer}  [masterRenderer]      reference to the Master renderer
   * @private
   */
  _viewPickingImage (forcePickingBefore, masterRenderer = MasterRenderer._instance)
  {
    if (forcePickingBefore)
    {
      this._prepareForPointPick (masterRenderer);
    }

    RenderingUtils.viewRenderTarget (this._pickingRenderMapTexture);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // MAPPING INTEGER POINT INDEX -> FLOAT POINT INDEX
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Used picking algorithm for packing colors actually packs floats into
   * colors, not integers, so we have to convert out integer ids from
   * integer range [0,2^available bits for color packing] to the
   * float range [0,1].
   *
   * The function is actually not used itself ever because we need to use it
   * in the Web Workers (workers need local copy of the function defined in
   * their *.JS file). But you can use it for debugging and stuff.
   *
   * @param   {number}  integerPickingId    integer number in range [0,2^32]
   * @returns {number}                      float number in range [0,1] which corresponds to the given integer, this number will be used by color packing algorithm (shader)
   * @private
   */
  static _getPickingIdInRange0to1 (integerPickingId)
  {
    return (integerPickingId / Picking.Settings.MAXIMUM_PICKING_ID);
  }

  /**
   * Used for converting picked point id in float range [0,1] -> int point index.
   * Unlike its counterpart ._getPickingIdInRange0to1(), this
   * function SHALL BE USED in the code.
   *
   * @param   {number}  floatPickingId0to1    float between [0,1] representing picked point index, the value usually comes from decoding pixel color found in picking framebuffer
   * @returns {number}
   * @private
   */
  static _getPickingIdInIntegerFullRange (floatPickingId0to1)
  {
    // round because sometimes we get stuff like 200.000456
    return Math.round (floatPickingId0to1 * (Picking.Settings.MAXIMUM_PICKING_ID));
  }

  //////////////////////////////////////////////////////////////////////////////
  // MAPPING FUNCTION COLOR <-> ID
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Used when reading pick draw information and determining what object was
   * under the mouse cursor. Since we use same algorithm and principle as for
   * depth encoding, we just call the appropriate method of renderer.
   *
   * Inverse function to ._computeColorFromId().
   *
   * @param   {number[]}     color      RGBA color vector (range of colors is 0-255)
   * @returns {number}                  integer identificator which was encoded into color
   * @private
   */
  static _computeIdFromColor (color)
  {
    return Picking._getPickingIdInIntegerFullRange (RenderingUtils.unpackDepth32 (color));
  }

  /**
   * [DEV] Maybe useful function for computing mouse canvas coordinates using
   * the algebra approach.
   *
   * @param   {Picking} picking     instance of Picking class that will be used for performing the picking
   * @param   {Control} appControl  instance of Control class
   * @returns {number[]}            2-element array with mouse computed coordinates
   * @private
   */
  static _dbg_computeMouseFromRay ({picking = Picking._instance, appControl = Control._instance, masterRenderer = MasterRenderer._instance})
  {
    // Note: I'm not really sure this works anymore.

    if (!picking || !appControl || !masterRenderer)
    {
      throw new Error("No instance of Picking, Control or Master Renderer class has been created yet. Cannot perform picking.");
    }

    const camera = MasterCamera._instance.getCameraThree();

    picking._raycaster.setFromCamera (appControl.mouse.getObjectPickingCoordinates(), camera);

    const width = Math.ceil (masterRenderer.getRendererThree().domElement.clientWidth);
    const height = Math.ceil (masterRenderer.getRendererThree().domElement.clientHeight);

    const ray = picking._raycaster.ray;

    // compute window coordinates of mouse (to be more precise: compute
    // coordinates of pixel where the given ray will project to)
    // (yes we can just retrieve current mouse position from somewhere,
    // but is is true that this way is more "clean")
    const pixelPos = new Vector3 ().addVectors (camera.position, ray.direction).project (camera);

    // now we probably convert to NDC
    pixelPos.addScalar (1).multiplyScalar (0.5);
    // and now we probably convert to viewport
    pixelPos.x *= width;
    pixelPos.y *= height;

    const winX = Math.round (pixelPos.x);
    const winY = Math.round (pixelPos.y);

    return [winX, winY];
  }

  //////////////////////////////////////////////////////////////////////////////
  // MAPPING POINT INDEX -> OCTREE NODE
  //////////////////////////////////////////////////////////////////////////////

  // Moved to NodeProcesing.js

  /**
   * Fills given index buffer with numbers ranging ->
   *
   * from: startPointIndexingFrom           (including)
   * to:   startPointIndexingFrom+numPoints (excluding)
   *
   * This actually assigns number indices to points. We write the indices
   * to a buffer, so it will be accessible in shaders as an attribute, so
   * we can draw each point in different color (computed from their index) for
   * the purposes of picking. The numbers written are actually not integers
   * (the indices themselves), but floats - the whole integer range of possible
   * picking ids is mapped to [0,1].
   *
   * Example:
   * maxPickingId = 16, startPointIndexingFrom = 4, numPoints = 3
   * -> indexBuffer will be [4/16, 5/16, 6/16] = [0.25, 0.3125, 0.375]
   *
   * The function is actually used only in workers used for loading files.
   *
   * @param {number}        startPointIndexingFrom    first number written in the indexBuffer (i.e. first index used in this whole buffer), (before converting to float)
   * @param {number}        numPoints                 how many points are in the index buffer, the last index in the buffer will be number startPointIndexingFrom+numPoints-1 (before converting to float)
   * @param {Float32Array}  indexBuffer               unsigned 32-bit array used as a buffer (could be a view)
   * @param {number}        maxPickingId              maximum picking ID which can be assigned, used for converting integers picking ids into float range [0,1] that is used by shaders
   */
  static fillIndexBuffer (startPointIndexingFrom, numPoints, indexBuffer, maxPickingId)
  {
    for (let i = 0; i < numPoints; i++)
    {
      // we have to divide by maximum picking id so we can
      // map the point index to the float range [0,1] (range needed for shaders)
      indexBuffer[i] = (startPointIndexingFrom + i) / maxPickingId;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // POINT RETRIEVAL (RELATED TO PICKING)
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes starting float index of the passed attribute in its buffer.
   *
   * Remember, in separate buffer rendering, each node has its own buffer per
   * each attribute.
   *
   * @param   {PointAttributesDefinition} pointAttribute          attribute whose value we want to know
   * @param   {number}                    localPointIndexInNode   each point has assigned number id, this id tells us how many points are in the node buffers stored before this point
   * @returns {number}                                            (float) index into the node's buffer where the data for pointAttribute starts
   * @private
   */
  static _computeAttributeDataStartSeparateBuffers (pointAttribute, localPointIndexInNode)
  {
    return localPointIndexInNode * pointAttribute.itemSize;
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
   * @param   {Vector3} originalCoordinates           original coordinates
   * @param   {Vector3} offset                        offset of the whole point cloud
   * @param   {boolean} [applyPointCloudWorldMatrix]  TRUE if we shall transform the computed application coordinates with point cloud world matrix before returning
   * @returns {Vector3}                               new vector which contains application coordinates
   */
  convertOriginalCoordsToApp (originalCoordinates, offset, applyPointCloudWorldMatrix)
  {
    ////////////////////////////////
    // SAFETY CHECK
    ////////////////////////////////

    if (!this._pointcloud)
    {
      throw new Error(`You forgot to pass reference to the point cloud octree
      into the picking instance.`);
    }

    ////////////////////////////////
    // CONVERSION
    ////////////////////////////////

    // note: to compute the application coordinates, we don't the inverse
    // equation to the one in loaders, since in loaders, we read the numbers
    // from files and numbers are stored there in binary form, so it's a little
    // different

    const appCoordinates = originalCoordinates.clone().add (offset);

    if (applyPointCloudWorldMatrix)
    {
      appCoordinates.applyMatrix4 (this._pointcloud.matrixWorld);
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
   * @param   {Vector3} appCoords                       application coordinates (either like they're stored in buffers inside nodes, or after point cloud world matrix transformation)
   * @param   {boolean} [pointCloudWorldMatrixApplied]  TRUE if application coordinates were transformed by the point cloud world matrix
   * @returns {Vector3}                                 new vector which contains original coordinates
   */
  convertAppCoordsToOriginal (appCoords, pointCloudWorldMatrixApplied)
  {
    if (pointCloudWorldMatrixApplied)
    {
      // TODO maybe cache the inversion matrix (remember last frame when recomputed)? Or rather recompute on each view change somewhere else, and have it stored in referenceFrame.userData?
      // yes, it's weird that we use inversion of the reference frame
      // (it's the parent of the point cloud), but it's correct
      return appCoords.clone().applyMatrix4 (new Matrix4 ().getInverse (this._referenceFrame.matrixWorld));
    }
    else
    {
      // TODO save offset into picking instance
      return appCoords.clone().sub (this._pointCloudInfo.offset);
    }
  }

  /**
   * [DEV] Method for testing correctness of coordinate transformation methods.
   * Hover with mouser over some point in the point cloud, and then invoke
   * this method (e.g. using the console).
   */
  _transformCoordTest()
  {
    const pointUnderMouse = this.pickPointUnderCoordinates (DotviewerAppMain._instance.appControl.mouse.getPointPickingCoordinates());
    const pointUnderMouseWorldMatrixApplied = this.pickPointUnderCoordinates (DotviewerAppMain._instance.appControl.mouse.getPointPickingCoordinates(), true);

    if (!pointUnderMouse || !pointUnderMouseWorldMatrixApplied)
    {
      console.log("no point picked");
      return;
    }

    ////////////////////////////////////////////////
    // COORDINATES - NO WORLD MATRIX APPLIED
    ////////////////////////////////////////////////

    const appCoords = pointUnderMouse.position.clone();

    const origCoords = this.convertAppCoordsToOriginal (appCoords, pointUnderMouse.pointCloudWorldMatrixApplied);

    const computedAppCoords = this.convertOriginalCoordsToApp (origCoords, this._pointCloudInfo.getPointcloudOffset(), pointUnderMouse.pointCloudWorldMatrixApplied);

    const computedAppCoordsEqualsRealAppCoords = MathUtils.areVectorsQuiteEqual(appCoords, computedAppCoords);

    ////////////////////////////////////////////////
    // COORDINATES - WORLD MATRIX APPLIED
    ////////////////////////////////////////////////

    const appCoordsWorldMatrixApplied = pointUnderMouseWorldMatrixApplied.position.clone();

    const origCoordsWorldMatrixApplied = this.convertAppCoordsToOriginal (appCoordsWorldMatrixApplied, pointUnderMouseWorldMatrixApplied.pointCloudWorldMatrixApplied);

    const computedAppCoordsWorldMatrixApplied = this.convertOriginalCoordsToApp (origCoordsWorldMatrixApplied, this._pointCloudInfo.getPointcloudOffset(), pointUnderMouseWorldMatrixApplied.pointCloudWorldMatrixApplied);

    const computedAppCoordsEqualsRealAppCoordsWorldMatrixApplied = MathUtils.areVectorsQuiteEqual(appCoordsWorldMatrixApplied, computedAppCoordsWorldMatrixApplied);

    ////////////////////////////////////////////////
    // TEST OUTPUT
    ////////////////////////////////////////////////

    const computedOriginalCoordsEqualEachOther = MathUtils.areVectorsQuiteEqual(origCoordsWorldMatrixApplied, origCoords);

    const testResult = computedAppCoordsEqualsRealAppCoords && computedAppCoordsEqualsRealAppCoordsWorldMatrixApplied && computedOriginalCoordsEqualEachOther;

    console.log("%c ------", "color: magenta");

    console.log(`%c RESULT: ${testResult ? "OK" : "failed"}`, testResult ? "color: lime" : "color: red");
    console.log("");

    console.log("Point under mouse info: ", pointUnderMouse);
    console.log("%c App coord              : ", "color: aqua", pointUnderMouse.position.toArray().toString());
    console.log("%c Orig coord             : ", "color: aqua", origCoords.toArray().toString());
    console.log("%c App coord (Orig -> App): ", "color: aqua", computedAppCoords.toArray().toString());

    console.log("%c .......", "color: gray");

    console.log("Point under mouse info /world matrix applied/: ", pointUnderMouseWorldMatrixApplied);
    console.log("%c App coord /world matrix applied/              : ", "color: yellow", pointUnderMouseWorldMatrixApplied.position.toArray().toString());
    console.log("%c Orig coord /world matrix applied/             : ", "color: yellow", origCoordsWorldMatrixApplied.toArray().toString());
    console.log("%c App coord (Orig -> App) /world matrix applied/: ", "color: yellow", computedAppCoordsWorldMatrixApplied.toArray().toString());

    console.log("%c ------", "color: magenta");
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

Picking.Settings =
  {
    DEFAULT_RAYCASTER_LINE_PRECISION: 0.1,

    // Our picking algorithm uses packing into RGBA color, so we
    // have 2^32 possible picking ids. However!!! Due to the precision errors,
    // it sometimes happens that two IDs map to the same color, which is
    // a problem. This happens even with 24-bit depth packing, so I suspect that
    // shader packing functions are not a problem, and the problem is actually
    // the input float depths that are going to the shaders? Who knows.
    // Anyway, that's why we don't use 32 bit range for picking ids, but only
    // 31 bit range. That one bit we don't use helps with the precision errors.
    MAXIMUM_PICKING_ID: Math.pow (2,31),

    NOTHING_PICKED_COLOR_RGBA: new Vector4 (0, 0, 0, 0),

    // TODO depr
    // how many ms until application performs picking when entering new view
    PICKING_UPDATE_INTERVAL: 400, // 500

    // TODO not used now, but can be in the future
    PICKING_CAPTION_OFFSET_FROM_MOUSE: new Vector2 (0,-20),
  };

/**
 * [DEV] stores references to the last created (and probably the only one)
 * Picking class instance.
 *
 * @type {Picking}
 * @private
 */
Picking._instance = null;

/**
 * Object which hold information about the point. Properties of the object
 * are PointAttributesBufferNames, for example:
 *
 * {
   *    "position": new THREE.Vector3 (24, 57.9, 264.9),
   *    "intensity": 0.7
   * }
 *
 * This object is returned by Picking#_getPointByIndex() method.
 *
 * @typedef   {Object}    PointInformation
 * @property  {number}    globalPointIndex    global index of the point, we shall always include it, because then we can later easily look up attributes which were not obtained originally (i.e. when this object was created) if we need to
 * @property  {Vector3}   position            position of the point, may be transformed by world pointcloud matrix
 * @property  {Vector3}   [color]
 * @property  {Vector3}   [normal]
 * @property  {number}    [intensity]
 * @property  {number}    [returnNumber]
 * @property  {number}    [numberOfReturns]
 * @property  {number}    [scanDirectionFlag]
 * @property  {number}    [edgeOfFlightLine]
 * @property  {number}    [classification]
 * @property  {number}    [scanAngleRank]
 * @property  {number}    [userData]
 * @property  {number}    [pointSourceId]
 *
 *
 * @property  {Vector3}             positionRaw                   position of the point how it's stored in the buffer, before the potential multiplication by world pointcloud matrix
 * @property  {Vector3}             positionOriginal              position of the point in its original coordinates (how it's stored in input file/s)
 * @property  {boolean}             pointCloudWorldMatrixApplied  TRUE if the position was transformed by the world pointcloud matrix
 * @property  {OctreeGeometryNode}  octreeNodeWithPoint           the node where the point is stored
 */

/**
 * This object specifies which point attributes will be returned when we request
 * some point by index. It is used mainly for picking.
 *
 * For example, if we want to include information about point's position and
 * normal vector, the object will be:
 *
 * configuration =
 * {
   *    attributeBufferNames: [PointAttributesBufferNames.position, PointAttributesBufferNames.normal]
   * }
 *
 * The reason why there are BufferName objects in the attributeBufferNames and
 * not references to the PointAttribute objects is simple: for example, we can
 * have many different PointAttribute types for normals (NORMAL, NORMAL_SPHEREMAPPED etc.),
 * so that's why we define the PointAttribute which we want to include in the
 * return object using WebGL buffer name - all NORMAL, NORMAL_SPHEREMAPPED, ...
 * are mapped into the WebGL buffer "normal".
 *
 * @typedef   {Object}        PointReturnInformationConfiguration
 * @property  {BufferName[]}  attributeBufferNames                  WebGL buffers of point attributes which will be included in return object when a point is queried
 */

/**
 * When this object is passed into ._getPointByIndex(), we retrieve info object
 * which will be containing all possible information about the point. Use this
 * configuration only if you really need all info! If you need just position of
 * the point (e.g. during the measurements), use lighter configuration - you will
 * save speed and memory resources!
 *
 * @type {PointReturnInformationConfiguration}
 */
Picking._allPointReturnInformationConfiguration =
{
  // will be initialized by PointAttributesInfo.js
  attributeBufferNames: [],
};

/**
 * Simple return info configuration containing only the position and index of
 * the point. Ideal for use e.g. for picking during measurements.
 *
 * @type {PointReturnInformationConfiguration}
 */
Picking._simpleReturnInformationConfiguration =
{
  attributeBufferNames:
    [
      PointAttributesBufferNames.position,
      PointAttributesBufferNames.pointIndex,
    ],
};


////////////////////////////////////////////////////////////////////////////////
// SUPPORTING CLASSES
////////////////////////////////////////////////////////////////////////////////

/**
 * Cache that holds the information about the last picked point.
 * Since we may need an information about the point under the current mouse
 * coordinates multiple times at one moment, we use this cache to prevent
 * unnecessary computations.
 */
Picking.prototype.PickingCache = class PickingCache
{
  constructor ()
  {
    /**
     * Version of the picking map from which the last picked point info is
     * valid. We must keep track of this so we know that the cache contains
     * outdated info when picking map changes.
     *
     * @type {number}
     */
    this.usedPickingMapVersion = -1;

    /**
     * Coordinates at which the last picked point was picked. Again, we must
     * keep track of this so we know that the cache contains the correct point.
     * We cannot return point info for different coordinates, can we :)?
     *
     * @type {Vector2}
     */
    this.coordinatesUsedForPicking = new Vector2(-9999,-9999);

    /**
     * The (global) point id of the last picked point.
     *
     * @type {number}
     */
    this.pickedPointId = -1;

    /**
     * The position of the last picked point. Should be in the world
     * coordinates.
     *
     * @type {Vector3}
     */
    this.pickedPointPosition = new Vector3();

    /**
     * Information about the last picked point.
     *
     * @type {PointInformation}
     */
    this.pickedPointInformation = null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {PointInformation}
   */
  getLastPickedPointInformation()
  {
    return this.pickedPointInformation;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // QUERYING CACHE STATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Returns TRUE if the last picked point exists (maybe we didn't pick any
   * point since the mouse clicked into empty space).
   *
   * @returns {boolean}
   */
  isSomePointPicked()
  {
    return (this.pickedPointId !== 0);
  }

  /**
   * Verifies that we can use the info about the point from the cache, i.e.
   * if it's still actual.
   *
   * @param   {number}  curPickingMapVersion      version of the current picking map that is used by the application
   * @param   {Vector2} pointPickingCoordinates   coordinates for which we want to know if there is some point
   * @returns {boolean}
   */
  isPointInCacheValid (curPickingMapVersion, pointPickingCoordinates)
  {
    // cache contains info relevant to different picking map than
    // the current one
    if (this.usedPickingMapVersion !== curPickingMapVersion)
    {
      return false;
    }

    // cache contains info relevant to different coordinates
    if (!this.coordinatesUsedForPicking.equals (pointPickingCoordinates))
    {
      return false;
    }

    return true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // LOOKUP INTO CACHE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Tries to retrieve point id of the point under the given mouse coordinates.
   *
   * @param   {number}  curPickingMapVersion      version of the current picking map that is used by the application
   * @param   {Vector2} pointPickingCoordinates   coordinates for which we want to know if there is some point
   * @returns {number}                            point id of the last picked point, or -1 if the point id cannot have been retrieved (e.g. because the info related to last picked point in cache is no longer actual/valid)
   */
  lookForPickedPointId (curPickingMapVersion, pointPickingCoordinates)
  {
    if (!this.isPointInCacheValid (curPickingMapVersion, pointPickingCoordinates))
    {
      return -1;
    }

    // ok, the cache contains info for same picking map and same coordinates
    return this.pickedPointId;
  }

  /**
   * Updates the cache with the last picked point.
   * Should be called after each picking of points.
   *
   * @param {number}            curPickingMapVersion      version of the picking map that was used during the picking of the point (usually it's the current version of the picking map)
   * @param {Vector2}           pointPickingCoordinates   mouse coordinates under which the picked point lie
   * @param {number}            pickedPointId             point id of the picked point
   * @param {Vector2}           pickedPointPosition       position (in the world coordinates) of the picked point
   * @param {PointInformation}  pickedPointInformation    pickedPointInformation
   */
  updatePickingCache (curPickingMapVersion, pointPickingCoordinates, pickedPointId, pickedPointPosition, pickedPointInformation)
  {
    this.usedPickingMapVersion = curPickingMapVersion;

    this.coordinatesUsedForPicking.copy (pointPickingCoordinates);

    this.pickedPointId = pickedPointId;

    if (pickedPointPosition)
    {
      this.pickedPointPosition.copy (pickedPointPosition);
    }

    this.pickedPointInformation = pickedPointInformation;
  }
};

////////////////////////////////////////////////////////////////////////////////
// [DEV] EXPERIMENTS
////////////////////////////////////////////////////////////////////////////////

//////////////////////////////////////////////////////////////////
// COORDINATES TRANSFORMATION ORIGINAL <-> APPLICATION
//////////////////////////////////////////////////////////////////

// TODO there shall be something like viewer.toGeo, which makes the conversion in potree, see https://github.com/potree/potree/issues/217
function testCoords (pointIndex)
{
  console.log ("*** toGeo ***");

  var potreePos = Picking._instance._getPointByIndex (pointIndex, DotviewerAppMain._instance.pointCloud.matrixWorld).position;
  //console.log (" position to convert: " + Util.printVec (potreePos));

  var potreeTransPos = toGeo
  (
    potreePos,
  );
  //console.log (" real position: " + Util.printVec (potreeTransPos));

  console.log ("-----");


  console.log ("*** my own ***");

  var ownPos = Picking._instance._getPointByIndex (pointIndex).position;

  //console.log ("  position to convert: " + Util.printVec (ownPos));

  //var boxMin = Picking._pointToOctreeNodeMapping[pointIndex].boundingBox.min;
  //console.log("  bbox min: " + Util.printVec(boxMin));

  // 0.001
  // 71.748779296875, 47.83251953125, 0

  //var ownTransPos = Picking._transformFromApplicationToOriginalCoordinates
  //(
  //    Picking._getPointByIndex (pointIndex, pointcloud.matrixWorld).position,
  //    Picking._pointToOctreeNodeMapping[pointIndex].boundingBox.min,
  //    0.001
  //);

  // valid only for id = 400000
  var ownTransPos = Picking._transformFromApplicationToOriginalCoordinates
                              (
                                ownPos,
                                null,
                                0.001,
                              );
  //console.log (" real position  : " + Util.printVec (ownTransPos));
}

function toOwn (pos, boxMin)
{
  var myPos = pos.clone ();

  myPos.add (boxMin);

  return myPos;
}

function toGeo (object)
{
  var geo;
  var inverse = new Matrix4 ().getInverse (referenceFrame.matrixWorld);

  if (object instanceof Vector3)
  {
    geo = object.clone ().applyMatrix4 (inverse);
  }
  else if (object instanceof Box3)
  {
    var geoMin = object.min.clone ().applyMatrix4 (inverse);
    var geoMax = object.max.clone ().applyMatrix4 (inverse);
    geo = new Box3 (geoMin, geoMax);
  }

  return geo;
}

////////////////////////////////////////////////////////////////////////////////
// TYPEDEFS
////////////////////////////////////////////////////////////////////////////////

/**
 * Container with the information about the intersection which Three.js returns
 * from its internal raycasting methods.
 *
 * @typedef   {?Object}   RaycastingIntersectionInfo
 * @property  {number}    distance                  distance from the ray origin to the intersection point (to the point)
 * @property  {Vector3}   point                     intersection point in the world coordinates
 * @property  {Object3D}  object                    intersected object?
 *
 * @property  {Vector2}   uv
 * @property  {Face3}     face
 * @property  {number}    faceIndex
 */

////////////////////////////////////////////////////////////////////////////////
// NOTES
////////////////////////////////////////////////////////////////////////////////

// How the picking works

// Example: we have picked point with global id = 18
// 1) Look into Picking._pointToOctreeNodeMapping[18], we get reference to the octree node of picked point (octreeNode)
// 2) How to find the point with global id 18 in the node buffers? Easily using these property stored in octreeNode:
//    .firstPointIndex = this is the first global point index that is stored in the octreeNode /new property which we have thought up/
// 3) We compute "local index" for the point in the octreeNode by: global id - firstPointIndex
// 4) Using the computed local index, we know exactly where the picked point lies in the octreeNode, so we know where to find its data in node buffers.

// Example layout of octreeNode:
// local index  | 0  | 1  | 2  | 3  | ... (these indices are naturally given, they are not physically stored)
// global index | 18 | 19 | 20 | 21 | ... (we make use of the fact that points have consecutive global ids, which is the same style as indexing 0, 1, 2, 3, ... so we can map it)
// .firstPointIndex = 18 (this is physically written in the octreeNode)
//

// Appendix 1: content of index buffer of octreeNode (there are global indices written in the index buffer)
// 18 | 19 | 20 | 21 | ...

////////////////////////////////////////////////////////////////////////////////

export {Picking};
