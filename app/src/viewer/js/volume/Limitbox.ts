import {
  Object3D,
  PlaneHelper,
  Vector3,
} from "three";
import {BoxVolume} from "./BoxVolume";
import {
  TRANSPARENT_UNIT_BOX_MESH,
} from "../other/VisualizationAppearance";
import {
  boxVolumePlainSelector, limitboxSelector,
  limitboxVisibleSelector
} from "../../../store/selectors/volumes/boxVolumesSelectors";
import {BOX_CLIP_PLANE_EPS, getBoxClipPlanesClone} from "./boxVolumeUtils";
import {BoxClipPlanes, BoxVolumeOpts, LimitboxOpts} from "./types";
import {ClipMode} from "../../../types/enums";
import {HandleGlyph} from "../glyphs/HandleGlyph";
import {limitboxActiveSelector} from "../../../store/selectors/volumes/boxVolumesSelectors";
import {
  Serializable} from "../../../store/state/types/serializedObjectsTypes";
import {SLimitbox} from "../../../store/state/types/volumes/boxVolumeTypes";

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents limitbox (aka clipbox) - box that is used to clip out parts of
 * the point cloud (either it clips /kills/ what is inside, or more usually,
 * what is outside).
 *
 * Currently we use only one limitbox, but the setup for multiple limitboxes
 * is present and it wouldn't require much work to make it work.
 */
class Limitbox extends BoxVolume implements Serializable<SLimitbox>
{
  public readonly isLimitbox = true;

