import {Group, Math as _Math, Mesh, Sprite, Vector2, Vector3,} from "three";
import {EventfulEvents, EventTypes} from "../control/EventTypes";
//import {EventReceiver} from "../control/EventReceiver";
import {projectPointToNDC} from "../utils/RenderingUtils";
import {FOV_LIMIT_DEGREES} from "../view/MasterCamera";
import {ApplicationWindow} from "../renderer/ApplicationWindow";
import {glyphScaleModeSelector, displayResolutionCoeffSelector} from "../../../store/selectors";
import {
  CameraTypes,
  GlyphScaleMode
} from "../../../types/enums";
import {StoreWatcher} from "../../../store/StoreWatcher";
import {EventfulMixin} from "../control/EventfulMixin";
import {EventInfo} from "../control/EventInfo";
import {SVector2} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

// TODO scaling of glyphs for Ortho camera is fucked up
// TODO when caption of text glyph is "", a short vertical line is displayed

////////////////////////////////////////////////////////////////////////////////

/**
 * Base abstract class for glyphs.
 *
 * !!! IMPORTANT: The glyph's mesh must be added to some scene manually in
 * order to be rendered, the class does not do this.
 *
 * There are 2 definition of glyphs:
 *
 * 1) Non-sticky (fixed position)
 * - position of these glyphs must be updated manually using updatePosition()
 *
 * 2) Sticky
 * - position of these glyphs is computed automatically by
 *   overloaded method _computeStickedPosition()
 *
 * The class is intended to be abstract.
 *
 * @abstract
 *
 * @mixes {EventReceiver}
 *
 */
abstract class Glyph extends EventfulMixin() implements EventfulEvents
{
  protected CLASS_NAME = "[Glyph]";

