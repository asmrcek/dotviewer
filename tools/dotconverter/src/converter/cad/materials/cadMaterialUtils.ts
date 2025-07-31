import {Color, Math as _Math, MeshLambertMaterial} from "three";
import {CadMeshInfo} from "../types";
import {CadMeshes} from "../meshes/types";
import {CadStandardMaterial} from "./CadStandardMaterial";
import {convlog} from "../../../other/logging/converterLogging";
import {CadModel} from "../cad_model/CadModel";
import {CadMaterialEnumTypes, CadMaterials} from "./types";
import {
  CadWireframeMaterial,
  isCadWireframeMaterial
} from "./CadWireframeMaterial";
import {ColorHex, ColorRgb} from "../layers/CadLayer";

////////////////////////////////////////////////////////////////////////////////
// DETERMINATION OF SEMI-TRANSPARENT CAD LAYERS
////////////////////////////////////////////////////////////////////////////////

/**
 * Regular expressions which are applied to DXF layer names to decide whether
 * the layer is semi-transparent or not.
 */
const SEMI_TRANSPARENT_LAYERS_REGEXS =
  [
    // If the layer name contains the text GLAZ, we assume it's a glass or
    // something like that, and assume it to be semi-transparent
    /GLAZ/,

    // (potentially other regexs for other semi-transparent layers)
  ];

/**
 * Retrieves opacity for the layer with given name.
 */
export function getOpacityForCadLayer (layerName: string)
{
  if (isCadLayerSemiTransparent (layerName))
  {
    // partly opaque (semi-transparent)
    return 0.5;
  }
  else
  {
    // fully opaque (non-transparent)
    return 1.0;
  }
}

/**
 * Checks whether the layer with given name is (semi)transparent or not.
 *
 * @see SEMI_TRANSPARENT_LAYERS_REGEXS
 */
