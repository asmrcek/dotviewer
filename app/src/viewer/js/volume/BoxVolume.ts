import {
  Box3, BufferAttribute, BufferGeometry, Color,
  EdgesGeometry,
  Intersection,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh, MeshBasicMaterial,
  Object3D,
  Raycaster, SphereBufferGeometry,
  Vector3
} from "three";
import {EventsForBoxVolume} from "./EventsForBoxVolume";
import {BoxVolumeManipulation} from "./BoxVolumeManipulation";
import {GlyphManagerMixin} from "../glyphs/GlyphManagerMixin";
import {
  BLUE_UNIT_BOX_MESH,
  UNIT_BOX_GEOMETRY,
} from "../other/VisualizationAppearance";
import {TextGlyph} from "../glyphs/TextGlyph";
import {Glyph} from "../glyphs/Glyph";
import {BoxGeometricStats} from "../other/BoxGeometricStats";
import {ObjectDeletionInterface} from "../other/ObjectDeletionInterface";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {EventfulMixin} from "../control/EventfulMixin";
import {configureForSelectiveRenderingInMainAndDrawnOverScene} from "../renderer/SelectiveObjectRendering";
import {Store} from "redux";
import {ObjectManager} from "../other/objects_management/ObjectManager";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {Picking} from "../picking/Picking";
import {MasterCamera} from "../view/MasterCamera";
import {Controller} from "../control/Controller";
import {CameraTarget} from "../other/CameraTarget";
import {TransformControls} from "./TransformControls";
import {
  Positionable,
  SceneGraphNode, Uuid
} from "../../../types/types";
import {generateObjectUuid} from "../utils/MathUtils";
import {ManipulationHandle} from "./ManipulationHandle";
import {BoxVolumeOpts} from "./types";
import {BoxManipulationHandles} from "./boxVolumeUtils";
import {
  Serializable
} from "../../../store/state/types/serializedObjectsTypes";
import {concreteSerializableObjectSelector} from "../../../store/selectors/types";
import {currentCameraNavigationCameraActiveTypeSelector} from "../../../store/selectors/cameraSelectors";
import {SBoxVolume} from "../../../store/state/types/volumes/boxVolumeTypes";
import {synchronizeThreeSceneGraphNodes} from "../utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Minimal allowed value of box's scale for transformations (move/resize).
 * Being it > 0 prevents flipping (mirroring) the box geometry due to
 * a negative scale. I don't recommend setting it < 0.01, because then also
 * problems with handles z positions occurs (kind of like z-fighting).
 */
export const MIN_ALLOWED_BOX_SCALE = 0.01;

/**
 * Color of box wireframe mesh.
 *
 * @see BoxVolume#_wireframeBox
 */
const BOX_WIREFRAME_COLOR = new Color (0xffffff);

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents a box which can be manipulated with. Used for (box) volume
 * measurements and for limitbox functionality. 3 definition of manipulation are
 * supported: resizing and moving (handled by ManipulationHandle and
 * BoxVolumeManipulation), and also rotation (handled by three.js TransformControls).
 *
 * @mixes {EventsForBoxVolume}
 * @mixes {ObjectDeletionInterface}
 */
abstract class BoxVolume extends GlyphManagerMixin(EventfulMixin()) implements Serializable<SBoxVolume>, Positionable
{
  ///////////////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////////////

  protected readonly _cameraTarget: CameraTarget;
  protected readonly _appControl: Controller;
  protected readonly _masterCamera: MasterCamera;
  protected readonly _masterRenderer: MasterRenderer;
  protected readonly _picking: Picking;
  protected readonly _uiInterfaceForViewer: UiInterfaceForViewer;
  protected readonly _applicationWindow: ApplicationWindow;
  protected readonly _objectManager: ObjectManager<BoxVolume>;
  protected readonly _store: Store;
  protected readonly _storeWatcher: StoreWatcher;

  ///////////////////////////////////////////////
  // GENERAL
  ///////////////////////////////////////////////

