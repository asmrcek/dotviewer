import {
  Group,
  Object3D,
  PointLight,
  Scene,
} from "three";
import {CadRenderingModes} from "../../../../../../tools/dotconverter/src/converter/cad/rendering/types";
import {
  CadStandardMaterial,
  setCadStandardMaterialFlatShading
} from "../../../../../../tools/dotconverter/src/converter/cad/materials/CadStandardMaterial";
import {CadWireframeMaterial} from "../../../../../../tools/dotconverter/src/converter/cad/materials/CadWireframeMaterial";
import {
  CadModel, getMaterialByUuid
} from "../../../../../../tools/dotconverter/src/converter/cad/cad_model/CadModel";
import {MasterCamera} from "../../view/MasterCamera";
import {currentCameraNavigationCameraActiveTypeSelector} from "../../../../store/selectors/cameraSelectors";
import {CadLayer} from "../../../../../../tools/dotconverter/src/converter/cad/layers/CadLayer";
import {CadMeshColorStyle} from "../../../../../../tools/dotconverter/src/converter/cad/cad_model/types";
import {CadStandardMesh} from "../../../../../../tools/dotconverter/src/converter/cad/meshes/CadStandardMesh";
import {CadWireframeMesh} from "../../../../../../tools/dotconverter/src/converter/cad/meshes/CadWireframeMesh";
import {CadLayerVisibilityConfig} from "../../../../../../tools/dotconverter/src/converter/cad/layers/types";

////////////////////////////////////////////////////////////////////////////////

export type CadRenderingOpts =
  {
    /**
     * CAD model. Contains the entire information necessary to display it.
     * Downloaded from server (or loaded from disk).
     */
    cadModel: CadModel,

    /**
     * The entire CAD scene will be inserted to this node as a child.
     */
    parentSceneGraphNodeForCadScene: Scene | Object3D | Group,

    masterCamera: MasterCamera,
  };

/**
 * "Module" which handles initialization and control of a CAD model rendering.
 * We can change style of rendering (wireframe vs shaded etc.), show/hide layers,
 * change mesh coloring style (color by their layer, or color by their own color
 * AKA by-entity / by-object, if applicable).
 *
 * Note:
 * The actual rendering of the CAD model itself, controls etc. is carried out by
 * Dotviewer. However, if necessary, it wouldn't be hard to replace Dotviewer
 * with a different "rendering engine", since as you can see, the module doesn't
 * access much of Dotviewer-specific variables.
 */
class CadRendering
{
  ///////////////////////////////////////
  // APP REFERENCES
  ///////////////////////////////////////

  private readonly _masterCamera: MasterCamera;

  ///////////////////////////////////////
  // CAD
  ///////////////////////////////////////

  /**
   * The entire CAD model with all its meshes and information.
   */
  private readonly _cadModel: CadModel;

  /**
   * Dictionary of CAD layer objects. Pulled from CAD model.
   */
  private readonly _cadLayers: {[layerName: string]: CadLayer};

  /**
   * Map where for each CAD standard mesh (key), we store its "original"
   * material (value). This information is important when we change mesh coloring
   * style from by-entity to by-layer and back.
   */
  private _cadStandardMeshesToTheirOriginalMaterialsMap: Map<CadStandardMesh, CadStandardMaterial> = new Map();

  /**
   * @see CadRendering#_cadStandardMeshesToTheirOriginalMaterialsMap
   */
  private _cadWireframesMeshesToTheirOriginalMaterialsMap: Map<CadWireframeMesh, CadWireframeMaterial> = new Map();

  private _currentRenderingMode: CadRenderingModes;

  ///////////////////////////////////////
  // RAYCASTING
  ///////////////////////////////////////

  // (not used, for now)
  //_prevPickedCadStandardMesh: any;
  //_prevPickedSiblingCadWireframeMesh: any;

  ///////////////////////////////////////
  // LIGHTS
  ///////////////////////////////////////