  /**
   * .ownerObject shall contain references to variables which are assigned
   * in the constructor (see HandleGlyph.js for an example)
   *
   * There are 2 situations concerning the .placement argument:
   *
   * 1) placement is an instance of THREE.Vector3
   * -> glyph does not stick to anything, initial position was provided,
   *    position update is done by manually calling updatePosition()
   *
   * 2) placement is an instance of something other
   * -> glyph sticks to some object, position is computed using _computePosition()
   *
   * @param {Object}                ownerObject             the object which "owns" the glyph, often Graph instance or something like that
   * @param {Vector3|Object}        placement               initial position for non-sticking glyphs or object to which the glyph will stick
   * @param {MasterCamera}          masterCamera            reference to the master camera
   * @param {Controller}               appControl              reference to the application controller
   * @param {UiInterfaceForViewer}  uiInterfaceForViewer    reference to the interface through which we can access UI
   * @param {ApplicationWindow}     applicationWindow       reference to the app window
   * @param {GlyphOptions}          options                 options object describing the glyph (type of mesh used, scaling, ...)
   * @param {SettingsStore}         store
   */
  constructor (
    {
      ownerObject, placement, masterCamera, appControl, uiInterfaceForViewer,
      applicationWindow, options, store,
    })
  {
    super();

    /////////////////////////////////////////////////
    // SAFETY CHECKS
    /////////////////////////////////////////////////

    // ensure the abstract class is not instantiated
    if (this.constructor === Glyph)
    {
      throw new Error(`Glyph is an abstract class, don't instantiate it.`);
    }

    // TODO remove eventually, but after new measurement graphs are further tested
    if (!store)
    {
      console.trace();
      throw new Error("Glyph error: store not defined");
    }

    //
    // if (!applicationWindow)
    // {
    //   console.error('applicationWindow not passed');
    //   console.trace();
    //   console.log(uiInterfaceForViewer);
    //   throw new Error("applicationWindow not passed");
    // }
    //
    // if (!uiInterfaceForViewer)
    // {
    //
    //   console.error('uiInterfaceForViewer not passed');
    //   console.trace();
    //   console.log(uiInterfaceForViewer);
    //   throw new Error("uiInterfaceForViewer not passed");
    // }
    //
    // if (!appControl)
    // {
    //   debugger;
    // }

    /////////////////////////////////////////////////
    // [DEV]
    /////////////////////////////////////////////////

    /**
     * [DEV] Unique id of the glyph. Useful for debugging.
     *
     * @type {number}
     */
    this.id = Glyph._cntInstances++;

    /**
     * [DEV] Internal name of the object. Useful for debugging.
     *
     * Note: Unfortunately, due to how we set up things technically, this will
     * report glyphs of all types as being something `"[Glyph] 1"`.
     *
     * Use `___nameResolved` to inspect the resolved name.
     *
     * @type {string}
     * @private
     */
    this.___name = `${this.CLASS_NAME ?? this.constructor.name} (${this.id})`;

    // resolves the correct class name of the glyph (we have to defer the call
    // using a timeout so it executes once the class hierarchy finishes initializing)
    setTimeout(() =>
    {
      this.___nameResolved = `${this.CLASS_NAME ?? this.constructor.name} (global glyph id: ${this.id})`
    }, 0);

    /////////////////////////////////////////////////
    // APP REFERENCES
    /////////////////////////////////////////////////

    this._store = store;



    /**
     * @type {MasterCamera}
     * @protected
     */
    this._masterCamera = masterCamera;

    /**
     * @type {Controller}
     * @protected
     */
    this._appControl = appControl;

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

    /////////////////////////////////////////////////
    // MIXINS
    /////////////////////////////////////////////////

    // IMPORTANT: We have to define accessors for .canReceiveEvents like this
    // using Object.defineProperty/Object.defineProperties, and before we init
    // the Eventful mixin.
    Object.defineProperties (this,
      {
        canReceiveEvents:
          {
            get ()
            {
              return (
                this.__canMaybeReceiveEvents &&
                this.isVisible () &&
                (this.ownerObject ? this.ownerObject.canReceiveEvents : true) // if glyph has an owner, we also check whether the owner can receive events
              );
            },

            set (value)
            {
              this.__canMaybeReceiveEvents = value;
            },
          },
      });

    this.initEventfulMixin (appControl);

    /////////////////////////////////////////////////
    // STORING PASSED OPTIONS
    /////////////////////////////////////////////////

    /**
     * Options object passed into the constructor.
     *
     * @type {Object}
     * @protected
     */
    this._options = options;

    /////////////////////////////////////////////////
    // POSITION AND STICKING OBJECT INIT
    /////////////////////////////////////////////////

    const placementGivenAsObject = placement && (placement.constructor !== Vector3);

    /**
     * Object to which the glyph sticks to, which means that position of the
     * glyph is computed from the information provided by this object (e.g. in
     * the case of text glyph which sticks to some line segment/edge object,
     * the glyph will look up positions of start and end vertices and will
     * position itself to the center of the line segment).
     *
     * @type {Object}   can be NULL, but not undefined
     * @protected
     */
    this._sticksTo = (placement && placementGivenAsObject) ? placement : null;

    /**
     * Final position of the glyph's mesh. Do not access or modify this
     * property directly. Use .updatePosition() for such purpose.
     *
     * @type {Vector3}
     * @protected
     */
    this._position = (placement && placementGivenAsObject) ? new Vector3() : placement;

    /////////////////////////////////////////////////
    // REFERENCE TO THE OWNER, GLYPH KIND
    /////////////////////////////////////////////////

    /**
     * Object which owns this glyph, i.e. uses it for visualization of
     * something. It is useful to have reference to owner because when we e.g.
     * are trying to detect what is under the mouse, we want to know that these
     * owner objects, not just glyphs (since owner objects can have event
     * handlers defined).
     *
     * @type {Object}
     */
    this.ownerObject = ownerObject;

    /////////////////////////////////////////////////
    // MESH USED FOR VISUALIZATION
    /////////////////////////////////////////////////

    /**
     * 3D object used for visualizing the glyph.
     *
     * @type {Mesh|Line|Sprite}
     */
    this.glyphMesh = options.glyphMesh;

    if (options.glyphMesh)
    {
      // we were given a class which shall be used for instantiating the mesh,
      // e.g. THREE.Sprite
      if (options.glyphMesh.constructor === Function)
      {
        // class Line and others - geometry and materials are used when
        // instantiating it
        if (options.glyphGeometry)
        {
          // note: we probably don't need to clone the geometry since we won't
          // modify it
          this.glyphMesh = new options.glyphMesh (options.glyphGeometry, options.glyphMaterial);
        }
        // only material is used when instantiating the mesh
        // (this is e.g. case of Sprite)
        else
        {
          this.glyphMesh = new options.glyphMesh (options.glyphMaterial);
        }
      }
      // we were given a specific Mesh instance
      else
      {
        // safety check
        if (!(options.glyphMesh instanceof Mesh))
        {
          console.error (`Error while creating glyph - given mesh isn't instance 
        of THREE.Mesh. Given mesh: `, options.glyphMesh);
          throw new Error("Error while creating glyph - given mesh isn't instance of THREE.Mesh.");
        }

        this.glyphMesh = options.glyphMesh.clone();
      }
    }
    // no mesh specified - instantiate as the classic Mesh
    else
    {
      this.glyphMesh = new Glyph.Options.DefaultGlyphOptions.glyphMesh (options.glyphGeometry, options.glyphMaterial);
    }

    // add reference to this glyph (useful for raycasting)
    // (note: it's a good practice when saving custom data on three.js objects
    // to save them into .userData)
    this.glyphMesh.userData.parentApplicationObject = this;

    /////////////////////////////////////////////////
    // MESH SCALE
    /////////////////////////////////////////////////

    /**
     * We need to keep a separate variable for "real" scale value of mesh.scale,
     * since mesh.scale is computed by multiplicating the "real" scale
     * with _glyphScaleModifier factor to get the final scaling for mesh
     * (which is saved in mesh.scale).
     *
     * So whenever you want to change scale of the glyph mesh,
     * modify this variable instead!
     *
     * @type {Vector3}
     */
    this.meshScale = new Vector3 (1, 1, 1);

    /**
     * The original size (i.e. scale) of the glyph mesh as defined in its
     * options object (defaults to unit vector if not specified).
     *
     * Note that in case of sprite glyphs and rendering with an ortho camera,
     * this scale does not participate in the scaling computations.
     *
     * @type {Vector3}
     * @protected
     */
    this._meshBaseScale = options.glyphSize || new Vector3 (1, 1, 1);

    /////////////////////////////////////////////////
    // REMEMBERING MESH MATERIALS
    /////////////////////////////////////////////////

    /**
     * Material applied to the glyph mesh when mouse isn't over it.
     *
     * @type {Material}
     * @protected
     */
    this._glyphMaterial = this.glyphMesh.material;

    /**
     * Material applied to the glyph mesh when mouse is over it.
     *
     * @type {?Material}
     * @protected
     */
    this._glyphHoverMaterial = options.glyphHoverMaterial;

    this._applyAdditionalMaterialSettingsToOptions();

    /////////////////////////////////////////////////
    // DISTANCE TO THE CAMERA
    /////////////////////////////////////////////////

    /**
     * Distance from the glyph to the camera position.
     *
     * @type {number}
     * @protected
     */
    this._distanceToCamera = 0;

    /**
     * Camera position which was used during calculation of ._distanceToCamera.
     * We compare this remembered position with current camera position - that
     * way, we know if we should recompute distance or not.
     *
     * @type {Vector3}
     * @protected
     */
    this._cameraPositionUsedForDistanceComputation = new Vector3 (7777, 7777, 7777); // fill with some ridiculous value other than default (0,0,0); init to (0,0,0) may cause distance computation not to fire if camera is at (0,0,0) as well

    /**
     * Number of the last frame when recomputation of camera happened
     * (i.e. calling _computeDistanceToCamera() returned true).
     * Used in children classes such as HandleGlyph.js.
     *
     * @type {number}
     * @protected
     */
    this._lastDistanceRecomputationFrame = -1;

    ////////////////////////////////////////////////////
    // GLYPH SCALING
    ////////////////////////////////////////////////////

    /**
     * Number with which we multiply the glyph mesh scale so it has so it has
     * the size which we want.
     *
     * For example, often we want the size of glyph to
     * appear same regardless of the perspective "zoom" (distance from the camera),
     * i.e. we want to have number of pixels covered by the glyph mesh fixed. That's
     * what glyph scale mode which keeps sizes does. In that case, the value
     * of this variable equals distance to the camera.
     *
     * Other times, we want to set it so that the mesh size isn't the same, but
     * just "quite the same", i.e. when zoomed far out, it will became gradually
     * smaller. In that case, the value of this variable receives a value which
     * was magically computed (see methods `.computeAndSetScale()`,
     * `.computeAdaptiveScale()`).
     *
     * We mentioned perspective camera, but the modifier is also used in case
     * of orthographic camera (with a special case being a sprite glyph rendered
     * with orthographic camera).
     *
     * @type {number}
     * @protected
     */
    this._glyphScaleModifier = 1;
    // note: it isn't a good idea to use squared distance for computing pixel
    // scale, we need to have linear transitions of the scaling,
    // not quadratic; that is why we compute the real distance to camera,
    // and not a squared one, which would be faster

    /**
     * When glyph uses adaptive scale mode, the max scale limit isn't
     * a constant - it's modified by the distance to the camera by the following
     * equation:
     *
     * max scale used = max scale * (distance ^ exponent)
     *
     * This variable represents the exponent from the equation.
     *
     * The variable isn't used when glyph maintains its size (keep scale mode).
     *
     * @type {number}
     * @protected
     */
    this._adaptiveScaleDistanceExponent = (typeof options.adaptiveScaleDistanceExponent !== "undefined")
    ? options.adaptiveScaleDistanceExponent
    : Glyph.Options.DefaultGlyphOptions.adaptiveScaleDistanceExponent;

    /**
     * Number with which we will multiply the result of scale computation
     * to fine-tune it. Used only in adaptive glyph scale mode.
     * See .computeAndSetScale()
     *
     *
     * @type {number}
     * @protected
     */
    this._adaptiveScaleMultiplier = (typeof options.adaptiveScaleMultiplier !== "undefined")
      ? options.adaptiveScaleMultiplier
      : Glyph.Options.DefaultGlyphOptions.adaptiveScaleMultiplier;

    /**
     * Minimum allowed scale for the glyph mesh.
     * Similar purpose as ._maxScaleLimit, see a while later.
     *
     * @type {number}
     * @protected
     */
    this._minScaleLimit  = null; // will be set by setting glyph scale mode

    /**
     * Maximum allowed scale for the glyph mesh. Useful in situation when the
     * camera is really far away - the point cloud is being smaller and smaller
     * (i.e. it converges to a single pixel), but the glyph size (in pixels)
     * stays the same, causing glyph to be bigger than the point cloud itself.
     * Setting maximum scale limit prevents this, since glyph will stop
     * "being bigger" at some time.
     *
     * @type {number}
     * @protected
     */
    this._maxScaleLimit  = null; // will be set by setting glyph scale mode

    /**
     * Type of scale mode that the glyph uses.
     *
     * (underlying storage for .glyphScaleMode)
     *
     * @type {GlyphScaleMode}
     * @protected
     */
    this._glyphScaleMode = null;

    this.glyphScaleMode = options.glyphScaleMode;

    // if we haven't provided glyph scale mode explicitly in the options,
    // it will be controlled globally
    if (!this.glyphScaleMode)
    {
      this._storeWatcher = new StoreWatcher (store);

      this._storeWatcher.watchChange(
        {
          selector: glyphScaleModeSelector,
          changeCallback: (value) =>
          {
            this.glyphScaleMode = value;
          },
          fireOnInit: true,
          propertyName: "glyphScaleMode",
        });
    }

    /////////////////////////////////////////////////
    // MIXING IN SPECIFIC GLYPH EVENTS
    /////////////////////////////////////////////////

    this.glyphMixinKind = options.glyphMixinKind;

    // mix in methods (usually events) from the glyph mixin
    // (for further info adn explanation, refer to the docs comment at the end
    // of the GraphNodeGlyphKind.ts)
    if (options.glyphMixinKind)
    {
      // the for cycle produces something like:
      // this.onMouseOver = options.glyphMixinKind.prototype.onMouseOver.bind (this)
      for (let [methodName, methodCallback] of Object.entries (options.glyphMixinKind.prototype))
      {
        if (methodName === "constructor")
        {
          continue;
        }

        this[methodName] = methodCallback.bind (this);
      }
    }

    /////////////////////////////////////////////////
    // INITIAL POSITION CALCULATION
    /////////////////////////////////////////////////

    // calculate the initial position
    this.updatePosition();
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  get glyphScaleMode()
  {
    return this._glyphScaleMode;
  }

  set glyphScaleMode (value)
  {
    this._glyphScaleMode = value;

    switch (this._glyphScaleMode)
    {
      case GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION:
      case GlyphScaleMode.KEEP_SAME_SIZE:
      {
        this._minScaleLimit = Number.MIN_VALUE;
        this._maxScaleLimit = Number.MAX_VALUE;
      }
        break;

      default:
      {
        this._minScaleLimit = (typeof this._options.minAdaptiveScaleCorrectionDistance !== "undefined")
          ? this._options.minAdaptiveScaleCorrectionDistance
          : Glyph.Options.DefaultGlyphOptions.minAdaptiveScaleCorrectionDistance;

        this._maxScaleLimit = (typeof this._options.maxAdaptiveScaleCorrectionDistance !== "undefined")
          ? this._options.maxAdaptiveScaleCorrectionDistance
          : Glyph.Options.DefaultGlyphOptions.maxAdaptiveScaleCorrectionDistance;
      }
        break;
    }

    // we need to recompute the scale since we have changed the scale mode
    this._computeAndSetScale ();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // SUPPORT METHODS FOR CONSTRUCTOR
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Applies additional material settings to the glyph materials. Executed in
   * constructor. WATCH OUT when used on shared materials.
   *
   * @private
   */
  _applyAdditionalMaterialSettingsToOptions()
  {
    this._glyphMaterial.setValues (this._options.glyphMaterialAdditionalSettings);

    if (this._glyphHoverMaterial)
    {
      this._glyphHoverMaterial.setValues (this._options.glyphHoverMaterialAdditionalSettings);
    }

    // [DEV] safety warning
    if (this._options.glyphMaterialAdditionalSettings || this._options.glyphHoverMaterialAdditionalSettings)
    {
      console.warn(`You have applied additional material settings to a glyph.
      Be careful! If multiple glyph options use the same Material, then the
      material may have have those additional settings re-defined again and
      again, depending on which glyph is instantiated as the last one.
      If you experience incorrect material rendering, consider cloning
      the material if additional settings are being set on it.`);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // POSITION UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Used for computing glyph mesh position in case of stick glyphs
   * (i.e. glyphs which have .stickTo property set to some object).
   *
   * @returns {Vector3}
   * @private
   */
  _computeStickedPosition ()
  {
    // (note: this._sticksTo is guaranteed to have a value,
    // otherwise this method wouldn't be even called)

    if (this._sticksTo.getStickedPositionForGlyph)
    {
      this._position.copy (this._sticksTo.getStickedPositionForGlyph (this));
    }
    else
    {
      if (!this._sticksTo.position)
      {
        throw new Error("Sticked object doesn't have .position, glyph cannot stick to it.");
      }

      // in general case, do no modifications, we will draw glyph at the same
      // position as the sticked position has
      this._position.copy (this._sticksTo.position);
    }


    // (note: we are returning the this._position purely from implementation
    // reasons, because in Glyph, it is expected that this method
    // will return vector, which is assigned to the this._position)
    return this._position;
  }

  /**
   * Updates position of the underlying mesh of the glyph.
   *
   * Possible situations and calling examples:
   *
   * 1) ._sticksTo contains some object
   *
   *    updatePosition (new THREE.Vector3(1,1,1))
   *
   *    -> glyph mesh ends up at position (1,1,1)
   *    /we have forced the position of a sticky glyph to (1,1,1),
   *    i.e. the result is same as in 3)/
   *
   * 2) ._sticksTo contains some object
   *
   *    updatePosition()
   *
   *    -> glyph mesh ends up at position computed by ._computeStickedPosition()
   *    /we have computed the position of a sticky glyph in the usual manner/
   *
   * 3) ._sticksTo is null
   *
   *    updatePosition (new THREE.Vector3(1,1,1))
   *
   *    -> glyph mesh ends up at position (1,1,1)
   *    /we have set the position of a non-sticky glyph in the usual manner/
   *
   * 4) ._sticksTo is null
   *
   *    updatePosition()
   *
   *    -> glyph mesh ends up at same position as value of .position
   *    /this does not happen often, used when we just need to
   *    init position of the Mesh object/
   *
   * @param {Vector3} [newPosition]   new position for a glyph
   */
  updatePosition (newPosition)
  {
    const newPositionInitialized = Boolean (newPosition);

    // if the glyph sticks to something AND we didn't
    // the exact position
    if (this._sticksTo && !newPositionInitialized)
    {
      // (don't need to use copy, because _position is usually set in
      // the function - just see it to know what I mean)
      this._position = this._computeStickedPosition ();
    }
    // glyph doesn't stick to anything OR we have received the exact position
    else
    {
      if (newPositionInitialized)
      {
        // just to be sure, copy it
        this._position.copy (newPosition);
      }
    }

    // note - the are also these 2 cases:
    // 1) Glyph sticks to something and new position provided:
    //    We don't care about provided positions if we stick to something,
    //    this won't happen.

    // 2) Glyph doesn't stick to anything, no new position provided:
    //    How the hell do we know to which position to change then?
    //    The last line below with this.mesh.position.copy (this._position)
    //    handles this gracefully and will just update mesh position.

    this.glyphMesh.position.copy (this._position);

    this.update (true);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates the glyph (recomputes distance to camera, and mesh scale).
   *
   * @param {boolean} [force]
   */
  update (force = false)
  {
    // since switching camera type don't adjust camera position,
    // the `_computeDistanceToCamera` wouldn't be allowed recompute distance,
    // which means `_computeAndSetScale` wouldn't run, which we need to because
    // it internally calls `_composeMeshScale` which is needed because it
    // compensates for sizes in ortho projection
    if (this._masterCamera.cameraTypesSwitchedInCurrentFrame)
    {
      force = true;
    }

    if (this.isVisible() || force)
    {
      if (this._computeDistanceToCamera (force))
      {
        this._computeAndSetScale ();
      }
    }
  }

  /**
   * Computes scale for a sprite glyph (rendered with an orthographic camera)
   * which, when applied, achieves that the sprite will cover exactly
   * the desired size in pixels.
   *
   * Note: Beware that often, the actual drawn content of images (which are used
   * for sprites) doesn't span across whole images, i.e. there are often
   * spaces around image edges. This means that after the computed scale is
   * applied, the sprite may **seem** smaller than the desired pixel size, but
   * in reality it's not and everything works as it shold.
   */
  private _computeSpriteScaleToAchieveDesiredSizeInPixelsForOrthoCamera(
    desiredSpriteWidthPx = 24,
    desiredSpriteHeightPx = 24,
  )
  {
    const renderWindowWidth = this._applicationWindow.renderWindowWidth;
    const renderWindowHeight = this._applicationWindow.renderWindowHeight;

    const orthoCamera = this._masterCamera.getOrthoCameraThree();

    // CSS pixels
    const worldPerPixelX =
      (orthoCamera.right - orthoCamera.left) / (renderWindowWidth * orthoCamera.zoom);

    const worldPerPixelY =
      (orthoCamera.top - orthoCamera.bottom) / (renderWindowHeight * orthoCamera.zoom);

    return new Vector3(
      desiredSpriteWidthPx * worldPerPixelX,
      desiredSpriteHeightPx * worldPerPixelY,
      1
    );
  }

  /**
   * Composes the final scale used for displaying the glyph of the mesh.
   *
   * @private
   */
  _composeMeshScale ()
  {
    this.glyphMesh.scale.copy (this.meshScale);

    if (this.isSpriteGlyphAndOrthoCamIsActive)
    {
      // Note: in case of sprite glyphs and ortho camera, `_meshBaseScale` does
      // not participate in the scaling computations since it's not
      // relevant (scaling in this case depends just on the potential scale
      // modifier, the desired sprite size, and of course `this.meshScale`,
      // though that is often a unit vector).

      // (in case of no scaling mode, we don't run the sprite special case,
      // because the math inside actually yields results corresponding to
      // `KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` - but we don't want to scale
      // at all if no scaling mode is active)
      if (this.glyphScaleMode !== GlyphScaleMode.NO_SCALING)
      {
        const desiredSpriteWidthPx = this._options?.orthoSpriteDesiredGlyphSizeInPx.x;
        const desiredSpriteHeightPx = this._options?.orthoSpriteDesiredGlyphSizeInPx.y;

        const spriteScaleForOrthoCam =
          this._computeSpriteScaleToAchieveDesiredSizeInPixelsForOrthoCamera(desiredSpriteWidthPx, desiredSpriteHeightPx);

        this.glyphMesh.scale
        .multiply(spriteScaleForOrthoCam)
        .multiplyScalar(this._glyphScaleModifier);
      }
    }
    else
    {
      this.glyphMesh.scale
      .multiply(this._meshBaseScale)
      .multiplyScalar(this._glyphScaleModifier);
    }

    if (this.isSpriteGlyphAndPerspectiveCamIsActive)
    {
      this._applySpritePerspectiveAdjustment();
    }
  }

  /**
   * Adjusts scale of the glyphs that have sprites as their meshes so that
   * the sizes are not affected by distortions near screen edges when using
   * perspective camera.
   *
   * For explanation of the "math" behind this method, see the bottom of the
   * file (its quite long).
   *
   * @private
   */
  _applySpritePerspectiveAdjustment()
  {
    const spriteNdcPosX = projectPointToNDC (
      this.glyphMesh.position, this._masterCamera.getCameraThree()
    ).x;

    // can occur e.g. if the position is (0,0,0)
    // (happens e.g. at the startup... just terminate now, it will be called
    // again a while later when position is not zero vector anymore)
    if (isNaN(spriteNdcPosX))
    {
      return;
    }

    // (note: the fov max limit should be 180°)
    const centerBase = 1 - (this._masterCamera.getCameraThree().fov / FOV_LIMIT_DEGREES.max);

    const edgeScale = centerBase + Math.abs (spriteNdcPosX) * (1 - centerBase);

    const scalePerspectiveAdjustment = centerBase / edgeScale;

    const fovAdjustmentRatio = this._masterCamera.getCameraThree().fov / Glyph.SCALES_DEFINED_AT_FOV;

    this.glyphMesh.scale.multiplyScalar (scalePerspectiveAdjustment * fovAdjustmentRatio);
  }

  /**
   * Computes distance of the glyph to the camera position, if necessary.
   *
   * @returns {boolean}   TRUE if the distance has been recomputed
   * @private
   */
  _computeDistanceToCamera (force)
  {
    // Note: watch out, this shall not be recomputed each frame, but if you
    // handle mode updates badly, it will get forced to, which is bad... so
    // check it sometimes

    // camera position have changed, need to recompute the distance
    if (force || !this._cameraPositionUsedForDistanceComputation.equals (this._masterCamera.getCameraThree().position))
    {
      this._distanceToCamera = this._masterCamera.getCameraThree().position.distanceTo (this._position);
      this._cameraPositionUsedForDistanceComputation.copy (this._masterCamera.getCameraThree().position);

      this._lastDistanceRecomputationFrame = this._masterCamera.getCurrentFrame();

      return true;
    }
    else
    {
      return false;
    }
  }

  private get isSpriteGlyphAndOrthoCamIsActive()
  {
    return (
      (this._masterCamera.getCurCameraType() === CameraTypes.ORTHO_CAMERA) &&
      (this.glyphMesh.constructor === Sprite)
    );
  }

  private get isSpriteGlyphAndPerspectiveCamIsActive()
  {
    return (
      (this._masterCamera.getCurCameraType() === CameraTypes.PERSPECTIVE_CAMERA) &&
      (this.glyphMesh.constructor === Sprite)
    );
  }

  /**
   * Computes and sets scale for the glyph's mesh based on the active glyph
   * scale mode and camera type (computations differ for perspective camera
   * vs orthographic camera and glyphs which are sprites).
   *
   * Actually, the scale is set by `_composeMeshScale` method (which is called
   * internally) - this method just computes `_glyphScaleModifier` used
   * by `_composeMeshScale`.
   *
   * @private
   */
  _computeAndSetScale ()
  {
    const isOrthoCameraAndSpriteGlyph =
      this.isSpriteGlyphAndOrthoCamIsActive;

    switch (this.glyphScaleMode)
    {
      case GlyphScaleMode.ADAPT_TO_CAMERA_DISTANCE:
      {
        if (isOrthoCameraAndSpriteGlyph)
        {
          // TODO would be nice to find out/come up with an appropriate formula,
          //  but it's tricky in ortho, so for the time being, let it behave
          //  as `KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` (see below)
          this._glyphScaleModifier = 1;
        }
        else
        {
          const maxAdaptiveScaleForComputation =
            this._maxScaleLimit * Math.pow (this._distanceToCamera, this._adaptiveScaleDistanceExponent);

          this._glyphScaleModifier = this._computeAdaptiveScale (this._distanceToCamera, this._minScaleLimit, maxAdaptiveScaleForComputation, this._adaptiveScaleMultiplier);
        }
      }
      break;

      case GlyphScaleMode.KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION:
      {
        if (isOrthoCameraAndSpriteGlyph)
        {
          // no need to compute any modifier - the special case in
          // the `_composeMeshScale` which handles ortho camera and sprite glyphs
          // already produce results corresponding to expected result of
          // `KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION` mode (i.e. size is same
          // in all resolutions)
          this._glyphScaleModifier = 1;
        }
        else
        {
          // render area is "determined" by height (you can observe that by resizing
          // the browser window - the aspect of render area changes only when
          // browser height changes; when width changes, it remains the same), so
          // we look only on heights
          const heightRatio
            = Glyph.REFERENCE_RESOLUTION.y / this._applicationWindow.renderWindowHeight;

          const [displayResolutionCoeffX, displayResolutionCoeffY]: SVector2
            = displayResolutionCoeffSelector(this._store.getState());

          // the internal render resolution may be smaller than the actual
          // resolution of the window, so we have to account for that as well
          const heightRatioAdjustedForDisplayResolutionCoeff
            = displayResolutionCoeffY * heightRatio;

          this._glyphScaleModifier = heightRatioAdjustedForDisplayResolutionCoeff * this._distanceToCamera;
        }
      }
      break;

      case GlyphScaleMode.NO_SCALING:
      {
        this._glyphScaleModifier = 1;
      }
      break;

      // Note that even though we treat `KEEP_SAME_SIZE` same as default, this
      // does not mean that options that can be found throughout the app (e.g.
      // `SpriteGlyph.Options.GraphNodeOptions`) which not specify scaling mode
      // will use `KEEP_SAME_SIZE` - that's because we often augment these
      // options with some feature-specific defaults, so watch out.
      case GlyphScaleMode.KEEP_SAME_SIZE:
      default:
      {
        if (isOrthoCameraAndSpriteGlyph)
        {
          // in case of ortho camera and sprite glyphs, the math (which can be
          // found in special case inside `_composeMeshScale`) actually produces
          // a size which is same in all resolutions, and that's a behavior
          // which corresponds to the `KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION`
          // mode, so we need to make a modifier which alters it so that our
          // `KEEP_SAME_SIZE` will produce an expected result (size which is not
          // same in all resolutions - stays same relative to pointcloud etc.)
          const inverseHeightRatio
            = this._applicationWindow.renderWindowHeight / Glyph.REFERENCE_RESOLUTION.y;

          this._glyphScaleModifier = inverseHeightRatio;
        }
        else
        {
          this._glyphScaleModifier = this._distanceToCamera;
        }
      }
      break;
    }

    this._composeMeshScale ();
  }

  /**
   * Computes adaptive scale for the glyph. Currently, distance from the glyph
   * to the camera is used as the adaptive scale, after clamping to the given
   * min and max allowed scale values.
   *
   * @param   {number} distanceToCamera   distance from the camera to the glyph
   * @param   {number} minScaleLimit      minimum allowed scale of the glyph
   * @param   {number} maxScaleLimit      maximum allowed scale of the glyph
   * @param   {number} multiplier         multiplication constant used to fine-tune the scale
   * @returns {number}
   * @private
   */
  _computeAdaptiveScale (distanceToCamera, minScaleLimit, maxScaleLimit, multiplier)
  {
    return multiplier * _Math.clamp (distanceToCamera, minScaleLimit, maxScaleLimit);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING
  //////////////////////////////////////////////////////////////////////////////

  get visible()
  {
    return this.glyphMesh.visible;
  }

  set visible (value)
  {
    if (value)
    {
      this.show();
    }
    else
    {
      this.hide();
    }

    //this.glyphMesh.visible = value;
  }

  /**
   * Shows the glyph's mesh.
   */
  show ()
  {
    this.glyphMesh.visible = true;
  }

  /**
   * Hides the glyph's mesh.
   */
  hide ()
  {
    this.glyphMesh.visible = false;
  }

  // TODO remove in favor of visible getter?
  isVisible()
  {
    return (this.glyphMesh.visible);
  }

  /**
   * Makes the glyph to visually stand out.
   */
  highlight ()
  {
    // hover material for the glyph was specified
    if (this._glyphHoverMaterial)
    {
      // the glyph mesh doesn't have hover material active yet
      if (this.glyphMesh.material !== this._glyphHoverMaterial)
      {
        this.glyphMesh.material = this._glyphHoverMaterial;

        this.glyphMesh.material.needsUpdate = true;

        this._masterCamera.flagPotentialVisualViewChangeByObject (this.glyphMesh);
      }
    }
  }

  /**
   * Restores glyph's original appearance.
   */
  unhighlight ()
  {
    // hover material for the glyph was specified
    if (this._glyphHoverMaterial)
    {
      this.glyphMesh.material = this._glyphMaterial;

      this.glyphMesh.material.needsUpdate = true;

      this._masterCamera.flagPotentialVisualViewChangeByObject (this.glyphMesh);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Raycasts the glyph. Necessary to support this method in order for glyphs
   * to be "pickable".
   *
   * @param {Raycaster}                     raycaster   instance of Three.js raycaster
   * @param {Intersection[]}  intersects  array with information about intersected objects
   */
  raycast (raycaster, intersects)
  {
    // raycast only if glyph can receive events
    if (this.canReceiveEvents)
    {
      this.glyphMesh.raycast (raycaster, intersects);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS - HELPERS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Calls event of the super class.
   *
   * See bottom of the GraphNodeGlyphKind.ts for more info.
   *
   * @param eventType
   * @param event
   */
  callSuperEvent (eventType, event: EventInfo)
  {
    // (cannot use super, we must do it in a different way)
    const _super = Object.getPrototypeOf( Object.getPrototypeOf (this) );

    if (_super[eventType])
    {
      _super[eventType].call (this, event);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // TODO forward all events

  onMouseDown (event: EventInfo)
  {
    return this.fireEvent (this.ownerObject, EventTypes.onMouseDown, event, this);
  }

  onMouseUp (event: EventInfo)
  {
    return this.fireEvent (this.ownerObject, EventTypes.onMouseUp, event, this);
  }

  onMouseOver (event: EventInfo)
  {
    console.log("glyph mouse over", this);
    //console.log("this.ownerObject can rec events: ", this.ownerObject.canReceiveEvents)

    // try to bubble to owner object
    //Controller.fireEvent (this.ownerObject, EventTypes.onMouseOver, event, this);
    this.fireEvent (this.ownerObject, EventTypes.onMouseOver, event, this);

    // note: if you want highlight the glyph on mouse over, you have to do
    // that in owner object's .onMouseOver() event handler
  }

  onMouseOut (event: EventInfo)
  {
    console.log("on mouse out");

    // try to bubble to owner object
    this.fireEvent (this.ownerObject, EventTypes.onMouseOut, event, this);
  }

  onMouseDragStart (event: EventInfo)
  {
    console.log("glyph on drag start: ", this);

    // try to bubble to owner object
    return this.fireEvent (this.ownerObject, EventTypes.onMouseDragStart, event, this);
  }

  onMouseDrag (event: EventInfo)
  {
    //console.log("glyph on drag: ", this);

    // try to bubble to owner object
    return this.fireEvent (this.ownerObject, EventTypes.onMouseDrag, event, this);
  }

  onMouseDragEnd (event: EventInfo)
  {
    console.log("glyph on drag end");

    // try to bubble to owner object
    return this.fireEvent (this.ownerObject, EventTypes.onMouseDragEnd, event, this);
  }

  onMouseRightClick (event: EventInfo)
  {
    console.log("glyph onMouseRightClick");

    // try to bubble to owner object
    //Controller.fireEvent (this.ownerObject, EventTypes.onMouseRightClick, event, this);
    return this.fireEvent (this.ownerObject, EventTypes.onMouseRightClick, event, this);
  }

  onMouseDragAbort (event: EventInfo)
  {
    console.log("glyph onMouseDragAbort");

    // try to bubble to owner object
    this.fireEvent (this.ownerObject, EventTypes.onMouseDragAbort, event, this);
  }



////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Groups given glyphs' meshes under one Group (i.e. glyphs will be
   * children of the Group). The resulting object is usually used for
   * rendering, since as glyphs are children, they will all get renderer
   * when the object is rendered.
   *
   * Note: THREE.Group is the same as THREE.Object3D
   *
   * @param   {Glyph[]}   glyphs  array of glyphs (actually not abstract Glyphs, but any combination of its child classes)
   * @returns {Group}          Group with glyphs as its children
   */
  static createGlyphCollection (glyphs)
  {
    const glyphCollection = new Group ();

    // one argument passed - array of glyphs
    if (glyphs.constructor === Array)
    {
      glyphs.forEach (glyph => glyphCollection.add (glyph.glyphMesh));
    }
    // one or more normal arguments passed - glyph instances
    else
    {
      // we have to convert arguments to the standard array first
      // in order to use forEach()
      [...arguments].forEach (glyph => glyphCollection.add (glyph.glyphMesh));
    }

    return glyphCollection;
  }
}

// Object.assign (Glyph.prototype,
//   EventReceiver.prototype
// );

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV]
 *
 * @type {number}
 * @private
 */
Glyph._cntInstances = 0;

/**
 *
 * @type {number}
 */
Glyph.SCALES_DEFINED_AT_FOV = 75;

/**
 * Reference resolution used for computing scale for glyphs that have scaling
 * mode set to KEEP_SAME_SIZE_ACCOUNT_FOR_RESOLUTION.
 *
 * @type {Vector2}
 */
Glyph.REFERENCE_RESOLUTION = new Vector2 (1920, 940);

// TODO is this used?
/**
 * @enum
 */
Glyph.GlyphApplicationKinds =
  {
    GRAPH_NODE_GLYPH: 0,
  };

///////////////////////////////////////////////////////////////////////////
// OPTIONS
///////////////////////////////////////////////////////////////////////////

/**
 * Default options for an abstract glyph. All child classes of Glyph have these
 * properties.
 *
 * If .glyphMesh is given and it's an actual instance of THREE.Mesh, then
 * .glyphGeometry and .glyphMaterial aren't used (they're ignored if defined),
 * because the .glyphMesh already contains definitions of geometry and material.
 *
 * However, if .glyphMesh is given and it's just a reference to the constructor
 * of some THREE.Mesh, then .glyphGeometry and .glyphMaterial are used, and
 * the mesh specified by the constructor is created using the geometry and the
 * material.
 *
 * If .glyphMesh isn't given, then a standard THREE.Mesh is created from
 * specified .glyphGeometry and .glyphMaterial
 *
 * @typedef   {Object}                      GlyphOptions
 *
 * @property  {Glyph}                       glyphType                               class used to instantiate the glyph; not used directly by the Glyph and its child classes constructor, but it's useful when we pass GlyphOptions along - we know which class we should instantiate
 * @property  {Glyph.GlyphApplicationKinds} [glyphMixinKind]                  TODO doc used to further identify the type of glyph; for example, glyph options used by graph nodes use this so they can be identified in event handler as graph nodes (otherwise, they're just e.g. SpriteGlyph... we could look into the .ownerObject property and such, but this is cleaner)
 * @property  {Mesh}                        [glyphMesh]                             mesh used for the glyph visualization
 *
 * @property  {Geometry}                    [glyphGeometry]                         geometry instance specifying shape of the glyph (e.g. sphere, cube, ...)
 * @property  {Material}                    [glyphMaterial]                         material instance specifying how the glyph should look like
 *
 * @property  {Material}                    [glyphHoverMaterial]                    material instance specifying how the glyph should look like when mouse hovers over it (usually it has different color or something like that)
 *
 * @property  {GlyphScaleMode}              [glyphScaleMode]                        scaling mode used by the glyph; if omitted, then the scaling mode is controlled from the global settings
 * @property  {number}                      [minAdaptiveScaleCorrectionDistance]    if camera closer to glyph than {minAdaptiveScaleCorrectionDistance} meters, then the glyph will stop correcting its size (and will gradually became bigger and bigger, since camera will be closer to it)
 * @property  {number}                      [maxAdaptiveScaleCorrectionDistance]    if camera further from glyph than {maxAdaptiveScaleCorrectionDistance} meters, then the glyph will stop correcting its size (and will gradually became smaller and smaller, since camera will be further to it)
 * @property  {number}                      [adaptiveScaleDistanceExponent]         exponent used in equation for adaptive scaling
 * @property  {number}                      [adaptiveScaleMultiplier]               multiplication constant applied to the adaptive scale result to fine-tune it
 *
 * @property  {Vector3}                     glyphSize                               size of the displayed glyph in world units (note: the actual displayed size can be modified e.g. by pixelPreservingDistance, which is variable that depends on the distance of the glyph from the camera)
 */

Glyph.Options =
  {
    /**
     * Just and example how default options for properties that are present
     * on all classes derived from glyph could look.
     *
     * This options object is actually never used.
     */
    DefaultGlyphOptions:
      {
        glyphType: Glyph,
        glyphMesh: Mesh,

        // if camera is closer to glyph than this value (given in meters),
        // then the glyph will stop correcting its size
        // (and will gradually became bigger and bigger,
        // since camera will be closer to it)
        minAdaptiveScaleCorrectionDistance: 0.001,

        // if camera is further from glyph than this value (given in meters),
        // then the glyph will stop correcting its size
        // (and will gradually became smaller and smaller,
        // since camera will be further to it)
        maxAdaptiveScaleCorrectionDistance: 15,

        // see the docs in Glyph.js
        adaptiveScaleDistanceExponent: 1,

        // see the docs in Glyph.js
        adaptiveScaleMultiplier: 1,

        // size of the displayed glyph in world units
        // (note: the actual displayed size can be modified e.g.
        // by pixelPreservingDistance, which is variable that depends on the
        // distance of the glyph from the camera)
        glyphSize: new Vector3(0.1,0.1,0.1),
      },
  };

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

//////////////////////////////////////////////////////////////////////////
// PERSPECTIVE ADJUSTMENT FOR SPRITES
//////////////////////////////////////////////////////////////////////////

// The problem:
// We adjust the scale of the mesh depending on its distance to the camera.
// This works well quite often. The problem arises for sprites that are
// edges of the screen - those are naturally closer to the camera
// in 3D (because the camera is perspective), so they become a lot bigger
// than sprites that are closer to the screen center.
// The effect is disastrous for glyph scaling mode that should keep same
// size, however even the mode for adaptive scale doesn't cope very well.
// Thus, we need a way to adjust the scale so the sprites look same
// regardless of whether they're at the center of the screen or near an
// edge. The previous scale adjustments computed from distance to the
// camera hold still, we just modify (adjust) the scale further.

// The solution idea:
// I have observed that only X position on the screen (i.e. projected
// position, not 3D) affect the sprite scale, Y doesn't matter.
// When the sprite is at the center, its size is ok. The closer to an edge
// it is, the bigger it appears. This behavior is symmetrical against both
// of the screen edges, i.e. the scale is same when the glyph is near the
// left edge and when it's near the right edge.

// The idea is that all sprites should have the scale like they were
// projected to the center of the screen. So we detect how far the sprite
// is from the center of the screen and adjust its scale accordingly.

// The detection is easy - we manually project the sprite onto
// the screen and have the result in NDC coordinates (we keep just the X
// coordinate, we don't need Y, as it has already been said).
// NDC coordinates have nice feature that they're:
// -1 at the left edge,
// 0 at the center,
// 1 at the right edge
// (talking about X, it holds similarly for Y and
// bottom/top edges, but we don't care about those).
// Since the "incorrect scaling" effect is symmetrical, we also don't care
// about the NDC sign (we work with its absolute value).

// Now the harder part - how to adjust the scale? We'll obviously use the
// NDC coordinate obtained in the detection step, but how exactly?
// I'll show by an example:
// I have observed that for FOV = 75°, there's a following
// relationship: when the sprite is at the center of the screen, it has
// approx. 60% size than it has when it's at the edge. To put it differently:
// Edges of screen  = 100% of "edge" scale
// Center of screen = 60% of "edge" scale

// This leads us to an obvious question: is the relationship linear? Yes,
// luckily it is! I mean by that that when we're halfway to some
// edge (meaning that our NDC x coordinate is either -0.5 or 0.5),
// then scale is at 80%, i.e.:

//                         center
// left edge |---------------|---------------| right edge
//           ^       ^       ^       ^       ^
//           100%   80%     60%     80%   100%

// We actually don't work with percents, but with [0..1], so it becomes:
//                         center
// left edge |---------------|---------------| right edge
//           ^       ^       ^       ^       ^
//           1      0.8     0.6     0.8      1

// Now, we need to map the NDC coordinate to get the value of the edge scale:

//     NDC values
// 0      0.5      1
// |---------------| left/right edge
// ^       ^       ^
// 0.6    0.8      1
//    edge scales

// Looking at the picture, you can see it's some elementary math:
// edge scale = 0.6 + 0.5 * (1 - 0.6) = 8
// to formalize:
// edge scale = centerBase + abs(ndcX) + (1 - centerBase)

// Now, let's recapitulate and finish:
// We want to obtain a sprite mesh's scale that will correspond to the
// edge scale of 0.6 (60%, i.e. at the center).
// And we know:
// Sprite mesh's scale (computed by other previous methods)
// for a certain sprite "edge" scale (we computed it just now).
// So to obtain in, we do 0.6 / 0.8 (i.e. centerBase / edge scale) = 0.75
// We call this number a "scale perspective adjustment".
// And then we do: 0.75 * mesh scale -> the resulting, corrected scale!

// If you look back, you'll remember that we have said that this holds
// for FOV = 75°, and we said that centerBase is 0.6 for this FOV.
// The generalization for all FOV values is easy.
// We know that the bigger FOV is, the more objects near screen edges are
// distorted. It turns out that the relationship is again linear.
// So for FOV = 0° (lowest reasonable), the centerBase is 1 (100%),
// i.e. no distortion.
// For FOV = 180°, centerBase is 0 (0%), i.e. the largest distortion.
// As you can see, the smaller centerBase is, the bigger the distortion
// becomes (and vice-versa), because "there is more space until the edge".

// There's one last thing to keep in mind: when we have defined glyph sizes,
// we have defined them for some "reference" FOV. In our case, it's 75°.
// To ensure that glyphs retain correct size regardless of the FOV, we have to
// compute "fov adjustment" ratio and apply it to the glyph scale as well.
// The fov adjustment ratio is computed like this: fov / referenceFOV

// So, the final equation is:
// scale perspective adjustment * fov adjustment ratio * mesh scale = resulting corrected scale

// I don't know if all this gives a mathematical sense, but the important
// thing is that it appears to work!

//////////////////////////////////////////////////////////////////////////
// EVENT CHAIN
//////////////////////////////////////////////////////////////////////////

/*
Glyphs are often the first object which starts to handle
an event (like onMouseOver etc.).

The basic chain ("bubbling up" looks like this):

(event fired)
|
|
glyph (instance of Glyph), handled by methods like Glyph.prototype[EventTypes.onMouseOver]() { ... }
|
|
glyph.ownerObject (if it exists)


Moreover, if glyph has some glyph kind mixed in, the first class who will
receive the event won't be Glyph.prototype, but prototype of that mixin.
We can then decide whether to send the event up to the Glyph.js method or not.
The owner object can also send the event further "up" or decide not to.

Example - limitbox handle glyph event handling:

We'll show the handling of on mouse drag event.

(the user hovers drags a limitbox handle for changing size/position)
|
|
(EventTypes.onMouseDrag event fired)
|
|
LimitboxHandleGlyphKind.prototype[EventType.onMouseDrag]() is executed (actually, BoxVolumeHandleGlyphKind.prototype method is executed, but it's mixed into the LimitboxHandleGlyphKind)
                   |                           |
                   | (if limitbox visible)     | (if limitbox hidden)
                   |                           |
                   |                           |
                   |                         do nothing, don't send the event further up; event "perishes"
              change cursor, send the event further up to the Glyph.prototype
                   |
                   |
               Glyph.prototype[EventType.onMouseDrag]() executed (here we send the event further up to the owner object, i.e. limitbox handle)
                   |
                   |
               ManipulationHandle.prototype[EventType.onMouseDrag]() executed (here we send the event further up to the owner object, i.e. limitbox)
                   |
                   |
               Limitbox.prototype[EventType.onMouseDrag]() not executed because it doesn't exist, but there's BoxVolume.prototype[EventType.onMouseDrag]() in the prototype chain, so it goes up to it
                   |
                   |
               BoxVolume.prototype[EventType.onMouseDrag]() (btw, the method is actually mixed into prototype from mixin EventsForBoxVolume.ts)
                   |                       |
                   | (if we're dragging    | (if we're not manipulating with the limitbox)
                   |  limitbox)            |
                   |                       do nothing
                   |
               BoxVolumeManipulation.prototype[EventType.onMouseDrag]()
                   |
                   |
               (moves the limitbox or changes its size)

It's not that clear from the "diagram" above, but along the "way up", we often
make several checks in the event functions whether an object (limitbox in
this case) is visible, whether it's being manipulated with etc.
Sometimes, we may make the same check multiple times. We may do that because
the "limitbox shall be resized" event doesn't necessarily need to originate
from the fact that we have dragged the handle. We may want to fire it
programatically - that's why we may want to check that we can actually
manipulate with the limitbox also in the box volume event methods.
 */

////////////////////////////////////////////////////////////////////////////////

export {Glyph};
