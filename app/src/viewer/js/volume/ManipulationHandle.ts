import {GlyphManagerMixin} from "../glyphs/GlyphManagerMixin";
import {EventfulMixin} from "../control/EventfulMixin";
import {EventfulEvents, EventTypes} from "../control/EventTypes";
import {Intersection, Raycaster, Vector3} from "three";
import {BoxGeometricStats} from "../other/BoxGeometricStats";
import {Axes} from "../../../types/enums";
import {HandleGlyph} from "../glyphs/HandleGlyph";
import {
  raycasterForGuideLines,
  ResizeMoveGuideLine
} from "./ResizeMoveGuideLine";
import {CursorTypes} from "../../../ui/js/other/ViewerCursorManager/ViewerCursorManager";
import {EventInfo} from "../control/EventInfo";
import {HelpBar} from "../../../ui/js/components/HelpBar/HelpBar";
import {localization} from "../../../ui/js/other/Localization/Localization";
import {
  BoxVolume,
  MIN_ALLOWED_BOX_SCALE
} from "./BoxVolume";
import {
  BoxManipulationDirections,
  BoxManipulationTypes
} from "./types";
import {
  DrawnOverScenes,
  Positionable,
  SceneGraphNode
} from "../../../types/types";
import {UiInterfaceForViewer} from "../../../ui/js/other/CommunicationInterfaces/UiInterfaceForViewer";
import {MasterCamera} from "../view/MasterCamera";
import {Picking} from "../picking/Picking";
import {Controller} from "../control/Controller";
import {
  BoxManipulationDirectionsVectors,
  BoxManipulationHandleScales
} from "./boxVolumeUtils";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {Store} from "redux";

////////////////////////////////////////////////////////////////////////////////

