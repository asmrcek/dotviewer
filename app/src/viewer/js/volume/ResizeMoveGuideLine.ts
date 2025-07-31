import {
  LINE_SEGMENT_GRAY_MATERIAL,
} from "../other/VisualizationAppearance";
import {
  Geometry,
  Line,
  LineMaterialType,
  Raycaster,
  Vector2,
  Vector3
} from "three";
import {
  convertScreenCoordToNdc,
  projectPointToScreen
} from "../utils/RenderingUtils";
import {Controller} from "../control/Controller";
import {MasterCamera} from "../view/MasterCamera";
import {ManipulationHandle} from "./ManipulationHandle";
import {SceneGraphNode} from "../../../types/types";
import {Intersection} from "three/three-core";
import {ApplicationWindow} from "../renderer/ApplicationWindow";

////////////////////////////////////////////////////////////////////////////////

/**
 * Raycaster that will be used for raycasting move/resize guide lines.
 * Since the user can drag only one box handle at once, one raycaster for all
 * guide lines (i.e. all boxes) will be sufficient.
 */
export const raycasterForGuideLines = new Raycaster ();

// This is necessary for bigger point clouds, otherwise it wouldn't be possible
// to drag along the guide line!
raycasterForGuideLines.linePrecision = 100000;

////////////////////////////////////////////////////////////////////////////////

type ResizeMoveGuideLineOpts =
  {
    appControl: ResizeMoveGuideLine["_appControl"],
    applicationWindow: ResizeMoveGuideLine["_applicationWindow"],
    masterCamera: ResizeMoveGuideLine["_masterCamera"],

    /**
     * Manipulation handle that owns the guide line.
     */
    ownerManipulationHandle: ResizeMoveGuideLine["_ownerManipulationHandle"],
    raycaster: ResizeMoveGuideLine["_raycaster"],

    /**
     * Material for guide line mesh.
     */
    material?: LineMaterialType,

    /**
     * Center position of the line (should be same as position of the owner
     * handle glyph).
     */
    position: Vector3,

    /**
     * Direction of the line.
     */
    sceneDirection: Vector3,

    /**
     * To which scene node the line mesh will be appended to; it should NOT be
     * the same scene node where owner manipulation handle is!!!
     */
    scene: SceneGraphNode,
  };

