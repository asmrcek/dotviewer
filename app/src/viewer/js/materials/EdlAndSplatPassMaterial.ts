import {
  RawShaderMaterial, Uniform, WebGLRenderTarget,
} from "three";
import {
  NO_UNIFORM_VALUE,
} from "./materialUtils";
import {ShaderPrograms} from "../../shaders/ShaderPrograms";
import {
  clipModeSelector,
  edlNeighborCountSelector, edlPassTypeSelector,
  edlRadiusSelector, edlStrengthAmplifiedSelector,
  edlStrengthSelector,
  opacitySelector,
  pointColorTypeSelector,
  pointShapeSelector,
  pointSizeTypeSelector, renderWindowHeightSelector,
  renderWindowWidthSelector,
  StateSelector,
  useEDLSelector,
  useLogarithmicDepthBufferSelector
} from "../../../store/selectors";
import {MasterCamera} from "../view/MasterCamera";
import {Store} from "redux";
import {
  UniformUpdateCallbackFactory,
  createUniformUpdateCallbackFactory, StoreWatcher
} from "../../../store/StoreWatcher";
import {
  ShaderRecompilationMixin
} from "./ShaderRecompilationMixin";
import {
  edlNeighborsUniformSelector,
  edlRadiusUniformSelector,
  edlStrengthUniformSelector,
  opacityUniformSelector,
  screenHeightUniformSelector,
  screenWidthUniformSelector
} from "./uniformSelectors";
import {MainPointCloudMaterial} from "./MainPointCloudMaterial";
import {DebugText} from "../other/DebugText";
import {
  changeCurrentCameraNavigationCameraNearOrtho, changeEdlPassType,
  changeEdlStrengthAmplified
} from "../../../store/actions";
import {EdlPassType} from "../../../types/enums";
import {
  currentCameraNavigationCameraNearOrthoSelector
} from "../../../store/selectors/cameraSelectors";
import {isProductionMode} from "../utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Material used for EDL pass in the EDL Renderer. It's a similar to
 * the PointCloudMaterial, but it DOES NOT extend it, although it uses some
 * methods which are similar or even the same.
 *
 * You can tune "uEdlStrength" (recommended range: [0,3], 2 looks nice) and "
 * radius" (recommended range [1-5], 2 looks nice too) to affect the visual
 * feeling. These do not affect EDL shader performance.
 *
 * "edlNeighborCount" also affects the visual feeling, the value of 4 appears
 * to be a sweet spot, it looks (almost) the same with higher numbers.
 * Number does affect EDL shader performance, since there is a for loop involved.
 *
 * Original algorithm by Christian Boucheny, shader code taken and adapted from
 * CloudCompare and Potree. See:
 * - https://github.com/cloudcompare/trunk/tree/master/plugins/qEDL/shaders/EDL
 * - http://www.kitware.com/source/home/post/9
 * - https://tel.archives-ouvertes.fr/tel-00438464/document p. 115+
 *
 * The Potree algorithm was adjusted so that it also works for cameras with
 * negative nears (i.e. orthographic). You can find out more about this in
 * the documentation (`docs/text/edl-orthographic/edl.md`).
 */
class EdlAndSplatPassMaterial extends ShaderRecompilationMixin (RawShaderMaterial)
{
  private readonly __name = "EdlAndSplatPassMaterial";

  _masterCamera: MasterCamera;
  _store: Store;
  _selectorsWithShaderDefines: StateSelector[];
  _storeWatcher: StoreWatcher;

