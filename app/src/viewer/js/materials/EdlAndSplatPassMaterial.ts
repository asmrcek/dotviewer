import {
  RawShaderMaterial, Uniform, WebGLRenderTarget,
} from "three";
import {
  NO_UNIFORM_VALUE,
} from "./materialUtils";
import {ShaderPrograms} from "../../shaders/ShaderPrograms";
import {
  clipModeSelector,
  edlNeighborCountSelector,
  edlRadiusSelector,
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
 * Algorithm by Christian Boucheny, shader code taken and adapted from CloudCompare.
 * see:
 *  @link https://github.com/cloudcompare/trunk/tree/master/plugins/qEDL/shaders/EDL
 *  @link http://www.kitware.com/source/home/post/9
 *  @link https://tel.archives-ouvertes.fr/tel-00438464/document p. 115+
 */
class EdlAndSplatPassMaterial extends ShaderRecompilationMixin (RawShaderMaterial)
{
  _masterCamera: MasterCamera;
  _store: Store;
  _selectorsWithShaderDefines: StateSelector[];
  _storeWatcher: StoreWatcher;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      store,
      masterCamera,
      colorMapEdlRenderTarget,
      colorMapSplatRenderTarget,
    }:
      {
        store: Store,
        masterCamera: MasterCamera,
        colorMapEdlRenderTarget: WebGLRenderTarget,
        colorMapSplatRenderTarget: WebGLRenderTarget,
      })
  {
    super ({
      // otherwise the opacity won't work
      transparent: true,

      depthTest: true,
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

          uColorMapEdl: new Uniform (colorMapEdlRenderTarget),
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

    this._storeWatcher.watchChange(
      {
        selector: edlStrengthSelector,
        changeCallback: uniformUpdateCallbackFactory (edlStrengthUniformSelector (this)),
        fireOnInit: true,
        propertyName: "edlStrength Uniform",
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
}

////////////////////////////////////////////////////////////////////////////////

export {EdlAndSplatPassMaterial};
