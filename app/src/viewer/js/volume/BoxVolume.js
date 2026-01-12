import {
  Box3,
  Mesh,
  Matrix4,
  Object3D,
  LineSegments,
  EdgesGeometry,
  LineBasicMaterial,
  Vector2,
  Vector3,
  Raycaster,
  Line,
  Geometry,
} from "three";
import {EventReceiver} from "../control/EventReceiver";
import {EventTypes} from "../control/EventTypes";
import {EventsForBoxVolume} from "./EventsForBoxVolume";
import {BoxVolumeManipulation} from "./BoxVolumeManipulation";
import {GlyphManager} from "../glyphs/GlyphManager";
import {VisualizationAppearance} from "../other/VisualizationAppearance";
import {MeshUtils} from "../utils/MeshUtils";
import {TextGlyph} from "../glyphs/TextGlyph";
import {Glyph} from "../glyphs/Glyph";
import {HandleGlyph} from "../glyphs/HandleGlyph";
import {BoxGeometricStats} from "../other/BoxGeometricStats";
import {ObjectDeletionInterface} from "../other/ObjectDeletionInterface";
import {CursorTypes} from "../../../ui/js/other/ViewerCursorManager/ViewerCursorManager";
import {HelpBar} from "../../../ui/js/components/HelpBar/HelpBar";
import {localization} from "../../../ui/js/other/Localization/Localization";
import {Enums} from "../enums/Enums";
import {TransformControls} from "./TransformControls";
import {MasterRenderer} from "../renderer/MasterRenderer";

import {Line2} from "../three_experimental/lines/Line2";
import {LineGeometry} from "../three_experimental/lines/LineGeometry";
import {LineMaterial} from "../three_experimental/lines/LineMaterial";
import {LineSegmentGlyph} from "../glyphs/LineSegmentGlyph";
import {Line_v2} from "../three_experimental/lineRaycast/Line";
import {GeometricUtils} from "../utils/GeometricUtils";
import {RenderingUtils} from "../utils/RenderingUtils";
import {MathUtils} from "../utils/MathUtils";


////////////////////////////////////////////////////////////////////////////////
// EVENTS:
// - beware of the fact that even if glyphs may have their events (onMouseOver etc.)
// defined in their *.js files, these won't be fired
//   - example: if you want to fire onMouseOver for Glyph3D used to visually
// represent ManipulationHandle, you have to add onMouseOver event to
// the ManipulationHandle and call there handleGlyph.onMouseOver() or something like that
//
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// GUIDE LINE
////////////////////////////////////////////////////////////////////////////////

/**
 * Raycaster that will be used for raycasting move/resize guide lines.
 * Since the user can drag only one box handle at once, one raycaster for all
 * guide lines (i.e. all boxes) will be sufficient.
 *
 * @type {Raycaster}
 */
const raycasterForGuideLines = new Raycaster();
raycasterForGuideLines.linePrecision = 1;

/**
 * Guide line displayed when the user starts to drag a box handle glyph on one
 * of its face. Since those glyphs are used for resizing/moving, guide lines
 * aid in this - first, they're displayed visually so the user knows into which
 * directions he should drag, and second, the line itself is used for
 * determining the amount of resize/move (by raycasting, we find intersection
 * on the guide line, which determines how much we should change size or
 * position).
 */
