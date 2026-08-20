import {
  AmbientLight,
  Color, DoubleSide,
  Group,
  Math as _Math, Matrix3, Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Scene, SphereBufferGeometry, TypedArray,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import {isNumber} from "./MathUtils";
import {SColor} from "../../../types/types";
import {PlainJsObject, Primitive, SceneGraphNode} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

export enum CloneNonExistentPlainObjectReturnBehavior
{
  RETURN_ORIGINAL,
  RETURN_NULL,
  RETURN_UNDEFINED,
  RETURN_EMPTY,
}

/**
 * Clones a plain-old JavaScript object, i.e. object whose values are primitive
 * values.
 */
export function clonePlainObject<T extends PlainJsObject> (plainJsObject: T, nonExistentObjectReturnBehavior: CloneNonExistentPlainObjectReturnBehavior = CloneNonExistentPlainObjectReturnBehavior.RETURN_ORIGINAL): T
{
  if (plainJsObject)
  {
    return JSON.parse (JSON.stringify (plainJsObject));
  }
  // if no object was given, return appropriate value
  else
  {
    switch (nonExistentObjectReturnBehavior)
    {
      case CloneNonExistentPlainObjectReturnBehavior.RETURN_ORIGINAL:
      {
        return plainJsObject;
      }
      break;

      case CloneNonExistentPlainObjectReturnBehavior.RETURN_NULL:
      {
        return null;
      }
        break;

      case CloneNonExistentPlainObjectReturnBehavior.RETURN_UNDEFINED:
      {
        return undefined;
      }
        break;

      case CloneNonExistentPlainObjectReturnBehavior.RETURN_EMPTY:
      {
        return {} as T;
      }
        break;
    }
  }
}

/**
 * Initiates download action for file that will contain given string. Useful
 * for obtaining large strings that doesn't fit into the browser console.
 *
 * @param text      string which will be saved into the file (potentially large)
 * @param filename  name of the filename, can be omitted
 */
export function downloadStringAsTextFile (text: string, filename = `file_with_string_${new Date().toISOString()}.txt`)
{
  const element = document.createElement("a");
  element.setAttribute("href", "data:text/plain;charset=utf-8," + encodeURIComponent(text));
  element.setAttribute("download", filename);

  element.style.display = "none";
  document.body.appendChild(element);

  element.click();

  document.body.removeChild(element);
}

/**
 * Returns a flattened version of the given array. Works for nested arrays as
 * well. If the argument isn't an array, it will return it unchanged.
 */
export function flatten (arr: any): any
{
  if (Array.isArray(arr))
  {
    return arr.reduce((acc, val) => acc.concat (Array.isArray(val) ? flatten(val) : val), []);
  }
  else
  {
    return arr;
  }
}

/**
 * Generates random number in [low,high] interval.
 *
 * @param   low    low limit, inclusive
 * @param   high   high limit, inclusive
 * @returns         number in [low,high]
 */
export function generateRandomNumberInRange (low: number, high: number)
{
  const range = high - low;

  const rnd = Math.floor(Math.random()*range);

  return (low + rnd);
}

/**
 * Converts RGBA color given as number array to CSS.
 *
 * Example input:     [0.5, 0.5, 1.0, 0.25]
 * -> Example output: "rgba(128,128,255,0.25)"
 *
 * Input number array structure:
 *
 * [0] = red, range [0,1]
 * [1] = green, range [0,1]
 * [2] = blue, range [0,1]
 * [3] = alpha (opacity), range [0,1], 1 = no transparency, 0 = full transparency
 */
export function convertColorMapRgbaArrayToCss (rgbaArray: SColor): string
{
  // safety clamping to allowed range and converting to [0,255]
  const rgb = rgbaArray.map (color01 =>
    Math.round (_Math.clamp (color01, 0, 1) * 255)
  );

  const a = _Math.clamp (rgbaArray[3], 0, 1);

  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
}

/**
 * Silences the console. Use sparingly!
 */
export function suppressWindowConsole()
{
  Object.assign (window.console,
    {
      log: () => {},
      warn: () => {},
      info: () => {},
      error: () => {},
    });
}

/**
 * Injects given CSS as inline stylesheet into the document.
 *
 * @param inlineCss    css to be inserted as a string
 */
export function injectCss (inlineCss: string)
{
  const css = inlineCss;
  const head = document.head || document.getElementsByTagName ("head")[0];
  const style = document.createElement ("style");

  style.type = "text/css";

  // @ts-ignore it's ok, we know it has .styleSheet property
  if (style.styleSheet)
  {
    // @ts-ignore it's ok, we know it has .styleSheet property
    style.styleSheet.cssText = css;
  }
  else
  {
    style.appendChild (document.createTextNode (css));
  }

  head.appendChild (style);
}

////////////////////////////////////////////////////////////////////////////
// GENERAL
////////////////////////////////////////////////////////////////////////////

/**
 * Checks if the two values are deeply equal. Supports primitive definition and
 * arrays.
 */
export function areDeepEqual (firstValue: Primitive | Array<Primitive>, secondValue: Primitive | Array<Primitive>)
{
  if (typeof firstValue !== typeof secondValue)
  {
    return false;
  }

  // Now we know that firstValue must have same type as secondValue. We will
  // use e.g. firstValue for checks.

  // primitive
  if ((typeof firstValue !== 'object' && typeof firstValue !== 'function') || firstValue === null)
  {
    return (firstValue === secondValue);
  }
  // array
  else if (Array.isArray(firstValue) && Array.isArray(secondValue))
  {
    return (areArraysEqual (firstValue, secondValue));
  }
  // object
  else
  {
    console.error("Deep equality checking of objects not supported.");

    return false;
  }
}

////////////////////////////////////////////////////////////////////////////
// ARRAYS
////////////////////////////////////////////////////////////////////////////

/**
 * Checks whether the given array contents are equal.
 *
 * The function expects flat arrays of the same type. Epsilon threshold works
 * only for all-numeric arrays.
 *
 * IMPORTANT: Arrays with "no ordering", i.e. coming from sets or something like
 * that, should be sorted so that a deterministic ordering is
 * established - otherwise you'll likely get wrong result, since contents are
 * compared element-by-element in the order of appearance in the array.
 *
 * @param firstArr
 * @param secondArr
 * @param eps       optional epsilon threshold to be used when checking for value equality (only for all-numeric arrays); if the difference between two values is smaller than this threshold, they are considered equal (passing small threshold like `1e-6` is useful for float values)
 * @returns         `true` if arrays are considered to have same content
 */
export function areArraysEqual (firstArr: any[] | TypedArray, secondArr: any[] | TypedArray, eps?: number)
{
  if (firstArr.length !== secondArr.length)
  {
    return false;
  }

  if ((firstArr.length === 0) && (secondArr.length === 0))
  {
    return true;
  }

  const bothNumericArraysProbably =
    (typeof firstArr[0] === "number") && (typeof secondArr[0] === "number");

  if ((eps != null) && !bothNumericArraysProbably)
  {
    console.warn(`[areArraysEqual] - epsilon given, but seems like one or both arrays are not numeric. Epsilon will NOT be used.`);
  }

  const shouldUseEps = (eps != null) && bothNumericArraysProbably;

  if (shouldUseEps)
  {
    for (let i = 0; i < firstArr.length; i++)
    {
      if (Math.abs(firstArr[i] - secondArr[i]) > eps)
      {
        return false;
      }
    }
  }
  else
  {
    for (let i = 0; i < firstArr.length; i++)
    {
      if (firstArr[i] !== secondArr[i])
      {
        return false;
      }
    }
  }

  return true;
}

type ObjectWithEqualsMethod<T> =
  {
    equals(T): boolean,
  }

export function areArraysOfThreeObjectsEqual<T extends ObjectWithEqualsMethod<T>> (firstArr: T[], secondArr: T[])
{
  if (firstArr.length !== secondArr.length)
  {
    return false;
  }
  else
  {
    // compare elem by elem
    for (let i = 0; i < firstArr.length; i++)
    {
      if (firstArr[i].equals (secondArr[i]))
      {
        return false;
      }
    }
  }

  return true;
}

////////////////////////////////////////////////////////////////////////////
// THREE.JS "EXTENSIONS"
////////////////////////////////////////////////////////////////////////////

/**
 * Since THREE.Color class does not support alpha/opacity, we use this
 * class to store information about color and opacity.
 * It is just a container with instance of THREE.Color and opacity value.
 * Three.js Color class is very handy, since we can define the color in
 * many ways using it.
 */
export class ColorRGBA
{
  private _colorThreeJs: Color;
  private _opacity: number;

////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////

  constructor (colorThreeJs: ColorRGBA["_colorThreeJs"], opacity: ColorRGBA["_opacity"])
  {
    this._colorThreeJs = colorThreeJs;
    this._opacity = opacity;
  }

////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////

  get r()
  {
    return this._colorThreeJs.r;
  }

  get g()
  {
    return this._colorThreeJs.g;
  }

  get b()
  {
    return this._colorThreeJs.b;
  }

  get opacity()
  {
    return this._opacity;
  }

  toVector4()
  {
    return new Vector4 (
      ...[...this._colorThreeJs.toArray(), this._opacity]
    );
  }
}

/**
 * Clones three.js Vector3 that contains custom properties which were added
 * ad-hoc by us. The original .clone() method doesn't support cloning of
 * such properties.
 *
 * IMPORTANT: The custom properties are currently copied shallowly! So it's
 * only safe for primitives (number, string, ...). Objects and arrays will
 * be copied by reference.
 *
 * Can actually be used also for other three.js objects like Vector2,
 * Vector4, probably also for Matrix3, Matrix4.
 *
 * @param   origVector    three.js vector with custom properties
 * @returns               cloned vector with custom properties
 */
export function cloneVectorWithCustomProperties (origVector: Vector2 | Vector3 | Vector4)
{
  // @ts-ignore it's ok..
  const clonedVector = new origVector.constructor ();

  // copy all properties
  Object.keys (origVector)
        .forEach (key => clonedVector[key] = origVector[key]);

  // copy vector fields (we have copied them among our custom ones, but as
  // strings; better to copy them now using the original method)
  clonedVector.copy (origVector);

  return clonedVector;
}

/**
 * Clones an array of three.js vectors that contain custom properties.
 */
export function cloneArrayOfVectorsWithCustomProperties (vectorArray: Vector2[] | Vector3[] | Vector4[]): Vector2[] | Vector3[] | Vector4[]
{
  // @ts-ignore it's ok
  return vectorArray.map (vec => cloneVectorWithCustomProperties (vec));
}

/**
 * [DEV] Opens a new window where the given HTML Element (can be div for
 * example) or variable is printed.
 *
 * Note: If the window doesn't open or some error is thrown, make sure
 * that you allow pop-up windows to open for the page.
 *
 * @param elementOrVariable           HTML element or variable of arbitrary data type
 * @param cntSpacesForJsonStringify   number of spaces (plus newline) inserted after each line if the given variable is JSON
 */
export function openInNewWindow (elementOrVariable: HTMLElement | string | any = "no data given for print", cntSpacesForJsonStringify = 2)
{
  const printWindow = window.open();
  const windowDocument = printWindow.document;

  windowDocument.open();

  if ((elementOrVariable as any) instanceof HTMLElement)
  {
    windowDocument.appendChild (elementOrVariable as any);
  }
  else if (typeof elementOrVariable === "string")
  {
    windowDocument.write (elementOrVariable);
  }
  else
  {
    const stringified = JSON.stringify(elementOrVariable, null, cntSpacesForJsonStringify);

    windowDocument.write (stringified);
  }

  windowDocument.close();
}

/**
 * Converts stringified value to its correct data type.
 */
export function ensureCorrectValueType (value: any)
{
  if (value === null)
  {
    return null;
  }

  if (typeof value === "undefined")
  {
    return undefined;
  }

  // if the value isn't a string, it's probably already in the correct type
  if (value.constructor !== String)
  {
    return value;
  }

  // check if string contains a boolean
  const booleanValue = convertToBoolean (value);
  if (booleanValue !== null)
  {
    return booleanValue;
  }

  // check if string contains a number
  if (isNumber (value))
  {
    return parseFloat (value);
  }

  // check if string contains a null
  if (value === "null")
  {
    return null;
  }

  // check if string contains an undefined
  if (value === "undefined")
  {
    return undefined;
  }

  // it's probably really a string
  return value;
}

export function convertToBoolean (booleanString: string)
{
  if (booleanString === "true")
  {
    return true;
  }
  if (booleanString === "false")
  {
    return false;
  }

  return null;
}

/**
 * Finds the ancestor (of the given object) whose parent is a three.js
 * Scene instance, or null if no such ancestor exists (in other words,
 * the branch with the given object isn't part of any scene).
 *
 * Assumption:
 * That there aren't multiple scenes in a single(!) graph (is that
 * even possible that there could be more?)
 *
 * @param   obj   for which object we want to find highest ancestor (highest ancestor that is not a Scene)
 */
export function findHighestAncestorOfObjectAttachedToScene (obj: Object3D | Group): Object3D | Group
{
  let curObj = obj;
  while (curObj)
  {
    if (curObj.parent.constructor === Scene)
    {
      return curObj as Scene;
    }

    curObj = curObj.parent;
  }

  return null;
}

/**
 * Finds the scene that has given object in its scene graph, i.e. renders
 * it.
 *
 * @returns     scene that contains the given object or NULL if the object isn't attached to any scene
 */
export function findSceneThatOwnsTheObject (obj: SceneGraphNode): Scene
{
  // the object is scene itself
  if (obj instanceof Scene)
  {
    return obj;
  }

  const highestNonSceneAncestor = findHighestAncestorOfObjectAttachedToScene(obj);

  if (!highestNonSceneAncestor)
  {
    return null;
  }
  else
  {
    return highestNonSceneAncestor.parent as Scene;
  }
}

/**
 * @returns TRUE if the app runs in production mode
 */
export function isProductionMode()
{
  // !!!
  // However, beware of using this method. The minificators probably wouldn't
  // be able to cut off development dead code when this method is used
  // instead explicitly stating it like below.
  return (typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "production");
}

/**
 * Inserts sphere mesh into the same scene as the point cloud is. May be useful
 * for debugging.
 */
export function insertDebugSphereMesh (radius = 30)
{
  const geometry = new SphereBufferGeometry (radius, 32, 32);
  const material = new MeshBasicMaterial ({color: 0xffff00});
  const sphere = new Mesh (geometry, material);

  // @ts-ignore it's just a dev debug function, assume the variable exists
  //app.scenePointCloud.add (sphere);
  app.scenePointCloud.children[0].add (sphere);

  return {
    geometry,
    material,
    sphere,
  };
}

////////////////////////////////////////////////////////////////////////////////
// THREE.JS MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Sometimes we want some three.js scene graph node to have same position (and
 * orientation) as another node, and having them in parent-child relationship
 * (which would trivially provide us with the desired effect) isn't possible
 * or viable. Synchronizing position and orientation of two nodes each frame
 * (which is another approach we may take) is cumbersome. Fortunately, we can
 * do it differently: we wire up position and orientation variables from one
 * node to another. This way, the nodes are synchronized at all times.
 *
 * Note:
 * The synchronization is actually two-way, i.e. if we change position of one
 * node (no matter which), the second node is also affected.
 *
 * IMPORTANT:
 * Be careful about the parent (parents) of nodeThatWillInherit. If you want to
 * achieve exactly the same position as nodeToInheritFrom, transformations coming
 * from parent/parents of nodeThatWillInherit should match those of parent/parents
 * of nodeThatWillInherit. To be sure, it's probably safest to put the nodeThatWillInherit
 * to the top level of scene graph (no parents).
 *
 * @param nodeThatWillInherit
 * @param nodeToInheritFrom
 * @param synchronizeVisibility
 */
