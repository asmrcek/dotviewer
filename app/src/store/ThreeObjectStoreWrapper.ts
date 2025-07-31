import {Matrix3, Matrix4, Vector2, Vector3, Vector4} from "three";
import {Store} from "redux";
import {StateSelector} from "./selectors";
import {SMatrix4} from "../types/types";
import {SMatrix3, SVector2, SVector3, SVector4} from "../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * List of supported three.js objects for ThreeObjectStoreWrapper.
 * It's important that all of those have .copy(), .toArray() and .fromArray()
 * available.
 */
export type ThreeWrappableObject = Vector2 | Vector3 | Vector4 | Matrix3 | Matrix4;

/**
 * Raw array versions of ThreeWrappableObject definition, i.e. ThreeWrappableObject
 * can be constructed from these
 * by calling ThreeWrappableObject.fromArray (SThreeWrappableObject).
 */
export type SThreeWrappableObject = SVector2 | SVector3 | SVector4 | SMatrix3 | SMatrix4;

////////////////////////////////////////////////////////////////////////////////

type ThreeObjectStoreWrapperOpts<T extends ThreeWrappableObject> =
  {
    /**
     * Type of three.js object that will be created as wrapped.
     */
    objectType: new () => T,

    store: Store,

    /**
     * Selector for value of the object that we want to have wrapped. Used for
     * assignment of the initial value.
     */
    objectSelector: StateSelector,

    /**
     * Action creator for action that changes value from application.
     */
    changeObjectFromAppActionCreator: Function,

    /**
     * May be omitted (either fully, or set later via setter injection).
     *
     * @see ThreeObjectStoreWrapper#_updateValueInAppCallback
     */
    updateValueInAppCallback?: (value: T) => void,

    /**
     * May be omitted (either fully, or set later via setter injection).
     *
     * @see ThreeObjectStoreWrapper#_updateValueFromChangeObjectFromUiActionCreatorCallback
     */
    updateValueFromChangeObjectFromUiActionCreatorCallback?: (value: T) => void,
  }

////////////////////////////////////////////////////////////////////////////////

/**
 * Wrapper for three.js objects (vectors, matrices, ...) that are also stored
 * in the store. These objects are easily mutated, and it can be a little
 * cumbersome to keep track of them, keep track of synchronizing application
 * values (i.e. values of three.js objects) with store and such. This wrapper
 * makes it easier.
 */
class ThreeObjectStoreWrapper<T extends ThreeWrappableObject>
{
  private readonly _threeObject: T;

  /**
   * [DEV] Flag indicating whether the value in wrapped object was also updated
   * to the store.
   */
  private _syncedWithStore: boolean = true;

  /**
   * Bounded action creator for updating (changing) the object from application
   * (synchronization of app value -> store).
   */
  private readonly _dispatchChangeObjectFromApp: Function;


  /**
   * Callback that will be executed in the .updateValueInApp().
   */
  private _updateValueInAppCallback?: (value: T) => void;