  /**
   * Point light which is always positioned at the camera center (i.e. its
   * position equals camera's position). This emulates shaded rendering mode
   * that is in most CAD software.
   */
  private _pointLightAtCameraCenter: PointLight;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      cadModel,
      parentSceneGraphNodeForCadScene,
      masterCamera,
    }: CadRenderingOpts)
  {
    ///////////////////////////////
    // APP REFERENCES
    ///////////////////////////////

    this._masterCamera = masterCamera;

    this._cadModel = cadModel;

    this._cadLayers = cadModel.userData.cadLayers;

    ///////////////////////////////
    // INIT
    ///////////////////////////////

    // remember original material of each mesh (important for changing meshes
    // coloring style)
    this._cadModel.userData.runtimeData.allCadStandardMeshes.forEach ((cadMesh: CadStandardMesh) =>
    {
      this._cadStandardMeshesToTheirOriginalMaterialsMap.set (cadMesh, cadMesh.material);
    });
    this._cadModel.userData.runtimeData.allCadWireframeMeshes.forEach ((cadMesh: CadWireframeMesh) =>
    {
      this._cadWireframesMeshesToTheirOriginalMaterialsMap.set (cadMesh, cadMesh.material);
    });

    // TODO tmp off, must add later to prevent limitbox fuckups
    parentSceneGraphNodeForCadScene.add (cadModel as unknown as Object3D);

    this._initLights ();

    // offending:
    // 'A-WALL' layer (CAD layer wireframe material) with CAD wireframe meshes (merged)

    /*
var rc = new THREE.Raycaster()
rc.setFromCamera(app.appControl.mouse.positionGlNdcCoord, app.masterCamera._curCameraThree)
rc.intersectObject(cadModel, true)


     */


    this.setCadRenderingMode (CadRenderingModes.SHADED);
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  private _getStandardMaterials (onlyFromVisibleLayers: boolean)
  {
    return this.__getMaterials(false, onlyFromVisibleLayers) as CadStandardMaterial[];
  }

  private _getWireframeMaterials (onlyFromVisibleLayers: boolean)
  {
    return this.__getMaterials(true, onlyFromVisibleLayers) as CadWireframeMaterial[];
  }

  /**
   * Retrieves instances of CAD materials (either standard or wireframe, but
   * not both) in the CAD model. Only instances that satisfy constraints given
   * by passed options are retrieved.
   *
   * @param   getWireframes           if TRUE, wireframe materials will be retrieved; if FALSE, standard materials will be retrieved
   * @param   onlyFromVisibleLayers   if TRUE, only materials from CAD layers that are currently visible will be retrieved; if FALSE, materials from all CAD layers will be retrieved
   * @returns                         list of CAD materials instances (either standard or wireframe)
   */
  private __getMaterials (getWireframes: boolean, onlyFromVisibleLayers: boolean)
  {
    // First we'll retrieve CAD standard materials regardless of the fact
    // whether wireframes were requested, since we can then find out
    // corresponding wireframe materials by using a so-called "sibling link"
    // (sibling material UUID).
    const standardMaterials: CadStandardMaterial[] = [];
    Object.keys (this._cadLayers).forEach ((layerName: string) =>
    {
      const cadLayer = this._cadLayers[layerName];

      if (!onlyFromVisibleLayers || (onlyFromVisibleLayers && cadLayer.visible))
      {
        const materialsOfLayer: CadStandardMaterial[] = cadLayer.cadLayerMaterialIds.filter ((cadStandardMaterialUuid: string) =>
        {
          return cadLayer.cadLayerMaterialIds.includes (cadStandardMaterialUuid)
        }).map ((cadStandardMaterialUuid: string) =>
        {
          const cadStandardMaterial = getMaterialByUuid(this._cadModel, cadStandardMaterialUuid);

          return cadStandardMaterial as CadStandardMaterial;
        });

        standardMaterials.push (...materialsOfLayer);
      }
    });

    // If wireframes were requested, use "sibling link" and retrieve corresponding
    // wireframe for each standard material.
    if (getWireframes)
    {
      const wireframeMaterials: CadWireframeMaterial[] = standardMaterials.map ((cadStandardMaterial: CadStandardMaterial) =>
      {
        return getMaterialByUuid (this._cadModel, cadStandardMaterial.userData.siblingMaterialUuid) as CadWireframeMaterial;
      });

      return wireframeMaterials;
    }
    else
    {
      return standardMaterials;
    }
  }

  /**
   * Retrieves the instance of main CAD standard material of the layer specified
   * by the given layer name.
   *
   * @returns main CAD standard material instance of the layer
   */
  private _getMainStandardMaterialOfCadLayer (layerName: string)
  {
    return this.__getMainMaterialOfCadLayer (layerName, false) as CadStandardMaterial;
  }

  /**
   * Retrieves the instance of main CAD wireframe material of the layer specified
   * by the given layer name.
   *
   * @returns main CAD wireframe material instance of the layer
   */
  private _getMainWireframeMaterialOfCadLayer (layerName: string)
  {
    return this.__getMainMaterialOfCadLayer (layerName, true) as CadWireframeMaterial;
  }

  /**
   * Retrieves the instance of main CAD material (standard or wireframe,
   * depending on whether wireframe was requested) of the layer specified by
   * the given layer name.
   *
   * Don't call this directly, use ._getMainStandardMaterialOfCadLayer() or
   * ._getMainWireframeMaterialOfCadLayer().
   *
   * @see CadRendering#_getMainStandardMaterialOfCadLayer
   * @see CadRendering#_getMainWireframeMaterialOfCadLayer
   *
   * @returns   either CAD standard or CAD wireframe material instance which is the main material of the layer
   */
  private __getMainMaterialOfCadLayer (layerName: string, getWireframe: boolean)
  {
    const cadLayer = this._cadModel.userData.cadLayers[layerName];
    const mainStandardMatrialOfCadLayer = getMaterialByUuid(this._cadModel, cadLayer.mainCadLayerMaterialId) as CadStandardMaterial;

    if (getWireframe)
    {
      const mainWireframeMaterialOfCadLayer = getMaterialByUuid(this._cadModel, mainStandardMatrialOfCadLayer.userData.siblingMaterialUuid) as CadWireframeMaterial;

      return mainWireframeMaterialOfCadLayer;
    }
    else
    {
      return mainStandardMatrialOfCadLayer;
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // COLOR STYLE (BY-LAYER, BY-ENTITY), LAYER VISIBILITY
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Changes mesh coloring style.
   *
   * We have exactly 2 mesh coloring styles available:
   *
   * 1) By-layer
   * Meshes have the main material of their CAD layer (layer where they belong)
   * assigned as material. In other words, they "inherit" color of the layer
   * where they belong. This color style is always available.
   *
   * 2) By-entity (AKA By-Object, AKA meshes' own color)
   * Meshes have their own color assigned, and that may be (usually is) different
   * than the color of their CAD layer's main material. In other words,
   * they "override" color of the layer where they belong with their own color.
   * This color style isn't always available, since not all CAD models have
   * meshes that have their own colors.
   */
  changeMeshColorStyle (cadMeshColorStyle: CadMeshColorStyle)
  {
    if (!this._cadModel.userData.someMeshesHaveTheirOwnColors)
    {
      console.warn("CAD model doesn't have any meshes that specify its own colors, so no reason to switch mesh color style.");

      return;
    }

    // It's important to keep in mind that we support ONLY AND ONLY these two
    // color styles. Moreover, when some meshes have their own color, it means
    // that the CAD model has ByEntity color style as the default, meaning that
    // original materials of CAD meshes are (usually) not main layer materials.
    if (cadMeshColorStyle === CadMeshColorStyle.ByLayer)
    {
      // For each mesh, assign it the main material of the layer where
      // they belong.

      for (const [mesh, material] of this._cadStandardMeshesToTheirOriginalMaterialsMap)
      {
        mesh.material = this._getMainStandardMaterialOfCadLayer (material.userData.layerName);
      }

      for (const [mesh, material] of this._cadWireframesMeshesToTheirOriginalMaterialsMap)
      {
        mesh.material = this._getMainWireframeMaterialOfCadLayer (material.userData.layerName);
      }
    }
    else if (cadMeshColorStyle === CadMeshColorStyle.ByEntity)
    {
      // restore original mesh materials (i.e. "by-entity" / own color materials)

      for (const [mesh, material] of this._cadStandardMeshesToTheirOriginalMaterialsMap)
      {
        mesh.material = material;
      }

      for (const [mesh, material] of this._cadWireframesMeshesToTheirOriginalMaterialsMap)
      {
        mesh.material = material;
      }
    }
    else
    {
      console.error(`Unknown mesh coloring style '${cadMeshColorStyle}'.`);
    }
  }

  /**
   * Changes visibility of layers in CAD model.
   *
   * @param visibilityConfigOrBoolean  dictionary specifying visibility for layers for which we want to change visibility, or boolean (if FALSE, all layers will became hidden, if TRUE, all layers will became visible)
   */
  changeLayersVisibility (visibilityConfigOrBoolean: CadLayerVisibilityConfig | boolean)
  {
    if (visibilityConfigOrBoolean == null)
    {
      console.warn("Cannot change layer visibility - invalid param given (falsy value, not boolean or object).");
      return;
    }

    if (visibilityConfigOrBoolean.constructor === Boolean)
    {
      const visibleStatusForAllLayers = visibilityConfigOrBoolean as boolean;

      Object.keys (this._cadLayers).forEach ((layerName: string) =>
      {
        const cadLayer = this._cadLayers[layerName];

        cadLayer.visible = visibleStatusForAllLayers;
      });
    }
    else
    {
      const visibilityConfig = visibilityConfigOrBoolean as CadLayerVisibilityConfig;

      Object.keys (visibilityConfig).forEach ((layerName: string) =>
      {
        if (this._cadLayers[layerName])
        {
          const visibilityStatus = visibilityConfig[layerName];

          this._cadLayers[layerName].visible = visibilityStatus;
        }
        else
        {
          console.error(`Cannot change visibility of layer '${layerName}' - it doesn't exist in CAD model.`);
        }
      });
    }

    this._forceRenderAfterVisualsChange();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDERING MODES
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Changes CAD model rendering mode (style), i.e. whether it's rendered in
   * wireframe, whether it's rendered normally or flat shaded etc.
   */
  setCadRenderingMode (cadRenderingMode: CadRenderingModes)
  {
    switch (cadRenderingMode)
    {
      case CadRenderingModes.WIREFRAME:
      {
        this._showWireframeMaterials();
        this._hideStandardMaterials();
      }
        break;

      case CadRenderingModes.WIREFRAME_HIDDEN_LINES:
      {
        this._showWireframeMaterials();
        this._hideStandardMaterials ({
          hideOnlyVisually: true,
        });
      }
        break;

      case CadRenderingModes.FLAT_SHADED:
      {
        this._hideWireframeMaterials();
        this._showStandardMaterials ({
          flatShadingRendering: true,
        });
      }
        break;

      case CadRenderingModes.SHADED:
      {
        this._hideWireframeMaterials();
        this._showStandardMaterials();
      }
        break;

      case CadRenderingModes.SHADED_AND_WIREFRAME:
      {
        this._showWireframeMaterials();
        this._showStandardMaterials();
      }
        break;

      case CadRenderingModes.FLAT_SHADED_AND_WIREFRAME:
      {
        this._showWireframeMaterials();
        this._showStandardMaterials ({
          flatShadingRendering: true,
        });
      }
        break;

      default:
      {
        console.error (`Unrecognized CAD rendering mode '${cadRenderingMode}'.`);
        return;
      }
        break;
    }

    this._currentRenderingMode = cadRenderingMode;
  }

  /**
   * Sets .visible property of all CAD standard materials.
   *
   * Don't use this directly (i.e. don't call it on your own, it should only
   * be called from ._showStandardMaterials() and _hideStandardMaterials()).
   *
   * If a layer is visible, visibility of material depends on
   * the passed .visible property.
   * If a layer is hidden, material is always hidden.
   *
   * @see   CadRendering#_showStandardMaterials
   * @see   CadRendering#_hideStandardMaterials
   * @param visible  boolean value for .visible
   */
  private __setStandardMaterialsVisibility (visible: boolean)
  {
    // first hide all
    this._getStandardMaterials(false).forEach ((standardMaterial: CadStandardMaterial) =>
    {
      standardMaterial.visible = false;
    });

    // then for materials whose layers are visible, set visibility depending on
    // passed option
    this._getStandardMaterials(true).forEach ((standardMaterial: CadStandardMaterial) =>
    {
      standardMaterial.visible = visible;
    });
  }

  /**
   * Sets .visible property of all CAD wireframe materials.
   *
   * Don't use this directly (i.e. don't call it on your own, it should only
   * be called from ._showWireframeMaterials() and _hideWireframeMaterials()).
   *
   * Practically same as .__setStandardMaterialsVisibility().
   *
   * @see   CadRendering#__setStandardMaterialsVisibility
   * @see   CadRendering#_showWireframeMaterials
   * @see   CadRendering#_hideWireframeMaterials
   * @param visible  boolean value for .visible
   */
  private __setWireframeMaterialsVisibility (visible: boolean)
  {
    this._getWireframeMaterials(false).forEach ((wireframeMaterial: CadWireframeMaterial) =>
    {
      wireframeMaterial.visible = false;
    });

    this._getWireframeMaterials(true).forEach ((wireframeMaterial: CadWireframeMaterial) =>
    {
      wireframeMaterial.visible = visible;
    });
  }

  /**
   * Shows all CAD standard materials.
   *
   * @param flatShadingRendering    if TRUE, materials will be rendered as flat-shaded
   */
  private _showStandardMaterials ({flatShadingRendering} : {flatShadingRendering?: boolean} = {})
  {
    this.__setStandardMaterialsVisibility (true);

    // if standard materials are visible, they should always
    // have color write on
    this.__setColorWriteForStandardMaterials (true);

    this._getStandardMaterials(true).forEach ((standardMaterial: CadStandardMaterial) =>
    {
      setCadStandardMaterialFlatShading (standardMaterial, flatShadingRendering);
    });
  }

  /**
   * Shows all CAD wireframe materials.
   */
  private _showWireframeMaterials()
  {
    this.__setWireframeMaterialsVisibility (true);
  }

  /**
   * Hides all CAD standard materials.
   *
   * @param hideOnlyVisually    if TRUE, materials will be rendered normally but won't affect visual output (i.e. they WILL affect scene depth etc.)
   */
  private _hideStandardMaterials (
    {
      hideOnlyVisually
    }:
      {
        hideOnlyVisually?: boolean
      } = {})
  {
    if (hideOnlyVisually)
    {
      // Keeping a standard material visible, but with color write off will cause
      // it to affect depth of the scene, but it won't be actually rendered.
      // This will actually hide wireframe lines that should be hidden, i.e.
      // this will actually achieve a "hidden line"
      // effect (WIREFRAME_HIDDEN_LINES rendering mode).
      this.__setStandardMaterialsVisibility (true);
      this.__setColorWriteForStandardMaterials (false);
    }
    else
    {
      this.__setStandardMaterialsVisibility (false);
      this.__setColorWriteForStandardMaterials (true); // not necessary, but cleaner
    }
  }

  /**
   * Hides all CAD wireframe materials.
   */
  private _hideWireframeMaterials()
  {
    this.__setWireframeMaterialsVisibility (false);
  }

  /**
   * Sets .colorWrite property value for all CAD standard materials.
   *
   * Turning this property on/off allows us to carry out WIREFRAME_HIDDEN_LINES
   * rendering mode. See ._hideStandardMaterials().
   *
   * Don't use this directly (i.e. don't call it on your own, it should only
   * be called from ._showStandardMaterials() and _hideStandardMaterials()).
   *
   * @see   CadRendering#_showStandardMaterials
   * @see   CadRendering#_hideStandardMaterials
   * @param colorWrite  boolean value for .colorWrite
   */
  private __setColorWriteForStandardMaterials (colorWrite: boolean)
  {
    this._getStandardMaterials(false).forEach ((cadStandardMaterial: CadStandardMaterial) =>
    {
      cadStandardMaterial.colorWrite = colorWrite;
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // LIGHTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Initializes point light for CAD scene.
   */
  private _initLights ()
  {
    this._pointLightAtCameraCenter = new PointLight(0xffffff, 0.5);

    this.updateLights();
  }

  // FIXME: When we change camera, the light won't be changed. Fix that.
  // FIXME: Pass store into ctor of the whole class.
  /**
   * Updates lights of the CAD scene.
   *
   * The point light is attached to the camera so it always illuminates in
   * the direction in which we're looking at, which corresponds to the way how
   * most CAD visualization software works (the point light is at the camera
   * center). This method attaches the point light to the currently active
   * camera as child, which will achieve desired effect (by doing this,
   * the light is automatically detached from the currently inactive camera).
   */
  updateLights()
  {
    const curCam = currentCameraNavigationCameraActiveTypeSelector (window.store.getState());

    console.log("CUR CAM: ", curCam);

    if (currentCameraNavigationCameraActiveTypeSelector (window.store.getState()) === "perspective")
    {
      this._masterCamera.getPerspectiveCameraThree().add (this._pointLightAtCameraCenter);
    }
    else
    {
      this._masterCamera.getOrthoCameraThree().add (this._pointLightAtCameraCenter);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Call this method each time you change rendering mode or change visibilities
   * of layer/layers.
   */
  private _forceRenderAfterVisualsChange()
  {
    // we'll use method for setting rendering mode - it will take care of
    // displaying objects in correct rendering mode AND also will only display
    // objects from layers that are visible
    this.setCadRenderingMode (this._currentRenderingMode);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CadRendering};
