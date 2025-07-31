import {ObjectManager} from "./ObjectManager";
import {Limitbox} from "../../volume/Limitbox";
import {areArraysOfThreeObjectsEqual} from "../../utils/MiscUtils";
import {Matrix4} from "three";
import {PointCloudMaterial} from "../../materials/PointCloudMaterial";
import {NO_UNIFORM_VALUE_MATRIX4} from "../../materials/materialUtils";
import {
  limitboxCountUniformSelector,
  limitboxMatricesUniformSelector
} from "../../materials/uniformSelectors";

////////////////////////////////////////////////////////////////////////////////

/**
 * Provides methods for updating limitbox information to point cloud materials
 * (i.e. to their shaders).
 */
class LimitboxManager extends ObjectManager<Limitbox>
{
  /**
   * Matrices of all active limitboxes. Each such matrix is actually an inversion
   * of associated limitbox world matrix.
   */
  private _limitboxMatrices: Matrix4[] = [];

  /**
   * Flattened form of the ._limitboxMatrices, suitable for passing into shaders.
   *
   * @see LimitboxManager#_limitboxMatrices
   */
  private _limitboxMatricesFlat: Float32Array = new Float32Array();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    super();
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves the main limitbox - the one which can be currently controlled
   * from the UI.
   */
  getMainLimitbox()
  {
    if (this._instances.length === 0)
    {
      console.warn("No limitbox has been created. You will probably encounter errors.");

      return null;
    }

    // currently, we assume that only one limitbox will be created, so... it
    // will be stored as the first item in the array
    return this._instances[0];
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  // [DEV]
  addInstance (instances: Limitbox | Limitbox[])
  {
    super.addInstance(instances);

    if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
    {
      if (this.getCntInstances () > 1)
      {
        console.warn ("Only one limitbox is supported so far. The app will probably not work correctly.");
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // FLAT MATRIX ARRAY UPDATES
  //////////////////////////////////////////////////////////////////////////////

  private _reallocateFlatMatricesArray (cntLimitboxes: number)
  {
    // (one 4D matrix has 16 elements)
    this._limitboxMatricesFlat = new Float32Array (cntLimitboxes * 16);
  }

  private _updateFlatMatricesArray (limitboxMatricesNew: Matrix4[])
  {
    limitboxMatricesNew.forEach ((limitboxMatrix, idxLimitbox) =>
    {
      this._limitboxMatricesFlat.set (limitboxMatrix.elements, 16 * idxLimitbox);
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // LIMITBOX UPDATE IN MATERIALS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates limitbox information in the given materials so the limitboxes can
   * be used in material shaders for clipping. All instances of PointCloudMaterial
   * should be calling this method at some point so they have up-to-date info.
   */
  updateLimitboxesInMaterialShaders (materials: PointCloudMaterial[])
  {
    const limitboxMatricesNew: Matrix4[] = this._instances
                                               .filter (limitbox => limitbox.isLimitboxActive())
                                               .map (limitbox => limitbox.getMatrixForClippingPointsInShader ());

    let changed = false;

    // if the number of limit boxes has changed, we need to allocate a new array
    // (when the number is same, we can reuse the old array)
    if (limitboxMatricesNew.length !== this._limitboxMatrices.length)
    {
      this._reallocateFlatMatricesArray (limitboxMatricesNew.length);

      // when number changed, limitboxes were changed for sure, so we can
      // set true right away
      changed = true;
    }
    // number is same, check if they're same or not
    else
    {
      changed = !areArraysOfThreeObjectsEqual<Matrix4> (limitboxMatricesNew, this._limitboxMatrices);
    }

    // limit boxes aren't same, update them
    if (changed)
    {
      this._limitboxMatrices = limitboxMatricesNew;

      this._updateFlatMatricesArray (limitboxMatricesNew);

      materials.forEach (material => this._updateLimitboxInMaterial (material));
    }
  }

  /**
   * Updates uniforms associated with limitboxes. This actually provides
   * material with up-to-date info about limitboxes.
   */
  private _updateLimitboxInMaterial (material: PointCloudMaterial)
  {
    limitboxCountUniformSelector(material).value = this._limitboxMatrices.length;

    // (notice the case when there are no limitbox matrices: due to the reason
    // how three.js internally works with uniforms, the uniform that represents
    // Matrix4[] type must always contain an array with at least 16-elements,
    // so we pass an empty one)
    limitboxMatricesUniformSelector(material).value = (this._limitboxMatricesFlat.length > 0) ? this._limitboxMatricesFlat : [...NO_UNIFORM_VALUE_MATRIX4];
  }

  /**
   * Updates uniforms that handle clip boxes.
   *
   * Note: Although the method is written with several clip boxes in mind,
   * we currently use only one clip box in the application.
   *
   * @param clipBoxes   matrices that define clipping boxes (limit boxes)
   */

}

////////////////////////////////////////////////////////////////////////////////

export {LimitboxManager};
