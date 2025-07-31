import {Selector} from "reselect";
import {DotconverterState} from "../../ui/store/state/types";
import watch from "redux-watch";
import {Store} from "redux";

////////////////////////////////////////////////////////////////////////////////

/**
 * Fires a callback when property returned by selector is changed in the
 * store.
 *
 * Whether a property is changed is determined - as usual in the
 * immutability/Redux world - by shallow equality check. Which means in
 * practice that if the property is a primitive (e.g. number), and it's
 * changed to the same value (i.e. it's actually not changed), the shallow
 * equality check will pass, thus change will not occur. However, for
 * non-primitive definition like objects, arrays and friends, shallow check will
 * always fail, because even if e.g. an array content is same, the actual
 * array object is different.
 *
 * IMPORTANT:
 * Be aware that the callback may not be fired immediately when
 * a change occurs, since Redux may decide to batch calls to store.subscribe()
 * that is used internally by redux-watch.
 *
 * IMPORTANT 2:
 * Be aware that if you will watch change on a property from store that is
 * an object, then change of any property of that object will trigger change.
 * For example, consider this definition:
 *
 * definition =
 * {
   *   settings:
   *   {
   *     currentPreset:
   *     {
   *       quality: "high",
   *       levelOfDetail: false,
   *     }
   *   }
   * }
 *
 * If use .watchChange() on currentPreset object, then its change callback
 * will be fired when .quality OR .levelOfDetail changes.
 *
 * @param   store           store where is value we want to watch
 * @param   selector        selector for value which we want to watch in Redux store
 * @param   changeCallback  function executed when the watched value chanes, it receives new value and old value as its arguments
 * @param   propertyName    optional identificator, only for [DEV] purposes (debugging)
 * @returns                 callback that can be used for unsubscribing to property change, i.e. we'll stop watching changes when this callback is invoked
 */
export function watchStoreChange (
  {
    store,
    selector,
    changeCallback,
    propertyName,
  }:
    {
      store: Store<DotconverterState>,
      selector: Selector<DotconverterState, any>,
      changeCallback: (value: any, oldValue?: any) => void,
      propertyName?: string,
    }): Function
{

  const watcher = watch (() => selector (store.getState ()));

  const unsubscribe = store.subscribe (watcher ((newVal, oldVal) =>
  {
    if (propertyName != null)
    {
      console.log (`Store: changed property '${propertyName}' from '${oldVal}' to '${newVal}'`);
    }

    console.log ("   %c shallow equal of new and old value: ", "color: gray", newVal === oldVal);

    // pass new value into the change callback, may be useful
    changeCallback (newVal, oldVal);
  }));

  // Note: This is how we can watch using string path into definition
  // let w = watch(store.getState, 'materialSettings.pointSize')
  // store.subscribe(w((newVal, oldVal, objectPath) => {
  //     console.log('%s changed from %s to %s', objectPath, oldVal, newVal)
  // }));

  return unsubscribe;
}