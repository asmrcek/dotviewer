import {
  Matrix4,
  Scene,
  Object3D,
  Camera,
  PerspectiveCamera,
  OrthographicCamera,
  Vector3,
  Math as _Math,
} from "three";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {MiscUtils} from "../utils/MiscUtils";
import {CameraConfiguration} from "./CameraConfiguration";
import {Picking} from "../picking/Picking";
import {Limitbox} from "../volume/Limitbox";
import {LimitboxConfiguration} from "./LimitboxConfiguration";
import {DebugText} from "../other/DebugText";

// FIXME this import must never be here, it fucks the compilation up!
//import {OctreeGeometryNode} from "../pointcloud/OctreeGeometryNode";

////////////////////////////////////////////////////////////////////////////////

/**
 * Manages camera for viewing the scene using currently active camera controls.
 * (the class itself is not in fact a camera).
 *
 * @mixes {EventDispatcher}
 */
class MasterCamera
{
  /**
   *
   * @param   {Scene}         scenePointCloud
   * @param   {Picking}       picking
   * @param   {Object3D}      referenceFrame
   * @param   {SettingsStore} store
   */
  constructor ({scenePointCloud, picking, referenceFrame, store})
  {
    ///////////////////////////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////////////////////////

    const _this = this;

    /**
     *
     * @type {SettingsStore}
     * @private
     */
    this._store = store;

    /**
     * Reference to the scene with point cloud.
     *
     * @type {Scene}
     * @const
     * @private
     */
    this._scenePointCloud = scenePointCloud;

    // TODO is this reference even needed? don't we just need fov and stuff?
    // /**
    //  * Reference to the scene settings.
    //  *
    //  * @type {PointCloudInfo.PointCloudSceneSettings}
    //  * @const
    //  * @private
    //  */
    // this._pointCloudSceneSettings = pointCloudSceneSettings;

    /**
     * Reference to the coordinate reference frame of the pointcloud.
     *
     * @type {Object3D}
     * @const
     * @private
     */
    this._referenceFrame = referenceFrame;

    /**
     * Reference to the octree with the point cloud. Not available upon
     * creation, must be set later via setter.
     *
     * @type {PointCloud}
     * @private
     */
    this._pointcloud = null;

    /**
     * (will be set by setter injection).
     *
     * @type {ApplicationObjectsManager}
     * @private
     */
    this._applicationObjectsManager = null;

    /**
     *
     * @type {number}
     */
    this.currentFrame = 0;

    // [DEV]
    MasterCamera._instance = this;

    ///////////////////////////////////////////////////////////////////
    // THREE.JS CAMERA INITIALIZATION
    ///////////////////////////////////////////////////////////////////

    /**
     * Configuration of the camera from the last frame (to be more precise,
     * from the last time the .update() was called).
     *
     * @type {CameraConfiguration}
     * @private
     */
    this._cameraConfigurationLast = new CameraConfiguration();

    /**
     * Three.js camera object which is used to view the scene.
     *
     * @type {PerspectiveCamera}
     */
    const cameraThree = new PerspectiveCamera (
      //this._pointCloudSceneSettings.getObservables().generalSettings.fov,

      //this._pointCloudSceneSettings.getObservables().cameraSettings.cameraFovPerspective,
      this._store.getObservableStore().cameraSettings.cameraFovPerspective.getValue(),

      // aspect will be updated automatically, no need to set it here, so we
      // set e.g. to 1
      1,

      // TODO maybe we should alter planes dynamically in big/small point clouds?
      this._store.getObservableStore().cameraSettings.cameraNear.getValue(),
      this._store.getObservableStore().cameraSettings.cameraFar.getValue(),
      //this._pointCloudSceneSettings.getObservables().cameraSettings.cameraNear,
      //this._pointCloudSceneSettings.getObservables().cameraSettings.cameraFar,
    );

    // the default is XYZ, but then our FlyNavigation.js doesn't work as
    // it should, so we stick to this
    cameraThree.rotation.order = "ZYX";

    // [shadowmap][orthocam]
    // {
    //   // TODO orthographic camera needs tuning. It's also slow as hell, dunno why
    //   // also watch out for fov and other properties that we use throughout app,
    //   // won't work on ortho cam (e.g. in point cloud material, and thus in
    //   // shaders... to test ortho, set point size to FIXED and shape to SQUARE to be sure)
    //   const orthoSize = 10;
    //   const width = 1920;
    //   const height = 947;
    //   const cameraThreeOrtho = new OrthographicCamera (
    //     //-orthoSize,orthoSize,orthoSize,-orthoSize,
    //     width / - 2, width / 2, height / 2, height / - 2,
    //     0.1,
    //     100//500
    //   );
    //   this._cameraThreeOrtho = cameraThreeOrtho;
    //   cameraThreeOrtho.rotation.set(-Math.PI/2,0,0);
    //   cameraThreeOrtho.zoom = 90;
    //   cameraThreeOrtho.position.set (3, 3, 3);
    //   cameraThreeOrtho.updateProjectionMatrix();
    //   cameraThreeOrtho.updateMatrixWorld(true);
    //
    //   this.depthMVP = new Matrix4().multiplyMatrices (cameraThreeOrtho.projectionMatrix, cameraThreeOrtho.matrixWorld);
    //
    //   // if you feel that shadow map hasn't been rendered, type in console:
    //   // MasterRenderer._instance._currentRenderer._dev_displayShadowMapTarget()
    // }

    /**
     * When any of these properties are changed, it's necessary to recompute
     * camera projection matrix.
     *
     * @type {Map}
     */
    const projMatrixRecomputationProperties = new Map (
      [
        "near", "far",
        "aspect", "fov", "zoom",
        "left", "right", "top", "bottom"
      ].map (prop => [prop, true])
    );

    this._cameraThree = cameraThree;

    // TODO maybe we can subscribe some of these properties (like fov, position)
    //      directly on the three.js camera, but for now, do it
    //      like we did before - like this.
    //      I suspect that there may be problems with current approach, e.g.
    //      that rotation in store would be out of sync.
    const cameraSettingsSubscriptions =
      {
        cameraFovPerspective:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraFovPerspective,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value, values) =>
            {
              const fovInDegrees = value;

              ///////////////////////////////////
              // SAFETY CHECKS
              ///////////////////////////////////

              let usedFov = fovInDegrees;
              if ((fovInDegrees < MasterCamera.FOV_LIMIT.min) || (fovInDegrees > MasterCamera.FOV_LIMIT.max))
              {
                usedFov = _Math.clamp (fovInDegrees, MasterCamera.FOV_LIMIT.min, MasterCamera.FOV_LIMIT.max);

                console.warn(`Cannot set FOV to ${fovInDegrees}°.
                FOV must be within the range ${MasterCamera.FOV_LIMIT.min}° to ${MasterCamera.FOV_LIMIT.max}°.
                FOV clamped and set to ${usedFov}°.`);
              }

              ///////////////////////////////////
              // SETTING FOV
              ///////////////////////////////////

              this.getCameraThree().fov = usedFov;
            },
          },