export function synchronizeThreeSceneGraphNodes (
  {
    nodeThatWillInherit,
    nodeToInheritFrom,
    synchronizeVisibility = true,
  }:
    {
      nodeThatWillInherit: Object3D,
      nodeToInheritFrom: Object3D,
      synchronizeVisibility?: boolean,
    }
)
{
  ////////////////////////////////////////////
  // INFO
  ////////////////////////////////////////////

  nodeThatWillInherit.userData.syncedWithNodeUuid = nodeToInheritFrom.uuid;
  nodeToInheritFrom.userData.syncedWithNodeUuid = nodeThatWillInherit.uuid;

  if (!nodeThatWillInherit.name)
  {
    if (nodeToInheritFrom.name)
    {
      nodeThatWillInherit.name = `(synced with '${nodeToInheritFrom.name}')`;
    }
    else
    {
      nodeThatWillInherit.name = `(synced with node tht has uuid '${nodeToInheritFrom.uuid}')`;
    }
  }

  ////////////////////////////////////////////
  // SYNC POSITIONAL DATA
  ////////////////////////////////////////////

  Object.defineProperties( nodeThatWillInherit, {
    position: {
      configurable: true,
      enumerable: true,
      value: nodeToInheritFrom.position
    },
    rotation: {
      configurable: true,
      enumerable: true,
      value: nodeToInheritFrom.rotation
    },
    quaternion: {
      configurable: true,
      enumerable: true,
      value: nodeToInheritFrom.quaternion
    },
    scale: {
      configurable: true,
      enumerable: true,
      value: nodeToInheritFrom.scale
    },
  } );

  ////////////////////////////////////////////
  // SYNC VISIBILITY
  ////////////////////////////////////////////

  if (synchronizeVisibility)
  {
    Object.defineProperties (nodeThatWillInherit,
      {
        visible:
          {
            configurable: true,
            enumerable  : true,
            get ()
            {
              return nodeToInheritFrom.visible;
            },
            set (value)
            {
              nodeToInheritFrom.visible = value;
            },
          },
      });
  }
}