  /**
   * If EDL strength multiplication is turned on, EDL strength is multiplied
   * by this value before it's written as the value of the corresponding uniform.
   *
   * Note that EDL strength value in store is not modified.
   */
  private readonly _EDL_STRENGTH_MULTIPLICATION_FACTOR = 5.0;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      store,
      masterCamera,
      colorAndDepthMapEdlRenderTarget,
      colorMapSplatRenderTarget,
      mainPointCloudMaterial,
    }:
      {
        store: Store,
        masterCamera: MasterCamera,
        colorAndDepthMapEdlRenderTarget: WebGLRenderTarget,
        colorMapSplatRenderTarget: WebGLRenderTarget,
        mainPointCloudMaterial: MainPointCloudMaterial,
      })
  {
    super ({
      // otherwise the opacity won't work
      transparent: true,

      // Don't do depth test - EDL is a screen pass, it doesn't need to test
      // depth (at least in our setup). If we leave this on, then it mostly works,
      // but pixels that project very close to the near plane may fail depth test
      // (dunno why since screen pass is just 4 vertices forming a quad in front
      // of the camera... probably because of some precision issues?) and EDL won't
      // even have a chance to process them, which is bad (the result will be
      // points colored in the same color as the background) - because we HAVE
      // color and stuff for them in the EDL color&depth
      // texture (`colorAndDepthMapEdlRenderTarget`).
      depthTest: false,

      // ... do we need to write depth?
      depthWrite: true,

      uniforms:
        {
          ////////////////////////////////////
          // RENDER WINDOW DIMENSIONS
          ////////////////////////////////////

          uScreenWidth:  new Uniform (NO_UNIFORM_VALUE),
          uScreenHeight: new Uniform (NO_UNIFORM_VALUE),

          ////////////////////////////////////
          // EDL PARAMETERS
          ////////////////////////////////////

          uEdlStrength: 	new Uniform (NO_UNIFORM_VALUE),
          uEdlRadius:    new Uniform (NO_UNIFORM_VALUE),
          uEdlNeighbors: new Uniform (NO_UNIFORM_VALUE),

          ////////////////////////////////////
          // RENDERING
          ////////////////////////////////////

          uColorAndDepthMapEdl: new Uniform (colorAndDepthMapEdlRenderTarget),
          uColorMapSplat: new Uniform (colorMapSplatRenderTarget),

          uOpacity: new Uniform (NO_UNIFORM_VALUE),
        },

      vertexShader:   ShaderPrograms.EDL_AND_SPLAT_SHADERS.vertexShader,
      fragmentShader: ShaderPrograms.EDL_AND_SPLAT_SHADERS.fragmentShader,

      lights: false,
    });

    this.initShaderRecompilationMixin ({
      vertexShader: this.vertexShader,
      fragmentShader: this.fragmentShader,
    });

    //////////////////////////////////////////////////
    // APP REFERENCES
    //////////////////////////////////////////////////

    this._store = store;
    this._masterCamera = masterCamera;
    this._storeWatcher = new StoreWatcher (this._store);

    //////////////////////////////////////////////////
    // UNIFORMS - NEW REDUX STORE
    //////////////////////////////////////////////////

    const uniformUpdateCallbackFactory: UniformUpdateCallbackFactory = createUniformUpdateCallbackFactory (() =>
    {
      masterCamera.flagVisualViewChange ();
    });

    //////////////////////////////////////////////////
    // SELECTORS AND OVERRIDES - NEW REDUX STORE
    //////////////////////////////////////////////////

    this._selectorsWithShaderDefines =
      [
        useEDLSelector,
        edlPassTypeSelector,
        pointShapeSelector,
        edlNeighborCountSelector,
      ];

    //////////////////////////////////////////////////
    // SUBSCRIPTIONS
    //////////////////////////////////////////////////

    this._storeWatcher.watchChanges ({
      selectors     : this._selectorsWithShaderDefines,
      changeCallback: (value) =>
      {
        // (like in PointCloudMaterial.js, we don't need the value, we just
        // want to execute the callback)

        console.log("Edl&Splat shader flagged for update.");

        this.flagUpdateShaderSource();
      },
      fireOnInit    : false,
      propertyNames :
        [
          "useEDL flag shader in EDL and Splat point cloud material",
          "edlPassType flag shader in EDL and Splat point cloud material",
          "pointShape flag shader in EDL and Splat point cloud material",
          "edlNeighborCount flag shader in EDL and Splat point cloud material",
        ],
    });

    this._storeWatcher.watchChange(
      {
        selector: renderWindowWidthSelector,
        changeCallback: uniformUpdateCallbackFactory (screenWidthUniformSelector(this)),
        fireOnInit: true,
        propertyName: "renderWindowWidth (screenWidth) Uniform (edl and splat material)",
      });

    this._storeWatcher.watchChange(
      {
        selector: renderWindowHeightSelector,
        changeCallback: uniformUpdateCallbackFactory (screenHeightUniformSelector(this)),
        fireOnInit: true,
        propertyName: "renderWindowHeight (screenHeight) Uniform (edl and splat material)",
      });

    this._storeWatcher.watchChange(
      {
        selector: opacitySelector,
        changeCallback: uniformUpdateCallbackFactory (opacityUniformSelector (this)),
        fireOnInit: true,
        propertyName: "opacity Uniform",
      });

    this._storeWatcher.watchChanges(
      {
        selectors: [
          edlStrengthAmplifiedSelector,
          edlStrengthSelector,
        ],
        changeCallback: (value) =>
        {
          // I'm not sure what is the value when using `watchChanges`, so better
          // to grab EDL strength and amplification flag directly from the store.

          const edlStrength = edlStrengthSelector(this._store.getState());
          const isEdlStrengthAmplified: boolean = edlStrengthAmplifiedSelector(this._store.getState());

          const edlStrengthUniformUpdate = uniformUpdateCallbackFactory (edlStrengthUniformSelector (this));

          const finalEdlStrength = isEdlStrengthAmplified ? edlStrength * this._EDL_STRENGTH_MULTIPLICATION_FACTOR : edlStrength;

          edlStrengthUniformUpdate(finalEdlStrength);
        },
        fireOnInit: true,
        propertyNames: [
          "edlStrengthAmplified in EdlAndSplat material",
          "edlStrength Uniform"
        ],
      });

    this._storeWatcher.watchChange(
      {
        selector: edlRadiusSelector,
        changeCallback: uniformUpdateCallbackFactory (edlRadiusUniformSelector (this)),
        fireOnInit: true,
        propertyName: "edlRadius Uniform",
      });

    this._storeWatcher.watchChange(
      {
        selector: edlNeighborCountSelector,
        changeCallback: (() =>
          {
            const edlNeighborCountUniformUpdate = uniformUpdateCallbackFactory (edlNeighborsUniformSelector (this));

            return (value) =>
            {
              edlNeighborCountUniformUpdate (this._computeNeighbors (value));
            };
          })(),
        fireOnInit: true,
        propertyName: "edlRadius Uniform",
      });

    this.uniforms.uNearOrthoCameraNotClipped = mainPointCloudMaterial.uniforms.uNearOrthoCameraNotClipped;

    if (!isProductionMode())
    {
      // Note: if you want to debug in production builds, you need to remove
      // the if condition above (obviously). Also, you will likely need to
      // adjust `DebugText.ts` so that it displays in non-production mode.

      //this._initEdlDebugMode(mainPointCloudMaterial);
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  updateMaterial ()
  {
    this.tryUpdateShaderSource ();
  }

  /**
   * Computes values of neighbors for EDL algorithm.
   *
   * @param   cntNeighbors   number of neighbors for EDL algorithm (should be power of two)
   */
  private _computeNeighbors (cntNeighbors: number): Float32Array
  {
    const edlNeighbors = new Float32Array (2 * cntNeighbors);

    for (let c = 0; c < cntNeighbors; c++)
    {
      edlNeighbors[2 * c + 0] = Math.cos (2 * c * Math.PI / cntNeighbors);
      edlNeighbors[2 * c + 1] = Math.sin (2 * c * Math.PI / cntNeighbors);
    }

    return edlNeighbors;
  }

  isMainMaterial()
  {
    return false;
  }

  _getNonStoreShaderDefines()
  {
    // For now, nothing, but in the future, we may add some defines here that do
    // not depend on store.
    return null;
  }

  getShaderInjectionDefinitions()
  {
    // no injections for edl and splat material
    return null;
  }

////////////////////////////////////////////////////////////////////////////////
// --- [DEV] DEBUG ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Initializes debugging mode for EDL where it's possible to switch between
   * EDL pass types and change values of ortho camera near using a keyboard.
   * Current values are displayed on the screen using debug UI.
   *
   * Controls (keyboard):
   * - `X`: set previous EDL pass type
   * - `C`: change camera type
   * - `V`: set next EDL pass type
   * - `B`: toggle EDL strength amplification on/off
   * - `-`: set next value for camera ortho near (from predefined presets)
   * - `+`: set previous for camera ortho near (from predefined presets)
   *
   * Note: Key listener for `C` is not actually set up in this function – it's
   * being set up in master camera or somewhere like that (it's a standard
   * key shortcut in the app).
   *
   * Note 2: that when changing near values to higher presets (i.e. higher
   * preset than the default one which sets near to something like `1.2x` of
   * negative pointcloud size, which corresponds to
   * {@link OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE}), "brightness" of EDL shading for
   * EDL passes based on shifted linear depth (e.g. Balanced pass) will get
   * way darker. This is expected. More info on this in EDL documentation (in
   * `docs/text/edl-orthographic/edl.md`).
   *
   * Note 3: Beware that if you run app using a state from a share link config,
   * the near value actually used in the app may not match near value displayed
   * in debug UI. It will match when changed through debug UI, though. Generally,
   * near value of ortho cam may get out of sync "easily", but this is just a debug
   * tool, so whatever.
   *
   * @param mainPointCloudMaterial
   * @private
   */
  private _initEdlDebugMode(
    mainPointCloudMaterial: MainPointCloudMaterial,
  )
  {
    const EDL_PASSES_DEF =
      {
        EDL_PASS__ORIGINAL:
          {
            value: EdlPassType.ORIGINAL,
            name: "original",
          },

        EDL_PASS__STANDARD:
          {
            value: EdlPassType.STANDARD,
            name: "standard",
          },

        EDL_PASS__BALANCED:
          {
            value: EdlPassType.BALANCED,
            name: "balanced",
          },
      };


    const pointcloudSize =
      mainPointCloudMaterial._pointCloud.getPointCloudInfo().getPointCloudDiagonalLength();

    const cameraNearPresets =
      [
        (-pointcloudSize * 1.2) * 1,   // e.g. 120 (for size of 100)
        (-pointcloudSize * 1.2) * 10,  // e.g. 1200
        (-pointcloudSize * 1.2) * 50,  // e.g. 5000
        (-pointcloudSize * 1.2) * 100, // e.g. 10000
        (-pointcloudSize * 1.2) * 200, // e.g. 20000
        (-pointcloudSize * 1.2) * 400, // e.g. 40000
      ] as const;
    let curCameraNearPresetIdxValue = 0;


    const getCurrentEdlPassTypeFromStore = () =>
    {
      return edlPassTypeSelector(this._store.getState()) as EdlPassType;
    };

    const setNewEdlPassTypeInStore = (newEdlPassType: EdlPassType) =>
    {
      this._storeWatcher.dispatchNoGuard (
        edlPassTypeSelector,
        changeEdlPassType (newEdlPassType)
      );
    };

    const getCurrentEdlStrengthAmplifiedFromStore = () =>
    {
      return edlStrengthAmplifiedSelector(this._store.getState()) as boolean;
    };

    const setNewEdlStrengthAmplifiedInStore = (newValue: boolean) =>
    {
      this._storeWatcher.dispatchNoGuard (
        edlStrengthAmplifiedSelector,
        changeEdlStrengthAmplified (newValue)
      );
    };

    const getCurrentCameraNearOrthoFromStore = () =>
    {
      return currentCameraNavigationCameraNearOrthoSelector(this._store.getState()) as number;
    };

    const setNewCameraNearOrthoInStore = (newNear: number) =>
    {
      this._storeWatcher.dispatchWithGuard (
        currentCameraNavigationCameraNearOrthoSelector,
        changeCurrentCameraNavigationCameraNearOrtho (newNear)
      );
    };


    const updateUiInfo = () =>
    {
      const curEdlPassType = getCurrentEdlPassTypeFromStore();

      const curEdlPassTypeInfoIdxInDef =
        Object.values(EDL_PASSES_DEF).findIndex(edlPassInfo =>
          edlPassInfo.value === curEdlPassType
        );

      const curEdlPassTypeInfo =
        Object.values(EDL_PASSES_DEF)[curEdlPassTypeInfoIdxInDef];

      if (!curEdlPassTypeInfo)
      {
        console.error(`Unable to find current edl pass type ${curEdlPassType}`);
        return;
      }

      const edlStrengthAmplified: boolean = edlStrengthAmplifiedSelector(this._store.getState());

      console.log(`Current EDL pass type: ${curEdlPassTypeInfo.value} (${curEdlPassTypeInfo.name})`, curEdlPassTypeInfo);

      DebugText.print(`EDL: ${curEdlPassTypeInfo.value} (${curEdlPassTypeInfoIdxInDef}/${Object.values(EDL_PASSES_DEF).length - 1}) @ ${curEdlPassTypeInfo.name}${edlStrengthAmplified ? ` (${this._EDL_STRENGTH_MULTIPLICATION_FACTOR}x)` : ""}`, "edl-pass-type");
      DebugText.print(`near: ${curCameraNearPresetIdxValue}/${cameraNearPresets.length - 1} @ ${cameraNearPresets[curCameraNearPresetIdxValue].toFixed(1)}`, "edl-pass-type-cam-near");
    }

    const switchEdlPassType = (type: "prev" | "next") =>
    {
      // Note that changing to the next/prev pass value is not (so) trivial
      // because indices of pass definitions in the array may not match
      // values of pass definitions (happens when we uncomment some definitions
      // in the definitions).

      const curEdlPassType = getCurrentEdlPassTypeFromStore();

      const EDL_PASSES_ARRAY = Object.values(EDL_PASSES_DEF);

      const curEdlPassIdxInDef =
        EDL_PASSES_ARRAY.findIndex(edlPassDef =>
          edlPassDef.value === curEdlPassType
        );

      if (curEdlPassIdxInDef === -1)
      {
        console.error(`Unable to find current edl pass type value (${curEdlPassType}) in definitions.`);
        return;
      }

      const edlPassesLength = EDL_PASSES_ARRAY.length;

      const delta = type === "prev" ? -1 : 1;

      const newIdxUnsafe = curEdlPassIdxInDef + delta;
      const newIdxSafe = (newIdxUnsafe + edlPassesLength) % edlPassesLength;

      const newEdlPassType = EDL_PASSES_ARRAY[newIdxSafe];
      const newEdlPassTypeValue = newEdlPassType.value;

      setNewEdlPassTypeInStore (newEdlPassTypeValue);

      updateUiInfo();

      this._masterCamera.flagVisualViewChange();
    };


    document.addEventListener("keyup", (ev) =>
    {
      if (ev.key === "x")
      {
        switchEdlPassType("prev");
      }

      // (note that in our app, "c" switches between camera types, which may be
      // useful)

      if (ev.key === "v")
      {
        switchEdlPassType("next");
      }

      if (ev.key === "b")
      {
        setNewEdlStrengthAmplifiedInStore(!getCurrentEdlStrengthAmplifiedFromStore());
      }

      // note: not sure about stability of these changes when we switch
      // between cameras etc.
      const nearChangeDelta = (() =>
      {
        if (ev.key === "+") return 1;
        if (ev.key === "-") return -1;

        return 0;
      })();

      if (nearChangeDelta !== 0)
      {
        curCameraNearPresetIdxValue =
          (curCameraNearPresetIdxValue + nearChangeDelta + cameraNearPresets.length) % cameraNearPresets.length;

        const camNear = cameraNearPresets[curCameraNearPresetIdxValue];

        setNewCameraNearOrthoInStore(camNear);

        updateUiInfo();
      }
    });


    this._storeWatcher.watchChange(
      {
        selector: edlPassTypeSelector,
        changeCallback: (value) =>
        {
          updateUiInfo();
        },
        fireOnInit: false,
        propertyName: "edlPassTypeSelector in EDL debug",
      });

    this._storeWatcher.watchChange(
      {
        selector: edlStrengthAmplifiedSelector,
        changeCallback: (value) =>
        {
          updateUiInfo();
        },
        fireOnInit: false,
        propertyName: "edlStrengthAmplifiedSelector in EDL debug",
      });

    // ! Note that we don't watch ortho near in store. So if you change the
    // camera near e.g. programmatically, debug UI won't react to this. But
    // being this a debug feature, it's not a big deal.

    // to have initial info printed
    setTimeout(() => updateUiInfo(), 500);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {EdlAndSplatPassMaterial};