        cameraPosition:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraPosition,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value, values) =>
            {
              const newPosition = value;

              this.getCameraThree().position.copy (newPosition)
            },
          },

        cameraRotation:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraRotation,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value, values) =>
            {
              const newRotation = value;

              this.getCameraThree().rotation.setFromVector3 (newRotation);
            },
          },

        cameraNear:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraNear,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value, values) =>
            {
              const newNear = value;

              this.getCameraThree().near = newNear;
            },
          },

        cameraFar:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraFar,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: (value, values) =>
            {
              const newFar = value;

              this.getCameraThree().far = newFar;
            },
          },

        isFlipYZ:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.isFlipYZ,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: this._changeCallbackFlipYZ,
          },
      };

    StoreObservation.subscribeProperties ({}, cameraSettingsSubscriptions);

    // We need to wrap camera into a proxy object that intercepts calls to
    // specific attributes.
    this._cameraThree = new Proxy (this._cameraThree,
      {
        set (target, key, value, receiver)
        {
          // the property being set is among the properties after whose change
          // we should recompute projection matrix
          if (projMatrixRecomputationProperties.has (key))
          {
            // we don't invoke .updateProjectionMatrix() manually because we
            // want to batch calls to properties that affect projection matrix,
            // i.e. it may happen that multiple properties are changed at once,
            // and invoking the method here would cause unnecessary calls to
            // that method
            _this._shouldRecomputeProjectionMatrix = true;
          }

          // perform the default action
          return Reflect.set (...arguments);
        },

        get (target, key, receiver)
        {
          // if .updateProjectionMatrix() is called, we can reset the flag
          if (key === "updateProjectionMatrix")
          {
            _this._shouldRecomputeProjectionMatrix = false;
          }

          // perform the default action
          return Reflect.get (...arguments);
        }
      });

    ///////////////////////////////////////////////////////////////////
    // LINKING WITH POINT CLOUD SETTINGS
    ///////////////////////////////////////////////////////////////////

    // Similar mechanism we do also at other parts of the application where
    // we need access to the settings stored in the point cloud setings, and
    // when we want to be notified of changes made in them.

    // (we need to save this on the instance so we can access
    // it in .setPointcloud() )
    this._changeCallbackFlipYZ = (isFlipYZ) =>
    {
      // the guard is necessary, because at the time of initialization
      // of the object, we don't have reference to the point cloud
      // available yet, so the first assignment of value that will
      // trigger this change callback mustn't call the flip method.
      // We call this again manually in the .setPointcloud() when we
      // get the reference.
      if (this._pointcloud)
      {
        this.flipYZ (isFlipYZ);
      }
    };

    // Note: For now, don't do something like _cameraThree.fov = 45,
    // because if you do that, then the point cloud settings won't get this
    // new value!

    ///////////////////////////////////////////////////////////////////
    // CAMERA STATE
    ///////////////////////////////////////////////////////////////////

    /**
     * What was the last time when a view has changed (i.e. camera pose or
     * projection changed, or external event affecting view has occurred /e.g.
     * list of visible nodes changed/).
     *
     * @type {number}
     */
    this._lastViewChangeTime = Date.now();

    /**
     * Indicates whether the view configuration or projection has changed in
     * the last X ms, where X is some threshold, e.g. 500ms. The X threshold
     * is currently set to VIEW_NOT_CHANGING_THRESHOLD.
     *
     * @type {boolean}
     * @private
     */
    this._viewIsChanging = true;

    /**
     * Indicates whether the view configuration (position, orientation) has
     * changed in the current frame.
     *
     * @type {boolean}
     * @private
     */
    this._viewConfigurationChanged = true;

    /**
     * Indicates whether the view has changed visually in the current frame.
     * View is considered changed if the camera configuration has changed
     * or when some external event that affects view happens, e.g. when
     * list of visible nodes changes.
     *
     * @type {boolean}
     * @private
     */
    this._viewVisuallyChanged = true;

    /**
     * Flag that is used for indicating that some external event that affect
     * view has happened (e.g. list of visible nodes changed).
     *
     * @type {boolean}
     * @private
     */
    this._flagViewVisualChange = true;

    /**
     * Indicates that camera has changed its position or orientation in the
     * current frame (i.e. its world matrix was changed).
     *
     * @type {boolean}
     */
    this._poseChanged = true;

    /**
     * Indicates that camera has changed its projection in the
     * current frame (i.e. its projection matrix was changed).
     *
     * @type {boolean}
     */
    this._projectionChanged = true;

    /**
     * Flag indicating that we should update projection matrix during the next
     * call to .update(). Used for updating projection after a property that
     * affects projection is changed (e.g. after FOV is changed).
     *
     * @type {boolean}
     * @private
     */
    this._shouldRecomputeProjectionMatrix = false;

    // /**
    //  * TODO
    //  *
    //  * @type {LimitboxConfiguration}
    //  * @private
    //  */
    // this._limitboxConfigurationLast = new LimitboxConfiguration();

    /**
     * Holds configurations of box volumes from last frame.
     *
     * @type {WeakMap<BoxVolume, LimitboxConfiguration>}
     * @private
     */
    this._boxVolumesConfigurationsLast = new WeakMap();

    /**
     * Holds count of existing box volumes from last frame.
     *
     * @type {number}
     * @private
     */
    this._boxVolumesCountLast = 0;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {boolean}
   */
  isViewChanged()
  {
    return this._viewVisuallyChanged;
  }

  /**
   * @returns {boolean}
   */
  isViewChanging()
  {
    return this._viewIsChanging;
  }

  /**
   * Retrieves the current underlying Three.js camera.
   *
   * @returns {Camera}
   */
  getCameraThree ()
  {
    return this._cameraThree;
  }

  /**
   * @returns {number}
   */
  getLastViewChangeTime()
  {
    return this._lastViewChangeTime;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // INITIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Setter injection.
   *
   * @param {ApplicationObjectsManager} applicationObjectsManager
   */
  setReferenceToApplicationObjectsManager (applicationObjectsManager)
  {
    this._applicationObjectsManager = applicationObjectsManager;
  }

  /**
   * Setter injection. Should be called when we have an instance of point cloud
   * available.
   *
   * @param {PointCloud} pointCloud
   */
  setPointcloud (pointCloud)
  {
    if (this._pointcloud)
    {
      throw new Error("The setter injection was already performed once.");
    }

    this._pointcloud = pointCloud;

    // the change callback couldn't have been executed since refernce to the
    // point cloud wasn't available, so we execute it now manually
    //this._changeCallbackFlipYZ (this._pointCloudSceneSettings.getObservables().cameraSettings.isFlipYZ);
    this._changeCallbackFlipYZ (this._store.getObservableStore().cameraSettings.isFlipYZ.getValue());
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING CAMERA
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called each frame. Updates limitbox and camera state (potentially
   * recomputes projection), determines whether view has changed.
   */
  update ()
  {
    ///////////////////////////////////////////////
    // RESET
    ///////////////////////////////////////////////

    this._poseChanged = false;
    this._projectionChanged = false;

    ///////////////////////////////////////////////
    // POSE
    ///////////////////////////////////////////////

    // compare current camera pose and the last one to find out whether the
    // pose has changed
    this._poseChanged = !this._cameraConfigurationLast.isMatrixWorldAndProjectionSame(this);

    if (this._poseChanged)
    {
      this._cameraConfigurationLast.updateMatrixWorld (this.getCameraThree());
    }

    ///////////////////////////////////////////////
    // PROJECTION
    ///////////////////////////////////////////////

    if (this._shouldRecomputeProjectionMatrix)
    {
      this.getCameraThree().updateProjectionMatrix();

      this._projectionChanged = true;

      // note: the ._shouldRecomputeProjectionMatrixflag is set to false
      // in the Proxy for the camera
    }
    else
    {
      // the projection may have changed even when _shouldRecomputeProjectionMatrix
      // is false, so we check for that by comparing current camera projection
      // with the last one
      this._projectionChanged = !this._cameraConfigurationLast.isProjectionMatrixSame(this);
    }

    if (this._projectionChanged)
    {
      this._cameraConfigurationLast.updateProjectionMatrix(this);
    }

    ///////////////////////////////////////////////
    // BOX VOLUMES STATE
    ///////////////////////////////////////////////

    // Note: Because we have limitbox and ALSO plain box volumes in the same
    // scene as point cloud, we have to check not just limitbox for change, but
    // also plain volumes. If we put limitbox and boxes to drawn over scene
    // and modify renderer so it will draw correctly (i.e. taking depth of the
    // point cloud scene into the account), we won't have to check
    // that plain box volumes changed - checking only limitbox will suffice, since
    // only limitbox can affect point cloud scene.

    const someBoxVolumeStateChanged = this._checkBoxVolumesForViewChange();

    ///////////////////////////////////////////////
    // CAMERA STATE
    ///////////////////////////////////////////////

    this._viewConfigurationChanged = this._projectionChanged || this._poseChanged;

    this._viewVisuallyChanged = this._viewConfigurationChanged || this._flagViewVisualChange || someBoxVolumeStateChanged;

    const now = Date.now();

    if (this._viewVisuallyChanged)
    {
      this._lastViewChangeTime = now;
    }

    this._viewIsChanging = (now - this._lastViewChangeTime < MasterCamera.VIEW_NOT_CHANGING_THRESHOLD);

    ///////////////////////////////////////////////
    // RESET
    ///////////////////////////////////////////////

    this._flagViewVisualChange = false;
  }

  _checkBoxVolumesForViewChange()
  {
    console.assert (Boolean(this._applicationObjectsManager), "Reference to application objects manager hasn't been set!");

    const boxVolumes = [
      // put limitboxes to the beginning, since it's more probable that they
      // changed
      ...this._applicationObjectsManager.limitboxManager.getInstances(),
      ...this._applicationObjectsManager.boxVolumePlainManager.getInstances(),
    ];

    let someBoxStateChanged = false;

    // if count differs, some box volume was most likely deleted - we don't
    // bother with finding out which one it was and if it was visible or whatnot
    // and actually affecting the view, we treat as some box state
    // changed so the view gets flagged as changed
    if (this._boxVolumesCountLast !== boxVolumes.length)
    {
      someBoxStateChanged = true;

      this._boxVolumesCountLast = boxVolumes.length;
    }

    // TODO if number of volumes changed, update view as well

    boxVolumes.forEach (box =>
    {
      let boxPoseChanged = false;
      let boxActiveStateChanged = false;
      let boxVisibilityChanged = false;

      let boxConfigurationLast = this._boxVolumesConfigurationsLast.get (box);

      if (!boxConfigurationLast)
      {
        boxConfigurationLast = new LimitboxConfiguration();

        this._boxVolumesConfigurationsLast.set (box, boxConfigurationLast);
      }

      if (!boxConfigurationLast.isMatrixWorldSame(box))
      {
        boxConfigurationLast.updateMatrixWorld(box);

        boxPoseChanged = true;
      }

      if (!boxConfigurationLast.isActiveStateSame(box))
      {
        boxConfigurationLast.updateActiveState(box);

        boxActiveStateChanged = true;
      }

      if (!boxConfigurationLast.isVisibleStateSame(box))
      {
        boxConfigurationLast.updateVisibleState(box);

        boxVisibilityChanged = true;
      }

      const boxStateChanged = boxPoseChanged || boxActiveStateChanged || boxVisibilityChanged;

      someBoxStateChanged = someBoxStateChanged || boxStateChanged;
    });

    return someBoxStateChanged;
  }

  //////////////////////////////////////////////////////////////////////////////
  // VIEW CHANGE FLAGGING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Records that an external event that influence view has occurred. Called
   * e.g. when list of visible nodes change.
   */
  flagVisualViewChange()
  {
    this._flagViewVisualChange = true;
  }

  flagPotentialVisualViewChangeFromApplicationObject (mesh)
  {
    if (MiscUtils.findSceneThatOwnsTheObject(mesh) === app.scenePointCloud)
    {
      console.log("flagPotentialVisualViewChangeFromApplicationObject", mesh);
      this.flagVisualViewChange();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // FLIPPING Y/Z
  //////////////////////////////////////////////////////////////////////////////

  flipYZ (isFlipYZ)
  {
    // TODO add to some settings, do not just store on settings object instance!!!
    //this.isFlipYZ = !this.isFlipYZ;

    //this._pointCloudSceneSettings.getObservables().cameraSettings.isFlipYZ = !this._pointCloudSceneSettings.getObservables().cameraSettings.isFlipYZ;

    // TODO watch out, fucks up limitbox
    //const referenceFrame = appMain.scenePointCloud;

    if (isFlipYZ)
    {
      // important: due to the fact how three.js is implemented, we cannot
      // just .copy() a new matrix to the reference frame and call .updateMatrix(),
      // because then position, rotation and scale wouldn't be extracted
      // from the matrix and wouldn't be saved in the frame, which would make
      // things not to work; we'll have to do it in a roundabout way

      // first, assign an identity matrix (using .copy() is ok here)
      this._referenceFrame.matrix.copy (new Matrix4 ());

      // now the important part:
      // we call .applyMatrix() which multiplies the current matrix with the
      // provided one AND extracts position, rotation and scale
      // (and since the current matrix is identity matrix, the multiplication
      // actually does nothing and these 2 commands are
      this._referenceFrame.applyMatrix (new Matrix4 ().set (
        1, 0, 0, 0,
        0, 0, 1, 0,
        0, -1, 0, 0,
        0, 0, 0, 1,
      ));
    }
    else
    {
      this._referenceFrame.matrix.copy (new Matrix4 ());
      this._referenceFrame.applyMatrix (new Matrix4 ().set (
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ));
    }

    this.updatePointcloudReferenceFrame();
  }

  updatePointcloudReferenceFrame ()
  {
    ////////////////////////////////////////
    // SAFETY CHECK
    ////////////////////////////////////////

    // did we forget to do a setter injection?
    if (!this._pointcloud)
    {
      throw new Error("You forgot to perform setter injection in master camera for point cloud object.");
    }

    ////////////////////////////////////////
    //
    ////////////////////////////////////////

    // TODO watch out, fucks up limitbox
    //const referenceFrame = appMain.scenePointCloud;

    // yes, it's necessary even at the start because we are
    // computing with the pointcloud's bounding sphere below, and we must be
    // sure it's up-to-date
    this._referenceFrame.updateMatrixWorld (true);

    console.log("%c FRAME update", "color: red");
    console.log("box: ", this._pointcloud.boundingBox.min.toArray(), this._pointcloud.boundingBox.max.toArray());
    console.log("sphere: ", this._pointcloud.boundingSphere.center.toArray(), this._pointcloud.boundingSphere.center.radius);

    // we don't actually need the sphere, we just need to transform the center of the bounding volume (box)
    const boundingCenter = this._pointcloud.boundingBox.getCenter(new Vector3()).applyMatrix4 (this._pointcloud.matrixWorld);
    //const pointCloudBoundingSphereTransformed = pointcloud.boundingSphere.clone ().applyMatrix4 (pointcloud.matrixWorld);

    // move the origin of reference coordinate system to the
    // center of the point cloud's transformed bounding sphere
    // (no idea why we assign -center to the position and why not just center)
    //referenceFrame.position.copy (pointCloudBoundingSphereTransformed.center).multiplyScalar (-1);
    this._referenceFrame.position.copy (boundingCenter).multiplyScalar (-1);

    // since we are computing with the point cloud's world position below,
    // we have to update the reference world matrix again
    this._referenceFrame.updateMatrixWorld (true);

    // move the origin of reference coordinate system once again
    // (??? we can say the origin is still the same, but it's shifted "below"
    // the bounding sphere)
    // again, no idea why we're doing this, but this is necessary so the
    // world origin is at [0,0,0]
    this._referenceFrame.position.y -= this._pointcloud.getWorldPosition (new Vector3()).y;
    this._referenceFrame.updateMatrixWorld (true);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV]
   *
   * @type {MasterCamera}
   * @private
   */
  static _instance = null;

  /**
   * "Physical" limits for field of view. Beware - limit for setting FOV from
   * user interface may be (and probably is) different!
   *
   * @type {{min: number, max: number}}
   * @const
   */
  static FOV_LIMIT =
    {
      min: 1,
      max: 180,
    };

  /**
   * The number threshold in ms after which we consider view to be not changing
   * if there were no changes to camera pose or projection in
   * the last (limit) ms.
   *
   * @type {number}
   */
  static VIEW_NOT_CHANGING_THRESHOLD = 400;
}

////////////////////////////////////////////////////////////////////////////////
// NOTES
////////////////////////////////////////////////////////////////////////////////

// side note: if you ever need set camera rotation from vector,
// always use .setFromVector3, otherwise it's fucked up cause Three.js
// doesn't know order of rotation

////////////////////////////////////////////////////////////////////////////////

export {MasterCamera};
