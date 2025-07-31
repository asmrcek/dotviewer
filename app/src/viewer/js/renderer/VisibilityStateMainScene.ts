import {PointCloud} from "../pointcloud/PointCloud";
import {isRenderableObject} from "./types";
import {Scene} from "three";
import {RenderableObject} from "./types";

////////////////////////////////////////////////////////////////////////////////

export enum SceneVisibilityModes
{
  /**
   * Standard, default visibility mode, which allows for all objects in the
   * scene to be visible. In other words, it doesn't change visibilities.
   */
  ALLOW_VISIBILITY_ALL,

  /**
   * Allows only point cloud to be visible. That doesn't mean that when this
   * mode is activated, the point cloud will became visible! The point cloud
   * will retain its current visibility, whatever that is. However, every other
   * renderable object in the scene will became hidden.
   */
  ALLOW_VISIBILITY_POINT_CLOUD_ONLY,

  /**
   * Allows only application objects (limitbox etc.) to be visible. That doesn't
   * necessarily mean that when this mode is activated, application objects will
   * became visible. No, they will retain their current visibilities, whatever
   * they are. However, every other renderable object in the scene that is not
   * an application object (which is, in our case, only the point cloud) will
   * became hidden.
   */
  ALLOW_VISIBILITY_APPLICATION_OBJECTS_ONLY,
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Encapsulates the current "visibility definition" of the main scene with point
 * cloud. Provides methods to show/hide only the point cloud, or only the
 * application objects - such feature is necessary for rendering of the
 * main scene.
 */
class VisibilityStateMainScene
{
  private readonly _pointCloud: PointCloud;
  private readonly _scenePointCloud: Scene;

  private _activeVisibilityMode: SceneVisibilityModes = SceneVisibilityModes.ALLOW_VISIBILITY_ALL;

  /**
   * Stores values of .visible property of scene objects before the currently
   * active visibility definition was activated. Used when we need to restore the
   * original visibilities.
   */
  private _origRenderableObjectsVisibilities = new Map<RenderableObject | PointCloud, boolean>();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      pointCloud,
      scenePointCloud,
    }:
      {
        pointCloud: VisibilityStateMainScene["_pointCloud"],
        scenePointCloud: VisibilityStateMainScene["_scenePointCloud"],
      })
  {
    this._pointCloud = pointCloud;
    this._scenePointCloud = scenePointCloud;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Activates given visibility mode (i.e. changes visibilities of objects in
   * the scene) and executes the given callback that does rendering.
   *
   * @param newVisibilityMode
   * @param renderCallback      typically a callback that performs a rendering (WebGLRenderer.render(), GeneralRenderer.renderIntoRenderTarget() etc.)
   * @see WebGLRenderer#render
   * @see GeneralRenderer#renderIntoRenderTarget
   */
  setVisibilityMode (newVisibilityMode: SceneVisibilityModes, renderCallback: Function)
  {
    if (newVisibilityMode !== this._activeVisibilityMode)
    {
      this._restoreSceneVisibilities ();

      this._changeSceneVisibilities (newVisibilityMode);

      this._activeVisibilityMode = newVisibilityMode;
    }

    renderCallback ();
  }

  /**
   * Changes visibilities of objects in the scene depending on the given
   * mode.
   */
  private _changeSceneVisibilities (visibilityMode: SceneVisibilityModes)
  {
    switch (visibilityMode)
    {
      case SceneVisibilityModes.ALLOW_VISIBILITY_ALL:
      {
        // nothing needs to be done, we allow visibility of everything, so
        // it's not needed to hide anything, just leave it as is
      }
        break;

      case SceneVisibilityModes.ALLOW_VISIBILITY_POINT_CLOUD_ONLY:
      {
        // We temporarily hide the point cloud so it won't be
        // processed by the .traverseVisible() method. This ensures that only
        // non-pointcloud objects will processed.
        const pointCloudVisibleOrig = this._pointCloud.visible;
        this._pointCloud.visible = false;

        // Remember original visibilities of all (visible) renderable objects
        // (so we can restore them later), and hide them. Note that point cloud
        // was hidden in the previous step, so it won't show up during traversal,
        // which is what we need.
        this._scenePointCloud.traverseVisible(obj =>
        {
          if (isRenderableObject(obj))
          {
            this._origRenderableObjectsVisibilities.set (obj, obj.visible);
            obj.visible = false;
          }
        });

        // restore original point cloud visibility
        this._pointCloud.visible = pointCloudVisibleOrig;
      }
        break;

      case SceneVisibilityModes.ALLOW_VISIBILITY_APPLICATION_OBJECTS_ONLY:
      {
        // remember original visibility of point cloud and hide it

        this._origRenderableObjectsVisibilities.set (
          this._pointCloud,
          this._pointCloud.visible
        );

        this._pointCloud.visible = false;
      }
        break;
    }
  }

  /**
   * Restores original visibilities of objects that were
   * hidden in the ._changeSceneVisibilities().
   *
   * @see VisibilityStateMainScene#_changeSceneVisibilities
   */
  private _restoreSceneVisibilities ()
  {
    this._origRenderableObjectsVisibilities.forEach ((origVisible, obj) =>
    {
      obj.visible = origVisible;
    });

    this._origRenderableObjectsVisibilities.clear();
  }
}

////////////////////////////////////////////////////////////////////////////////

export {VisibilityStateMainScene};
