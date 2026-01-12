import * as THREE from "three";
import {Enums} from "../enums/Enums.js";
import {OrbitNavigation} from "./OrbitNavigation.js";
import {FlyNavigation} from "./FlyNavigation.js";
import {DragNavigation} from "./DragNavigation.js";
import {OctreeRenderingNode} from "../pointcloud/OctreeRenderingNode.js";
import {PointCloud} from "../pointcloud/PointCloud.js";
import {StoreObservation} from "../store/StoreObservation";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {Sphere} from "three";

////////////////////////////////////////////////////////////////////////////////

// TODO think about this, we want to use three.js curves to be able to move camera along them
class CameraMove
{
  constructor (curve, speed = 1.2, repetitions = 1, curveLength)
  {
    this.curve = curve;

    this.speed = speed;

    this.repetitions = repetitions;

    //this.currentParameterValue = 0;

    this.cntCurveStops = curveLength / speed;

    this.spacedPoints = curve.getSpacedPoints (this.cntCurveStops);

    this.curSpacedPoint = 0;
  }

  move (cameraPosition)
  {
    // interpolate between current and next spaced point
  }
}

/**
 * Class that manages scene navigation and switching between different types
 * of it (orbiting, flying, ...). Also contains methods for fitting a node
 * into the view, setting side views etc.
 */
class MasterNavigation
{
  /**
   * @param {MasterCamera}          masterCamera          instance of master camera
   * @param {ApplicationWindow}     applicationWindow     instance of the application window
   * @param {Control}               appControl            instance of application control instance
   * @param {Picking}               picking               instance of picking module
   * @param {PointCloud}            pointCloud            instance of the point cloud
   * @param {SettingsStore}         store
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer
   */
  constructor (
    {
      masterCamera, applicationWindow, appControl, picking, pointCloud, store,
      uiInterfaceForViewer,
    })
  {
    /////////////////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {PointCloud}
     * @private
     */
    this._pointcloud = pointCloud;

    /**
     * @type {UiInterfaceForViewer}
     * @private
     */
    this._uiInterfaceForViewer = uiInterfaceForViewer;

    MasterNavigation._instance = this;

    /////////////////////////////////////////////////////////////
    // CAMERA TARGET
    /////////////////////////////////////////////////////////////

    /**
     * Location of the focus, i.e. where the control orbits around and where
     * it pans and dollies with respect to.
     *
     * The .target property has setter that forbids to assign anything to
     * prevent accidental re-assignment.
     *
     * (underlying storage for .target)
     *
     * @type {Vector3}
     * @subscriber
     */
    this._target = null;

    StoreObservation.subscribeProperties (this,
      {
        _target:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraTarget,
            observedView: ValueVariantTypes.NORMAL,
          },
      }
    );

    /**
     * (Squared!) distance between the current camera position and camera's
     * target position. Recomputed each frame.
     *
     * @type {number}
     * @private
     */
    this._cameraToTargetDistanceSquared = 0;

    /**
     * When (Squared!) distance between current camera position and camera's
     * target position is smaller than this threshold, a warning will appear.
     * (because it will be hard to zoom further to the target)
     *
     * @type {number}
     * @private
     */
    this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD = 0.25;

    this._cameraSettings = StoreObservation.subscribeProperties ({},
      {
        cameraWarnAboutTargetNear:
          {
            observedPropertyDefinition: store.getObservableStore ().cameraSettings.cameraWarnAboutTargetNear,
            observedView: ValueVariantTypes.NORMAL,
          },
      });

    /////////////////////////////////////////////////////////////////
    // NAVIGATION TYPES INIT
    /////////////////////////////////////////////////////////////////

    /**
     * Currently active navigation type.
     *
     * @type {OrbitNavigation|FlyNavigation|DragNavigation}
     * @subscriber
     */
    this.curNavigation = null; // will be set a while later

    // Notice we pass target to navigation constructors. This way, all
    // navigations will share the same target, which is what we want.
    // We could have made each navigation to subscribe to the target from store
    // like we do here, but I think this is cleaner?

    this._orbitNavigation = new OrbitNavigation (
      {
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        appControl: appControl,
        target: this.target,
        store: store,
      });

    this._flyNavigation = new FlyNavigation (
      {
        masterCamera: masterCamera,
        applicationWindow: applicationWindow,
        appControl: appControl,
        target: this.target,
        store: store,
      });

    this._dragNavigation = new DragNavigation ({
      masterCamera: masterCamera,
      applicationWindow: applicationWindow,
      appControl: appControl,
      target: this.target,
      picking: picking,
      store: store,
    });