  _serializedObjectSelector;

  /**
   * [DEV] Internal id.
   */
  id = BoxVolume._cntId++;

  // TODO delete? we have it in serialized object
  uuid: Uuid;

  /////////////////////////////////////////////////////
  // VOLUME SCENE NODE AND GEOMETRY DEFINITION
  /////////////////////////////////////////////////////

  position: Vector3;

  /**
   * Transformation of this scene graph node represents the box volume.
   * For example, if scale is (2,4,9) then it means that the box has
   * width 2m, height 4m and depth 9m (or something like that).
   */
  protected readonly _box = new Object3D ();

  /**
   * The node whose position, orientation etc. is synchronized with ._box, and
   * it typically is in the main scene (as opposed to ._box, which is typically
   * in the drawn over scene). We need to do this to be able to draw wireframe
   * and box faces in main scene, and handles in drawn over scene.
   */
  protected readonly _boxSynced = new Object3D ();

  /**
   * Box (not necessarily a cube!) which represents inside of the volume.
   * This box is used for computations, e.g. during raycasting.
   *
   * IMPORTANT: It can be used for visualization, but only for visualization
   * of the inside - the edges are visualized by other
   * variable (._wireframeBox)!
   */
  protected readonly _boxMesh: Mesh;

  /**
   * Inverse transformation matrix of box volume - used in shaders to clip
   * points.
   */
  protected readonly _boxInverseMatrix = new Matrix4 ();

  /**
   * Bounding box of the box representing the volume. In a theory we could
   * use the box object itself (since both are quite same), but from
   * the programming perspective, it is more convenient to use its
   * bounding box.
   *
   * Explanation - note the difference between the bounding box and the
   * box itself:
   *
   * a) box representing the volume (box)
   * - Mesh object
   * - contains something like 8 vertices,
   *   stored in some geometry WebGL buffer
   *
   * b) bounding box of the box representing the volume (boundingBox)
   * - Box3 object
   * - contains something like 2 vertices (opposite corners) of the box,
   *   which is enough to fully describe box geometry
   * - working with the box geometry is more natural using bounding box
   */
  protected readonly _boundingBox: Box3;

  /**
   * Math box object whose min and max properties contain coordinates of
   * the box volume transformed into the world (i.e. point cloud) coordinates.
   */
  protected readonly _boundingBoxInWorld = new Box3 ();

  /////////////////////////////////////////////////////
  // VISUAL DISPLAY OF THE GEOMETRY
  /////////////////////////////////////////////////////

  /**
   * Visual wireframe representation of the box volume.
   */
  protected readonly _wireframeBox: LineSegments;

  ////////////////////////////////////////////////////////
  // GLYPHS
  ///////////////////////////////////////////////////////

  /**
   * Scene graph node that contains all handles meshes (resize/move
   * manipulation).
   *
   * MUST be added as a child of the object that visualizes the box, otherwise
   * the handles would be positioned wrongly.
   */
  protected readonly _handlesSceneNode = new Object3D();

  /**
   * Scene node where guide lines for manipulation handles will be placed.
   */
  protected readonly _guideLinesSceneNode = new Object3D();

  ////////////////////////////////////////////////////////
  // MISC
  ////////////////////////////////////////////////////////

  /**
   * Handles for resizing/moving the box.
   */
  protected readonly _manipulationHandles: ManipulationHandle[] = [];

  /**
   * If TRUE, the volume size was changed in current frame.
   */
  protected _wasJustTransformed = true;

  /**
   * Size of box volume's sides, surface, actual volume, ...
   */
  protected readonly _geometricStats: BoxGeometricStats;

  ////////////////////////////////////////////////////////
  // ROTATION CONTROLS
  ////////////////////////////////////////////////////////

