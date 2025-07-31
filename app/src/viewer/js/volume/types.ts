import {Mesh, Plane} from "three";
import {MasterRenderer} from "../renderer/MasterRenderer";
import {BoxVolume} from "./BoxVolume";
import {DrawnOverScenes, MainScene} from "../../../types/types";
import {
  Serializable} from "../../../store/state/types/serializedObjectsTypes";
import {Selector} from "reselect";
import {AppState} from "../../../store/state/definition/AppState";
import {
  concreteSerializableObjectSelector} from "../../../store/selectors/types";
import {serializableObjectOfTypeByUuidSelector} from "../../../store/selectors/types";
import {
  SBoxVolume,
  SBoxVolumePlain, SLimitbox
} from "../../../store/state/types/volumes/boxVolumeTypes";

////////////////////////////////////////////////////////////////////////////////

export type BoxVolumeOpts =
  {
    /**
     * Scene node where the manipulation handle glyphs etc. will be added.
     */
    scene: DrawnOverScenes,

    /**
     * Scene node where wireframe and box mesh will be added.
     */
    sceneMain: MainScene,

    appControl: BoxVolume["_appControl"],
    masterCamera: BoxVolume["_masterCamera"],
    masterRenderer: MasterRenderer,
    picking: BoxVolume["_picking"],
    uiInterfaceForViewer: BoxVolume["_uiInterfaceForViewer"],
    applicationWindow: BoxVolume["_applicationWindow"],
    objectManager: BoxVolume["_objectManager"],

    // FIXME remove? We don't use it anymore. It's grabbed from serializedObject.
    // initial visibility definition of the volume
    visible: boolean,

    /**
     * Whether the box volume should display its caption that contains
     * value of box volume.
     */
    displayCaption: boolean,

    /**
     * Definition of glyph used for box manipulation handles.
     */
    handleGlyphOptions: object, // FIXME type

    /**
     * Instance (!!!) of the mesh that will be used for visualization of
     * the box.
     */
    boxMesh: Mesh,
    store: BoxVolume["_store"],
    cameraTarget: BoxVolume["_cameraTarget"],


    // TODO probably extract the following two properties to general type
    /**
     * Object that is used for initialization of the box volume. It isn't
     * necessarily exactly 100% same as object that would be retrieved by
     * executing serializedObjectSelector! Although, it will be usually very
     * similar. It's created by copying the current serialized object from
     * definition and possibly adding/removing/modifying some properties for the
     * purpose of object initialization.
     */
    serializedObjectForInitialization: SBoxVolume,

    /**
     * @see Serializable._serializedObjectSelector
     */
    serializedObjectSelector: concreteSerializableObjectSelector<SBoxVolume>,
  };

export type BoxVolumePlainOpts = BoxVolumeOpts &
  {
    serializedObjectForInitialization: SBoxVolumePlain,
    serializedObjectSelector: concreteSerializableObjectSelector<SBoxVolumePlain>,
  };

export type LimitboxOpts = BoxVolumeOpts &
  {
    serializedObjectForInitialization: SLimitbox,
    serializedObjectSelector: concreteSerializableObjectSelector<SLimitbox>,
  };

/**
* Types of possible manipulations with box volume.
*/
export enum BoxManipulationTypes
{
  RESIZE,
  MOVE,
  // (rotation is handled by three.js rotation transform controls)
}

/**
 * Possible directions of manipulations (+ and - direction for each
 * axis, so 6 in total).
 */
export enum BoxManipulationDirections
{
  POS_X,
  NEG_X,

  POS_Y,
  NEG_Y,

  POS_Z,
  NEG_Z,
}

/**
 * Definitions of 6 clip planes of box. In other words, definition of planes
 * that form 6 box faces. Used for clipping application objects using three.js
 * clipping.
 */
export type BoxClipPlanes =
  {
    CLIP_PLANE_LEFT: Plane,
    CLIP_PLANE_RIGHT: Plane,

    CLIP_PLANE_TOP: Plane,
    CLIP_PLANE_BOTTOM: Plane,

    CLIP_PLANE_FRONT: Plane,
    CLIP_PLANE_BACK: Plane,
  };
