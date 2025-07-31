import {
  Vector3,
} from "three";
import {
  dragNavPanSpeedKeyboardSelector, StateSelector
} from "./selectors";
import {ActionCreator, AnyAction, Store} from "redux";
import {currentCameraNavigationCameraTargetSelector} from "./selectors/cameraSelectors";
import {StoreSyncableTypes, StoreSynced} from "../types/types";
import {SThreeTypes} from "../types/types";
import {StoreWatcher} from "./StoreWatcher";
import {isPrimitive} from "util";
import {areDeepEqual} from "../viewer/js/utils/MiscUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a new three.js object initialized to value that belongs to the
 * given selector. Shortcut method.
 *
 * Example:
 * @example
 *
 * // Naively:
 * this.target = new StoreSynced<Vector3>(currentCameraNavigationCameraTargetSelector(store.getState()));
 *
 * // Using initStoreSynced():
 * this.target = initStoreSynced ({
 *    objectType                      : Vector3,
 *    objectSelector                  : currentCameraNavigationCameraTargetSelector,
 *    store                           : store,
 *  });
 *
 */
export function initStoreSynced<T extends StoreSyncableTypes> (
  {
    objectType,
    objectSelector,
    store
  }:
{
  objectType: new () => T,
  objectSelector: StateSelector,
  store: Store
}
)
{
  // instantiate object of given type and init to the value grabbed from store definition
  return new objectType().fromArray ( objectSelector(store.getState()) ) as T;
}

/**
 * Updates value of the three.js object from the array. It just wraps the
 * call to .fromArray().
 *
 * @example
 * Example:
 *
 * // Consider we have a following object defined:
 * const obj = new StoreSynced<Vector3>(7,7,7);
 *
 * // Now we want the vector to have (1,2,3) value.
 * const serializedArrayFromStore = [1,2,3] as SVector3;
 *
 * // Naively:
 * obj.fromArray (serializedArrayFromStore);
 *
 * // Using updateStoreSyncedFromSerialized():
 * updateStoreSyncedFromSerialized (obj, serializedArrayFromStore);
 */
export function updateStoreSyncedFromSerialized<T extends StoreSyncableTypes>(obj: T, serializedObj: SThreeTypes)
{
  obj.fromArray (serializedObj);

  return obj;
}

export function updateStoreSyncedInStore<T extends StoreSyncableTypes> (
  {
    storeWatcher,
    selector,
    actionCreator,
    value,

    testForDeepEquality,
  }:
    {
      storeWatcher: StoreWatcher,
      selector: StateSelector,
      actionCreator: ActionCreator<AnyAction>,
      value: T,

      /**
       * If true, the method will dispatch action to store only if the passed
       * value and value in store differ.
       */
      testForDeepEquality?: boolean,
    })
{
  const valueInSerializedForm: SThreeTypes = value.toArray() as SThreeTypes;

  let canUpdate = true;

  if (testForDeepEquality)
  {
    const valueInStore = storeWatcher.getValueForSelector(selector);

    // can update only if they're not deep equal
    canUpdate = !areDeepEqual (valueInSerializedForm, valueInStore);
  }

  if (canUpdate)
  {
    storeWatcher.dispatchWithGuard (
      selector,
      actionCreator (valueInSerializedForm)
    );

    return true;
  }
  else
  {
    return false;
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Container for objects which are unique in the application and we pass
 * them around, expecting that reference to the object will stay the same
 * through the entire lifetime of the app. For example, camera target, limitbox
 * matrix etc.
 */
class ReferencesRegistry
{
  private _store: Store;

  target: StoreSynced<Vector3>;

  constructor (store?: Store)
  {
    if (store)
    {
      this.dbgInit(store);
    }
  }

  dbgInit (store?: Store)
  {
    this._store = store;

    // alternatively: this.target = new StoreSynced<Vector3>(currentCameraNavigationCameraTargetSelector(store.getState()));
    this.target = initStoreSynced ({
      objectType                      : Vector3,
      objectSelector                  : currentCameraNavigationCameraTargetSelector,
      store                           : store,
    });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ReferencesRegistry};
