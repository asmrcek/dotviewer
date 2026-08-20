import {OrthographicCamera, Vector3} from "three";
import {MasterCamera} from "./MasterCamera";
import {ThreeCameras} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////
// PROJECTION MATRIX UPDATES
////////////////////////////////////////////////////////////////////////////////

/**
 * When any of these properties are changed, it's necessary to recompute
 * camera projection matrix.
 */
export const camPropertiesTriggeringProjMatrixUpdate = new Set<string> (
  [
    // -ortho-, -persp-

    // store sync: store -> app, maybe in some cases app -> store
    // direct set: yes, but it would be so rare occasions that we can find it in code
    "near",

    // same as near
    "far",

    // -persp-
    // store sync: no, computed dynamically
    // direct set: no, computed dynamically
    "aspect",

    // -persp-:
    // store sync: store -> app, don't need other way
    // direct set: no
    "fov",

    // -ortho-:
    // store sync: store -> app, don't need other way | so we're ok, we can flag view change in watch cb
    // (we have it as custom property on enhanced ortho cam)
    // direct set: yes, but using custom methods, so we can intercept
    "zoom",

    // -ortho-:
    // store sync: no, computed dynamically from screen size and zoom
    // direct set: no, only when init or screen resize/zoom change, and that's done via custom methods, so ok /we'll know about it/
    "left", "right", "top", "bottom"
  ]);

/**
 * Wraps passed three.js camera in a proxy that detects when a property that
 * influences camera projection matrix is changed.
 *
 * @see camPropertiesTriggeringProjMatrixUpdate
 */
export function proxifyThreeCameraForProjectionMatrixUpdates<T extends ThreeCameras> (masterCamera: MasterCamera, cameraThree: T)
{
  return new Proxy (cameraThree,
    {
      set (target, key, value, receiver)
      {
        // the property being set is among the properties after whose change
        // we should recompute projection matrix
        if (camPropertiesTriggeringProjMatrixUpdate.has (key as string))
        {
          // we don't invoke .updateProjectionMatrix() manually because we
          // want to batch calls to properties that affect projection matrix,
          // i.e. it may happen that multiple properties are changed at once,
          // and invoking the method here would cause unnecessary calls to
          // that method
          masterCamera.flagProjectionMatrixChange();
        }

        // perform the default action
        return Reflect.set (target, key, value, receiver);
      },

      get (target, key, receiver)
      {
        // if .updateProjectionMatrix() of the three.js camera is called,
        // we can reset the flag
        if (key === "updateProjectionMatrix")
        {
          masterCamera.unflagProjectionMatrixChange();
        }

        // perform the default action
        return Reflect.get (target, key, receiver);
      }
    });
}

////////////////////////////////////////////////////////////////////////////////
// SIDE VIEWS
////////////////////////////////////////////////////////////////////////////////

/**
 * Definition of camera's side views, i.e. which displacement vectors
 * should be used as arguments to the ._fitNodeToScreenAlongVector() method
 * that is used to produce side views.
 */
export type CameraSideView =
  {
    /**
     * Vector around which will used for the camera displacement to obtain
     * the desired view.
     */
    displacementVector: Vector3,
  };

export const CameraSideViews: { [sideViewName: string]: CameraSideView } =
  {
    TOP_VIEW:
      {
        displacementVector: new Vector3 (0, -1, 0),
      },

    BOTTOM_VIEW:
      {
        displacementVector: new Vector3 (0, 1, 0),
      },

    FRONT_VIEW:
      {
        displacementVector: new Vector3 (0, 0, -1),
      },

    BACK_VIEW:
      {
        displacementVector: new Vector3 (0, 0, 1),
      },

    RIGHT_VIEW:
      {
        displacementVector: new Vector3 (-1, 0, 0),
      },

    LEFT_VIEW:
      {
        displacementVector: new Vector3 (1, 0, 0),
      },
  };

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * @returns `true` if the ortho camera has classic "dummy" values of frustum size (`left: -1, right: 1, top: 1, bottom: 1`); useful for finding out whether the camera was changed since it has been created (because in practice, no ortho camera used for rendering a real scene has these dummy values)
 */
export function isOrthographicCameraWithDummyValues(camera: OrthographicCamera)
{
  if (camera.left !== -1) return false;
  if (camera.right !== 1) return false;
  if (camera.top !== 1) return false;
  if (camera.bottom !== -1) return false;

  return true;
}

/**
 * @returns a new instance of three.js orthographic camera initialized with classic "dummy" values of frustum size (`left: -1, right: 1, top: 1, bottom: 1`)
 */
export function createOrthographicCameraInitializedToDummyValues()
{
  return new OrthographicCamera(-1, 1, 1, -1);
}