////////////////////////////////////////////////////////////////////////////////
// EXPERIMENTS
////////////////////////////////////////////////////////////////////////////////


/**
 * [DEV] Positions CAD model alongside point cloud and adjusts CAD model size.
 * Treat this as a proof-of-concept.
 *
 * The good news is that all our rendering (EDL, Splat etc.) seems to work!
 *
 * For "region_and_surfaces" CAD and Lion Takanawa point cloud.
 */
export function dev_centerCadAlongPointCloud()
{
  // cadModel = global variable where CAD model scene graph node is present

  // it's better seen by perspective camera, don't forget to adjust far just to be sure
  reduxActions.changeCurrentCameraNavigationCameraActiveType("perspective");
  reduxActions.changeCurrentCameraNavigationCameraFarPerspective(400000);

  // add as child into point cloud scene (to the reference frame)
  app.scenePointCloud.children[0].add (cadModel);

  // region and surfaces CAD is very big, make it smaller - UPDATE: it's no longer the case with new converter
  //var cadScale = 0.001;
  var cadScale = 1;
  cadModel.scale.set(cadScale,cadScale,cadScale);

  // (the coordinates were obtained by looking at an arbitrary geometry from CAD model, taking first vertex, and negating it)

  // shift CAD model into origin, necessary to multiply by used scale otherwise
  // it's fucked up and CAD ends far away
  //cadModel.position.copy(new THREE.Vector3(62631,-145106,-166)
  cadModel.position.copy(new THREE.Vector3(250.70742797851562, -460.5208740234375, -8.204983711242676)
    .multiply(cadModel.scale));

  // The above is syncing of CAD and cloud which do not belong together, so
  // it was more about proof-of-concept of alongside rendering of CAD and cloud.
  // However, with non-matching CAD and cloud, we cannot obtain (find out) how
  // to sync CAD and cloud.

  // There are several approaches we can try to obtain syncing of CAD with cloud:
  // 1) Assume that both CAD and cloud have same bounding boxes (and thus same scale). Then use bounding box (its min? i.e. tightBoundingBox.min of cloud) to shift CAD to origin, just like we do with cloud.
  //    - in that case, we can put CAD as a child of reference frame ( app.scenePointCloud.children[0] )
  // 2) Assume CAD and cloud have different scales. Then it's necessary to find scale CAD such that it "matches" size of cloud.
  //    - I'm not sure it would be correct to use reference frame as parent of CAD. Maybe yes. Maybe no. Any way, if no, don't forget to rotate the CAD (reference frame is rotated).
  // In any case, we need a pointcloud that corresponds to a model. We cannot
  // find this out with CAD and cloud that do not match.

  // (just some testing stuff below)
  //cadModel.position.copy(new THREE.Vector3(-70743.2109375,4170.2033615112005,-141357.70312500003)

  /*
  max: Object { x: -62611.75, y: 8237.96679687497, z: -137487.54687500003 }
  min: Object { x: -78874.671875, y: 102.4399261474301, z: -145227.85937500003 }

  new THREE.Vector3(-78874.671875, 102.4399261474301, -145227.85937500003).multiplyScalar(-1)

  center:
  { x: -70743.2109375, y: 4170.2033615112005, z: -141357.70312500003 }
   */
}