  /**
   * For three.js clipping mechanism.
   *
   * @see Limitbox#_updateClippingPlanes
   */
  private _clippingPlanes = getBoxClipPlanesClone();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 scene,
                 sceneMain,
                 appControl,
                 masterCamera,
                 masterRenderer,
                 picking,
                 uiInterfaceForViewer,
                 applicationWindow,
                 objectManager,
                 visible,
                 // we don't want to show caption of limitbox
                 // (the caption contains the value of box volume... not needed in case of limitbox)
                 displayCaption = false,
                 handleGlyphOptions = HandleGlyph.Options.LimitboxHandleOptions,
                 boxMesh = TRANSPARENT_UNIT_BOX_MESH.clone(),
                 store,
                 cameraTarget,
                 serializedObjectForInitialization,
  }: LimitboxOpts)
  {
    super (
      {
        scene,
        sceneMain,
        appControl,
        masterCamera,
        masterRenderer,
        picking,
        uiInterfaceForViewer,
        applicationWindow,
        objectManager,
        displayCaption,
        visible,
        handleGlyphOptions,
        boxMesh,
        store,
        cameraTarget,

        serializedObjectForInitialization,
        serializedObjectSelector: () =>
        {
          return limitboxSelector (store.getState());
        },
      }
    );

    //////////////////////////////////////////

    if (serializedObjectForInitialization.active)
    {
      this.activateLimitbox();
    }
    else
    {
      this.deactivateLimitbox();
    }

    //////////////////////////////////////////
    // SUBSCRIPTIONS
    //////////////////////////////////////////

    // TODO Watch out - currently, we allow only one limitbox, but if multiple limitboxes were to be allowed, registering these subscriptions would be wrong,
    //      since then all limitboxes would react to them.

    this._storeWatcher.watchChange(
      {
        selector: limitboxActiveSelector,
        changeCallback: (value) =>
        {
          if (value)
          {
            this.activateLimitbox();
          }
          else
          {
            this.deactivateLimitbox();
          }
        },
        fireOnInit: !true,
        propertyName: "limitboxActive",
      });

    this._storeWatcher.watchChange(
      {
        selector: limitboxVisibleSelector,
        changeCallback: (value) =>
        {
          if (value)
          {
            this.showLimitbox();
          }
          else
          {
            this.hideLimitbox();
          }
        },
        fireOnInit: !true,
        propertyName: "limitboxVisible",
      });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Checks whether the limitbox influences point cloud clipping.
   */
  isLimitboxActive()
  {
    return limitboxActiveSelector (this._store.getState());
  }

  isBoxActive()
  {
    return this.isLimitboxActive();
  }

  /**
   * Checks whether the limitbox is visually visible.
   */
  isLimitboxVisible()
  {
    return limitboxVisibleSelector (this._store.getState());
  }

  isBoxVisible()
  {
    return this.isLimitboxVisible();
  }

  /**
   * Utility method for returning inverse matrix that represents volume's box.
   * Used for clipping points by limitbox in point cloud shader.
   *
   * @see Vertex Shader: pointcloud.vs
   */
  getMatrixForClippingPointsInShader ()
  {
    return this._boxInverseMatrix;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ACTIVATION, VISIBILITY, RESET
  //////////////////////////////////////////////////////////////////////////////

  /**
   * The limitbox will start to affect clipping of the point cloud. Limitbox
   * visual visibility (i.e. if the limitbox mesh is visible or not) won't be
   * affected.
   */
  activateLimitbox()
  {
    if (this.isLimitboxVisible())
    {
      this.showVisually();
    }

    this.turnEventReceivingOn();
  }

  /**
   * The limitbox will cease to affect clipping of the point cloud and will also
   * became hidden as well, since it wouldn't make sense to display a limitbox
   * which is deactivated.
   */
  deactivateLimitbox()
  {
    this.hideVisually();
    this.turnEventReceivingOff();
  }

  /**
   * Visually shows the limitbox. The active definition (whether limitbox receives
   * events, i.e. performs clipping) won't be affected.
   */
  showLimitbox()
  {
    this.showVisually();
  }

  /**
   * Visually hides the limitbox. The active definition (whether limitbox receives
   * events, i.e. performs clipping) won't be affected.
   */
  hideLimitbox()
  {
    this.hideVisually();
  }

  /**
   * Resets the limitbox to some sensible size. Visibility and active definition will
   * remain unchanged.
   */
  resetLimitbox()
  {
    this.reset();
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  _updateBoxMatrices()
  {
    super._updateBoxMatrices();

    // after the matrices are updated, especially the world matrix, we also
    // update clipping planes
    this._updateClippingPlanes();
  }

  /**
   * Updates clipping planes of the limitbox for the three.js clipping mechanism,
   * and also updates those planes in the three.js renderer (so the mechanism
   * can work). Note that three.js clipping mechanism is used for clipping of
   * application objects, not clipping of points (point cloud).
   */
  private _updateClippingPlanes()
  {
    // IMPORTANT: We always have to "start" from the initial box clip planes
    // definition before we apply the matrix.

    // (we need to have this guard since the constructor of box volume calls
    // .update() and thus also this method is called, however, this._clippingPlanes
    // hasn't yet been initialized since constructor and other stuff of Limitbox
    // hasn't run yet)
    const clippingPlanes = this._clippingPlanes ? getBoxClipPlanesClone (this._clippingPlanes) : getBoxClipPlanesClone ();

    Object.values (clippingPlanes)
          .forEach (clippingPlane =>
    {
      clippingPlane.applyMatrix4 (this._box.matrixWorld);
    });

    // [DEV]
    // this._dev_visualizeClipPlanes (clippingPlanes);

    this._masterRenderer.updateClippingPlanesFromBoxPlanes (clippingPlanes);
  }

  //////////////////////////////////////////////////////////////////////////////
  // CLIPPING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Find out whether the given point is clipped out by the limitbox, i.e.
   * whether it should NOT be displayed. Used mainly for clipping out sprites,
   * since sprite clipping isn't supported by three.js clipping planes
   * mechanism.
   *
   * @returns TRUE if point shall be clipped out (shouldn't be rendered), FALSE if it should not be clipped out (which means it should be visible)
   */
  isPointClippedOutByLimitbox (pointInWorldSpace: Vector3, clipMode: ClipMode)
  {
    ///////////////////////////////////////////
    // NO CLIP TESTS
    ///////////////////////////////////////////

    // clipping disabled, no nodes are ever clipped out
    if (clipMode === ClipMode.DISABLED)
    {
      return false;
    }

    // we don't support clip-highlighting of application objects, so treat
    // as no clipping
    if (clipMode === ClipMode.HIGHLIGHT_INSIDE)
    {
      return false;
    }

    /////////////////////////////////////////////
    // FIND OUT WHETHER THE POINT IS CLIPPED OUT
    /////////////////////////////////////////////

    const pointInLimitboxSpace = pointInWorldSpace.clone().applyMatrix4 (this._boxInverseMatrix);

    const isPointInLimitbox = this._boundingBox.containsPoint (pointInLimitboxSpace);

    switch (clipMode)
    {
      case ClipMode.OUTSIDE:
      {
        // if point isn't in the limitbox, we can clip it out
        return !isPointInLimitbox;
      }
        break;

      case ClipMode.INSIDE:
      {
        return isPointInLimitbox;
      }
        break;

      default:
      {
        throw new Error ("Unknown clip mode.");
      }
        break;
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV]
  //////////////////////////////////////////////////////////////////////////////

  /**
   * [DEV] For debugging. Can be used, to some degree, to see if we have
   * initialized box in world correctly. HOWEVER: beware that Box3 will be always
   * axis-aligned! So even if the box is rotated, the helper will always be
   * axis-aligned (non rotated).
   *
   * --- Usage ---
   * Override .update() method from parent class like this:
   *
   * update (force?: boolean)
   * {
   *   if (super.update(force))
   *   {
   *     this._dev_makeLimitboxHelper();
   *   }
   * }
   */
  private _dev_createLimitboxHelper()
  {
    // @ts-ignore
    if (!this.limitboxHelper)
    {
      // @ts-ignore
      this.limitboxHelper = new THREE.Box3Helper (this._boundingBoxInWorld, 0xff0000);

      // @ts-ignore
      window.mainApp.value.sceneDrawnOverLimitbox.add (this.limitboxHelper);

      // @ts-ignore
      // (watch out, we assume only one limitbox)
      window.limitboxHelper = this.limitboxHelper;
    }

    // From here on, the helper is initialized (and it won't be initialized
    // again, of course) and will be updated automatically since it will
    // "track" this._boundingBoxInWorld.
  }

  /**
   * [DEV] Visualizes clipping planes of the limitbox. Note that the plane
   * meshes won't exactly copy limitbox's faces size, however, they will
   * of course have same orientation.
   *
   * --- Usage ---
   *
   * Call this method at the end of ._updateClippingPlanes().
   */
  private _dev_visualizeClipPlanes (clippingPlanes: BoxClipPlanes)
  {
    // @ts-ignore
    const sceneForViz = window.global_sceneDrawnOverLimitbox;

    // @ts-ignore
    if (this._dbg_clipPlanesViz)
    {
      // @ts-ignore
      sceneForViz.remove (this._dbg_clipPlanesViz);
      // @ts-ignore
      this._dbg_clipPlanesViz = null;
    }

    // @ts-ignore
    if (!this._dbg_clipPlanesViz)
    {
      // @ts-ignore
      this._dbg_clipPlanesViz = new Object3D();

      for (const [planeName, plane] of Object.entries(clippingPlanes))
      {
        const planeClone = plane.clone();
        const helper = new PlaneHelper( planeClone, 3, 0xffff00 );

        planeClone.constant -= BOX_CLIP_PLANE_EPS;
        helper.name = `${planeName} helper`;

        // @ts-ignore
        this._dbg_clipPlanesViz.add (helper);
      }

      // @ts-ignore
      sceneForViz.add (this._dbg_clipPlanesViz);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {Limitbox};