type ManipulationHandleOpts =
  {
    /**
     * Scene node where the handle glyphs and meshes will be added.
     */
    scene: SceneGraphNode,

    appControl: ManipulationHandle["_appControl"],
    picking: ManipulationHandle["_picking"],
    masterCamera: ManipulationHandle["_masterCamera"],
    uiInterfaceForViewer: ManipulationHandle["_uiInterfaceForViewer"],
    applicationWindow: ApplicationWindow,

    /**
     * [DEV]
     */
    name: string,

    /**
     * position of the handle.
     */
    position: Vector3,

    /**
     * Defines direction in which the handle will manipulate with the parent
     * box volume.
     */
    manipulationDirection: BoxManipulationDirections,

    /**
     * Definition of glyph used for the manipulation handle.
     */
    handleGlyphOptions: object, // FIXME type

    /**
     * Box volume that owns the handle; handle will manipulate this box volume.
     */
    parentBoxVolume: BoxVolume,
    store: Store,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Handle which allows us to manipulate size and position of a box volume.
 */
class ManipulationHandle extends GlyphManagerMixin (EventfulMixin ()) implements EventfulEvents, Positionable
{
  /////////////////////////////////////////////////
  // APP REFERENCES
  /////////////////////////////////////////////////

  private _appControl: Controller;
  private _picking: Picking;
  private _masterCamera: MasterCamera;
  private _uiInterfaceForViewer: UiInterfaceForViewer;

  ///////////////////////////////////////////////
  // GENERAL
  ///////////////////////////////////////////////

  /**
   * [DEV]
   */
  private __name: string;

  /**
   * [DEV] Internal id.
   */
  id = ManipulationHandle._cntId++;

  /**
   * Position of the handle.
   */
  position: Vector3;

  ///////////////////////////////////////////////
  // HANDLE INFO
  ///////////////////////////////////////////////

  private readonly _geometricStats = new BoxGeometricStats ();

  /**
   * Into which graph this node belongs.
   */
  private readonly _parentBoxVolume: BoxVolume;

  /////////////////////////////////////////////////
  // MANIPULATION STATE VARIABLES
  /////////////////////////////////////////////////

  /**
   * Position of the transformation target at the beginning of the current
   * invocation of .moveOrResizeBox().
   */
  private readonly _tmp_transformationTargetOrigPosition = new Vector3 ();

  /**
   * Scale of the transformation target at the beginning of the current
   * invocation of .moveOrResizeBox().
   */
  private readonly _tmp_transformationTargetOrigScale = new Vector3 ();

  /**
   * Indicates whether the parent box was smaller than allowed minimum scale
   * in the previous frame.
   *
   * @see ManipulationHandle#_ensureBoxTargetIsAboveMinScale
   */
  private _parentBoxIsBelowMinScale = false;

  /////////////////////////////////////////////////
  // HANDLE MANIPULATION DEFINITION
  /////////////////////////////////////////////////

  /**
   * In which direction the handle changes stuff (positive/negative X, Y, Z).
   */
  private readonly _manipulationDirection: BoxManipulationDirections;

  /**
   * Similar to ._manipulationDirection, but this time without
   * positive/negative property, because sometimes we don't care about
   * direction, but we care about if it's X, Y or Z.
   *
   * @see ManipulationHandle#_manipulationDirection
   */
  private readonly _manipulationAxis: Axes;

  /**
   * Vector representation of ._manipulationDirection, e.g. (1,0,0) for
   * positive X.
   *
   * @see ManipulationHandle#_manipulationDirection
   */
  private readonly _sceneDirection: Vector3;

  /**
   * The original scale (size) of the handle. We need to remember it since we
   * adjust handle size depending on the size of corresponding box face etc.
   */
  private readonly _handleOriginalScale: Vector3;

  /////////////////////////////////////
  // GLYPHS
  /////////////////////////////////////

  /**
   * Glyph that is used to visualize the handle.
   */
  private readonly _handleGlyph: HandleGlyph;

  /////////////////////////////////////////////////
  // GUIDE LINE (RESIZING/MOVING)
  /////////////////////////////////////////////////

  /**
   * Guide line for resizing/moving in the manipulation direction of this
   * handle.
   */
  private readonly _resizeAndMoveGuideLine: ResizeMoveGuideLine;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 scene,
                 appControl,
                 picking,
                 masterCamera,
                 uiInterfaceForViewer,
                 applicationWindow,
                 name,
                 position,
                 manipulationDirection,
                 handleGlyphOptions,
                 parentBoxVolume,
                 store,
               }: ManipulationHandleOpts)
  {
    super ();

    /////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////

    this._appControl = appControl;
    this._picking = picking;
    this._masterCamera = masterCamera;
    this._uiInterfaceForViewer = uiInterfaceForViewer;

    ///////////////////////////////////////////////
    // GENERAL
    ///////////////////////////////////////////////

    // [DEV]
    this.__name = `${name} [${this.id}]`;

    this.position = position;

    ///////////////////////////////////////////////
    // HANDLE VARIABLES
    ///////////////////////////////////////////////

    this._parentBoxVolume = parentBoxVolume;

    /////////////////////////////////////////////////
    // HANDLE MANIPULATION DEFINITION
    /////////////////////////////////////////////////

    this._manipulationDirection = manipulationDirection;

    // pick a correct direction depending on our manipulation direction
    this._sceneDirection = BoxManipulationDirectionsVectors[this._manipulationDirection].clone();

    switch (this._manipulationDirection)
    {
      case BoxManipulationDirections.POS_X:
      case BoxManipulationDirections.NEG_X:
      {
        this._handleOriginalScale = BoxManipulationHandleScales.HANDLE_X_SCALE.clone ();
        this._manipulationAxis = Axes.X;
      }
        break;

      case BoxManipulationDirections.POS_Y:
      case BoxManipulationDirections.NEG_Y:
      {
        this._handleOriginalScale = BoxManipulationHandleScales.HANDLE_Y_SCALE.clone ();
        this._manipulationAxis = Axes.Y;
      }
        break;

      case BoxManipulationDirections.POS_Z:
      case BoxManipulationDirections.NEG_Z:
      {
        this._handleOriginalScale = BoxManipulationHandleScales.HANDLE_Z_SCALE.clone ();
        this._manipulationAxis = Axes.Z;
      }
        break;

      default:
      {
        throw new Error ("Unknown transformation direction.");
      }
        break;
    }

    /////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////

    this.initEventfulMixin (appControl,
      {
        canReceiveEvents: parentBoxVolume.canReceiveEvents,
      });

    /////////////////////////////////////
    // GLYPHS
    /////////////////////////////////////

    this._handleGlyph = new HandleGlyph (
      {
        ownerObject         : this,
        placement           : this,
        masterCamera        : masterCamera,
        appControl          : appControl,
        uiInterfaceForViewer: uiInterfaceForViewer,
        applicationWindow   : applicationWindow,
        options             : handleGlyphOptions,
        store               : store,
      });

    this.initGlyphManagerMixin (
      {
        sceneNodeForGlyphs: scene,

        // no caption for the handler
        displayCaption: false,

        visualizationGlyph: this._handleGlyph,
      });

    /////////////////////////////////////////////////
    // GUIDE LINE (RESIZING/MOVING)
    /////////////////////////////////////////////////

    // (must be initialized as last since it needs handleGlyph etc.)
    this._resizeAndMoveGuideLine = new ResizeMoveGuideLine ({
      appControl             : appControl,
      applicationWindow      : applicationWindow,
      masterCamera           : masterCamera,
      ownerManipulationHandle: this,
      raycaster              : raycasterForGuideLines,
      position               : this.position,
      sceneDirection         : this._sceneDirection,
      scene                  : this._parentBoxVolume.getGuideLinesSceneNode(),
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS  ---
////////////////////////////////////////////////////////////////////////////////

  getGeometricStats()
  {
    return this._geometricStats;
  }

  getParentBoxVolume()
  {
    return this._parentBoxVolume;
  }

  getManipulationAxis()
  {
    return this._manipulationAxis;
  }

  getHandleGlyph()
  {
    return this._handleGlyph;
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
   * (if necessary or forced).
   */
  update (force?: boolean)
  {
    if (!this.canReceiveEvents && !force)
    {
      return;
    }

    // if one of the nodes was updated, we have to update them all
    if (force)
    {
      const transformationTarget = this._parentBoxVolume.getBox();

      const handleScale: Vector3 = this._handleGlyph.meshScale;

      handleScale.set
                 (
                   this._handleOriginalScale.x * (1 / transformationTarget.scale.x),
                   this._handleOriginalScale.y * (1 / transformationTarget.scale.y),
                   this._handleOriginalScale.z * (1 / transformationTarget.scale.z),
                 );
    }

    // (must happen every time)
    // we need to have this._handleGlyph.mesh.scale to have all scales applied,
    // but that happens in glyph.update()!
    this.glyphs.forEach (glyph => glyph.update (force));

    // update geometric stats
    // (have to be done on each view change or move/resize of handler)
    this._geometricStats.boxSize.multiplyVectors (
      this._handleGlyph.meshScaleWithoutTooBigSideAvoidanceScale,
      this._parentBoxVolume.getBox().scale
    );

    // watch out, now geometric stats do not take correction
    // of handler sizes into account
    if (force)
    {
      this._geometricStats.computeAllStats ();
    }

    // (must happen every time)
    this.glyphs.forEach (glyph =>
    {
      if (glyph.ensureCorrectHandlerSize)
      {
        glyph.ensureCorrectHandlerSize ();
      }
    });

    // the guide line is visible either when the volume is being manipulated
    // with this handle, OR when it probably will be manipulated with this
    // handle (= user clicked on the handle, but hasn't started dragging yet)
    this._resizeAndMoveGuideLine.setGuideLineMeshVisibility (
      (this._parentBoxVolume.isVolumeBeingManipulated () && this._parentBoxVolume.boxVolumeManipulation.getActiveHandle () === this) ||
      (this._parentBoxVolume.handleThatMayWillBeManipulatingWithBoxVolume === this)
    );

    if (this._resizeAndMoveGuideLine.isGuideLineMeshVisible ())
    {
      this._resizeAndMoveGuideLine.update ();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  raycast (raycaster: Raycaster, intersects: Intersection[])
  {
    this.raycastGlyphs (raycaster, intersects);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets the appropriate mouse cursor either for moving or resizing of the
   * box volume.
   */
  private _setCorrectCursorForBoxVolumeManipulation ()
  {
    const manipulationType = this._parentBoxVolume.boxVolumeManipulation.findOutManipulationType ();

    switch (manipulationType)
    {
      case BoxManipulationTypes.MOVE:
      {
        this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.HANDLE_DRAG_MOVE);
      }
        break;

      case BoxManipulationTypes.RESIZE:
      {
        this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.HANDLE_DRAG_RESIZE);
      }
        break;
    }
  }

  // We're actually changing cursors in onMouseDown and onMouseUp events rather
  // than drag events - it's better to indicate to the user the type of action
  // right at the time when he presses a mouse button down.

  onMouseDown (event: EventInfo)
  {
    // display different cursors based on how we're manipulating with the box
    // (note: we could have set this in event handlers for limitbox handles,
    // but we do it here... I forgot why... it's cleaner that way?)
    this._setCorrectCursorForBoxVolumeManipulation ();

    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseDown, event, this);
  }

  onMouseUp (event: EventInfo)
  {
    this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.DEFAULT);

    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseUp, event, this);
  }

  onMouseOver (event: EventInfo)
  {
    this._handleGlyph.highlight ();

    // Notice the third argument - that is necessary! Otherwise, the cursor
    // wouldn't be ever changed.
    this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.HANDLE_HOVER, false);

    // FIXME [UI]
    HelpBar.displayHelpText (localization.volume__handleManipulation);

    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseOver, event, this);
  }

  onMouseOut (event: EventInfo)
  {
    this._handleGlyph.unhighlight ();

    // restore the default cursor
    this._uiInterfaceForViewer.getCursorManager ().setCursor (this, CursorTypes.DEFAULT);

    // FIXME [UI]
    HelpBar.displayHelpText ();

    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseOut, event, this);
  }

  onMouseDragStart (event: EventInfo)
  {
    // it's important to DON'T check whether we're manipulating with the box,
    // since drag start event serves as an initiator to the manipulation
    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseDragStart, event, this);
  }

  onMouseDrag (event: EventInfo)
  {
    // (previously, we have been setting correct cursors here, but we have moved
    // this into onMouseDown event)

    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseDrag, event, this);
  }

  onMouseDragAbort (event: EventInfo)
  {
    // This is a little hack because of the fact that RMB click usually means
    // drag abort, however, in manipulation handle case it means drag end.
    // See MouseControl#onMouseRightClick method for more info.
    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseDragEnd, event, this);
  }

  onMouseDragEnd (event: EventInfo)
  {
    // (previously, we have been setting default cursor here, but we have moved
    // this into onMouseUp event)

    this.fireEvent (this._parentBoxVolume, EventTypes.onMouseDragEnd, event, this);
  }

  //////////////////////////////////////////////////////////////////////////////
  // MOVING/RESIZING VOLUME
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Must be called before each resize/move action, i.e. at the start of
   * each drag.
   */
  initMoveOrResizeBox ()
  {
    this._resizeAndMoveGuideLine.initRaycasting ();
  }

  /**
   * The functions that actually performs move/resize of the box volume. See the
   * documentation for explanation of principle.
   *
   * @see [documentation] box_volume_transformation.md
   */
  moveOrResizeBox (transformationChangeType: BoxManipulationTypes)
  {
    //////////////////////////////////////////////////////////////////////
    // FIND INTERSECTION WITH GUIDE LINE
    //////////////////////////////////////////////////////////////////////

    const intersection = this._resizeAndMoveGuideLine.raycastForGuideLineIntersection ();

    if (!intersection)
    {
      return;
    }

    const lastIntersectionPrev = this._resizeAndMoveGuideLine.getCloneOfLastIntersection ();

    this._resizeAndMoveGuideLine.updateLastIntersection (intersection);

    //////////////////////////////////////////////////////////////////////
    // COMPUTE DIFF VECTORS
    //////////////////////////////////////////////////////////////////////

    // the amount of move/resize is determined by the difference between the
    // current and last intersections with the guide line (world units)
    const diffIntersections = lastIntersectionPrev.clone ().sub (intersection);

    const scaleDiff = diffIntersections.clone ()
                                       .applyQuaternion (this._parentBoxVolume.getBox().quaternion.clone ().inverse ())
                                       .multiply (this._sceneDirection);

    const positionDiff = scaleDiff.clone ()
                                  .applyQuaternion (this._parentBoxVolume.getBox().quaternion);

    if (transformationChangeType === BoxManipulationTypes.RESIZE)
    {
      // when we're resizing the target, we want position diff to be half of
      // its size
      positionDiff.multiplyScalar (0.5);
    }

    if (
      (this._manipulationDirection === BoxManipulationDirections.NEG_X) ||
      (this._manipulationDirection === BoxManipulationDirections.NEG_Y) ||
      (this._manipulationDirection === BoxManipulationDirections.NEG_Z)
    )
    {
      // we have to invert the position difference vector if we are changing
      // along negative axes to achieve desired direction
      positionDiff.multiplyScalar (-1);
    }

    //////////////////////////////////////////////////////////////////////
    // RESIZE, MOVE
    //////////////////////////////////////////////////////////////////////

    // (see the [documentation] for principle explanation)

    const transformationTarget = this._parentBoxVolume.getBox();

    this._tmp_transformationTargetOrigPosition.copy (transformationTarget.position);
    this._tmp_transformationTargetOrigScale.copy (transformationTarget.scale);

    switch (transformationChangeType)
    {
      case BoxManipulationTypes.MOVE:
      {
        transformationTarget.position.sub (positionDiff);
      }
        break;

      case BoxManipulationTypes.RESIZE:
      {
        transformationTarget.position.sub (positionDiff);
        transformationTarget.scale.add (scaleDiff);

        this._ensureBoxTargetIsAboveMinScale (transformationTarget,
          scaleDiff, positionDiff,
          lastIntersectionPrev, MIN_ALLOWED_BOX_SCALE);
      }
        break;
    }

    this._parentBoxVolume.flagWasTransformed();
  }

  /**
   * Makes sure that the box won't have smaller than allowed minimum scale (size).
   * Used from .moveOrResizeBox().
   *
   * @see ManipulationHandle#moveOrResizeBox
   *
   * @param transformationTarget  (i.e. a box)
   * @param scaleDiff             computed in .moveOrResizeBox()
   * @param positionDiff          computed in .moveOrResizeBox()
   * @param lastIntersectionPrev  computed in .moveOrResizeBox()
   * @param minScale              minimum allowed scale for transformation target (box), same for all axes
   */
  private _ensureBoxTargetIsAboveMinScale (
    transformationTarget: SceneGraphNode,
    scaleDiff: Vector3,
    positionDiff: Vector3,
    lastIntersectionPrev: Vector3,
    minScale: number,
  )
  {
    // restore original scale if the new scale is below the allowed threshold
    if (
      (transformationTarget.scale.x < minScale) ||
      (transformationTarget.scale.y < minScale) ||
      (transformationTarget.scale.z < minScale)
    )
    {
      const wasBelowScale = this._parentBoxIsBelowMinScale;

      this._parentBoxIsBelowMinScale = true;

      // restore initial values of the position and scale
      transformationTarget.position.copy (this._tmp_transformationTargetOrigPosition);
      transformationTarget.scale.copy (this._tmp_transformationTargetOrigScale);

      // if the target was already below the scale (i.e. it was below the scale
      // in previous frame), we just restore the previous last intersection
      // (the value of such intersection was computed by running the else
      // branch of this if in one of previous frames)
      if (wasBelowScale)
      {
        this._resizeAndMoveGuideLine.updateLastIntersection (lastIntersectionPrev);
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
        switch (this._manipulationDirection)
        {
          case BoxManipulationDirections.POS_X:
          case BoxManipulationDirections.NEG_X:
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

          case BoxManipulationDirections.POS_Y:
          case BoxManipulationDirections.NEG_Y:
          {
            a = (minScale - transformationTarget.scale.y) / scaleDiff.y;
          }
            break;

          case BoxManipulationDirections.POS_Z:
          case BoxManipulationDirections.NEG_Z:
          {
            a = (minScale - transformationTarget.scale.z) / scaleDiff.z;
          }
            break;
        }

        const scaleDiffNew = scaleDiff.clone ().multiplyScalar (a);
        const positionDiffNew = positionDiff.clone ().multiplyScalar (a);

        // move and resize with new diffs
        transformationTarget.position.sub (positionDiffNew);
        transformationTarget.scale.add (scaleDiffNew);

        // Ok, we moved and resized successfully, but we don't know the
        // intersection with the guide line (which we normally get from
        // raycasting the guide line), since our move and resize
        // was "constructed". But it's easy to find out: we will assign the
        // current handle glyph world position as the
        // intersection - we can do this, because the handle glyph lies on
        // the guide line (the guide line goes straight through the glyph's
        // center).

        // IMPORTANT! We need to update the parent box volume since we just
        // changed it's position and scale. Otherwise, the next command that
        // retrieves world position would yield incorrect result.
        this._parentBoxVolume.update (true);

        const intersection = this._handleGlyph.glyphMesh.getWorldPosition (new Vector3 ());
        this._resizeAndMoveGuideLine.updateLastIntersection (intersection);
      }
    }
    else
    {
      this._parentBoxIsBelowMinScale = false;
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV]
   */
  private static _cntId = 0;
}

////////////////////////////////////////////////////////////////////////////////

export {ManipulationHandle};