export function dev_centerCadAlongPointCloud_surfaces()
{
  // cadModel = global variable where CAD model scene graph node is present

  // it's better seen by perspective camera, don't forget to adjust far just to be sure
  reduxActions.changeCurrentCameraNavigationCameraActiveType("perspective");
  reduxActions.changeCurrentCameraNavigationCameraFarPerspective(400000);

  // add as child into point cloud scene (to the reference frame)
  app.scenePointCloud.children[0].add (cadModel);

  // surfaces CAD is ok big, no need to scale down, so set to 1
  var cadScale = 1;
  cadModel.scale.set(cadScale,cadScale,cadScale);

  // (the coordinates were obtained by looking at an arbitrary geometry from CAD model, taking first vertex, and negating it)

  // shift CAD model into origin, necessary to multiply by used scale otherwise
  // it's fucked up and CAD ends far away
  cadModel.position.copy(new THREE.Vector3(-244.94012451171875, 413.8221740722656, 19.00092315673828)
    .multiply(cadModel.scale));

  // The above is syncing of CAD and cloud which do not belong together, so
  // it was more about proof-of-concept of alongside rendering of CAD and cloud.
  // However, with non-matching CAD and cloud, we cannot obtain (find out) how
  // to sync CAD and cloud.

  // There are several approaches we can try to obtain syncing of CAD with cloud:
  // 1) Assume that both CAD and cloud have same bounding boxes (and thus same scale). Then use bounding box (its min? i.e. tightBoundingBox.min of cloud) to shift CAD to origin, just like we do with cloud.
  //    - in that case, we can put CAD as a child of reference frame ( app.scenePointCloud.children[0] )
  // 2) Assume CAD and cloud have different scales. Then it's necessary to find scale CAD such that it "matches" size of cloud.
  //    - I'm not sure it would be correct to use reference frame as parent of CAD. Maybe yes. Maybe no. Any way, if no, don't forget to rotate the CAD (reference frame is rotated).
  // In any case, we need a pointcloud that corresponds to a model. We cannot
  // find this out with CAD and cloud that do not match.

  // (just some testing stuff below)
  //cadModel.position.copy(new THREE.Vector3(-70743.2109375,4170.2033615112005,-141357.70312500003)

  /*
  max: Object { x: -62611.75, y: 8237.96679687497, z: -137487.54687500003 }
  min: Object { x: -78874.671875, y: 102.4399261474301, z: -145227.85937500003 }

  new THREE.Vector3(-78874.671875, 102.4399261474301, -145227.85937500003).multiplyScalar(-1)

  center:
  { x: -70743.2109375, y: 4170.2033615112005, z: -141357.70312500003 }
   */
}