export function isCadLayerSemiTransparent (layerName: string)
{
  return SEMI_TRANSPARENT_LAYERS_REGEXS.some (semiTransparentLayerRegex =>
  {
    return semiTransparentLayerRegex.test (layerName);
  });
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Assigns the CAD material to the given mesh.
 *
 * Only used during the conversion.
 *
 * @param mesh          mesh to which we want to assign material
 * @param cadMaterial   the material instance to assign
 */
export function assignCadMaterialToCadMesh (mesh: CadMeshes, cadMaterial: CadMaterials)
{
  // safety check
  if (isCadWireframeMaterial(cadMaterial) && (mesh.material !== cadMaterial))
  {
    convlog.warn ("The CAD wireframe has already some material assigned, and it's different than the one you're assigning now. This probably shouldn't happen.");
  }

  mesh.material = cadMaterial;

  cadMaterial.userData.meshesUsingMaterialUuids.push (mesh.uuid);
}

/**
 * Shortcut function for retrieving layer name of the CAD material.
 */
export function getCadMaterialLayerName (cadMaterial: CadMaterials)
{
  if (cadMaterial && cadMaterial.userData && (typeof cadMaterial.userData.layerName !== "undefined"))
  {
    return cadMaterial.userData.layerName;
  }
  else
  {
    throw new Error("Cannot retrieve CAD material layer name - the passed material doesn't contain expected structure.");
  }
}

////////////////////////////////////////////////////////////////////////////////
// CAD MESH INFO CREATION
////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a CadMeshInfo for each mesh in the passed array, and saves it to the
 * appropriate custom property of CadModel.
 */
export function createCadMeshInfo (
  {
    cadModel,
    cadMeshes,
    mergedMesh,
  }:
    {
      cadModel: CadModel,

      /**
       * Meshes for which we will generate CadMeshInfo.
       */
      cadMeshes: CadMeshes | CadMeshes[],

      /**
       * If meshes in the passed .cadMeshes array were merged during
       * the conversion, this is the instance of the merged mesh into which
       * (all) the meshes were merged.
       */
      mergedMesh?: CadMeshes,
    }
)
{
  //////////////////////////////
  // ENSURING AN ARRAY
  //////////////////////////////

  if (!Array.isArray(cadMeshes))
  {
    cadMeshes = [cadMeshes];
  }

  //////////////////////////////
  // CREATING AND SAVING INFO
  //////////////////////////////

  (cadMeshes as CadMeshes[]).forEach (cadMesh =>
  {
    const cadMeshInfo: CadMeshInfo = {
      uuid: cadMesh.uuid,

      siblingMeshUuid: cadMesh.userData.siblingMeshUuid,

      meshName: cadMesh.name,
      meshGeometryName: cadMesh.geometry.name,

      cadEnumType: cadMesh.userData.cadEnumType,

      cntVertices: cadMesh.geometry.attributes.position.count,

      uuidOfMergedMesh: mergedMesh ? mergedMesh.uuid : undefined,

      meshCadLayer: cadMesh.material.userData.layerName,
    };

    // save the info to the CAD model
    cadModel.userData.cadMeshesInfoMap[cadMesh.uuid] = cadMeshInfo;
  });
}

////////////////////////////////////////////////////////////////////////////////
// SHADERS STUFF
////////////////////////////////////////////////////////////////////////////////

/**
 * Modifies given MeshLambertMaterial so it renders "CAD-like", i.e. similarly
 * as in other CAD software. Moreover, we add support for
 * flat shading (MeshLambertMaterial doesn't support it natively, see https://discourse.threejs.org/t/why-a-flatshading-true-dosent-work/3259/4).
 *
 * IMPORTANT: Don't forget that you must call this on each MeshLambertMaterial,
 * i.e. somewhere after it's instantiated, otherwise it wouldn't work. So, for
 * example, when the CAD models scene is being deserialized, you need to call
 * this method on each MeshLambertMaterial!
 *
 * This method is called only during runtime, i.e. during visualization (it's
 * NOT called during conversion).
 *
 * @param meshLambertMaterial   material that is of MeshLambertMaterial instance (can be our custom type, e.g. CadStandardMaterial, but it has to use MeshLambertMaterial underneath)
 */
export function makeMeshLambertMaterialToRenderCadLike (meshLambertMaterial: MeshLambertMaterial | CadStandardMaterial)
{
  /////////////////////////////////////////////
  // SAFETY CHECKS
  /////////////////////////////////////////////

  if (!(meshLambertMaterial instanceof MeshLambertMaterial))
  {
    console.log("Cannot add flat shading support to MeshLambertMaterial - the passed material isn't MeshLambertMaterial! Material: ", meshLambertMaterial);

    return;
  }

  if (typeof meshLambertMaterial.userData.flatShadingRendering === "undefined")
  {
    console.warn (`Adding flat shading support to material, but it doesn't have .userData.flatShadingRendering property defined. Are you sure the material should support flat shading? If yes, you should add the property.`);
  }

  /////////////////////////////////////////////
  // ENSURE CAD-LIKE RENDERING + FLAT SHADING
  /////////////////////////////////////////////

  meshLambertMaterial.emissive.copy (meshLambertMaterial.color);
  meshLambertMaterial.emissiveIntensity = 0.3;

  // this is just for a dev-safety, since it's really easy to forget calling
  // the method on each MeshLambertMaterial
  meshLambertMaterial.userData.__flatShadingRenderingSupportAdded = true;

  // @ts-ignore: bad typings, onBeforeCompile does exists
  // see https://threejs.org/docs/index.html#api/en/materials/Material.onBeforeCompile
  meshLambertMaterial.onBeforeCompile = function (shader: any)
  {
    let fragmentShader = shader.fragmentShader;

    fragmentShader = _patchMeshLambertMaterialFragmentShaderOutgoingLightEquation (fragmentShader);

    if (meshLambertMaterial.userData.flatShadingRendering)
    {
      fragmentShader = _patchMeshLambertMaterialFragmentShaderToAddFlatShading (fragmentShader);
    }

    shader.fragmentShader = fragmentShader;

    //console.log("onbef cb fired: ", meshLambertMaterial.userData.layerName);
  };

  // // @ts-ignore: bad typings, onBeforeCompile does exists
  // // see https://threejs.org/docs/index.html#api/en/materials/Material.onBeforeCompile
  // meshLambertMaterial.onBeforeCompile = function (shader: any)
  // {
  //   if (meshLambertMaterial.userData.flatShadingRendering)
  //   {
  //     shader.fragmentShader = makeFlatShadedMeshLambertMaterialFragmentShader (shader.fragmentShader);
  //   }
  //
  //   //console.log("onbef cb fired: ", meshLambertMaterial.userData.layerName);
  // };
}

/**
 * Function which will make dynamic modification to three.js MeshLambertMaterial
 * shader so that it will render flat shaded, like MeshBasicMaterial; because
 * normally, flat shading on LambertMaterial doesn't work (isn't supported,
 * as of three.js r97,
 * see https://discourse.threejs.org/t/why-a-flatshading-true-dosent-work/3259/4).
 *
 * It should be used in conjunction material.onBeforeCompile() method,
 * like this:
 *
 * lambertMaterial.onBeforeCompile = (shader, renderer) =>
 * {
 *   shader.fragmentShader = makeFlatShadedMeshLambertMaterialFragmentShader (shader.fragmentShader);
 * }
 *
 * Note: It's necessary to force three.js to actually re-compile material,
 * otherwise .onBeforeCompile() won't be even triggered. You can do that by
 * calling our custom .forceMaterialUpdate() method. Full working example:
 *
 * let flatShadingActive = false;
 *
 * const lambertMaterial = new MeshLambertMaterial();
 *
 * lambertMaterial.onBeforeCompile = (shader, renderer) =>
 * {
 *   if (flatShadingActive)
 *   {
 *     shader.fragmentShader = makeFlatShadedMeshLambertMaterialFragmentShader (shader.fragmentShader);
 *   }
 * }
 *
 *
 * function setFlatShading (useFlatShading)
 * {
 *   flatShadingActive = useFlatShading;
 *
 *   forceMaterialUpdate (lambertMaterial);
 * }
 *
 * Any time you want to change Lambert material to flat shading mode, you will
 * call .setFlatShading() with an appropriate true/false value and the material
 * will be appropriately re-compiled.
 *
 * IMPORTANT:
 * I don't know why, but sometimes, even when material is recompiled with
 * modified fragment shader, it's actually not used and old, un-modified version
 * is used. This was observed when I was trying to set all instances of
 * MeshLambertMaterial to render normally except one instance, which I wanted
 * to render as flat-shaded; the instance that should render as flat-shaded
 * never used recompiled/modified shader (dunno why!). Maybe three.js tries
 * to optimize and use same program for all instances of MeshLambertMaterial? Really, I don't
 * know, So watch out...
 *
 * @see forceMaterialUpdate
 * @param   fragmentShader  the original fragment shader of MeshLambertMaterial
 * @returns                 fragment shader for MeshLambertMaterial that renders flat shaded
 */
// export function makeFlatShadedMeshLambertMaterialFragmentShader (fragmentShader: string): string
// {
//   // FIXME
//   return _patchMeshLambertMaterialFragmentShaderOutgoingLightEquation (fragmentShader);
//
//   //
//   // // [DEV]
//   // //const fragmentShader = `/* recompilation at: ${Date.now()} */\n` + fragmentShader;
//   //
//   // // We want to target the following line:
//   // // gl_FragColor = vec4( outgoingLight, diffuseColor.a )
//   // // ... in a file "https://github.com/mrdoob/three.js/blob/master/src/renderers/shaders/ShaderLib/meshlambert_frag.glsl"
//   // const fragColorRegex = /gl_FragColor.*=.*outgoingLight.*/;
//   //
//   // // safety checks
//   // const regexMatch = fragmentShader.match (fragColorRegex);
//   // if (regexMatch && (regexMatch.length > 1))
//   // {
//   //   console.error("Cannot force MeshLambertMaterial to render as flat shaded - multiple lines with gl_FragColor matched for regex. You should revise/modify regex application code (three.js shader was probably newly updated and the regexp is not longer correct).");
//   //
//   //   return fragmentShader;
//   // }
//   // else if (!regexMatch)
//   // {
//   //   console.error("Cannot force MeshLambertMaterial to render as flat shaded - no line with gl_FragColor matched for regex. You should revise/modify regex application code (three.js shader was probably newly updated and the regexp is not longer correct).");
//   //
//   //   return fragmentShader;
//   // }
//   //
//   // // replace the line with another one - this will make Lambert fragment shader
//   // // to render flat shaded
//   // //return fragmentShader.replace(fragColorRegex, "gl_FragColor = vec4( diffuseColor );");
//   //
//   // return fragmentShader.replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance", "vec3 outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)*0.7 + totalEmissiveRadiance");
//   //
//   // //vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
// }

//function obtainMeshLambertMaterialFragmentShadedForCadLikeRendering

/**
 * Patches code of three.js' Lambert material's fragment shader so that its
 * equation for outgoing light takes SHADEDIF variable from DXF standard into
 * the account. For our purposes, SHADEDIF is considered a constant of value 0.7.
 *
 * Modification of equation ensures that objects are rendered "CAD-like", i.e.
 * similarly like in other CAS software like Revit. However, it's also important
 * that material whose shader we're patching has emissive color set (set to the
 * color of the material) and its .emissiveIntensity is set to 0.3. This step
 * is done elsewhere (likely at the call-site of this function).
 *
 * @see  repository of three.js, specifically three.js/src/renderers/shaders/ShaderLib/meshlambert_frag.glsl.js
 *
 * @param   fragmentShader code of fragment shader of Lambert material, essentially "meshlambert_frag.glsl.js" (see above) with <> chunks (like <color_fragment>) already inserted, in other words, final shader code
 * @returns
 */
function _patchMeshLambertMaterialFragmentShaderOutgoingLightEquation (fragmentShader: string): string
{
  return _patchThreeJsMaterial (
    fragmentShader,
    "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;",
    "vec3 outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)*0.7 + totalEmissiveRadiance;",
  );
}

/**
 * Patches code of three.js' Lambert material's fragment shader so that when
 * our custom define variable CUSTOM_FLAT_SHADING is turned on, the material
 * will render as flat shaded.
 *
 * @see  repository of three.js, specifically three.js/src/renderers/shaders/ShaderLib/meshlambert_frag.glsl.js
 *
 * @param   fragmentShader code of fragment shader of Lambert material, essentially "meshlambert_frag.glsl.js" (see above) with <> chunks (like <color_fragment>) already inserted, in other words, final shader code
 * @returns
 */
function _patchMeshLambertMaterialFragmentShaderToAddFlatShading (fragmentShader: string): string
{
  return _patchThreeJsMaterial (fragmentShader,
    // we want to target the following line "gl_FragColor = vec4( outgoingLight, diffuseColor.a );"
    /gl_FragColor.*=.*outgoingLight.*/,

    // if our define is active, color the vertex just by its
    // diffuse color (that will achieve flat shading), otherwise leave it like
    // it is normally
    `
    #ifdef CUSTOM_FLAT_SHADING
      gl_FragColor = vec4( diffuseColor );
    #else
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );
    #endif
    `,
  );
}

/**
 * "Patches" (modifies) string or regular expression found in shader code by a
 * given string.
 *
 * Note:
 * It's assumed that the given string/regex appears exactly ONCE in the shader
 * code.
 *
 * @param shader                  shader code as string
 * @param regexOrStringToReplace  regular expression or string which will be replaced in the shader code
 * @param replacement             replacement for regexOrStringToReplace in shader code
 * @returns                       shader code where SINGLE (and ONLY) occurrence of regexOrStringToReplace is replaced with replacement
 */
function _patchThreeJsMaterial (shader: string, regexOrStringToReplace: RegExp | string, replacement: string)
{
  // [DEV]
  //const fragmentShader = `/* recompilation at: ${Date.now()} */\n` + fragmentShader;

  if (regexOrStringToReplace instanceof RegExp)
  {
    // safety checks
    const regexMatch = shader.match (regexOrStringToReplace);
    if (regexMatch && (regexMatch.length > 1))
    {
      console.error(`Cannot patch three.js material - multiple lines matched for regex '${regexOrStringToReplace}'. You should revise/modify regex application code (three.js shader was probably newly updated and the regexp is no longer correct).`);

      return shader;
    }
    else if (!regexMatch)
    {
      console.error(`Cannot patch three.js material - no line matched for regex '${regexOrStringToReplace}'. You should revise/modify regex application code (three.js shader was probably newly updated and the regexp is no longer correct).`);

      return shader;
    }
  }

  return shader.replace (regexOrStringToReplace, replacement);
}

/**
 * Forces three.js to recompile the given material.
 * Due to three.js caching mechanism, it's not sufficient to just set
 * .needsUpdate flag to true, we also need to change some of the cached
 * material properties, so we do it like this; the change made by us is
 * a change that changes nothing in practice, however it tricks
 * three.js to think that material is changed and will cause it to recompile.
 *
 * @see initMaterial() at https://github.com/mrdoob/three.js/blob/master/src/renderers/WebGLRenderer.js
 * @param material  material that will be recompiled by three.js in the next frame
 */
export function forceMaterialUpdate (material)
{
  if (material.program)
  {
    material.program.code = " " + material.program.code;
  }
  else
  {
    // console.log("force, but program isn't yet available...");
  }

  material.needsUpdate = true;
}

////////////////////////////////////////////////////////////////////////////////
// COLOR UTILITIES
////////////////////////////////////////////////////////////////////////////////

/**
 * Extracts R, G, B portion of color (in 0-255 range) from color given as hex
 * number.
 */
export function getRgbFromHexColor (hexColor: ColorHex | number)
{
  return {
    r: hexColor >> 16 & 255,
    g: hexColor >> 8 & 255,
    b: hexColor & 255,
  };
}

/**
 * "Normalizes" hex color, i.e. returns its "positive" value. It may happen
 * that two same RGB colors have different hex color value representations, for
 * example both 16256325 and -520891 refer to the same color - rgb(248,13,69).
 *
 * For convenience purposes, it's allowed to pass color not just as (hex) number,
 * but also as three.js Color. In that case, the normalization process is an
 * identity operation, i.e. it will return the same color.
 *
 * Note: both hexadecimal and decimal numbers are treated as numbers in JS, so
 * if you do something like
 *
 * const red = 0xff0000;
 *
 * ... it will be equivalent to doing:
 *
 * const red = 16711680;
 *
 * Also, console.log(0xff0000) will print 16711680. Hope you get it.
 *
 * @param   hexColor  color to normalize; if given as (hex)number, can be given in both decimal format (e.g. 16711680 for red) or hexadecimal style (e.g. 0xff0000 for red)
 * @returns           originally given color as a positive number
 */
export function normalizeHexColor (hexColor: Color | ColorHex | number): ColorHex
{
  // @ts-ignore for some reason, TS complains, but it shouldn't
  const threeColor = new Color (hexColor);

  return threeColor.getHex ();
}

/**
 * Detects whether two colors are equal. This method exists because if colors
 * are given as (hex) numbers, it's NOT sufficient to just compare those
 * numbers! For example, colors given as hex numbers 16256325 and -520891 are
 * the same, even though numbers differ.
 */
export function areColorsEqual (color1: Color | ColorHex | number, color2: Color | ColorHex | number)
{
  const hexColor1 = color1 instanceof Color ? color1.getHex () : normalizeHexColor (color1);
  const hexColor2 = color2 instanceof Color ? color2.getHex () : normalizeHexColor (color2);

  return (hexColor1 === hexColor2);
}

/**
 * @param colorRgb  e.g. [255,128,62]
 * @returns         e.g. "rgb(255,128,62)"
 */
export function convertRgbToCssColor (colorRgb: ColorRgb)
{
  // e.g. "rgb(255,128,62)"
  const cssColor = `rgb(${colorRgb[0]},${colorRgb[1]},${colorRgb[2]})`;

  return cssColor;
}

////////////////////////////////////////////////////////////////////////////////
