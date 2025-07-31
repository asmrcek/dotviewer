import {
  Box3, Color,
  DirectionalLight,
  GridHelper,
  Group,
  HemisphereLight,
  Intersection,
  Mesh,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  Scene,
  Sphere,
  Vector2,
  Vector3,
  WebGLRenderer
} from "three";
import {OrbitControls} from "../lib/OrbitControls";
import Stats from "../lib/stats.min.js";

import * as THREE from "three";
import {
  CadMeshInfo,
  LayerCadStandardMaterialsMap,
  PickedCadMesh, PickedSiblingCadWireframeMesh
} from "../types";
import {Uuid} from "../../../../../../app/src/types/types";
import {CadModel, findOriginalOrMergedMesh} from "../cad_model/CadModel";
import {CadConverter} from "../converter/CadConverter";
import {forceMaterialUpdate} from "../materials/cadMaterialUtils";
import {initCadModelRuntimeDataAfterDeserialization} from "../cad_model/CadModel";
import {isCadStandardMesh} from "../meshes/CadStandardMesh";
import {edgeOfFlightLineColoringWeightSelector} from "../../../../../../app/src/store/selectors/index";

////////////////////////////////////////////////////////////////////////////////




// [...new Set(Object.values(window.FBXTree.Objects.Geometry).map(obj => obj.ACADByObjectColor.value))].map (intColor => new THREE.Color(intColor).getStyle())

function printAppearingColors()
{
  const uniqColors = [...new Set(Object
    .values(window.FBXTree.Objects.Geometry)
    .map(obj => obj.ACADByObjectColor.value))];

    const colorStyles = uniqColors.map (intColor => new THREE.Color(intColor).getStyle());


    console.log(uniqColors);
  colorStyles.forEach (color => console.log(`%c ${color}`, `color: ${color}`));
}

function printHexColor(hexColor)
{
  const color = new THREE.Color (hexColor);
  console.log(`%c ${hexColor} ~ ${color.getStyle()}`, `color: ${color.getStyle()}`)

  return color;
}

if (typeof window !== "undefined")
{
  window.THREE = THREE;

  window.colorDiff = function colorDiff (hexColor1, hexColor2)
  {
    const color1 = new THREE.Color (hexColor1);
    const color2 = new THREE.Color (hexColor2);


    const hslColor1 = color1.getHSL(new THREE.Color());
    const hslColor2 = color2.getHSL(new THREE.Color());
    const hslDiff = {
      hDiff: hslColor1.h-hslColor2.h,
      sDiff: hslColor1.s-hslColor2.l,
      lDiff: hslColor1.l-hslColor2.l,
    };

    const rgbDiff =
      {
        rDiff: color1.r - color2.r,
        gDiff: color1.g - color2.g,
        bDiff: color1.b - color2.b,
      };

    return {
      hslDiff,
      rgbDiff,
    };

    /*
    EQ layer:

    printHexColor(16256325)
    printHexColor( -520891)

    for detecting equality, see this similarity - we have to work on R, G, B parts (shown for R part, see three.js Color#setHex)
    16256325 >> 16 = 248, 16256325 >> 16 && 255 = 248
    -520891 >>  16 = -8,   -520891 >> 16 && 255 = 248


    16256325 appears in DXF, line 1860! but dxf parses reads it as 16711743?
    seems like dxf parser is wrong and color is after 420 number id and not after 62!

    SOLVED:
    DXF parser parses, correctly, layer color in 62.
    But FBX loader uses override layer color in 420.

     */

  }

  window.printAppearingColors = printAppearingColors;
  window.printHexColor = printHexColor;
}



////////////////////////////////////////////////////////////////////////////////



/**
 * Provides a way to preview a converted CAD model in 3D using three.js.
 * Note that this DOES NOT use Dotviewer.
 */
class Cad3dPreview
{
  ///////////////////////////////////////
  // SCENE
  ///////////////////////////////////////

  /**
   * Scene for rendering CAD model. Contains cad models, but also other
   * things like lights etc.
   */
  sceneCad: Scene = new Scene();

  /**
   * Scene graph node containing models from CAD file.
   */
  cadModel: CadModel;