// 244.94012451171875, -413.8221740722656, -19.00092315673828

// FIXME cad demo
export function setViewForCadDemo()
{
  // cadModel = global variable where CAD model scene graph node is present

  // it's better seen by perspective camera, don't forget to adjust far just to be sure
  //reduxActions.changeCurrentCameraNavigationCameraActiveType("perspective");

  // ortho for demo is better
  // reduxActions.changeCurrentCameraNavigationCameraActiveType("ortho");
  // reduxActions.changeCurrentCameraNavigationCameraFarPerspective(400000);
  //
  // reduxActions.changeCurrentCameraNavigationCameraFarOrtho(400000);
  // reduxActions.changeCurrentCameraNavigationCameraNearOrtho(-400000);

  // tmpoff
  // add as child into point cloud scene (to the reference frame)
  //app.scenePointCloud.children[0].add (cadModel);

  // hide pointcloud
  //app.scenePointCloud.children[0].children[0].visible = false;

  // move pointclout to hell so it won't load nodes
  //app.scenePointCloud.children[0].children[0].position.set (1000000, 1000000, 1000000);

  // region and surfaces CAD is very big, make it smaller
  // var cadScale = 0.1;
  // cadModel.scale.set(cadScale,cadScale,cadScale);
  //
  // // (the coordinates were obtained by looking at an arbitrary geometry from CAD model, taking first vertex, and negating it)
  //
  // // shift CAD model into origin, necessary to multiply by used scale otherwise
  // // it's fucked up and CAD ends far away
  // cadModel.position.copy(new THREE.Vector3(71.8288803100586, 53.905799865722656, -14.00678825378418)
  //   .multiply(cadModel.scale));

  //window.cadModel.position.set(71.8288803100586, 53.905799865722656, -14.00678825378418);

  // fine-tuned for CAD demo (regions and surfaces)
  //reduxActions.changeCurrentCameraNavigationCameraPosition ([ -4.969479228731002, 4.548054540273646, 15.39296619393213 ]);
  //reduxActions.changeCurrentCameraNavigationCameraRotation ([ -0.10486286313947434, 0.13394870384676316, 0.014255494987917842, 0.9853214224478292 ]);
  //reduxActions.changeCurrentCameraNavigationCameraTarget ([ -8.599821388406474, 1.620327244701022, 2.287400707956398 ]);

  // reset, hide and deactivate limitbox
  //limitbox.reset();
  //reduxActions.changeLimitboxVisible (false);
  //reduxActions.changeLimitboxActive (false);

  // hide oncsreen ui (tool and menu button)
  document.querySelector (".onscreen-menu").style.display = "none";

  // hide camera target glyph
  app.cameraTarget.hide();

  // we have to switch to persp and back to ortho so the cam is at position we want..
  app.masterCamera._dev_switchCams();
  app.masterCamera._dev_switchCams();

  // hide node progress loader - doesn't work
  //document.querySelector (".progress-loader").style.display = "none";
}