////////////////////////////////////////////////////////////////////////////////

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
  ////////////////////////////////////////////
  // APP REFERENCES
  ////////////////////////////////////////////

  private readonly _appControl: Controller;
  private readonly _applicationWindow: ApplicationWindow;
  private readonly _masterCamera: MasterCamera;
  private readonly _ownerManipulationHandle: ManipulationHandle;
  private readonly _raycaster: Raycaster;

  ////////////////////////////////////////////
  // GUIDE LINE MESH
  ////////////////////////////////////////////

  /**
   * The actual mesh used to display the guide line and used for raycasting.
   */
  private readonly _guideLineMesh: Line;

  /**
   * The world position of the adjusted end vertex of the guide line, i.e.
   * the vertex isn't exactly at the end of the line, it's at something like
   * 95% (100% being the true end vertex).
   */
  private _lineEndWorldAdjusted = new Vector3 ();

  ////////////////////////////////////////////
  // GUIDE LINE INTERSECTIONS
  ////////////////////////////////////////////

  /**
   * The last saved intersection with the guide line.
   */
  private readonly _lastIntersection = new Vector3 ();

  ////////////////////////////////////////////
  // SAFETY LINE
  ////////////////////////////////////////////

  /**
   * Normal vector of the raycasting "safety line", aka a and b in safety
   * line equation ax + by + c = 0.
   */
  private _safetyLineNormal = new Vector2 ();

  /**
   * Number term (c) in the equation ax + by + c = 0 of the raycasting
   * safety line.
   */
  private _safetyLineC = 0;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      appControl,
      applicationWindow,
      masterCamera,
      ownerManipulationHandle,
      raycaster,
      material = LINE_SEGMENT_GRAY_MATERIAL,
      position,
      sceneDirection,
      scene,
    }: ResizeMoveGuideLineOpts)
  {
    ////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////

    this._appControl = appControl;
    this._applicationWindow = applicationWindow;
    this._masterCamera = masterCamera;
    this._ownerManipulationHandle = ownerManipulationHandle;
    this._raycaster = raycaster;

    ////////////////////////////////////////////
    // GUIDE LINE MESH
    ////////////////////////////////////////////

    const guideLineGeometry = new Geometry();

    guideLineGeometry.vertices.push (
      new Vector3 ().copy (ownerManipulationHandle.position).add (sceneDirection).multiplyScalar (-1),
      new Vector3 ().copy (ownerManipulationHandle.position).add (sceneDirection).multiplyScalar (1));
    guideLineGeometry.verticesNeedUpdate = true;
    guideLineGeometry.computeBoundingSphere ();

    this._guideLineMesh = new Line (guideLineGeometry, material);
    this._guideLineMesh.visible = false;
    this._guideLineMesh.material.depthTest = false;
    // just to be sure, I suspect that if one vertex of line is outside frustum,
    // the whole line may be culled which would be bad
    this._guideLineMesh.frustumCulled = false;

    scene.add (this._guideLineMesh);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isGuideLineMeshVisible()
  {
    return this._guideLineMesh.visible;
  }

  setGuideLineMeshVisibility (visible: boolean)
  {
    this._guideLineMesh.visible = visible;
  }

  updateLastIntersection (intersection: Vector3)
  {
    this._lastIntersection.copy (intersection);
  }

  getCloneOfLastIntersection()
  {
    return this._lastIntersection.clone();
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
    const far = this._masterCamera.getCameraThree ().far;
    this._guideLineMesh.scale.set (far, far, far);

    // Guide line shouldn't be attached to the same node as the owner
    // manipulation handle because then the rendering of lines is sometimes
    // fucked up - they disappear in some viewing angles (wtf!).
    // This nuisance can be fixed by placing them in a different scene node
    // (that is child of the box volume), but because of that, we need to
    // synchronize the line placement with manipulation handle manually like
    // this.
    this._ownerManipulationHandle.getHandleGlyph().glyphMesh
        .getWorldPosition (this._guideLineMesh.position);

    this._ownerManipulationHandle.getHandleGlyph().glyphMesh
        .getWorldQuaternion (this._guideLineMesh.quaternion);

    this._masterCamera.flagPotentialVisualViewChangeByObject (this._guideLineMesh);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes 3D intersection point of input device and guide line, i.e.
   * where on the line "we are".
   *
   * @param   [webGlNdcCoord] NDC coordinates (screen/browser space, but in NDC system) where we shall raycast
   * @returns                 intersection point or null if no intersection occurs
   */
  private _raycastForGuideLineIntersection (webGlNdcCoord = this._appControl.getActiveMovableInputDevice().positionGlNdcCoord)
  {
    this._prepareRaycaster (webGlNdcCoord);

    const guideLineIntersection: Intersection[] = [];

    this._guideLineMesh.raycast (this._raycaster, guideLineIntersection);

    if (guideLineIntersection.length > 0)
    {
      // since we're raycasting only one object, we'll have at most one
      // intersection
      const intersection = guideLineIntersection[0].point;

      console.log("intersection: ", intersection);

      return intersection;
    }

    console.log("intersection: ", null);

    return null;
  }

  /**
   * Similar to ._raycastForGuideLineIntersection(), but intended for use
   * from box manipulation handle.
   *
   * @see ResizeMoveGuideLine#_raycastForGuideLineIntersection
   */
  raycastForGuideLineIntersection ()
  {
    return this._raycastForGuideLineIntersection ();

    // if (!this.isRaycastingSafe ())
    // {
    //   return this._lineEndWorldAdjusted.clone ();
    // }
    // else
    // {
    //   return this._raycastForGuideLineIntersection ();
    // }

    // Note: Raycasting in three.js r96 was improved, so we no longer need to
    // call .isRaycastingSafe() and we can
    // just return this._raycastForGuideLineIntersection ();, however, after
    // a little experimentation, I think the experience is better as it its.
    // With the current solution, if the user drags beyond the line, the box
    // face is still visible (although) small.
    // If we just return this._raycastForGuideLineIntersection ();, then
    // the box face will not be visible (because it will be "reduced" to
    // sub-pixel, thus not rendered).
  }

  /**
   * Sets up raycaster with the current input device coordinates and camera.
   */
  private _prepareRaycaster (webGlNdcCoord: Vector2)
  {
    this._raycaster.setFromCamera (webGlNdcCoord, this._masterCamera.getCameraThree ());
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
    const initialIntersection = this._raycastForGuideLineIntersection (this._appControl.getActiveMovableInputDevice().positionGlNdcCoord);

    if (!initialIntersection)
    {
      // This shouldn't happen, but if it does, assign position of handle
      // as the initial intersection. Note that we should never assign position
      // of handle if the intersection exists - the position of handle is valid
      // position on guide line, but the problem is that if the user dragged the
      // handle far from handle center (where its position is), the handle
      // position differs a little from the real intersection with guide line,
      // and it will cause an initial "jerk" during resize/move.
      this._lastIntersection.copy (this._ownerManipulationHandle.position
                                       .clone ()
                                       .applyMatrix4 (this._ownerManipulationHandle.getParentBoxVolume().getBox().matrixWorld)
      );
    }
    else
    {
      this._lastIntersection.copy (initialIntersection);
    }

    // Record the initial intersection of input device coordinate and guide line
    // (previously, we raycasted input device coordinates vs guide line, but
    // we found out that we can just use the position of the manipulation handle
    // since it's guaranteed to lie on the guide line)
    const initialPointOnLine = this._lastIntersection.clone ();

    const pointOnLineBrowserCoord = projectPointToScreen (
      initialPointOnLine,
      this._masterCamera.getCameraThree(),
      this._applicationWindow.displayWindowWidth,
      this._applicationWindow.displayWindowHeight
    );

    // Compute screen (browser) coordinate of guide line end vertex
    const lineEnd = (this._guideLineMesh.geometry as Geometry).vertices[1];
    const lineEndWorld = lineEnd.clone ().applyMatrix4 (this._guideLineMesh.matrixWorld);
    const lineEndBrowserCoord = projectPointToScreen (
      lineEndWorld,
      this._masterCamera.getCameraThree(),
      this._applicationWindow.displayWindowWidth,
      this._applicationWindow.displayWindowHeight
    );

    // Compute direction vector from the Initial Point to Line End
    // (both are in screen space).
    // However, actually we don't want the direction vector to go straight into
    // the Line End. We want it to go a little closer. Will be explained.
    const pointOnLineToLineEndAdjustedBrowserDir = lineEndBrowserCoord.clone ()
                                                                      .sub (pointOnLineBrowserCoord)
                                                                      .multiplyScalar (0.95);

    // Since we want an end vertex that is a little closer than original Line End,
    // we have to also recompute screen coordinate of Line End. We can use
    // the just-computed adjusted direction vector.
    const lineEndBrowserCoordAdjusted = pointOnLineBrowserCoord.add (pointOnLineToLineEndAdjustedBrowserDir);

    // We also have to recompute Line End world coordinates for our Adjusted
    // Line End. We know screen coord of Adjusted Line End, so we raycast
    // the guide line at that position - the obtained intersection will be
    // the world position we want to find.
    this._lineEndWorldAdjusted = this._raycastForGuideLineIntersection (
      convertScreenCoordToNdc (lineEndBrowserCoordAdjusted, this._applicationWindow.getDisplayWindowSize ())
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
    const c = -pointOnLineToLineEndAdjustedBrowserDir.dot (lineEndBrowserCoordAdjusted);

    // isn't necessary, but it's cleaner to normalize the "normal" vector so it
    // truly is a normal; since we normalize, we must also adjust the c term
    // accordingly so the equation is equivalent!
    this._safetyLineC = c / pointOnLineToLineEndAdjustedBrowserDir.length ();
    this._safetyLineNormal = pointOnLineToLineEndAdjustedBrowserDir.normalize ();

    // Note: As of three.js r96, three.js raycasting behaves well for our case.
    // However, we still use this solution for "cosmetic" purposes, see
    // .isRaycastingSafe().
  }

  /**
   * Checks whether raycasting of the guide line at the current input device
   * coordinates is safe, i.e. can be performed without three.js fucking it up.
   *
   * Note: As of three.js r96, this is no longer needed.
   */
  isRaycastingSafe ()
  {
    // Computing on which half-plane of the safety line does the the input device
    // browser coordinate lies.
    // We plug into the: (a,b).(x,y) + c
    const halfPlaneResult = this._safetyLineNormal.dot (this._appControl.getActiveMovableInputDevice().positionBrowserCoord) + this._safetyLineC;

    // coords lie beyond the safety line, raycasting isn't safe
    if (halfPlaneResult >= 0)
    {
      return false;
    }

    // coord lie before safety line, raycasting is safe
    return true;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ResizeMoveGuideLine};