class ResizeMoveGuideLine
{
  /**
   * @param {Control}             appControl
   * @param {MasterCamera}        masterCamera
   * @param {ManipulationHandle}  ownerManipulationHandle   ref to manipulation handle that owns the guide line
   * @param {Raycaster}           raycaster
   * @param {Material}            [material]                material for guide line mesh
   * @param {Vector3}             position                  center position of the line (should be same as position of the owner handle glyph)
   * @param {Vector3}             sceneDirection            direction of the line
   * @param {SceneGraphNode}      scene                     to which scene node the line mesh will be appended to; it should NOT be the same scene node where owner manipulation handle is!!!
   */
  constructor (
    {
      appControl,
      masterCamera,
      ownerManipulationHandle,

      raycaster, 
      material = VisualizationAppearance.Materials.LINE_SEGMENT_GRAY_MATERIAL,
      position,
      sceneDirection,
      scene,
    })
  {
    ////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////

    /**
     * @type {Control}
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {ManipulationHandle}
     * @private
     */
    this._ownerManipulationHandle = ownerManipulationHandle;

    /**
     * @type {Raycaster}
     */
    this._raycaster = raycaster;

    ////////////////////////////////////////////
    // GUIDE LINE MESH
    ////////////////////////////////////////////

    /**
     * The actual mesh used to display the guide line and used for raycasting.
     * @type {Line}
     */
    this.guideLineMesh = new Line (new Geometry (), material);

    this.guideLineMesh.geometry.vertices.push (
      new Vector3 ().copy (ownerManipulationHandle.position).add(sceneDirection).multiplyScalar(-1),
      new Vector3 ().copy (ownerManipulationHandle.position).add(sceneDirection).multiplyScalar(1));
    this.guideLineMesh.visible = false;

    this.guideLineMesh.geometry.verticesNeedUpdate = true;
    this.guideLineMesh.geometry.computeBoundingSphere();

    this.guideLineMesh.material.depthTest = false;
    this.guideLineMesh.frustumCulled = false;

    scene.add (this.guideLineMesh);

    /**
     * The world position of the adjusted end vertex of the guide line, i.e.
     * the vertex isn't exactly at the end of the line, it's at something like
     * 95% (100% being the true end vertex).
     *
     * @type {Vector3}
     * @private
     */
    this._lineEndWorldAdjusted = new Vector3();

    ////////////////////////////////////////////
    // GUIDE LINE INTERSECTIONS
    ////////////////////////////////////////////

    /**
     * The last saved intersection with the guide line.
     *
     * @type {Vector3}
     */
    this.lastIntersection = new Vector3();

    ////////////////////////////////////////////
    // SAFETY LINE
    ////////////////////////////////////////////

    /**
     * Normal vector of the raycasting "safety line", aka a and b in safety
     * line equation ax + by + c = 0.
     *
     * @type {Vector3}
     * @private
     */
    this._safetyLineNormal = new Vector3();

    /**
     * Number term (c) in the equation ax + by + c = 0 of the raycasting
     * safety line.
     *
     * @type {number}
     * @private
     */
    this._safetyLineC = 0;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Ensures "semi-infinity" size of the guide line and correct placement.
   */
  update ()
  {
    // this makes sure that the guide line will be always long enough,
    // (setting it bigger than far doesn't make sense since it would be clipped
    // anyway)
    const far = this._masterCamera.getCameraThree().far;
    this.guideLineMesh.scale.set(far, far, far);

    // Guide line shouldn't be attached to the same node as the owner
    // manipulation handle because then the rendering of lines is sometimes
    // fucked up - they disappear in some viewing angles (wtf!).
    // This nuisance can be fixed by placing them in a different scene node
    // (that is child of the box volume), but because of that, we need to
    // synchronize the line placement with manipulation handle manually like
    // this.
    this._ownerManipulationHandle.handleGlyph.glyphMesh
      .getWorldPosition(this.guideLineMesh.position);

    this._ownerManipulationHandle.handleGlyph.glyphMesh
      .getWorldQuaternion(this.guideLineMesh.quaternion);

    this._masterCamera.flagPotentialVisualViewChangeFromApplicationObject(this.guideLineMesh);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes 3D intersection point of input device and guide line, i.e.
   * where on the line "we are".
   *
   * @param   {Vector2}   [webGlNdcCoord] NDC coordinates (screen/browser space, but in NDC system) where we shall raycast
   * @returns {?Vector3}                  intersection point or null if no intersection occurs
   * @private
   */
  _raycastForGuideLineIntersection (webGlNdcCoord = this._appControl.mouse.positionGlNdcCoord)
  {
    this._prepareRaycaster (webGlNdcCoord);

    const guideLineIntersection = [];

    this.guideLineMesh.raycast (this._raycaster, guideLineIntersection);

    if (guideLineIntersection.length > 0)
    {
      // since we're raycasting only one object, we'll have at most one
      // intersection
      const intersection = guideLineIntersection[0].point;

      return intersection;
    }

    return null;
  }

  /**
   * Similar to ._raycastForGuideLineIntersection(), but intented for use
   * from box manipulation handle.
   *
   * @returns {?Vector3}
   */
  raycastForGuideLineIntersection()
  {
    if (!this.isRaycastingSafe ())
    {
      return this._lineEndWorldAdjusted.clone ();
    }
    else
    {
      return this._raycastForGuideLineIntersection ();
    }
  }

  /**
   * Sets up raycaster with the current input device coordinates and camera.
   *
   * @param  {Vector2} [webGlNdcCoord]
   * @private
   */
  _prepareRaycaster (webGlNdcCoord)
  {
    this._raycaster.setFromCamera (webGlNdcCoord, this._masterCamera.getCameraThree());
  }

  /**
   * Initializes stuff for correct raycasting of the guide line, most importantly
   * the "safety line" which ensures that three.js raycasts the line correctly.
   * Must be called once at the beginning of each resize/move (i.e. at the
   * start of the dragging).
   */
  initRaycasting ()
  {
    // find out initial intersection of input device with guide line
    const initialIntersection = this._raycastForGuideLineIntersection(this._appControl.mouse.positionGlNdcCoord);

    if (!initialIntersection)
    {
      // This shouldn't happen, but if it does, assign position of handle
      // as the initial intersection. Note that we should never assign position
      // of handle if the intersection exists - the position of handle is valid
      // position on guide line, but the problem is that if the user dragged the
      // handle far from handle center (where its position is), the handle
      // position differs a little from the real intersection with guide line,
      // and it will cause an initial "jerk" during resize/move.
      this.lastIntersection.copy (this._ownerManipulationHandle.position
                                      .clone()
                                      .applyMatrix4(this._ownerManipulationHandle.parentBoxVolume.box.matrixWorld)
      );
    }
    else
    {
      this.lastIntersection.copy (initialIntersection);
    }

    // Record the initial intersection of input device coordinate and guide line
    // (previously, we raycasted input device coordinates vs guide line, but
    // we found out that we can just use the position of the manipulation handle
    // since it's guaranteed to lie on the guide line)
    const initialPointOnLine = this.lastIntersection.clone();

    const pointOnLineBrowserCoord = RenderingUtils.projectPointToScreen(initialPointOnLine);

    // Compute screen (browser) coordinate of guide line end vertex
    const lineEnd = this.guideLineMesh.geometry.vertices[1];
    const lineEndWorld = lineEnd.clone().applyMatrix4(this.guideLineMesh.matrixWorld);
    const lineEndBrowserCoord = RenderingUtils.projectPointToScreen(lineEndWorld);

    // Compute direction vector from the Initial Point to Line End
    // (both are in screen space).
    // However, actually we don't want the direction vector to go straight into
    // the Line End. We want it to go a little closer. Will be exaplained.
    const pointOnLineToLineEndAdjustedBrowserDir = lineEndBrowserCoord.clone()
      .sub (pointOnLineBrowserCoord)
      .multiplyScalar(0.95);

    // Since we want an end vertex that is a little closer than original Line End,
    // we have to also recompute screen coordinate of Line End. We can use
    // the just-computed adjusted direction vector.
    const lineEndBrowserCoordAdjusted = pointOnLineBrowserCoord.add(pointOnLineToLineEndAdjustedBrowserDir);

    // We also have to recompute Line End world coordinates for our Adjusted
    // Line End. We know screen coord of Adjusted Line End, so we raycast
    // the guide line at that position - the obtained intersection will be
    // the world position we want to find.
    this._lineEndWorldAdjusted = this._raycastForGuideLineIntersection(
      RenderingUtils.convertScreenCoordToNdc(lineEndBrowserCoordAdjusted, app.applicationWindow.displayWindowSize)
    );

    // Now why we haven't used actual Line End, but we adjusted it? That was
    // because three.js raycasting (as of r93) doesn't behave nicely when it is
    // raycasting near/beyond line mesh end (specifically, it will report intersection
    // that is near the BEGINNING the guide line!).
    // To circumvent this issue, we create a "safety" line (in screen space)
    // that is perpendicular to the guide line and goes through
    // the Adjusted Line End. During resizing/moving,
    // we manually check whether input device coordinates are beyond this
    // safety line and if they are, we don't raycast and instead we return
    // the Line End Adjusted World coordinate as intersection.

    // The (safety) line in screen space (i.e. 2D) can be expressed by the
    // standard equation ax + by + c = 0, where a is .x and b is .y of the
    // line normal vector, and c is the number term. x and y are variables where
    // tested input device coordinates .x and .y will be plugged in. If the
    // ax + by + c > 0, the tested coordinates lie on one side of the line,
    // if it's < 0, it lies on the other side (and if it == 0 it lies exactly on
    // the line, but that doesn't interest us and we will treat it as if it lies
    // on one or other side, e.g. on the other side). As you have probably guessed,
    // we'll use this equation to check whether the coordinates are beyond the
    // safety line or not.

    // So now, we create the equation of safety line:
    // We know the normal vector (a,b) of safety line already - it's the direction
    // vector of the guide line. The vector isn't normalized though, but we won't
    // bother with it now. The (x,y) can be any point we know is on the line.
    // We'll use e.g. the Adjusted Line End coordinate. Now we just need to compute
    // the c term.

    // ax + by + c = 0 can be expressed as:
    // (a,b).(x,y) + c = 0 (where . is a dot product)
    // c = (a,b).(x,y)
    const c = -pointOnLineToLineEndAdjustedBrowserDir.dot(lineEndBrowserCoordAdjusted);

    // isn't necessary, but it's cleaner to normalize the "normal" vector so it
    // truly is a normal; since we normalize, we must also adjust the c term
    // accordingly so the equation is equivalent!
    this._safetyLineC = c / pointOnLineToLineEndAdjustedBrowserDir.length();
    this._safetyLineNormal = pointOnLineToLineEndAdjustedBrowserDir.normalize();
  }

  /**
   * Checks whether raycasting of the guide line at the current input device
   * coordinates is safe, i.e. can be performed without three.js fucking it up.
   *
   * @returns {boolean}
   */
  isRaycastingSafe ()
  {
    // TODO [touch] what about touch devices?

    // Computing on which half-plane of the safety line does the the input device
    // browser coordinate lies.
    // We plug into the: (a,b).(x,y) + c
    const halfPlaneResult = this._safetyLineNormal.dot (this._appControl.mouse.positionBrowserCoord) + this._safetyLineC;

    // coords lie beyond the safety line, raycasting isn't safe
    if (halfPlaneResult >= 0)
    {
      return false;
    }

    // coord lie before safety line, raycasting is safe
    return true;
  }
}


/**
 * Represents a box which can be manipulated with. Used for (box) volume
 * measurements and for limitbox functionality. 3 types of manipulation are
 * supported: resizing and moving (handled by ManipulationHandle and
 * BoxVolumeManipulation), and also rotation (handled by three.js TransformControls).
 *
 * @mixes {EventReceiver}
 * @mixes {EventsForBoxVolume}
 * @mixes {ObjectDeletionInterface}
 * @mixes {GlyphManager}
 *
 * @lends {EventReceiver}
 * @lends {EventsForBoxVolume}
 * @lends {ObjectDeletionInterface}
 * @lends {GlyphManager}
 * @lends {BoxVolume}
 *
 * @abstract
 */
class BoxVolume
{
  /**
   * @param {SceneGraphNode}        scene                 scene node where the handle glyphs and meshes will be added
   * @param {Control}               appControl
   * @param {MasterCamera}          masterCamera
   * @param {MasterRenderer}        masterRenderer
   * @param {Picking}               picking
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer
   * @param {ObjectManager}         objectManager
   * @param {ApplicationWindow}     applicationWindow
   * @param {boolean}               visible               initial visibility state of the volume
   * @param {boolean}               displayCaption        whether the box volume should display its caption that contains volume of the box
   * @param {Mesh}                  boxMesh               instance (!!!) of the mesh that will be used for visualization of the box
   * @param {SettingsStore}         store
   */
  constructor ({
                 scene, appControl, masterCamera, masterRenderer, picking,
                 uiInterfaceForViewer, applicationWindow, objectManager,
                 visible = true, displayCaption = true,
                 boxMesh = VisualizationAppearance.Meshes.BLUE_UNIT_BOX.clone(),
                 store,
  })
  {
    ///////////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////////

    if (this.constructor === BoxVolume)
    {
      throw new Error("BoxVolume class is abstract and cannot be instantiated itself.")
    }

    // [debug]
    window.limitbox = this;

    ///////////////////////////////////////////////
    // APP REFERENCES
    ///////////////////////////////////////////////

    /**
     * @type {Control}
     * @protected
     */
    this._appControl = appControl;

    /**
     * @type {MasterCamera}
     * @protected
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Picking}
     * @private
     */
    this._picking = picking;

    /**
     * @type {UiInterfaceForViewer}
     * @protected
     */
    this._uiInterfaceForViewer = uiInterfaceForViewer;

    /**
     * @type {ApplicationWindow}
     * @protected
     */
    this._applicationWindow = applicationWindow;

    /**
     * @type {ObjectManager}
     * @protected
     */
    this._objectManager = objectManager;

    /**
     * @type {SettingsStore}
     * @protected
     */
    this._store = store;

    ///////////////////////////////////////////////
    // GENERAL
    ///////////////////////////////////////////////

    /**
     * [DEV] Internal id.
     *
     * @type {number}
     */
    this.id = BoxVolume._cntInstances++;

    /////////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////////

    EventReceiver.call (this, appControl,
      {
        // not necessary to specify canReceiveEvents, will be set automatically
        // by .show() or .hide() that is determined by passed visible argument

        // important! We want box volume (and also graphs and similar
        // "high-level" objects to receive events directly from input devices)
        addToReceiversList: true,
      });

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

    ObjectDeletionInterface.call (this,
      {
        objectManager: objectManager,
      });

    /////////////////////////////////////////////////////
    // VOLUME SCENE NODE AND GEOMETRY DEFINITION
    /////////////////////////////////////////////////////

    /**
     * Transformation of this scene graph node represents the box volume.
     * For example, if scale is (2,4,9) then it means that the box has
     * width 2m, height 4m and depth 9m (or something like that).
     *
     * @type {Object3D}
     */
    this.box = new Object3D();

    /**
     * Box (not necessarily a cube!) which represents inside of the volume.
     * This box is used for computations, e.g. during raycasting.
     *
     * IMPORTANT: It can be used for visualization, but only for visualization
     * of the inside - the edges are visualized by other
     * variable (._wireframeBox)!
     *
     * @type {Mesh}
     */
    this.boxMesh = boxMesh;

    // not sure if necessary, but just to be sure
    this.boxMesh.geometry.computeBoundingBox();

    this.box.add (this.boxMesh);

    /**
     * Inverse transformation matrix which defines box volume.
     *
     * @type {Matrix4}
     */
    this.boxInverseMatrix = new Matrix4();

    /**
     * Bounding box of the box representing the volume. In a theory we could
     * use the box object itself (since both are quite same), but from
     * the programming perspective, it is more convenient to use its
     * bounding box.
     *
     * Explanation - note the difference between the bounding box and the
     * box itself:
     *
     * a) box representing the volume (this.box)
     * - Mesh object
     * - contains something like 8 vertices,
     *   stored in some geometry WebGL buffer
     *
     * b) bounding box of the box representing the volume (this.boundingBox)
     * - Box3 object
     * - contains something like 2 vertices (opposite corners) of the box,
     *   which is enough to fully describe box geometry
     * - working with the box geometry is more natural using bounding box
     *
     * @type {Box3}
     */
    this.boundingBox = this.boxMesh.geometry.boundingBox;

    /**
     * Math box object whose min and max properties contain coordinates of
     * the box volume transformed into the world (i.e. point cloud) coordinates.
     * @type {Box3}
     */
    this.boundingBoxInPointCloudWorld = new Box3();

    /////////////////////////////////////////////////////
    // VISUAL DISPLAY OF THE GEOMETRY
    /////////////////////////////////////////////////////

    /**
     * Visual wireframe representation of the box volume.
     *
     * @type {LineSegments}
     * @private
     */
    this._wireframeBox = new LineSegments (
      new EdgesGeometry (VisualizationAppearance.Geometries.UNIT_BOX_GEOMETRY.clone()),
      new LineBasicMaterial (
        {
          color: 0xffffff,
        }),
    );

    this.box.add (this._wireframeBox);

    ////////////////////////////////////////////////////////
    // GLYPHS
    ///////////////////////////////////////////////////////

    /**
     * Scene graph node that contains all handles meshes (resize/move
     * manipulation).
     *
     * MUST be added as a child of the object that visualizes the box, otherwise
     * the handles would be positioned wrongly.
     *
     * @type {Object3D}
     */
    this.handlesSceneNode = new Object3D();

    this.box.add (this.handlesSceneNode);

    /**
     * @type {TextGlyph}
     */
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

    // mixin
    GlyphManager.call (this,
      {
        sceneNodeForGlyphs: scene,
        visualizationGlyph: this.box,

        // dummy initial caption; will be replaced by box volume value
        caption: "|volume " + this.id + "|",
        displayCaption: displayCaption,
        captionGlyph: captionGlyph,
      });

    ////////////////////////////////////////////////////////
    // VOLUME VARIABLES
    ////////////////////////////////////////////////////////

    /**
     * Handles for resizing the box.
     *
     * @type {ManipulationHandle[]}
     */
    this.handles = [];

    /**
     * If TRUE, the volume size was changed in current frame.
     *
     * @type {boolean}
     */
    this.wasJustTransformed = true;

    /**
     * Size of volume's box sides, volume surface, volume's volume, ...
     *
     * @type {BoxGeometricStats}
     */
    this.geometricStats = new BoxGeometricStats (this.box.scale);

    ////////////////////////////////////////////////////////
    // CREATE HANDLERS FOR DRAGGING (RESIZE/MOVE CONTROLS)
    ////////////////////////////////////////////////////////

    this.guideLinesSceneNode = new Object3D();
    this.addGlyph (this.guideLinesSceneNode);

    this._initCenterHandles (this.handlesSceneNode);

    ////////////////////////////////////////////////////////
    // ROTATION CONTROLS
    ////////////////////////////////////////////////////////

    this.rotationTransformControls = new TransformControls ({
      // TODO [ortho] this will make problems when we add ortho camera support, beware
      camera: masterCamera.getCameraThree(),

      masterCamera: masterCamera,

      domElement: masterRenderer.getRendererDomElement(),

      appControl: appControl,

      boxVolume: this,

      changeCallback: () =>
      {
        this.wasJustTransformed = true;
      },
    });

    this.rotationTransformControls.attach (this.box);
    this.rotationTransformControls.mode = "rotate";
    this.rotationTransformControls.space = "local";

    this.addGlyph (this.rotationTransformControls);

    // [debug]
    window.transformControls = this.rotationTransformControls;

    ////////////////////////////////////////////////////////
    // INIT REASONABLE SIZE AND POSITION
    ////////////////////////////////////////////////////////

    // init reasonable size and position
    this.reset();

    // force an update
    this.update (true);

    ////////////////////////////////////////////////////////
    // VISIBILITY
    ////////////////////////////////////////////////////////

    if (visible)
    {
      this.show();
    }
    else
    {
      this.hide();
    }

    ////////////////////////////////////////////////////////
    // SAVING INTO INSTANCES LIST
    ////////////////////////////////////////////////////////

    this._objectManager.addInstance (this);

    // TODO depr?
    BoxVolume._instances.push (this);
  }

  /**
   * Initializes handlers (at the center of each box face) which are used
   * for resizing and also for moving the volume.
   *
   * @param  {SceneGraphNode}   scene   to which screen graph node shall be handles be added; it should be probably object that is in the same coordinate space as mesh that displays box (e.g. parent scene node of the object that visualizes the box), otherwise handles wouldn't be positioned correctly
   * @private
   */
  _initCenterHandles (scene)
  {
    const faceCenters = MeshUtils.CubeMesh.CubeFaceCenterPositions;
    const transfDirections = BoxVolume.ManipulationDirection;

    // each box face has 1 handle, so in total we have 6 handles
    // for each handle, we define its position and direction in which it
    // will transform the box
    const resizeHandlesDefinition =
      [
        {
          face: faceCenters.FACE_CENTER_LEFT,
          direction: transfDirections.POS_X,
        },

        {
          face: faceCenters.FACE_CENTER_RIGHT,
          direction: transfDirections.NEG_X,
        },

        {
          face: faceCenters.FACE_CENTER_BOTTOM,
          direction: transfDirections.POS_Y,
        },

        {
          face: faceCenters.FACE_CENTER_TOP,
          direction: transfDirections.NEG_Y,
        },

        {
          face: faceCenters.FACE_CENTER_BACK,
          direction: transfDirections.POS_Z,
        },

        {
          face: faceCenters.FACE_CENTER_FRONT,
          direction: transfDirections.NEG_Z,
        },
      ];

    // actually create the handlers
    resizeHandlesDefinition.forEach (handleDef =>
    {
      const handle = new ManipulationHandle (
        {
          scene: scene,

          position: handleDef.face.position.clone (),
          manipulationDirection: handleDef.direction,

          parentBoxVolume: this,
          appControl: this._appControl,
          picking: this._picking,
          masterCamera: this._masterCamera,
          uiInterfaceForViewer: this._uiInterfaceForViewer,
          applicationWindow: this._applicationWindow,
          store: this._store,
        },
      );

      this.handles.push (handle);
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS  ---
////////////////////////////////////////////////////////////////////////////////

  get canReceiveEvents()
  {
    return this._canReceiveEvents;
  }

  set canReceiveEvents (value)
  {
    this._canReceiveEvents = value;

    // it's important that handles of the volume have this value same as the
    // volume
    if (this.handles)
    {
      this.handles.forEach (handle => handle.canReceiveEvents = value);
    }
  }

  /**
   * Returns world matrix of the box volume.
   *
   * @returns {Matrix4}
   */
  getMatrixWorld()
  {
    return this.box.matrixWorld;
  }

  /**
   * @returns {boolean}
   */
  isBoxActive()
  {
    return this.canReceiveEvents;
  }

  /**
   * @returns {boolean}
   */
  isBoxVisible()
  {
    return this.areGlyphsVisible();
  }

  /**
   * Returns position where a glyph shall stick to, if it sticks to
   * this box volume.
   *
   * @param   {Glyph}   glyph   glyph that shall stick to this box volume
   * @returns {Vector3}
   */
  getStickedPositionForGlyph (glyph)
  {
    // box.position is at the center of the volume, which is where we
    // want to have the caption
    return this.box.position;
  }

  /**
   * Utility method for returning inverse matrix that represents volume's box.
   * Can be used for clipping.
   *
   * @returns {Matrix4}
   */
  getMatrixForClipping ()
  {
    return this.boxInverseMatrix;
  }

  /**
   * Checks whether we currently manipulate with the box volume, e.g. we're
   * changing its size, position, ...
   *
   * @returns {boolean}
   */
  isVolumeBeingManipulated()
  {
    return (
      this.boxVolumeManipulation.canReceiveEvents &&
      (this.boxVolumeManipulation.getActiveVolume() === this)
    );
  }

  // (TODO shall we deprecate this and just access the geometric stat directly?)
  /**
   * Retrieves volume of the box.
   *
   * @returns {number}
   */
  getVolume ()
  {
    return this.geometricStats.boxVolume;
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
                                    .distanceTo (this._appControl.masterNavigation.target);

    this.box.position.copy (this._appControl.masterNavigation.target);
    this.box.rotation.set (0,0,0);
    this.box.scale.set (camToTargetDistance, camToTargetDistance, camToTargetDistance);

    // this shall take care of updating
    // all stuff (we have changed the box's dimensions)
    this.wasJustTransformed = true;
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves volume of the box as a formatted string.
   *
   * @returns {string}
   * @private
   */
  _getVolumeAsString()
  {
    // TODO watch out when using another units than m3
    // TODO link to number decimal precision settings, now hardcoded 2
    return `${this.geometricStats.boxVolume.toFixed (2)}${Enums.MeasurementsUnits.METER}${Enums.NumberDisplay.SUP_3}`;
  }

  /**
   * Returns bounding box of the limitbox (so, in other words, the limitbox
   * itself, with all the scaling and stuff applied, i.e. just how we see it) in
   * point cloud coordinates.
   *
   * @returns {Box3}
   */
  getBoundingBoxInPointCloudWorld ()
  {
    return this.boundingBoxInPointCloudWorld;
  }

  /**
   * Performs update computations for the graph.
   *
   * @param {boolean} [force]   if TRUE, the update will happen no matter what; otherwise, update conditions will be checked
   */
  update (force)
  {
    if (!this.canReceiveEvents && !force)
    {
      return;
    }

    if (this.wasJustTransformed || force)
    {
      this.geometricStats.computeAllStats ();

      this.box.updateMatrixWorld ();
      this.boxInverseMatrix.getInverse (this.box.matrixWorld);

      this.boundingBoxInPointCloudWorld
          .copy (this.boxMesh.geometry.boundingBox)
          .applyMatrix4 (this.box.matrixWorld);

      // [DEV] for debug, to see if we have initialized the box in world correctly
      // (btw, we could have used this for visualization of box volume edges)
      // if (!this.limitboxHelper)
      // {
      //   this.limitboxHelper = new THREE.Box3Helper (this.boundingBoxInPointCloudWorld, 0xff0000);
      //
      //   DotviewerAppMain._instance.scenePointCloud.add (this.limitboxHelper);
      // }

      this.updateCaptionGlyph (this.captionGlyph, this._getVolumeAsString(), true);
    }

    // if volume was transformed using some node, we force update on
    // all nodes (this is necessary, since all nodes can have changed appearance)
    for (let handle of this.handles)
    {
      handle.update (this.wasJustTransformed || force);
    }

    this.wasJustTransformed = false;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @param {Raycaster} raycaster
   * @param {*[]}       intersects
   */
  raycast (raycaster, intersects)
  {
    for (let handle of this.handles)
    {
      handle.raycastGlyphs (raycaster, intersects);
    }

    // note: we don't raycast rotation transform controls from here,
    // they handle raycasting themselves
  }
}

Object.assign (BoxVolume.prototype,
  GlyphManager.prototype,
  EventsForBoxVolume.prototype,
  EventReceiver.prototype,
  ObjectDeletionInterface.prototype,
);

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * Total number of BoxVolume instances which have been created so far.
 *
 * @type {number}
 * @private
 */
BoxVolume._cntInstances = 0;

// TODO will be depr
/**
 * Array holding ALL BoxVolume instances, regardless of their type.
 *
 * @type {BoxVolume[]}
 * @private
 */
BoxVolume._instances = [];

/**
 * Some settings constants for box volume.
 *
 * @type {Object}
 * @private
 */
BoxVolume._Settings =
  {
    /**
     * Minimal allowed value of transformation target's scale.
     * Being it > 0 prevents flipping (mirroring) the target geometry due to
     * a negative scale. It's safer that value is around 1+, otherwise
     * resizing/moving and guide line doesn't quite work.
     *
     * @type {number}
     */
    MIN_ALLOWED_SCALE: 1.0,
  };

/**
 * Types of possible manipulations.
 *
 * @typedef {Object.<string,ManipulationType>} ManipulationTypeEnum
 */

/**
 * @typedef {number} ManipulationType
 */

/**
 * @type {ManipulationTypeEnum}
 */
BoxVolume.ManipulationType =
  {
    RESIZE: 0,
    MOVE: 1,
    // (rotation is handled by three.js rotation transform controls)
  };

/**
 * Possible directions of manipulations (+ and - direction for each
 * axis, so 6 in total)
 *
 * @typedef {Object.<string,ManipulationDirection>} ManipulationDirectionEnum
 */

/**
 * @typedef {number} ManipulationDirection
 */

/**
 * @enum {ManipulationDirection}
 */
BoxVolume.ManipulationDirection =
  {
    POS_X: 0,
    NEG_X: 1,

    POS_Y: 2,
    NEG_Y: 3,

    POS_Z: 4,
    NEG_Z: 5,
  };


////////////////////////////////////////////////////////////////////////////////
////////////////////////////////////////////////////////////////////////////////

/**
 * Size of the "smaller sides" of the manipulation handle.
 * For example, handle for X direction will have .x scale set to this value.
 * Think of it as "thickness" of the handle, i.e. how fat it is.
 *
 * @type {number}
 */
const HANDLE_SMALLER_SIDE_SCALE = 0.05;

/**
 * Size of the bigger side of the manipulation handle.
 * For example, handle for X direction will have .y and .z scale set to this value.
 * Think of this as "area" of the handle, i.e. how big it is.
 *
 * @type {number}
 */
const HANDLE_BIGGER_SIDE_SCALE = 0.5;

/**
 * Handle which allows us to manipulate size and position of a box volume.
 *
 * @mixes {EventReceiver}
 * @mixes {GlyphManager}
 */
class ManipulationHandle
{
  /**
   * @param {SceneGraphNode}              scene                     scene node where the handle glyphs and meshes will be added
   * @param {Control}                     appControl
   * @param {Picking}                     picking
   * @param {MasterCamera}                masterCamera
   * @param {UiInterfaceForViewer}        uiInterfaceForViewer
   * @param {ApplicationWindow}           applicationWindow
   * @param {Vector3}                     position                  position of the handle
   * @param {ManipulationDirection}       manipulationDirection     defines direction in which the handle will manipulate with the parent box volume
   * @param {BoxVolume}                   parentBoxVolume           box volume that owns the handle; handle will manipulate this box volume
   * @param {SettingsStore}               store
   */
  constructor ({
                 scene, appControl, picking, masterCamera, uiInterfaceForViewer,
                 applicationWindow, position = new Vector3(),
                 manipulationDirection, parentBoxVolume, store,
  })
  {
    /////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////

    /**
     * @type {Control}
     * @private
     */
    this._appControl = appControl;

    /**
     * @type {Picking}
     * @private
     */
    this._picking = picking;

    /**
     * @type {MasterCamera}
     * @private
     */
    this._masterCamera = masterCamera;

    /**
     * @type {UiInterfaceForViewer}
     * @private
     */
    this._uiInterfaceForViewer = uiInterfaceForViewer;

    ///////////////////////////////////////////////
    // GENERAL
    ///////////////////////////////////////////////

    /**
     * [DEV] Internal id.
     *
     * @type {number}
     */
    this.id = ManipulationHandle._cntInstances++;

    /**
     * Position of the handle.
     *
     * @type {Vector3}
     */
    this.position = position;

    ///////////////////////////////////////////////
    // HANDLE VARIABLES
    ///////////////////////////////////////////////

    // TODO do we need geometric stats on handle?
    /**
     *
     * @type {BoxGeometricStats}
     */
    this.geometricStats = new BoxGeometricStats ();

    /**
     * Into which graph this node belongs.
     *
     * @type {BoxVolume}
     */
    this.parentBoxVolume = parentBoxVolume;

    /////////////////////////////////////////////////
    // MANIPULATION STATE VARIABLES
    /////////////////////////////////////////////////

    /**
     * Position of the transformation target at the beginning of the current
     * invocation of .moveOrResizeTarget().
     *
     * @type {Vector3}
     * @private
     */
    this._tmp_transformationTargetOrigPosition = new Vector3();

    /**
     * Scale of the transformation target at the beginning of the current
     * invocation of .moveOrResizeTarget().
     *
     * @type {Vector3}
     * @private
     */
    this._tmp_transformationTargetOrigScale = new Vector3();

    /////////////////////////////////////////////////
    // HANDLE MANIPULATION DEFINITION
    /////////////////////////////////////////////////

    /**
     * In which direction the handle changes stuff (positive/negative X, Y, Z).
     *
     * @type {ManipulationDirection}
     */
    this.manipulationDirection = manipulationDirection;

    /**
     * Similar to manipulationDirection, but this time without
     * positive/negative property, because sometimes we don't care about
     * direction, but we care about if it is X, Y or Z.
     *
     * @type {Enums.Axes}
     */
    this.axisDirection = null; // initialized in switch along with handleOriginalScale

    /**
     * Vector representation of manipulationDirection.
     *
     * @type {Vector3}
     */
    this.sceneDirection = new Vector3 ().fromArray (
      {
        [BoxVolume.ManipulationDirection.POS_X]: [1, 0, 0],
        [BoxVolume.ManipulationDirection.NEG_X]: [-1, 0, 0],
        [BoxVolume.ManipulationDirection.POS_Y]: [0, 1, 0],
        [BoxVolume.ManipulationDirection.NEG_Y]: [0, -1, 0],
        [BoxVolume.ManipulationDirection.POS_Z]: [0, 0, 1],
        [BoxVolume.ManipulationDirection.NEG_Z]: [0, 0, -1],
      }[this.manipulationDirection] // pick a correct direction depending on our manipulation direction
    );

    /**
     * Scale (size) of the handle.
     *
     * @type {Vector3}
     */
    this.handleOriginalScale = null;

    {
      const HANDLES_OPTIONS = ManipulationHandle._Settings.ModificationHandles;

      switch (this.manipulationDirection)
      {
        case BoxVolume.ManipulationDirection.POS_X:
        case BoxVolume.ManipulationDirection.NEG_X:
        {
          this.handleOriginalScale = HANDLES_OPTIONS.HANDLE_X_SCALE.clone ();
          this.axisDirection = Enums.Axes.X;
        }
          break;

        case BoxVolume.ManipulationDirection.POS_Y:
        case BoxVolume.ManipulationDirection.NEG_Y:
        {
          this.handleOriginalScale = HANDLES_OPTIONS.HANDLE_Y_SCALE.clone ();
          this.axisDirection = Enums.Axes.Y;
        }
          break;

        case BoxVolume.ManipulationDirection.POS_Z:
        case BoxVolume.ManipulationDirection.NEG_Z:
        {
          this.handleOriginalScale = HANDLES_OPTIONS.HANDLE_Z_SCALE.clone ();
          this.axisDirection = Enums.Axes.Z;
        }
          break;

        default:
        {
          throw new Error ("Unknown transformation direction.");
        }
          break;
      }
    }

    /////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////

    EventReceiver.call (this, appControl,
      {
        canReceiveEvents: parentBoxVolume.canReceiveEvents,
      });

    /////////////////////////////////////
    // GLYPHS
    /////////////////////////////////////

    /**
     * Glyph that is used to visualize the handle.
     *
     * @type {HandleGlyph}
     */
    this.handleGlyph = new HandleGlyph (
      {
        ownerObject: this,
        placement: this,
        masterCamera: masterCamera,
        appControl: appControl,
        uiInterfaceForViewer: uiInterfaceForViewer,
        applicationWindow: applicationWindow,
        options: HandleGlyph.Options.LimitboxHandleOptions,
        store: store,
      });

    // mixin
    GlyphManager.call (this,
      {
        sceneNodeForGlyphs: scene,

        // no caption for the handler
        displayCaption: false,

        visualizationGlyph: this.handleGlyph,
      });

    /////////////////////////////////////////////////
    // GUIDE LINE (RESIZING/MOVING)
    /////////////////////////////////////////////////

    // (must be initialized as last since it needs handleGlyph etc.)
    /**
     * Guide line for resizing/moving in the manipulation direction of this
     * handle.
     *
     * @type {ResizeMoveGuideLine}
     * @private
     */
    this._resizeAndMoveGuideLine = new ResizeMoveGuideLine({
      appControl: appControl,
      masterCamera: masterCamera,
      ownerManipulationHandle: this,
      raycaster: raycasterForGuideLines,
      position: this.position,
      sceneDirection: this.sceneDirection,
      scene: this.parentBoxVolume.guideLinesSceneNode,
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // REGULAR UPDATE CALLBACK
  //////////////////////////////////////////////////////////////////////////////

  /**
   * This is regular callback which is present also in a lot of another objects.
   * It is called each frame and performs computations related to the handle
   * if necessary.
   */
  update (force)
  {
    if (!this.canReceiveEvents && !force)
    {
      return;
    }

    // if one of the nodes was updated, we have to update them all
    // (that's why we have this code in ManipulationHandle.update)
    if (this.parentBoxVolume.wasJustTransformed || force)
    {
      const transformationTarget = this.parentBoxVolume.box;

      const handleScale = this.handleGlyph.meshScale;

      handleScale.set
            (
              this.handleOriginalScale.x * (1 / transformationTarget.scale.x),
              this.handleOriginalScale.y * (1 / transformationTarget.scale.y),
              this.handleOriginalScale.z * (1 / transformationTarget.scale.z),
            );
    }

    // (must happen every time)
    // we need to have this.handleGlyph.mesh.scale to have all scales applied,
    // but that happens in glyph.update()!
    for (let glyph of this.glyphs)
    {
      glyph.update (force);
    }

    // update geometric stats
    // (have to be done on each view change or move/resize of handler)
    this.geometricStats.boxSize.multiplyVectors (
      this.handleGlyph.meshScaleWithoutTooBigSideAvoidanceScale,
      this.parentBoxVolume.box.scale
    );

    // watch out, now geometric stats do not take correction
    // of handler sizes into account
    if (this.parentBoxVolume.wasJustTransformed || force)
    {
      this.geometricStats.computeAllStats();
    }

    // (must happen every time)
    for (let glyph of this.glyphs)
    {
      if (glyph.ensureCorrectHandlerSize)
      {
        glyph.ensureCorrectHandlerSize ();
      }
    }

    // the guide line is visible either when the volume is being manipulated
    // with this handle, OR when it probably will be manipulated with this
    // handle (= user clicked on the handle, but hasn't started dragging yet)
    this._resizeAndMoveGuideLine.guideLineMesh.visible =
      (this.parentBoxVolume.isVolumeBeingManipulated() && this.parentBoxVolume.boxVolumeManipulation.getActiveHandle() === this) ||
      (this.parentBoxVolume.handleThatMayWillBeManipulatingWithBoxVolume === this);

    if (this._resizeAndMoveGuideLine.guideLineMesh.visible)
    {
      this._resizeAndMoveGuideLine.update();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * @param {Raycaster} raycaster
   * @param {*[]}       intersects
   */
  raycast (raycaster, intersects)
  {
    this.raycastGlyphs (raycaster, intersects);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets the appropriate mouse cursor either for moving or resizing of the
   * box volume.
   *
   * @private
   */
  _setCorrectCursorForBoxVolumeManipulation()
  {
    const manipulationType = this.parentBoxVolume.boxVolumeManipulation.findOutManipulationType();

    switch (manipulationType)
    {
      case BoxVolume.ManipulationType.MOVE:
      {
        this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.HANDLE_DRAG_MOVE);
      }
        break;

      case BoxVolume.ManipulationType.RESIZE:
      {
        this._uiInterfaceForViewer.getCursorManager().setCursor (this, CursorTypes.HANDLE_DRAG_RESIZE);
      }
        break;
    }
  }

  // We're actually changing cursors in onMouseDown and onMouseUp events rather
  // than drag events - it's better to indicate to the user the type of action
  // right at the time when he presses a mouse button down.

  onMouseDown (event)
  {
    // display different cursors based on how we're manipulating with the box
    // (note: we could have set this in event handlers for limitbox handles,
    // but we do it here... I forgot why... it's cleaner that way?)
    this._setCorrectCursorForBoxVolumeManipulation ();

    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseDown, event, this);
  }

  onMouseUp (event)
  {
    this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.DEFAULT);

    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseUp, event, this);
  }

  onMouseOver (event)
  {
    this.handleGlyph.highlight ();

    // Notice the third argument - that is necessary! Otherwise, the cursor
    // wouldn't be ever changed.
    this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.HANDLE_HOVER, false);

    HelpBar.displayHelpText (localization.volume__handleManipulation);

    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseOver, event, this);
  }

  onMouseOut (event)
  {
    this.handleGlyph.unhighlight ();

    // restore the default cursor
    this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.DEFAULT);

    HelpBar.displayHelpText();

    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseOut, event, this);
  }

  onMouseDragStart (event)
  {
    // it's important to DON'T check whether we're manipulating with the box,
    // since drag start event serves as an initiator to the manipulation
    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseDragStart, event, this);
  }

  onMouseDrag (event)
  {
    // (previously, we have been setting correct cursors here, but we have moved
    // this into onMouseDown event)

    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseDrag, event, this);
  }

  onMouseDragEnd (event)
  {
    // (previously, we have been setting default cursor here, but we have moved
    // this into onMouseUp event)

    this.fireEvent (this.parentBoxVolume, EventTypes.onMouseDragEnd, event, this);
  }

  //////////////////////////////////////////////////////////////////////////////
  // MOVING/RESIZING VOLUME
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Must be called before each resize/move action, i.e. at the start of
   * each drag.
   */
  initMoveOrResizeTarget()
  {
    this._resizeAndMoveGuideLine.initRaycasting ();
  }

  /**
   * The functions that actually performs move/resize of the box volume.
   *
   * @param {ManipulationType} transformationChangeType
   */
  moveOrResizeTarget (transformationChangeType)
  {
    //////////////////////////////////////////////////////////////////////
    // FIND INTERSECTION WITH GUIDE LINE
    //////////////////////////////////////////////////////////////////////

    const intersection = this._resizeAndMoveGuideLine.raycastForGuideLineIntersection();

    if (!intersection)
    {
      return;
    }

    const lastIntersectionPrev = this._resizeAndMoveGuideLine.lastIntersection.clone();

    this._resizeAndMoveGuideLine.lastIntersection.copy (intersection);

    //////////////////////////////////////////////////////////////////////
    // COMPUTE DIFF VECTORS
    //////////////////////////////////////////////////////////////////////

    // the amount of move/resize is determined by the difference between the
    // current and last intersections with the guide line (world units)
    const diffIntersections = lastIntersectionPrev.clone().sub(intersection);

    const scaleDiff = diffIntersections.clone()
      .applyQuaternion(this.parentBoxVolume.box.quaternion.clone().inverse())
      .multiply(this.sceneDirection);

    const positionDiff = scaleDiff.clone()
      .applyQuaternion(this.parentBoxVolume.box.quaternion);

    if (transformationChangeType === BoxVolume.ManipulationType.RESIZE)
    {
      // when we're resizing the target, we want position diff to be half of
      // its size
      positionDiff.multiplyScalar(0.5);
    }

    if (
      (this.manipulationDirection === BoxVolume.ManipulationDirection.NEG_X) ||
      (this.manipulationDirection === BoxVolume.ManipulationDirection.NEG_Y) ||
      (this.manipulationDirection === BoxVolume.ManipulationDirection.NEG_Z)
    )
    {
      // we have to invert the position difference vector if we are changing
      // along negative axes to achieve desired direction
      positionDiff.multiplyScalar (-1);
    }

    //////////////////////////////////////////////////////////////////////
    // RESIZE, MOVE
    //////////////////////////////////////////////////////////////////////

    // (see the docs at the end of the file for explanation of principles how
    //  we resize/move the box)

    const transformationTarget = this.parentBoxVolume.box;

    this._tmp_transformationTargetOrigPosition.copy (transformationTarget.position);
    this._tmp_transformationTargetOrigScale.copy (transformationTarget.scale);

    switch (transformationChangeType)
    {
      case BoxVolume.ManipulationType.MOVE:
      {
        transformationTarget.position.sub (positionDiff);
      }
        break;

      case BoxVolume.ManipulationType.RESIZE:
      {
        transformationTarget.position.sub (positionDiff);
        transformationTarget.scale.add (scaleDiff);

        this._ensureBoxTargetIsAboveMinScale (transformationTarget,
          scaleDiff, positionDiff,
          lastIntersectionPrev, BoxVolume._Settings.MIN_ALLOWED_SCALE);
      }
        break;
    }

    this.parentBoxVolume.wasJustTransformed = true;
  }

  /**
   * Makes sure that the box won't have smaller than allowed minimum scale (size).
   * Used from .moveOrResizeTarget().
   *
   * @param {SceneGraphNode}  transformationTarget  (i.e. a box)
   * @param {Vector3}         scaleDiff             computed in .moveOrResizeTarget()
   * @param {Vector3}         positionDiff          computed in .moveOrResizeTarget()
   * @param {Vector3}         lastIntersectionPrev  computed in .moveOrResizeTarget()
   * @param {number}          minScale              minimum allowed scale for transformation target (box), same for all axes
   * @private
   */
  _ensureBoxTargetIsAboveMinScale (
    transformationTarget,
    scaleDiff, positionDiff, lastIntersectionPrev, minScale
  )
  {
    // restore original scale if the new scale is below allowed threshold
    if ((transformationTarget.scale.x < minScale) ||
      (transformationTarget.scale.y < minScale) ||
      (transformationTarget.scale.z < minScale)
    )
    {
      const wasBelowScale = this._isBelowMinScale;

      this._isBelowMinScale = true;

      // restore initial values of the position and scale
      transformationTarget.position.copy (this._tmp_transformationTargetOrigPosition);
      transformationTarget.scale.copy (this._tmp_transformationTargetOrigScale);

      // if the target was already below the scale (i.e. it was below the scale
      // in previous frame), we just restore the previous last intersection
      // (the value of such intersection was computed by running the else
      // branch of this if in one of previous frames)
      if (wasBelowScale)
      {
        this._resizeAndMoveGuideLine.lastIntersection.copy (lastIntersectionPrev);
      }
      // the target has just got below the scale (in this frame)
      else
      {
        // The used diffs caused box to get under minimum allowed scale.
        // We need to compute new diffs which will cause box to have exactly
        // the minimum allowed scale limit (we MUST compute new diffs,
        // we cannot just set box scale to the minimum scale - we need to know
        // how the position shall be altered).
        // The question:
        // What is the value of scaleDiff that will cause the box to have
        // min scale?
        // We don't want to compute scaleDiff (and positionDiff) all over again,
        // we already have their values (with correct rotation and such!),
        // we just need to make them a little smaller by some coefficient.
        // The goal is to compute such coefficient that will produce
        // new diffs that will yield the min scale for the box.

        let a;
        switch (this.manipulationDirection)
        {
          case BoxVolume.ManipulationDirection.POS_X:
          case BoxVolume.ManipulationDirection.NEG_X:
          {
            // Example with example values:

            // minScale = 1.0, same for all axes
            // scaleDiff = (-10.0, 0, 0), always have only one non-zero component
            // transformationTarget.scale = (3.0, 12.0, 15.0)
            // (1.0 - 3.0) / 10.0
            // -2.0 / -10.0 = 0.2
            // The desired coefficient is 0.2 - we'll use that to obtain new
            // diffs.

            a = (minScale - transformationTarget.scale.x) / scaleDiff.x;
          }
            break;

          case BoxVolume.ManipulationDirection.POS_Y:
          case BoxVolume.ManipulationDirection.NEG_Y:
          {
            a = (minScale - transformationTarget.scale.y) / scaleDiff.y;
          }
            break;

          case BoxVolume.ManipulationDirection.POS_Z:
          case BoxVolume.ManipulationDirection.NEG_Z:
          {
            a = (minScale - transformationTarget.scale.z) / scaleDiff.z;
          }
            break;
        }

        const scaleDiffNew = scaleDiff.clone().multiplyScalar(a);
        const positionDiffNew = positionDiff.clone().multiplyScalar(a);

        // move and resize with new diffs
        transformationTarget.position.sub (positionDiffNew);
        transformationTarget.scale.add (scaleDiffNew);

        // ok, we moved and resized successfully, but we don't know the
        // intersection with the guide line (which we normally get from
        // raycasting the guide line), since our move and resize
        // was "constructed". But it's easy to find out: we will assign the
        // current handle glyph world position as the
        // intersection - we can do this, because the handle glyph lies on
        // the guide line (the guide line goes straight through the glyph's
        // center).

        // important! We need to update the parent box volume since we just
        // changed it's position and scale. Otherwise, the next command that
        // retrieves world position would yield incorrect result.
        this.parentBoxVolume.update(true);

        const intersection = this.handleGlyph.glyphMesh.getWorldPosition(new Vector3());
        this._resizeAndMoveGuideLine.lastIntersection.copy (intersection);
      }
    }
    else
    {
      this._isBelowMinScale = false;
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @type {number}
   * @private
   */
  static _cntInstances = 0;

  /**
   * @type {{ModificationHandles: {HANDLE_X_SCALE: Vector3, HANDLE_Y_SCALE: Vector3, HANDLE_Z_SCALE: Vector3}}}
   * @private
   */
  static _Settings =
    {
      ModificationHandles:
        {
          HANDLE_X_SCALE: new Vector3 (
            HANDLE_SMALLER_SIDE_SCALE,
            HANDLE_BIGGER_SIDE_SCALE,
            HANDLE_BIGGER_SIDE_SCALE,
          ),

          HANDLE_Y_SCALE: new Vector3 (
            HANDLE_BIGGER_SIDE_SCALE,
            HANDLE_SMALLER_SIDE_SCALE,
            HANDLE_BIGGER_SIDE_SCALE,
          ),

          HANDLE_Z_SCALE: new Vector3 (
            HANDLE_BIGGER_SIDE_SCALE,
            HANDLE_BIGGER_SIDE_SCALE,
            HANDLE_SMALLER_SIDE_SCALE,
          ),

          // note: appearance of handles is specified in HandleGlyph.js
        }
    };
}

Object.assign (ManipulationHandle.prototype,
  EventReceiver.prototype,
  GlyphManager.prototype,
);

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////
// TARGET RESIZING - .moveOrResizeTarget()
////////////////////////////////////////////

// When we want to change size of the target (e.g. volume box),
// we have 2 options:
//
// 1) Modify the target geometry directly
// - quite uncomfortable, a lot of re-computations
// - bigger potential for fuckup
//
// 2) Modify the target's transformation matrix
//  - a somewhat less uncomfortable and more flexible
//  - the trick of resizing to one side of the box is that we scale
//    the entire box AND change it's position simultaneously
//  - by scaling the box, both sides became longer, but by translating to
//    one side, the final result is that it appears that only desired side
//    of the box was resized
//  - the equation for resizing (e.g. in x direction)
//    is: position.x = position.x + deltaX/2
//
// Example:
//
// <- direction of -x, direction of +x ->
//
// -10 -5  0  5  10  15  20  25  30
//      --------------
//      |     o      |
//      |------------|
//
//   The position (i.e. center) of the target (o) is on the x-position 5.
//
//   Now we want to increase in the direction of +x (to right) by 10 .
//
//   This is the result after scaling (adding deltaX to target.scale):
//
// -10 -5  0  5  10  15  20  25  30
//  ----------------------
//  |         o          |
//  |--------------------|
//
//   Bad, since the scaling caused each side to increase by 5, not one
//   side to 10.
//   Now the translation comes into the play, this is the result after
//   translation of deltaX/2 = 10/2 = +5:
//
// -10 -5  0  5  10  15  20  25  30
//      ----------------------
//      |         o          |
//      |--------------------|
//
//   Now that's what we have wanted. What essentially happened is that we
//   have shifted the origin, making the illusion that only one side has
//   been resized.
//   Compare the third ASCII image (above) with the first ASCII image to
//   see that the box indeed visually resized only in one direction.
//

// (in the code, the naming is:
// scaleDiff = deltaX, positionDiff = deltaX/2;
// also the ordering of translation/scale is little different
// due to the implementation reasons)

////////////////////////////////////////////////////////////////////////////////

export {BoxVolume, ManipulationHandle};