export function setViewForCadDemo_OLD()
{
  // cadModel = global variable where CAD model scene graph node is present

  // it's better seen by perspective camera, don't forget to adjust far just to be sure
  //reduxActions.changeCurrentCameraNavigationCameraActiveType("perspective");

  // ortho for demo is better
  reduxActions.changeCurrentCameraNavigationCameraActiveType("ortho");
  reduxActions.changeCurrentCameraNavigationCameraFarPerspective(400000);

  reduxActions.changeCurrentCameraNavigationCameraFarOrtho(400000);
  reduxActions.changeCurrentCameraNavigationCameraNearOrtho(-400000);

  // add as child into point cloud scene (to the reference frame)
  app.scenePointCloud.children[0].add (cadModel);

  // hide pointcloud
  app.scenePointCloud.children[0].children[0].visible = false;

  // move pointclout to hell so it won't load nodes
  //app.scenePointCloud.children[0].children[0].position.set (1000000, 1000000, 1000000);

  // region and surfaces CAD is very big, make it smaller
  var cadScale = 0.001;
  cadModel.scale.set(cadScale,cadScale,cadScale);

  // (the coordinates were obtained by looking at an arbitrary geometry from CAD model, taking first vertex, and negating it)

  // shift CAD model into origin, necessary to multiply by used scale otherwise
  // it's fucked up and CAD ends far away
  cadModel.position.copy(new THREE.Vector3(62631,-145106,-166)
    .multiply(cadModel.scale));

  // fine-tuned for CAD demo (regions and surfaces)
  reduxActions.changeCurrentCameraNavigationCameraPosition ([ -4.969479228731002, 4.548054540273646, 15.39296619393213 ]);
  reduxActions.changeCurrentCameraNavigationCameraRotation ([ -0.10486286313947434, 0.13394870384676316, 0.014255494987917842, 0.9853214224478292 ]);
  reduxActions.changeCurrentCameraNavigationCameraTarget ([ -8.599821388406474, 1.620327244701022, 2.287400707956398 ]);

  // reset, hide and deactivate limitbox
  limitbox.reset();
  reduxActions.changeLimitboxVisible (false);
  reduxActions.changeLimitboxActive (false);

  // hide oncsreen ui (tool and menu button)
  document.querySelector (".onscreen-menu").style.display = "none";

  // hide camera target glyph
  app.cameraTarget.hide();

  // we have to switch to persp and back to ortho so the cam is at position we want..
  app.masterCamera._dev_switchCams();
  app.masterCamera._dev_switchCams();

  // hide node progress loader - doesn't work
  //document.querySelector (".progress-loader").style.display = "none";
}