  ///////////////////////////////////////
  // RENDERER, CAMERA
  ///////////////////////////////////////

  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  controls: OrbitControls;

  ///////////////////////////////////////
  // RAYCASTING
  ///////////////////////////////////////

  _prevPickedCadStandardMesh: any;
  _prevPickedSiblingCadWireframeMesh: any;

  raycaster = new Raycaster();

  mouse = new Vector2();

  ///////////////////////////////////////
  // MISC
  ///////////////////////////////////////

  stats: Stats;

  // TODO remove lights from here, they are now in CadRendering
  ///////////////////////////////////////
  // LIGHTS
  ///////////////////////////////////////

  _directionalLight: DirectionalLight;
  _hemisphereLight: HemisphereLight;
  _pointLightAtCameraCenter: PointLight;

  // TODO temporary
  cadConverter?: CadConverter;

  readonly _layerMaterials: LayerCadStandardMaterialsMap;


////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      // fbx scene
      cadModels,
      parentElementForCad3dView = document.body,

      // TODO temporary
      cadConverter,
    }
  )
  {
    initCadModelRuntimeDataAfterDeserialization (cadModels);

    this.cadModel = cadModels;

    this.cadConverter = cadConverter;

    this._layerMaterials = cadModels.userData.runtimeData.layerCadStandardMaterials;

    ///////////////////////////////////

    this.sceneCad.add (cadModels);

    // hide dotviewer loading screen
    if (document.querySelector("#splash-screen"))
    {
      document.querySelector("#splash-screen").style.display = "none";
    }

    const rendererContainer = document.createElement ('div');
    parentElementForCad3dView.appendChild (rendererContainer);

    this.camera = this._initCamera ();

    this.controls = this._initNavigationControls (this.camera, rendererContainer);
    this._initLights ();
    this._initHelpers ();
    this._initMisc (rendererContainer);

    this.renderer = this._initRenderer (rendererContainer);

    this._initEventListeners ();

    //cadConverter._cadModels.userData.runtimeData.cadStandardLayerMaterials["A-GLAZ-CURT"].needsUpdate = true

    this.mainLoopCadPreview();
  }

  // [we'll probably don't need to do this, our fit method will detect bboxes automatically]
  // TODO use extent info in DXF to find out center position where to fit
  fitView (nodeToFit = this.cadModel.children[0].children[0])
  {
    nodeToFit.geometry.computeBoundingSphere ();
    nodeToFit.updateMatrixWorld (false);

    const boundingSphere = nodeToFit.geometry.boundingSphere;

    const boundingSphereWorld = boundingSphere.clone ().applyMatrix4 (nodeToFit.matrixWorld);
    const sphereWorldRadius = boundingSphereWorld.radius;

    const newTargetPosition = boundingSphereWorld.center;

    this.controls.target.copy (newTargetPosition);
    this.camera.position.copy (newTargetPosition).add (new Vector3(100,100,100));
    this.camera.lookAt (this.controls.target);

    // TODO doesn't work very well, maybe EXT info for box in DXF is fucked/imprecise?
    // TODO maybe it would be safer to compute box from all CAD model geometries manually
    // const cadModelBoundingBox: Box3 = this.cadModels.userData.cadModelBoundingBox;
    //
    // const boundingSphereWorld = cadModelBoundingBox.getBoundingSphere(new Sphere());
    // const sphereWorldRadius = boundingSphereWorld.radius;
    //
    // const newTargetPosition = boundingSphereWorld.center;
    //
    // this.controls.target.copy (newTargetPosition);
    // // TODO temp, target and camera pos must not be same
    // this.camera.position.copy (newTargetPosition).add (new Vector3(10,10,10));
    // this.camera.lookAt (this.controls.target);
  }

  // [OK, transferred to CadRendering)
  _initLights()
  {
    const hemisphereLight = new HemisphereLight( 0xffffff, 0x444444 );
    hemisphereLight.position.set ( 0, 1, 0 );
    // TODO no rotation for hemi light like we do with directional (see below)?
    // IMPORTANT: Turn off hemi or the colors will appear wrongly (too whitish) sometimes from top
    hemisphereLight.visible = false;
    this.sceneCad.add (hemisphereLight);

    this._hemisphereLight = hemisphereLight;

    // TODO Sometimes, e.g. in "sample_tonda_regions_and_surfaces", when
    // hemisphere light isn't active, ceilings appear as if black. However,
    // they have correct color and such, the problem is that directional light
    // somehow cannot light them. Turning on hemi light reveals this.



    const directionalLight = new DirectionalLight( 0xffffff );
    //directionalLight.position.set ( 0, 1, 0 );
    directionalLight.position.set (1,0,0); // FBX is rotated so we rotate sun as well
    directionalLight.intensity = 0.1;
    this.sceneCad.add (directionalLight);

    this._directionalLight = directionalLight;


    // TODO currently, we turn both hemisphere and directional light off and
    // use only the point light at camera center. That's more in line in how
    // CAD programs display CAD models in their "Shading" mode.
    directionalLight.visible = false;
    // (hemilight already turned off)

    const pointLightAtCameraCenter = new PointLight(0xffffff, 1);
    this.sceneCad.add (pointLightAtCameraCenter);
    this._pointLightAtCameraCenter = pointLightAtCameraCenter;

    // TODO temporary solution for synchronizing light with camera position
    // (we could have put it as a children of camera, but what if we have 2 cameras, i.e.
    // ortho and perspective? light cannot be children of both. Oh well, we can
    // add/remove it to the currently active camera, yes... that may be better
    // solution. Or add regularly using .add() e.g. into perspective camera,
    // and then manually into .children to orthocamera, that would work.)
    const temporarySolutionLightUpdateWithCameraInterval = setInterval (() =>
    {
      this._pointLightAtCameraCenter.position.copy (this.camera.position);
    }, 20);
  }

  // TODO transfer to CadRendering
  _initHelpers()
  {
    const gridHelper = new GridHelper( 28, 28, 0x303030, 0x303030 );
    this.sceneCad.add (gridHelper);
  }

  // TODO transfer to CadRendering
  _initMisc (rendererContainer)
  {
    this.stats = new Stats();

    rendererContainer.appendChild (this.stats.dom);
  }

  _initCamera()
  {
    // TODO use rendererContainer instead of window?
    const camera = new PerspectiveCamera( 45, window.innerWidth / window.innerHeight, 1, 200000 );

    // TODO model-specific
    camera.position.fromArray([145.25612899274154,156.98034717634863,161.19952177498703]);
    camera.quaternion.fromArray([-0.23162228465074575,0.5844368544014535,0.1788624262851859,0.756830835083957]);

    return camera;
  }

  _initNavigationControls (camera, rendererContainer)
  {
    const controls = new OrbitControls (camera, rendererContainer);

    // TODO model-specific
    controls.target.set( 0, 12, 0 );
    controls.update();

    // controls.target.fromArray([-61.684432380285074, 11.999999999999991, 115.40752429738782]);

    return controls;
  }

  _initRenderer (rendererContainer)
  {
    const renderer = new WebGLRenderer();
    renderer.setPixelRatio( window.devicePixelRatio );
    renderer.setSize( window.innerWidth, window.innerHeight );
    rendererContainer.appendChild( renderer.domElement );

    return renderer;
  }

  _initEventListeners ()
  {
    /////////////////////////////////////
    // LISTENERS DEFINITIONS
    /////////////////////////////////////

    const onWindowResize = () =>
    {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();

      this.renderer.setSize (window.innerWidth, window.innerHeight);
    };

    const onDocumentMouseMove = (event) =>
    {
      event.preventDefault();

      this.mouse.x = ( event.clientX / window.innerWidth ) * 2 - 1;
      this.mouse.y = - ( event.clientY / window.innerHeight ) * 2 + 1;

      // (continuously raycast cad?)
      //raycastCad();
    };

    //let lastOrigMeshFromRaycast = null;

    const onDocumentMouseClick = (event) =>
    {
      const raycastResults = this.raycastCad ();

      console.log ("INTERSECTED: ", raycastResults.curPickedCadMesh, " | hit info: ", raycastResults.prevPickedCadMesh, " ... full info: ", raycastResults);

      const meshesMerged = this.cadModel.userData.meshesMerged;

      // some CAD mesh was picked now
      if (raycastResults.curPickedCadMesh)
      {
        // picked different CAD mesh than the last time
        if (raycastResults.curPickedCadMesh.pickedMeshUuid !== (raycastResults.prevPickedCadMesh && raycastResults.prevPickedCadMesh.pickedMeshUuid))
        {
          ////////////////////////////////////////
          // highlight the current CAD mesh
          ////////////////////////////////////////

          //const curPickedMeshOriginalGeometry = this.findOriginalMeshUuid (raycastResults.curPickedCadMeshRaycastInfo);

          //console.log("curPickedMeshOriginalGeometry: ", curPickedMeshOriginalGeometry);

          if (meshesMerged)
          {
            // FIXME

            console.log("some CAD mesh was picked now, picked different CAD mesh than the last time, highlight the current CAD mesh, original mesh wrapper: ", raycastResults.curPickedCadMesh.pickedMesh);
            console.error("not implemented yet");

            // TODO currently uncommented
            //
            //
            // //throw new Error("not implemented yet");
            //
            // // we'll use a temporary mesh for highlighting, the temporary
            // // mesh will actually be the original mesh of the CAD object before
            // // it was merged into big mesh
            //
            // const curPickedMeshOriginalUnmergedMesh = raycastResults.curPickedCadMesh.pickedMesh;
            //
            // // the __originalParent of unmerged mesh is, I think, cad scene
            // //curPickedMeshOriginalUnmergedMesh.__originalParent.add (curPickedMeshOriginalUnmergedMesh);
            //
            // this.cadModels.add (curPickedMeshOriginalUnmergedMesh);
            // curPickedMeshOriginalUnmergedMesh.updateMatrixWorld(true);
            //
            // console.log("curPickedMeshOriginalUnmergedMesh.material.color: ", curPickedMeshOriginalUnmergedMesh.material.color);
            // console.log("curPickedMeshOriginalUnmergedMesh.material: ", curPickedMeshOriginalUnmergedMesh.material);
            //
            // // TODO I'm not sure whether material of original unmerged mesh is layer material or not,
            // // so clone to be sure (it probably is layer mat)
            // // FIXME we're cloning each time, which isn't very efficient... well,
            // // as I'm thinking about it, we can assign a new material entirely, we don't need that
            // // unmerged mesh maintains layer material since it's not ever rendered (the unmerged)
            // // mesh in layer material anymore
            // curPickedMeshOriginalUnmergedMesh.material = curPickedMeshOriginalUnmergedMesh.material.clone();
            // // FIXME we don't need to do this, do we? the property is alredy there
            // //curPickedMeshOriginalUnmergedMesh.material.userData.originalColor = curPickedMeshOriginalUnmergedMesh.material.color.clone();
            // curPickedMeshOriginalUnmergedMesh.material.color.setRGB (1,1,0);
          }
          else
          {
            const curPickedMeshOriginalUnmergedMesh = raycastResults.curPickedCadMesh.pickedMesh.getCadMesh();

            // TODO we should initialize a temporary "highlight-layer" material and assign it, but for now, do it like this
            curPickedMeshOriginalUnmergedMesh.material = curPickedMeshOriginalUnmergedMesh.material.clone();
            //curPickedMeshOriginalUnmergedMesh.material.userData.originalColor = curPickedMeshOriginalUnmergedMesh.material.color.clone();
            curPickedMeshOriginalUnmergedMesh.material.color.setRGB (1,1,0);
          }

          ////////////////////////////////////////
          // un-highlight the previously picked (and highlighted) CAD mesh
          ////////////////////////////////////////


          if (meshesMerged)
          {
            // FIXME

            if (raycastResults.prevPickedCadMesh)
            {
              console.log("some CAD mesh was picked now, picked different CAD mesh than the last time, un-highlight the previously picked (and highlighted) CAD mesh, prevPickedCadMesh wrapper: ", raycastResults.prevPickedCadMesh.pickedMesh);
              console.error('finish impl');
            }


            //throw new Error("not implemented yet");

            // TODO currently off
            // if (raycastResults.prevPickedCadMesh)
            // {
            //   // restore original material color
            //   console.log("raycastResults.prevPickedCadMesh.material: ", raycastResults.prevPickedCadMesh.pickedMesh.material);
            //   console.log("raycastResults.prevPickedCadMesh.material.color: ", raycastResults.prevPickedCadMesh.pickedMesh.material.color);
            //   console.log("raycastResults.prevPickedCadMesh.material.userData.colorOriginal: ", raycastResults.prevPickedCadMesh.pickedMesh.material.userData.colorOriginal);
            //
            //   raycastResults.prevPickedCadMesh.pickedMesh.material.color.copy (new Color(raycastResults.prevPickedCadMesh.pickedMesh.material.userData.colorOriginal));
            //
            //   // we just remove the temporary mesh
            //   raycastResults.prevPickedCadMesh.pickedMesh.parent.remove (raycastResults.prevPickedCadMesh.pickedMesh);
            // }
          }
          else
          {
            if (raycastResults.prevPickedCadMesh)
            {
              const prevPickedMesh = raycastResults.prevPickedCadMesh.pickedMesh.getCadMesh();

              // restore original material color by assigning the original
              // layer material

              //prevPickedMesh.material = this.cadConverter._layerMaterials[prevPickedMesh.material.userData.layerName];
              prevPickedMesh.material = this._layerMaterials[prevPickedMesh.material.userData.layerName];
            }
          }


        }
        // picked the same CAD mesh as the last time
        else
        {
          console.log("%c Picked the same CAD mesh as the last time.", "color: gray");
          // nothing
        }
      }
      // no CAD mesh was picked now
      else
      {
        // some CAD mesh was picked the last time, though
        if (raycastResults.prevPickedCadMesh)
        {
          if (meshesMerged)
          {
            // FIXME

            console.log("no CAD mesh was picked now, some CAD mesh was picked the last time, though, un-highlight the previously picked, prevPickedCadMesh wrapper: ", raycastResults.prevPickedCadMesh.pickedMesh);
            console.error('finish impl');

            //throw new Error("not implemented yet");

            // TODO currently off
            // // un-highlight the previously picked (and highlighted) CAD mesh
            //
            // // restore original material color
            // raycastResults.prevPickedCadMesh.pickedMesh.material.color.copy (new Color(raycastResults.prevPickedCadMesh.pickedMesh.material.userData.colorOriginal));
            //
            // // we just remove the temporary mesh
            // raycastResults.prevPickedCadMesh.pickedMesh.parent.remove (raycastResults.prevPickedCadMesh.pickedMesh);
          }
          else
          {
            const prevPickedMesh = raycastResults.prevPickedCadMesh.pickedMesh.getCadMesh();

            // un-highlight the previously picked (and highlighted) CAD mesh

            // restore original material color

            //prevPickedMesh.material = this.cadConverter._layerMaterials[prevPickedMesh.material.userData.layerName];
            prevPickedMesh.material = this._layerMaterials[prevPickedMesh.material.userData.layerName];
          }
        }
        // no CAD mesh was picked the last time
        else
        {
          console.log("%c no CAD mesh was picked now, no CAD mesh was picked the last time", "color: gray");
          // nothing
        }
      }
    };

    /////////////////////////////////////
    // REGISTER LISTENERS
    /////////////////////////////////////

    window.addEventListener( 'resize', onWindowResize);
    document.addEventListener( 'mousemove', onDocumentMouseMove );
    document.addEventListener( 'click', onDocumentMouseClick );
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // 3D VIEW
  //////////////////////////////////////////////////////////////////////////////

  mainLoopCadPreview = () =>
  {
    requestAnimationFrame (this.mainLoopCadPreview);

    this.renderer.render( this.sceneCad, this.camera );

    this.stats.update();
  };

  //////////////////////////////////////////////////////////////////////////////
  // CAD RAYCASTING
  //////////////////////////////////////////////////////////////////////////////

  raycastCad ()
  {
    ////////////////////////////////
    // RAYCAST CAD OBJECTS
    ////////////////////////////////

    this.raycaster.setFromCamera (this.mouse, this.camera);

    // We want to restrict picking only to CAD standard meshes. Even though,
    // it's still important to filter the intersected objects so they contain
    // only CAD standard meshes. Why? Don't forget that if meshes aren't merged,
    // a CAD standard mesh may contain other CAD standard meshes as children,
    // and what's more, each CAD standard mesh contains its wireframe
    // (i.e. corresponding CAD wireframe mesh) among its children. And although
    // currently only CAD meshes may be among children of a CAD standard mesh,
    // maybe in the future we decide to add some other objects (e.g. a sprite
    // attached to the CAD mesh so it's displayed at the mesh position), so
    // the filtering is important not just for the case of wireframes, but
    // generally.
    const intersectedCadObjects = this.raycaster
                                      .intersectObjects (this.cadModel.userData.runtimeData.allCadStandardMeshes, true)
                                      .filter (intersection => isCadStandardMesh (intersection.object));

    ////////////////////////////////
    // CREATE RAYCASTING RESULT INFO
    ////////////////////////////////

    // TODO remove "cur" from names?
    let curPickedCadMesh: PickedCadMesh = null;
    let curPickedSiblingCadWireframeMesh: PickedSiblingCadWireframeMesh = null;

    if (intersectedCadObjects.length > 0)
    {
      const curPickedCadStandardMeshRaycastInfo: Intersection = intersectedCadObjects[0];

      //const pickedMergedMesh = curPickedCadStandardMeshRaycastInfo.object;
      //const pickedMergedMeshUuid = pickedMergedMesh.uuid;

      const pickedCadStandardMeshUuid: Uuid = this.findOriginalCadStandardMeshUuid (curPickedCadStandardMeshRaycastInfo);
      // TODO add guard against null pickedCadStandardMeshUuid
      const pickedCadStandardMeshInfo: CadMeshInfo = this.cadModel.userData.cadMeshesInfoMap[pickedCadStandardMeshUuid];
      console.log("pickedCadStandardMeshUuid: ", pickedCadStandardMeshUuid);
      const pickedCadStandardMeshWrapper = findOriginalOrMergedMesh (this.cadModel, pickedCadStandardMeshInfo, curPickedCadStandardMeshRaycastInfo);

      const pickedSiblingCadWireframeMeshUuid = pickedCadStandardMeshInfo.siblingMeshUuid;
      console.log("pickedSiblingCadWireframeMeshUuid: ", pickedSiblingCadWireframeMeshUuid);
      const pickedSiblingCadWireframeMeshInfo = this.cadModel.userData.cadMeshesInfoMap[pickedSiblingCadWireframeMeshUuid];
      console.log("pickedSiblingCadWireframeMeshInfo: ", pickedSiblingCadWireframeMeshInfo);
      const pickedSiblingCadWireframeMeshWrapper = findOriginalOrMergedMesh (this.cadModel, pickedSiblingCadWireframeMeshInfo, null);

      // FIXME can delete the if, the code is identical in both branches!
      if (this.cadModel.userData.meshesMerged)
      {
        curPickedCadMesh  =
          {
            raycastInfo: curPickedCadStandardMeshRaycastInfo,

            //mergedMesh: curPickedCadMeshRaycastInfo.object,
            //pickedFaceIndexInMergedMesh: curPickedCadMeshRaycastInfo.faceIndex,

            pickedMesh: pickedCadStandardMeshWrapper,
            pickedMeshUuid: pickedCadStandardMeshUuid,

            pickedMeshInfo: pickedCadStandardMeshInfo,
          };

        curPickedSiblingCadWireframeMesh =
          {
            pickedMesh: pickedSiblingCadWireframeMeshWrapper,
            pickedMeshUuid: pickedSiblingCadWireframeMeshUuid,

            pickedMeshInfo: pickedSiblingCadWireframeMeshInfo,
          };
      }
      else
      {
        curPickedCadMesh  =
          {
            raycastInfo: curPickedCadStandardMeshRaycastInfo,

            // In case of unmerged meshes, we can use this, but for the sake of generality, we use result of findOriginalMesh() now
            // pickedCadStandardMeshWrapper: curPickedCadMeshRaycastInfo.object,

            pickedMesh: pickedCadStandardMeshWrapper,
            pickedMeshUuid: pickedCadStandardMeshUuid,

            pickedMeshInfo: pickedCadStandardMeshInfo,
          };

        curPickedSiblingCadWireframeMesh =
          {
            pickedMesh: pickedSiblingCadWireframeMeshWrapper,
            pickedMeshUuid: pickedSiblingCadWireframeMeshUuid,

            pickedMeshInfo: pickedSiblingCadWireframeMeshInfo,
          };
      }
    }

    ////////////////////////////////

    const prevPickedCadMesh = this._prevPickedCadStandardMesh;
    const prevPickedSiblingCadWireframeMesh = this._prevPickedSiblingCadWireframeMesh;

    // don't forget to update previous info!
    this._prevPickedCadStandardMesh = curPickedCadMesh;
    this._prevPickedSiblingCadWireframeMesh = curPickedSiblingCadWireframeMesh;

    return {
      prevPickedCadMesh: prevPickedCadMesh,
      prevPickedSiblingCadWireframeMesh: prevPickedSiblingCadWireframeMesh,

      curPickedCadMesh: curPickedCadMesh,
      curPickedSiblingCadWireframeMesh: curPickedSiblingCadWireframeMesh,
    };
  }

  // TODO move to some module
  findOriginalCadStandardMeshUuid (raycastInfo): Uuid
  {
    // TODO we can rather use raycastInfo.object.userData.isMergedMesh, it's cleaner
    if (this.cadModel.userData.meshesMerged)
    {
      // FIXME

      //throw new Error("not implemented yet");

      const hitFaceIndex = raycastInfo.faceIndex;

      console.log ("Finding orig geo for hit face index: ", hitFaceIndex);

      const mergedMesh = raycastInfo.object;

      //const meshesToOriginalGeometry = mergedMesh.__meshesToOriginalGeometry;
      const faceIndicesInMergedMeshToOriginalCadMeshUuid = mergedMesh.userData.faceIndicesInMergedMeshToOriginalCadMeshUuid;

      const cntFaceIndicesRangeIntervalPoints = Object.keys (faceIndicesInMergedMeshToOriginalCadMeshUuid).length;

      // TODO maybe we can just cast to Number, since faceIndex is guaranteed to be number
      const faceIndices = Object.keys (faceIndicesInMergedMeshToOriginalCadMeshUuid).map (faceIndex => parseInt (faceIndex, 10));
      let orig: Uuid;
      for (let i = 0; i < cntFaceIndicesRangeIntervalPoints; i++)
      {
        //const curFaceIndex = parseInt(faceIndices[i], 10);

        const curFaceIndex = faceIndices[i];

        //console.log("cur face index: ", curFaceIndex);

        if (hitFaceIndex === curFaceIndex)
        {
          // found
          orig = faceIndicesInMergedMeshToOriginalCadMeshUuid[curFaceIndex];

          console.log ("FOUND!", orig);

          break;
        }
        // this condition must be BEFORE the hitFaceIndex > curFaceIndex, otherwise it fucks up
        else if (hitFaceIndex < curFaceIndex)
        {
          // it's the previous
          const previousFaceIndex = faceIndices[i - 1];

          orig = faceIndicesInMergedMeshToOriginalCadMeshUuid[previousFaceIndex];

          console.log ("FOUND!", orig, faceIndicesInMergedMeshToOriginalCadMeshUuid);

          break;
        }
        // FIXME we can remove this else branch
        // hitFaceIndex > curFaceIndex
        else
        {
          //console.log(`hitFaceIndex (${hitFaceIndex}) > curFaceIndex (${curFaceIndex})`);

          continue;
        }

      }

      // FIXME just init orig to null initially and return orig, no need for if
      if (!orig)
      {
        // didnt found
        return null; // should not happen
      }

      return orig;
    }
    else
    {
      return (raycastInfo.object && raycastInfo.object.uuid);
    }
  }


}

////////////////////////////////////////////////////////////////////////////////

export {Cad3dPreview};