  /**
   * Callback that will be executed in the
   * .updateValueFromChangeObjectFromUiActionCreator().
   */
  private _updateValueFromChangeObjectFromUiActionCreatorCallback?: (value: T) => void;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ({
                 objectType,
                 store,
                 objectSelector,
                 changeObjectFromAppActionCreator,

                 updateValueInAppCallback,
                 updateValueFromChangeObjectFromUiActionCreatorCallback,
               }: ThreeObjectStoreWrapperOpts<T>)
  {
    // instantiate object of given type and init to the value grabbed from store definition
    this._threeObject = new objectType().fromArray ( objectSelector(store.getState()) ) as T;

    // bind action creator
    this._dispatchChangeObjectFromApp = (value) =>
    {
      store.dispatch (changeObjectFromAppActionCreator(value));
    };

    this._updateValueInAppCallback = updateValueInAppCallback;
    this._updateValueFromChangeObjectFromUiActionCreatorCallback = updateValueFromChangeObjectFromUiActionCreatorCallback;
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  setUpdateValueInAppCallback (updateValueInAppCallback: (value: T) => void)
  {
    // safety check
    if (this._updateValueInAppCallback)
    {
      console.warn("Update value in app callback is already present, will overwrite it.");
    }

    this._updateValueInAppCallback = updateValueInAppCallback;
  }

  setUpdateValueFromChangeObjectFromUiActionCreatorCallback (updateValueFromChangeObjectFromUiActionCreatorCallback: (value: T) => void)
  {
    // safety check
    if (this._updateValueFromChangeObjectFromUiActionCreatorCallback)
    {
      console.warn("Update value from action creator callback is already present, will overwrite it.");
    }

    this._updateValueFromChangeObjectFromUiActionCreatorCallback = updateValueFromChangeObjectFromUiActionCreatorCallback;
  }

  /**
   * Returns the wrapped three.js object. You should treat
   * is as a read-only and never mutate it (if you want to change it, use some
   * of update functions).
   */
  getValueReadonly()
  {
    return this._threeObject;
  }

  /**
   * Returns the wrapped three.js object. It's actually the same
   * as .getValueReadonly(), but use this method when you want to modify the
   * object (BE CAREFUL!).
   */
  getValueRaw()
  {
    return this._threeObject;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Updates the value in the application. Value in store isn't updated.
   * Sometimes, e.g. when changing a limitbox, we want to change the value
   * of an object (matrix in this case) so the app can react appropriately, but
   * we don't want to change the value in store since there would be many rapid
   * changes (and we're really only interested in the final definition, e.g. in
   * the value of matrix AFTER the limitbox is done changing). Called from app.
   */
  updateValueInApp (newValue: T)
  {
    // @ts-ignore: all supported ThreeWrappableObject have .copy() available
    this._threeObject.copy (newValue);

    if (this._updateValueInAppCallback)
    {
      this._updateValueInAppCallback (newValue);
    }

    this._syncedWithStore = false;
  }

  /**
   * Updates the three.js object with new value from store and possibly calls
   * a callback.
   *
   * Called from changeObjectFromUiActionCreator. Note that this class doesn't
   * have access to the changeObjectFromAppActionCreator - instead, that action
   * creator receives instance of this class and calls this method.
   */
  updateValueFromChangeObjectFromUiActionCreator (value: SThreeWrappableObject)
  {
    this._threeObject.fromArray (value);

    if (this._updateValueFromChangeObjectFromUiActionCreatorCallback)
    {
      this._updateValueFromChangeObjectFromUiActionCreatorCallback (this.getValueReadonly());
    }
  }

  /**
   * Updates the value in store with the current value in the application.
   * Called from app.
   */
  syncAppValueWithStore ()
  {
    this._dispatchChangeObjectFromApp (this._threeObject.toArray());

    this._syncedWithStore = true;
  }

  /**
   * Updates value of the object in application, and then updates the
   * value in store as well. Called from app.
   */
  updateValueInAppAndSyncWithStore (newValue: T)
  {
    this.updateValueInApp (newValue);
    this.syncAppValueWithStore();
  }
}

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*
  Problem motivation:
  We want to avoid unnecessary updates to application objects during synchronization
  with store.

  We CANNOT use redux watch on object in store! The problem is that watcher
  only notifies us that property in store changed, but how do we know if it
  has changed from UI or App? We don't.

  Solution idea:
  We won't use redux watch. We'll make use of action creators that are allowed
  to have side-effects.

  Instead of 1 action creator for changing object value in store, we'll have
  2 action creators: one for changing value from UI, and second for changing
  value from App.

  The action creator for changing value from UI will also update object in
  the application. The creator for changing value from App will act normally.

  Practical implementation:

  // app hasn't up-to-date value
  export const changeObjectFromUI = (value, vectorObject) =>
  {
    // !!! update value in app
    vectorObject.fromArray (value)

    return changeObject (value);
  }

  // app has up-to-date value
  export const changeObjectFromApp = (value) =>
  {
    return changeObject (value);
  }

  // notice that this action creator won't be exported!
  const changeObject = (value) =>
  {
    // create action object for reducer and return it
  }

  As you can see, we have actually 3 action creators. We could have just two,
  but I think that it's good that exported action creators explicitly definition in
  their names from which part of the application they should be called.

  Obviously, UI should dispatch .changeObjectFromUI() actions, and viewer app
  should dispatch .changeObjectFromApp().
  */

////////////////////////////////////////////////////////////////////////////////

export {ThreeObjectStoreWrapper};
