import * as THREE from "three";
import {PointCloudMaterial} from "./PointCloudMaterial.js";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {StoreObservation, StoreObservationUtils} from "../store/StoreObservation";
import {ShadersDefinitions} from "../../shaders/ShadersDefinitions";
import {executeCallbackOnUniformsChange} from "./PointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////

/**
 * Material used for EDL pass in the EDL Renderer. It's a similar to
 * the PointCloudMaterial, but it DOES NOT extend it, although it uses some
 * methods which are similar or even the same.
 *
 * You can tune "edlStrength" (recommended range: [0,3], 2 looks nice) and "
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
class EdlAndSplatPassMaterial extends THREE.RawShaderMaterial
{
  /**
   *
   * @param {SettingsStore} store
   * @param {MasterCamera}  masterCamera
   */
  constructor ({store, masterCamera})
  {
    const _NO_UNIFORM_VALUE = 0;

    super ({
      transparent: true, // otherwise the opacity won't work
      depthTest: true,
      depthWrite: true,

      uniforms:
        {
          ////////////////////////////////////
          // RENDER WINDOW DIMENSIONS
          ////////////////////////////////////

          screenWidth:  new THREE.Uniform (_NO_UNIFORM_VALUE),
          screenHeight: new THREE.Uniform (_NO_UNIFORM_VALUE),

          ////////////////////////////////////
          // EDL PARAMETERS
          ////////////////////////////////////

          edlStrength: 	new THREE.Uniform (_NO_UNIFORM_VALUE),
          edlRadius:    new THREE.Uniform (_NO_UNIFORM_VALUE),
          edlNeighbors: new THREE.Uniform (_NO_UNIFORM_VALUE),

          ////////////////////////////////////
          // RENDERING
          ////////////////////////////////////

          colorMap:     new THREE.Uniform (_NO_UNIFORM_VALUE),

          texture:      new THREE.Uniform (_NO_UNIFORM_VALUE),

          opacity:	    new THREE.Uniform (1.0),
        },

      vertexShader:   ShadersDefinitions.EDL_AND_SPLAT_SHADERS.vertexShader,
      fragmentShader: ShadersDefinitions.EDL_AND_SPLAT_SHADERS.fragmentShader,

      lights: false,
    });

    // TODO debug
    window.edlSplatMat = this;

    executeCallbackOnUniformsChange (this.uniforms,
      [
        "edlStrength",
        "edlRadius",
        "edlNeighbors",
      ], () =>
      {
        masterCamera.flagVisualViewChange ();
      });

    ///////////////////////////////////////////////////////////////
    // PROPERTIES (SETTINGS) SUBSCRIPTIONS
    ///////////////////////////////////////////////////////////////

    // Just like we do in PointCloudMaterial.js

    //////////////////////////////////////////////////
    // (MISC HELPERS)
    //////////////////////////////////////////////////

    const flagUpdateShaderSource = (value, values) =>
    {
      console.log("Edl&Splat shader flagged for update (with context).");

      this.flagUpdateShaderSource();
    };

    //////////////////////////////////////////////////
    // MATERIAL SETTINGS SUBSCRIPTION
    //////////////////////////////////////////////////

    const _this = this;

    this._materialSettingsSubscriptions =
      {
        useEDL:
          {
            // TODO rename observedPropertyDefinition to observedPropertyDefinition?
            observedPropertyDefinition: store.getObservableStore ().materialSettings.useEDL,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        pointShape:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointShape,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: flagUpdateShaderSource,
          },

        edlStrength:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.edlStrength,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.edlStrength),
          },

        edlRadius:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.edlRadius,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: StoreObservationUtils.uniformUpdateCallback (this.uniforms.edlRadius),
          },

        edlNeighborCount:
          {
            observedPropertyDefinition: store.getObservableStore ().materialSettings.edlNeighborCount,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback: function edlNeighborCountChangeCallback (value, values)
            {
              _this._updateNeighbors (value);

              flagUpdateShaderSource();
            },
          },
      };

    this.materialSettings = StoreObservation.subscribeProperties ({},
      this._materialSettingsSubscriptions
    );
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // SHADER UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Simplified version of PointCloudMaterial.updateMaterial().
   */
  updateMaterial ()
  {
    this.tryUpdateShaderSource ();
  }

  /**
   * Computes values of neighbors for EDL algorithm.
   *
   * @param   {number} cntNeighbors   number of neighbors for EDL algorithm
   * @private
   */
  _updateNeighbors (cntNeighbors)
  {
    this.uniforms.edlNeighbors.value = new Float32Array (2 * cntNeighbors);

    for (let c = 0; c < cntNeighbors; c++)
    {
      this.uniforms.edlNeighbors.value[2 * c + 0] = Math.cos (2 * c * Math.PI / cntNeighbors);
      this.uniforms.edlNeighbors.value[2 * c + 1] = Math.sin (2 * c * Math.PI / cntNeighbors);
    }
  }

  /**
   * See PointCloudMaterial.flagUpdateShaderSource().
   *
   * @param {boolean} [forceUpdate]
   */
  flagUpdateShaderSource (forceUpdate)
  {
    this.shouldUpdateShaderSource = true;

    if (forceUpdate)
    {
      this.tryUpdateShaderSource ();
    }
  }

  /**
   * Simplified version of PointCloudMaterial.tryUpdateShaderSource().
   */
  tryUpdateShaderSource ()
  {
    if (!this.shouldUpdateShaderSource)
    {
      return;
    }

    console.log ("updating edl&splat shader source");

    this.shouldUpdateShaderSource = false;

    ///////////////////////////////////////////////////////
    // UPDATE SHADER DEFINES
    ///////////////////////////////////////////////////////

    this.defines = this.getShaderDefines ([
      this._materialSettingsSubscriptions,
      //this.filteringSettings,
    ]);

    ///////////////////////////////////////////////////////

    this.needsUpdate = true;
  }
}

// We reuse methods for handling shader defines from PointCloudMaterial
Object.assign (EdlAndSplatPassMaterial.prototype,
  {
    //_findShaderDefines: PointCloudMaterial.prototype._findShaderDefines,
    getShaderDefines: PointCloudMaterial.prototype.getShaderDefines,
  });

////////////////////////////////////////////////////////////////////////////////

export {EdlAndSplatPassMaterial};