// replaces mesh with another one
export function updateObjModelInDemo (updatedObjModel)
{
  const parent = window.objModel.parent;

  parent.remove (window.objModel);

  window.objModel.geometry.dispose();
  window.objModel.material.dispose();

  // unfortunately, since new data will be sent to GPU in the next three.js'
  // render iteration, the app will be blocked for a few seconds :(
  parent.add (updatedObjModel);

  initObjMeshForObjDemo (updatedObjModel);

  window.objModel = updatedObjModel;

  console.log("Updated OBJ model in demo!");
}

function initObjMeshForObjDemo (objMesh)
{
  // make it render double sided, as in Sketchfab (and also as in CAD)
  objMesh.material.side = DoubleSide;

  objMesh.geometry.computeBoundingSphere();

  // the okno model is too small (its bounding sphere has radius of only around 1.6!)
  // which is problematic for limitbox, navigation etc., so we shift it to
  // origin and scale it
  const boundingSphere = objMesh.geometry.boundingSphere.center.clone();

  const start = performance.now();
  objMesh.geometry.translate (...boundingSphere.multiplyScalar(-1).toArray());
  objMesh.geometry.scale (50,50,50);
  objMesh.geometry.computeBoundingSphere();
  const duration = performance.now() - start;

  objMesh.material.needsUpdate = true;

  console.log("Resized OBJ geo in: ", duration);
}