  /**
   * Control widget for rotation of the box.
   */
  protected readonly _rotationTransformControls: TransformControls;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor ({
                           scene,
                           sceneMain,
                           appControl,
                           masterCamera,
                           masterRenderer,
                           picking,
                           uiInterfaceForViewer,
                           applicationWindow,
                           objectManager,
                           visible = true,
                           displayCaption = true,
                           handleGlyphOptions,
                           boxMesh = BLUE_UNIT_BOX_MESH.clone (),
                           store,
                           cameraTarget,

                           serializedObjectForInitialization,
                           serializedObjectSelector,
  }: BoxVolumeOpts)
  {
    super();

    ///////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////

    this._cameraTarget = cameraTarget;
    this._appControl = appControl;
    this._masterCamera = masterCamera;
    this._masterRenderer = masterRenderer;
    this._picking = picking;
    this._uiInterfaceForViewer = uiInterfaceForViewer;
    this._applicationWindow = applicationWindow;
    this._objectManager = objectManager;
    this._store = store;
    this._storeWatcher = new StoreWatcher (store);

    // TODO possibly other stuff from initial serialized object
    // TODO kill?
    this.uuid = serializedObjectForInitialization.uuid;

    this._serializedObjectSelector = serializedObjectSelector;

    /////////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////////

    this.position = this._box.position;

    Object.defineProperties (this,
      {
        canReceiveEvents:
          {
            get ()
            {
              return this._canReceiveEvents;
            },

            set (value)
            {
              this._canReceiveEvents = value;

              // it's important that handles of the volume have the value same
              // as the volume
              if (this._manipulationHandles)
              {
                this._manipulationHandles.forEach (handle => handle.canReceiveEvents = value);
              }

              // also, flag visual view change on each change in event receiving,
              // since box volumes (both plain and limitbox) influence main
              // point cloud scene rendering
              this._masterCamera.flagVisualViewChange();
            },
          },
      });

    this.initEventfulMixin (appControl,
      {
        // not necessary to specify canReceiveEvents, will be set automatically
        // by .show() or .hide() that is determined by passed visible argument

        // important! We want box volume (and also graphs and similar
        // "high-level" objects to receive events directly from input devices)
        addToReceiversList: true,
      });

    // TODO refactor
    EventsForBoxVolume.call (this,
      {
        appControl: appControl,
        picking: picking,

        boxVolumeManipulation: new BoxVolumeManipulation (
          {
            masterCamera: masterCamera,
            appControl: appControl,
          }
        ),
      });

    // TODO refactor
    ObjectDeletionInterface.call (this,
      {
        objectManager: objectManager,
      });

    /////////////////////////////////////////EdgesGeometry////////////
    //
    /////////////////////////////////////////////////////

    this._boxSynced = new Object3D();
    synchronizeThreeSceneGraphNodes ({
      nodeThatWillInherit: this._boxSynced,
      nodeToInheritFrom: this._box,
    });

    // const dummySync = new Object3D();
    // sceneMain.add (dummySync);
    //
    // const geometry = new SphereBufferGeometry (10, 32, 32);
    // const material = new MeshBasicMaterial ({color: 0xff0000});
    // const edges = new EdgesGeometry (geometry);
    // //const dummySphere = new Mesh (geometry, material);
    // const edgesBuf = new BufferGeometry();
    // edgesBuf.attributes.position = edges.attributes.position;
    // //const dummySphere = new Mesh (edges, new LineBasicMaterial( { color: 0xff0000 } ));
    // const dummySphere = new Mesh (edgesBuf, new LineBasicMaterial( { color: 0xff0000 } ));
    // dummySync.add (dummySphere);
    //
    // window.dummySphere = dummySphere;

    // TODO tmp off
    sceneMain.add (this._boxSynced);

    /////////////////////////////////////////////////////
    // VOLUME SCENE NODE AND GEOMETRY DEFINITION
    /////////////////////////////////////////////////////

    this._boxMesh = boxMesh;

    // not sure if necessary, but just to be sure
    this._boxMesh.geometry.computeBoundingBox();

    //this._box.add (this._boxMesh);
    this._boxSynced.add (this._boxMesh);

    this._boundingBox = this._boxMesh.geometry.boundingBox;

    /////////////////////////////////////////////////////
    // VISUAL DISPLAY OF THE GEOMETRY
    /////////////////////////////////////////////////////

    //const bf = new BufferGeometry();
    //bf.addAttribute("position", new BufferAttribute (new Float32Array([0.5,0.5,0.5,0.5,-0.5,0.5,0.5,0.5,0.5,0.5,0.5,-0.5,0.5,-0.5,0.5,0.5,-0.5,-0.5,0.5,0.5,-0.5,0.5,-0.5,-0.5,-0.5,0.5,-0.5,-0.5,-0.5,-0.5,-0.5,0.5,-0.5,-0.5,0.5,0.5,-0.5,-0.5,-0.5,-0.5,-0.5,0.5,-0.5,0.5,0.5,-0.5,-0.5,0.5,0.5,0.5,-0.5,-0.5,0.5,-0.5,0.5,0.5,0.5,-0.5,0.5,0.5,0.5,-0.5,0.5,-0.5,-0.5,0.5,0.5,-0.5,-0.5,-0.5,-0.5,-0.5]), 3, false));

    this._wireframeBox = new LineSegments (
      new EdgesGeometry (UNIT_BOX_GEOMETRY.clone(), 1),
      //new Buffe
      //bf,
      new LineBasicMaterial (
        {
          color: BOX_WIREFRAME_COLOR,
        }),
    );

    //this._box.add (this._wireframeBox);
    this._boxSynced.add (this._wireframeBox);

    ////////////////////////////////////////////////////////
    // GLYPHS
    ///////////////////////////////////////////////////////

    this._box.add (this._handlesSceneNode);

    const captionGlyph = new TextGlyph (
        {
          ownerObject: this,
          placement: this,
          masterCamera: masterCamera,
          appControl: appControl,
          uiInterfaceForViewer: uiInterfaceForViewer,
          applicationWindow: applicationWindow,
          store: store,

          options: TextGlyph.Options.DefaultTextGlyphOptions,
          textOptions: TextGlyph.Options.VolumeMeasurementCaptionFontOptions,

          // dummy caption; actual caption is determined by options
          // passed into .GlyphManager
          caption: "v",
        });

    // FIXME
    this.initGlyphManagerMixin (
      {
        sceneNodeForGlyphs: scene,
        visualizationGlyph: this._box,

        // dummy initial caption; will be replaced by box volume value
        caption: "|volume " + this.id + "|",
        displayCaption: displayCaption,
        captionGlyph: captionGlyph,
      });

    ////////////////////////////////////////////////////////
    // MISC
    ////////////////////////////////////////////////////////

    this._geometricStats = new BoxGeometricStats (this._box.scale);

    ////////////////////////////////////////////////////////
    // CREATE HANDLERS FOR DRAGGING (RESIZE/MOVE CONTROLS)
    ////////////////////////////////////////////////////////

    this.addGlyph (this._guideLinesSceneNode);

    this._initCenterHandles (this._handlesSceneNode, handleGlyphOptions);

    ////////////////////////////////////////////////////////
    // ROTATION CONTROLS
    ////////////////////////////////////////////////////////

    this._rotationTransformControls = new TransformControls (
      {
        masterCamera: masterCamera,

        domElement: masterRenderer.getRendererDomElement (),

        appControl: appControl,

        boxVolume: this,

        changeCallback: () =>
        {
          this._wasJustTransformed = true;
        },
      });

    this._rotationTransformControls.attach (this._box);
    this._rotationTransformControls.mode = "rotate";
    this._rotationTransformControls.space = "local";

    this.addGlyph (this._rotationTransformControls);

    ////////////////////////////////////////////////////////

    // mark that wireframe and box faces mesh are drawn in main scene
    // configureForSelectiveRenderingInMainAndDrawnOverScene (
    //   {
    //     nodeWithObjectsInSceneDrawnOver: this._box,
    //     sceneDrawnOver: scene,
    //     sceneMain: sceneMain,
    //     objectsFromSceneGraphThatShouldRenderOnlyInSceneMain: [
    //       this._wireframeBox,
    //       this._boxMesh,
    //     ],
    //   });

    ////////////////////////////////////////////////////////
    // HYDRATION
    ////////////////////////////////////////////////////////

    if (serializedObjectForInitialization.boxVolumeSetPoseAutomatically)
    {
      // init reasonable size and position
      this.reset();
    }
    else
    {
      this._box.applyMatrix (new Matrix4().fromArray(serializedObjectForInitialization.matrix));
    }

    if (serializedObjectForInitialization.visible)
    {
      this.showVisually();
    }
    else
    {
      this.hideVisually();
    }

    ////////////////////////////////////////////////////////

    // force an update
    this.update (true);

    // ////////////////////////////////////////////////////////
    // // SUBSCRIPTIONS
    // ////////////////////////////////////////////////////////
    //
    // this._storeWatcher.watchChange(
    //   {
    //     selector: () =>
    //     {
    //       return this._serializedObjectSelector().matrix;
    //     },
    //     //changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraActiveTypeSelector>) =>
    //     changeCallback: (value: any) =>
    //     {
    //       console.log("Matrix change of box volume with uuid", this._serializedObjectSelector().uuid, " to: ", value);
    //     },
    //     fireOnInit: false,
    //     propertyName: "_serializedObjectSelector().matrix in box volume",
    //   });

    ////////////////////////////////////////////////////////
  }