    StoreObservation.subscribeProperties (this,
      {
        navigationType:
          {
            observedPropertyDefinition: store.getObservableStore ().navigationSettings.navigationType,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: function navigationTypeChangeCallback (value, values)
            {
              const newNavigationType = value;

              this.switchToNavigation (newNavigationType);
            },
          },
      }
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  get target()
  {
    return this._target;
  }

  set target (value)
  {
    throw new Error("Cannot set target - you shouldn't assign a new object. Use .copy or .set methods of THREE vector instead.");
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING CAMERA
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Called each frame.
   */
  update ()
  {
    ///////////////////////////////////////
    // TARGET PROXIMITY WARNING
    ///////////////////////////////////////

    // Check if we're too near the camera target and if we are,
    // display a warning.

    const oldDistanceSquared = this._cameraToTargetDistanceSquared;

    this._cameraToTargetDistanceSquared = this._masterCamera.getCameraThree().position
                                              .distanceToSquared (this._target);

    // TODO this will probably make problems in case when we will have warning off and
    //      then we turn it on while we're in the target proximity
    if (this._cameraSettings.cameraWarnAboutTargetNear)
    {
      // I'm doing it like this because I'm not sure whether updating state
      // of React main UI component (where notification resides) each frame
      // won't slow down the app heavily.

      if (this._cameraToTargetDistanceSquared <= this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD)
      {
        // display target proximity warning if it isn't displayed yet
        if (oldDistanceSquared > this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD)
        {
          this._uiInterfaceForViewer.setTargetProximityWarningNotificationVisibility (true);
        }
      }
      else
      {
        // hide proximity warning if it isn't hidden yet
        if (oldDistanceSquared <= this._CAMERA_NEAR_TARGET_DISTANCE_SQUARED_WARN_THRESHOLD)
        {
          this._uiInterfaceForViewer.setTargetProximityWarningNotificationVisibility (false);
        }
      }
    }
  }

  /**
   * Switches type of the current navigation.
   *
   * @param {OrbitNavigation|FlyNavigation|DragNavigation|EnumValue} navigationType   navigation type enum or directly the navigation instance that will became active
   */
  switchToNavigation (navigationType)
  {
    // instance of the navigation class given
    if (
      (navigationType.constructor === OrbitNavigation) ||
      (navigationType.constructor === FlyNavigation)   ||
      (navigationType.constructor === DragNavigation)
    )
    {
      this.curNavigation = navigationType;
    }
    // no instance given, maybe enum type of navigation was given?
    else
    {
      switch (navigationType)
      {
        case Enums.NavigationSettings.navigationType.ORBIT_NAVIGATION:
        {
          this.curNavigation = this._orbitNavigation;
        }
          break;

        case Enums.NavigationSettings.navigationType.FLY_NAVIGATION:
        {
          this.curNavigation = this._flyNavigation;
        }
          break;

        case Enums.NavigationSettings.navigationType.DRAG_NAVIGATION:
        {
          this.curNavigation = this._dragNavigation;
        }
          break;

        default:
        {
          throw new Error("Unrecognized navigation type.");
        }
          break;
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // SIDE VIEW SWITCHING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Switches current application camera to one of the side view
   * (e.g. top, left, ...).
   *
   * @param {CameraSideView}  sideViewType    enum object describing desired side view
   */
  setSideView (sideViewType, threeCamera = this._masterCamera.getCameraThree())
  {
    this._fitNodeToScreenAlongVector
        ({
          threeCamera,
          node: this._pointcloud,
          displacementVector: sideViewType.displacementVector,
        });
  }

  //////////////////////////////////////////////////////////////////////////////
  // FITTING NODES TO VIEW
  //////////////////////////////////////////////////////////////////////////////

  // TODO use three.js curves, we can then use not just lines, but also other curves
  moveCameraToPoint (point)
  {
    // const camToPointVector = point.sub(this._masterCamera.getCameraThree().position);
    // const camToPointDistance = camToPointVector.length();
    //
    // const camToPointDirection = camToPointVector.clone().normalize();
  }

  /**
   * Focuses on the given node (usually the whole point cloud), i.e. it makes
   * the node to appear fully in the window. Useful e.g. if you drift away from
   * the point cloud and you want to return to some sensible view.
   *
   * It's possible to define under which angle the camera should look at the
   * node.
   *
   * @param {PointCloud|OctreeRenderingNode|Points}         [node]                usually the whole point cloud, but can be any node
   * @param {number}                                        [displacementFactor]  how much away will be camera positioned (offseted) from the node; larger = camera is further away, smaller = camera is closer; used to fine-tune the displacement, you don't need to provide any value
   * @param {number}                                        [angleInDegrees]      the angle under which the camera will look at the node after the fitting operation is finished
   */
  fitNodeToScreen ({node = this._pointcloud, displacementFactor, angleInDegrees = MasterNavigation._FIT_NODE_TO_SCREEN_ANGLE_DEFAULT} = {})
  {
    //////////////////////////////////////
    // CONSTRUCTING DISPLACEMENT VECTOR
    //////////////////////////////////////

    // Before we use the internal fitting function, we need to construct
    // the displacement vector for it that will make the camera look at the
    // node under the specified angle

    const angleInRadians = THREE.Math.degToRad (angleInDegrees);

    // use the standard camera look direction
    // (in right-hand coord system)
    let displacementVector = new THREE.Vector3 (0, 0, -1);

    // make rotation around Y and Z by 45 degrees
    // (note: the order of multiplication doesn't matter, since those are
    // pure rotational matrices and we apply only 2 /if we apply 3, order would matter. i think/)
    displacementVector.applyMatrix4 (new THREE.Matrix4 ().makeRotationY (angleInRadians));
    displacementVector.applyMatrix4 (new THREE.Matrix4 ().makeRotationZ (angleInRadians));

    //////////////////////////////////////
    // FITTING NODE TO THE SCREEN
    //////////////////////////////////////

    this._fitNodeToScreenAlongVector
        ({
          node: node,
          displacementVector: displacementVector,
          displacementFactor: displacementFactor,
        });
  }

  /**
   * Focuses on the given node (usually the whole point cloud).
   *
   * This method changes both position and rotation of the camera.
   *
   * The new position of the camera is determined by the so-called displacement
   * vector, which can be provided as an argument. If it's not provided,
   * camera's current rotation vector is used. The position is obtained by
   * setting the center of the coordinate space to the center of the node's
   * bounding sphere, and then putting the displacement (direction) vector to
   * that center. In other words, the displacement vector starts at the
   * bounding sphere center. The camera is (dis)placed along this vector.
   * Now, the amount of displacement, i.e. how near/far the camera will be from
   * the node, is computed automatically depending on the radius of the node
   * and camera's fov BUT it can be further fine-tuned by
   * the displacementFactor argument.
   *
   * The new rotation is determined automatically - we make the bounding sphere
   * center the new camera target, and we make the camera to look at it.
   *
   * Used internally by .fitNodeToScreen()
   *
   * @param {PointCloud|OctreeRenderingNode|Points}  node                     usually the whole point cloud, but can be any node
   * @param {Vector3}                                     [displacementVector]      direction vector that will be used as the displacement, should be normalized (but not necessary); if not given, the vector represented by the camera's current rotation will be used
   * @param {number}                                      [displacementFactor=1]    how much away will be camera positioned (offseted) from the node; larger = camera is further away, smaller = camera is closer; used to fine-tune the displacement, you don't need to provide any value
   * @private
   */
  _fitNodeToScreenAlongVector ({threeCamera = this._masterCamera.getCameraThree(), node, displacementVector, displacementFactor = 1})
  {
    //console.log("%c cam pos: ", "color: red", MasterCamera._instance.getCameraThree().position.toArray().toString());

    ////////////////////////////////////////////
    // SAFETY CHECKS 1
    ////////////////////////////////////////////

    if (!node)
    {
      throw new Error("No node given.");
    }

    // verify that the correct type of node object was given
    switch (node.constructor)
    {
      case OctreeRenderingNode:
      {
        // ok, but we need the underlying scene node (THREE.Points)
        node = node.sceneNode;
      }
      break;

      case PointCloud:
      {
        // ok, do nothing
      }
      break;

      default:
      {
        throw new Error("Please pass instance of OctreeRenderingNode or PointCloud.");
      }
      break;
    }

    ////////////////////////////////////////////
    // SAFETY CHECKS 2
    ////////////////////////////////////////////

    if (!node)
    {
      throw new Error("No node given.");
    }

    if (!node.geometry && !node.boundingSphere)
    {
      return;
    }

    // no bounding sphere available - compute it
    if (node.geometry && !node.geometry.boundingSphere)
    {
      node.geometry.computeBoundingSphere ();
    }

    node.updateMatrixWorld ();

    ////////////////////////////////////////////
    // GET BOUNDING SPHERE OF GIVEN NODE
    ////////////////////////////////////////////

    // get bounding sphere of node in the world
    const boundingSphere = node.boundingSphere ||
      (node.geometry && node.geometry.boundingSphere) ||
      node.boundingBox.getBoundingSphere (new Sphere());

    const boundingSphereWorld = boundingSphere.clone ().applyMatrix4 (node.matrixWorld);
    const sphereWorldRadius = boundingSphereWorld.radius;

    ////////////////////////////////////////////
    // COMPUTE DISTANCE DISPLACEMENT FACTOR
    ////////////////////////////////////////////

    //const threeCamera = this._masterCamera.getCameraThree();

    // We will displace position of the camera by this factor.
    // Working with bounding sphere makes sure that it will work
    // for all point clouds. If we had set some fixed value instead, e.g. 5,
    // it wouldn't be good - it would for smaller point clouds, but for not
    // for bigger ones.

    let fovRad;
    if (threeCamera.isPerspectiveCamera)
    {
      fovRad = THREE.Math.degToRad (threeCamera.fov);
    }
    else
    {
      fovRad = THREE.Math.degToRad (90);
    }

    //console.log("%c FOV RAD: ", "color: yellow", fovRad);

    // if height of window is bigger than width (rare, but could happen)
    if (threeCamera.aspect < 1)
    {
      fovRad = fovRad * threeCamera.aspect;
    }

    const distanceFactor = Math.abs (sphereWorldRadius / Math.sin (fovRad / 2)) * displacementFactor;

    ////////////////////////////////////////////
    // SETTING NEW POSITION
    ////////////////////////////////////////////

    let usedDisplacementVector;

    // use the given displacement vector if given,
    if (displacementVector)
    {
      usedDisplacementVector = displacementVector.clone();
    }
    // if not, or use the current camera's rotation vector as displacement
    else
    {
      // (0,0,-1) is the camera's default direction in standard right-coordinate system
      usedDisplacementVector = new THREE.Vector3 (0, 0, -1)
                               .applyQuaternion (threeCamera.quaternion);
    }

    // account for size of the point cloud
    const offset = usedDisplacementVector.multiplyScalar (-distanceFactor);

    // set new camera position (that's the "focus" operation)
    threeCamera.position.copy (boundingSphereWorld.center.clone ().add (offset));

    ////////////////////////////////////////////
    // SETTING NEW ROTATION
    ////////////////////////////////////////////

    this.target.copy (boundingSphereWorld.center);

    threeCamera.lookAt (this.target);

    //console.log("%c cam pos: ", "color: red", MasterCamera._instance.getCameraThree().position.toArray().toString());
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Instance of MasterNavigation.
 *
 * @type {MasterNavigation}
 * @private
 */
MasterNavigation._instance = null;

/**
 * The default value of the angle (in degrees) under which the camera will
 * look at the node after the fit to screen operation.
 *
 * @type {number}
 * @private
 */
MasterNavigation._FIT_NODE_TO_SCREEN_ANGLE_DEFAULT = 45;

///////////////////////////////////////////////////////////////////
// SIDE VIEWS
///////////////////////////////////////////////////////////////////

// for console testing:
// appMain.appControl.masterNavigation.setSideView(MasterNavigation.CameraSideViews.LEFT_VIEW)

/**
 * Definition of camera's side views, i.e. which displacement vectors
 * should be used as arguments to the ._fitNodeToScreenAlongVector() method
 * that is used to produce side views.
 *
 * @typedef   {Object}                                CameraSideView
 * @property  {Vector3}                               displacementVector    vector around which will used for the camera displacement to obtain the desired view
 */

/**
 * @enum {CameraSideView}
 */
MasterNavigation.CameraSideViews =
  {
    TOP_VIEW:
      {
        displacementVector: new THREE.Vector3 (0, -1, 0),
      },

    BOTTOM_VIEW:
      {
        displacementVector: new THREE.Vector3 (0, 1, 0),
      },

    FRONT_VIEW:
      {
        displacementVector: new THREE.Vector3 (0, 0, -1),
      },

    BACK_VIEW:
      {
        displacementVector: new THREE.Vector3 (0, 0, 1),
      },

    RIGHT_VIEW:
      {
        displacementVector: new THREE.Vector3 (-1, 0, 0),
      },

    LEFT_VIEW:
      {
        displacementVector: new THREE.Vector3 (1, 0, 0),
      },
  };

export {MasterNavigation};