// little edited variation of setViewForCadDemo, comments weren't update so they may seem weird
export function setViewForObjDemo()
{
  // seems like it's necessary to have an ambient light for regular mesh models
  // (wonder why this wasn't needed with CAD models - oh, maybe because lights
  // were initialized in CadRendering...)
  const ambientLight = new AmbientLight( 0xffffff );
  app.scenePointCloud.add( ambientLight );

  initObjMeshForObjDemo (window.objModel);

  // it's better seen by perspective camera, don't forget to adjust far just to be sure
  //reduxActions.changeCurrentCameraNavigationCameraActiveType("perspective");

  // ortho for demo is better
  reduxActions.changeCurrentCameraNavigationCameraActiveType("ortho");
  reduxActions.changeCurrentCameraNavigationCameraFarPerspective(1000);

  reduxActions.changeCurrentCameraNavigationCameraFarOrtho(1000);
  reduxActions.changeCurrentCameraNavigationCameraNearOrtho(-1000);

  // add as child into point cloud scene (to the reference frame)
  app.scenePointCloud.children[0].add (window.objModel);

  // hide pointcloud
  app.scenePointCloud.children[0].children[0].visible = false;

  // fine-tuned for okno OBJ demo
  reduxActions.changeCurrentCameraNavigationCameraPosition ([80.80528125604198, 58.870242545533635, 36.42873238707306]);
  reduxActions.changeCurrentCameraNavigationCameraRotation ([-0.23528641405657438,0.5209574568706808,0.15201894453866588,0.8063087944408028 ]);
  reduxActions.changeCurrentCameraNavigationCameraTarget (window.objModel.geometry.boundingSphere.center.toArray());

  // reset, hide and deactivate limitbox
  limitbox.reset();
  reduxActions.changeLimitboxVisible (false);
  reduxActions.changeLimitboxActive (false);

  // hide oncsreen ui (tool and menu button)
  document.querySelector (".onscreen-menu").style.display = "none";

  // hide camera target glyph
  app.cameraTarget.hide();

  // we have to switch to persp and back to ortho so the cam is at position we want..
  app.masterCamera._dev_switchCams();
  app.masterCamera._dev_switchCams();

  // hide node progress loader - doesn't work
  //document.querySelector (".progress-loader").style.display = "none";
}

/*
var plane = new THREE.Plane( new THREE.Vector3( 0, 0, 1 ), 0 );
var helper = new THREE.PlaneHelper( plane, 1000, 0xffff00 );
app.sceneDrawnOver.add( helper );
 */

// [DEV]
if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
{
  if (typeof window !== "undefined")
  {
    // @ts-ignore
    window.insertDebugSphereMesh = insertDebugSphereMesh;

    // @ts-ignore
    window.downloadStringAsTextFile = downloadStringAsTextFile;
    //window.openInNewWindow = openInNewWindow;

    // @ts-ignore
    //window.dev_centerCadAlongPointCloud = dev_centerCadAlongPointCloud;
  }
}

// FIXME cad demo
// @ts-ignore
if (typeof window !== "undefined")
{
  window.dev_centerCadAlongPointCloud = dev_centerCadAlongPointCloud;
  window.dev_centerCadAlongPointCloud_surfaces = dev_centerCadAlongPointCloud_surfaces;
  window.setViewForCadDemo = setViewForCadDemo;
}