  /**
   * Initializes handlers (at the center of each box face) which are used
   * for resizing and also for moving the volume.
   *
   * @param  scene   to which screen graph node shall be handles be added; it should be probably object that is in the same coordinate space as mesh that displays box (e.g. parent scene node of the object that visualizes the box), otherwise handles wouldn't be positioned correctly
   */
  protected _initCenterHandles (scene: SceneGraphNode, handleGlyphOptions: object) // FIXME handleGlyphOptions type
  {
    BoxManipulationHandles.forEach (handleDef =>
    {
      const handle = new ManipulationHandle (
        {
          scene: scene,

          name: handleDef.name,
          position: handleDef.face.position.clone (),
          manipulationDirection: handleDef.direction,
          handleGlyphOptions: handleGlyphOptions,

          parentBoxVolume: this,
          appControl: this._appControl,
          picking: this._picking,
          masterCamera: this._masterCamera,
          uiInterfaceForViewer: this._uiInterfaceForViewer,
          applicationWindow: this._applicationWindow,
          store: this._store,
        },
      );

      this._manipulationHandles.push (handle);
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS  ---
////////////////////////////////////////////////////////////////////////////////

  getBox()
  {
    return this._box;
  }

  getGuideLinesSceneNode()
  {
    return this._guideLinesSceneNode;
  }

  flagWasTransformed()
  {
    this._wasJustTransformed = true;
  }

  /**
   * Returns bounding box of the limitbox (so, in other words, the limitbox
   * itself, with all the scaling and stuff applied, i.e. just how we see it) in
   * world coordinates.
   *
   * IMPORTANT:
   * When testing points/boxes against collision, really pay attention to in
   * which coordinate tested point/box and this box are.
   */
  getBoundingBoxInWorld ()
  {
    return this._boundingBoxInWorld;
  }

  getGeometricStats()
  {
    return this._geometricStats;
  }

  isBoxActive()
  {
    return this.canReceiveEvents;
  }

  isBoxVisible()
  {
    return this.areGlyphsVisible();
  }

  /**
   * Returns position where a glyph shall stick to, if it sticks to
   * this box volume.
   *
   * @param  glyph   glyph that shall stick to this box volume
   */
  getStickedPositionForGlyph (glyph: Glyph)
  {
    // box.position is at the center of the volume, which is where we
    // want to have the caption
    return this._box.position;
  }

  /**
   * Checks whether we currently manipulate with the box volume, e.g. we're
   * changing its size, position, ...
   */
  isVolumeBeingManipulated()
  {
    return (
      this.boxVolumeManipulation.canReceiveEvents &&
      (this.boxVolumeManipulation.getActiveVolume() === this)
    );
  }

  /**
   * Retrieves value of the volume of the box as a formatted string.
   */
  _getVolumeValueAsString()
  {
    // TODO watch out when using another units than m3
    // TODO link to number decimal precision settings, now hardcoded 2
    // TODO create precision in store
    return `${this._geometricStats.boxVolume.toFixed (2)}m³`;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // RESETING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Changes box position so it's positioned at the camera target and its size
   * matches distance from camera to target. In practice, this means that the
   * box will cover something like 2/3 of the visible space.
   *
   * This method is usually called after a box volume (doesn't matter whether
   * it's a normal, limitbox or some other type) is created to give it some
   * reasonable size and position, because the defaults (something like 1, 1, 1
   * and position at the origin) isn't very practical - it's small and if
   * the user is far away from the origin, he won't even see it.
   */
  reset()
  {
    const camToTargetDistance = this._masterCamera.getCameraThree ().position
                                    .distanceTo (this._cameraTarget.getTargetReadonly());

    this._box.position.copy (this._cameraTarget.getTargetReadonly());
    this._box.rotation.set (0,0,0);
    this._box.scale.set (camToTargetDistance, camToTargetDistance, camToTargetDistance);

    console.log("%c setting limitbox scale to: ", "color: orange", camToTargetDistance);

    // this shall take care of updating
    // all stuff (we have changed the box's dimensions)
    this._wasJustTransformed = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  setVisibility (visible: boolean, visibilityDeterminesEventReceiving = true)
  {
    super.setVisibility (visible, visibilityDeterminesEventReceiving);

    // also, flag visual view change on each change in box visibility,
    // since box volumes (both plain and limitbox) influence main
    // point cloud scene rendering
    this._masterCamera.flagVisualViewChange();
  }

  /**
   * Performs update computations for the graph.
   *
   * @param   force   if TRUE, the update will happen no matter what; otherwise, update conditions will be checked
   * @returns         TRUE if the box was actually updated
   */
  update (force?: boolean)
  {
    if (!this.canReceiveEvents && !force)
    {
      return false;
    }

    let didUpdate = false;

    if (this._wasJustTransformed || force)
    {
      didUpdate = true;

      this._masterCamera.flagVisualViewChange();

      this._geometricStats.computeAllStats ();

      this._updateBoxMatrices();

      this.updateCaptionGlyph (this.captionGlyph, this._getVolumeValueAsString(), true);
    }

    // We call update on all handles regardless of the fact whether the volume
    // was just transformed or not. However, if if volume was transformed using
    // some node, we explicitly force the update (this is necessary, since all
    // nodes can have changed appearance).
    this._manipulationHandles.forEach (handle =>
    {
      handle.update (this._wasJustTransformed || force);
    });

    this._wasJustTransformed = false;

    return didUpdate;
  }

  /**
   * Updates box's world matrix and its inversion.
   */
  protected _updateBoxMatrices()
  {
    this._box.updateMatrixWorld (true);
    this._boxInverseMatrix.getInverse (this._box.matrixWorld);

    this._boundingBoxInWorld
        .copy (this._boxMesh.geometry.boundingBox)
        .applyMatrix4 (this._box.matrixWorld);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  raycast (raycaster: Raycaster, intersects: Intersection[])
  {
    this._manipulationHandles.forEach (handle =>
    {
      handle.raycastGlyphs (raycaster, intersects);
    });

    // note: we don't raycast rotation transform controls from here,
    // they handle raycasting themselves
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  private static _cntId = 0;
}

// FIXME (but we need to refactor both classes first)
Object.assign (BoxVolume.prototype,
  EventsForBoxVolume.prototype,
  ObjectDeletionInterface.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {BoxVolume};
