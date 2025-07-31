import watch from "redux-watch";
import {AnyAction, Store} from "redux";
import {Uniform} from "three";
import {StateSelector} from "./selectors";
import {AppState} from "./state/definition/AppState";

////////////////////////////////////////////////////////////////////////////////

/**
 * Value is the new (aka current) value of the watched property in the store.
 */
export type StoreWatchChangeCallback = (value: any, oldValue?: any) => void;

export type UniformUpdateCallbackFactory = (uniformObject: Uniform) => StoreWatchChangeCallback;

/**
 * Map that for each selector stores its "override" value. This means
 * that the selector won't be actually returning value of associated property
 * from a definition when invoked, bur it will rather return the value from the map.
 *
 * Useful when we need that some properties have "constant" specified values,
 * regardless of what is their value in the store. Used e.g.
 * by DepthPointCloudMaterial which has for example pointColorType selector
 * here with overridden value that points to depth color type.
 */
export type SelectorsOverride = Map<StateSelector, any>;

////////////////////////////////////////////////////////////////////////////////

/**
 * Collection of utilities useful for store watching.
 */
const StoreWatcherUtils =
  {
    /**
     * HOF that receives an uniform and produces a callback for updating
     * uniform's value.
     */
    uniformUpdateCallbackFactory (uniformObject: Uniform): StoreWatchChangeCallback
    {
      return StoreWatcherUtils._uniformUpdateCallbackFactory (uniformObject);
    },

    /**
     * HOF that receives an uniform and produces a callback for updating
     * uniform's value. If postUpdateCallback is given, it's executed after
     * the uniform value is updated.
     */
    _uniformUpdateCallbackFactory (uniformObject: Uniform, postUpdateCallback?: Function): StoreWatchChangeCallback
    {
      return function uniformUpdateCallback (value)
      {
        // TODO watch out, if the uniform is a Vector3 for example... we will get array as value probably!
        // According to https://threejs.org/docs/#api/core/Uniform, we may just stuff array here? However, we probably access uniforms in viewer app
        // and expect them to be Vectors, Matrices etc. so maybe don't stuff raw array here.
        // Update: I just quickly scanned source and it seems we're not using uniforms much, at least not Vectors and such, so we can
        // easily stuff arrays in here.
        uniformObject.value = value;

        if (postUpdateCallback)
        {
          postUpdateCallback();
        }
      };
    },

    /**
     * Creates a uniform factory which will create uniform update callbacks
     * that fire given postUpdateCallback after uniform value is updated.
     *
     * @param postUpdateCallback
     */
    createUniformUpdateCallbackFactory (postUpdateCallback: Function): UniformUpdateCallbackFactory
    {
      return function (uniformObject: Uniform)
      {
        return StoreWatcherUtils._uniformUpdateCallbackFactory (uniformObject, postUpdateCallback);
      };
    },
  };


export interface IWatchChangeOpts
{
  selector: StateSelector,
  changeCallback: StoreWatchChangeCallback,
  fireOnInit?: boolean,
  propertyName?: string,
}

export type IWatchChange = (opts: IWatchChangeOpts) => Function;

export interface IWatchChangesOpts
{
  selectors: StateSelector[],
  changeCallback: StoreWatchChangeCallback,
  fireOnInit?: boolean,
  propertyNames?: string[],
}

export type IWatchChanges = (opts: IWatchChangesOpts) => Function[];

////////////////////////////////////////////////////////////////////////////////

/**
 * Provides ability to register onChange callback for properties in the store.
 */
class StoreWatcher
{
  private _store: Store;
  private _selectorsOverride: SelectorsOverride;

  private _dispatchMap: Map<StateSelector, any> = new Map();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  //constructor (store: Store, selectorsOverride?: SelectorsOverride)
  constructor (store?: Store, selectorsOverride?: SelectorsOverride)
  {
    this._store = store;
    this._selectorsOverride = selectorsOverride;
  }

  dbgInit(store: Store, selectorsOverride?: SelectorsOverride)
  {
    this._store = store;
    this._selectorsOverride = selectorsOverride;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // DISPATCHING ACTIONS FROM VIEWER APPLICATION
  //////////////////////////////////////////////////////////////////////////////

  // Note: We should never use native store.dispatch() methods for dispatching
  // actions from viewer application. That's because if we mix .dispatchWithGuard()
  // and store.dispatch() calls, then the ._dispatchMap will be out of sync
  // and the whole mechanism of .dispatchWithGuard() will cease to work correctly.

  /**
   * Dispatches the action similarly like if we have used store.dispatch(), but
   * remembers the action payload value for the given selector. Use this when:
   * - you want to change value in store
   * - you DO NOT want to fire store watcher callbacks in viewer app
   *
   * This method is used more often than its .dispatchNoGuard() counterpart,
   * and we use it typically in situation after we manually update application
   * data structure. Silly example (not appearing in the application, but the
   * principle is ok):
   *
   * @example
   * class Keyboard
   * {
   *   constructor (store: Store, camera: PerspectiveCamera | OrthographicCamera)
   *   {
   *     ...
   *
   *     this._storeWatcher = new StoreWatcher (store);
   *     this._camera = camera;
   *
   *     this._storeWatcher.watchChange (
   *     {
   *       selector: cameraPositionSelector,
   *       changeCallback: (value: Vector3) =>
   *       {
   *         this._camera.position.copy (value);
   *       },
   *     });
   *
   *     ...
   *   }
   *
   *   onKeyDown()
   *   {
   *     // update of application data structure
   *     camera.position.x += 1.0;
   *     camera.position.y += 1.0;
   *     camera.position.z += 1.0;
   *
   *     // update in store only
   *     storeWatcher.dispatchWithGuard (
   *      cameraPositionSelector,
   *      changeCameraPosition (camera.position.toArray())
   *     );
   *   }
   *
   *   ...
   * }
   *
   * @param {StateSelector} selector
   * @param {AnyAction} action
   */
  dispatchWithGuard (selector: StateSelector, action: AnyAction)
  {
    this._dispatchMap.set (selector, action.payload.value);

    this._store.dispatch (action);
  }

  /**
   * Dispatches the action normally, like if we have used classic store.dispatch()
   * method. Use this when:
   * - you want to change value in store
   * - you also want store watcher callbacks in viewer app (registered by this
   * instance of store watcher) to fire
   *
   * @example
   * class DevTesting
   * {
   *   constructor (store: Store, camera: PerspectiveCamera | OrthographicCamera)
   *   {
   *     this._storeWatcher = new StoreWatcher (store);
   *     this._camera = camera;
   *
   *     this._storeWatcher.watchChange (
   *     {
   *       selector: cameraPositionSelector,
   *       changeCallback: (value: Vector3) =>
   *       {
   *         this._camera.position.copy (value);
   *       },
   *     });
   *   }
   *
   *   shiftCamera()
   *   {
   *     const newCameraPosition = new Vector3 (10, 20, 30);
   *
   *     // update in store; will be update also in app because of store
   *     //                  watcher change callback
   *     storeWatcher.dispatchNoGuard (
   *      cameraPositionSelector,
   *      changeCameraPosition (newCameraPosition.toArray())
   *     );
   *   }
   * }
   *
   * When the value is updated in store by .dispatchNoGuard(), a changeCallback
   * is fired, and application data structure (camera position) is updated.
   *
   * @param {StateSelector} selector
   * @param {AnyAction} action
   */
  dispatchNoGuard (selector: StateSelector, action: AnyAction)
  {
    this._dispatchMap.delete (selector);

    this._store.dispatch (action);
  }

  //////////////////////////////////////////////////////////////////////////////
  // WATCHING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves value of a property corresponding to the selector from the
   * given definition OR overridden property value, if property has its value
   * overridden.
   */
  getValueForSelector (selector: StateSelector, state?: AppState): any
  {
    if (this._selectorsOverride && this._selectorsOverride.has (selector))
    {
      return this._selectorsOverride.get (selector);
    }
    else
    {
      if (!state)
      {
        state = this._store.getState();
      }

      return selector (state);
    }
  }

  /**
   * Fires a (same) callback when properties returned by specified selectors
   * are changed in the store. Delegates to .watchChange().
   */
  watchChanges ({selectors, changeCallback, fireOnInit = false, propertyNames}: IWatchChangesOpts): ReturnType<IWatchChanges>
  {
    // TODO cumbersome to have an array returned, maybe Map keyed by selectors would be better?
    const unsubscribes = [];

    selectors.forEach ((selector, idx) =>
    {
      const unsub = this.watchChange({
        selector,
        changeCallback,
        fireOnInit,
        propertyName: propertyNames[idx],
      });

      unsubscribes.push (unsub);
    });

    return unsubscribes;
  }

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
   * @param   {StateSelector}  selector
   * @param   {StoreWatchChangeCallback}    changeCallback
   * @param   {boolean}   [fireOnInit]      if TRUE, fires the changeCallback with the current store value right away during watch registration (i.e. right where we invoke .watchChange() )
   * @param   {string}    [propertyName]    optional identificator, only for [DEV] purposes (debugging)
   * @returns {Function}                    callback that can be used for unsubscribing to property change, i.e. we'll stop watching changes when this callback is invoked
   */
  watchChange ({selector, changeCallback, fireOnInit = false, propertyName}: IWatchChangeOpts): ReturnType<IWatchChange>
  {
    // selector that should be watched is overridden, so we won't watch it,
    // however we will potentially execute its change callback - useful for initialization
    if (this._selectorsOverride && this._selectorsOverride.has (selector) && fireOnInit)
    {
      // (since selector is overridden, its value is constant, we can use this method it's simpler)
      const propertyValue = this.getValueForSelector (selector);

      changeCallback (propertyValue);

      return () =>
      {
        console.log(`${propertyName} is overriden selector that cannot be watched, so even though this callback was returned as unsub callback, it does nothing.`);
      }
    }
    // selector isn't overridden, we can and will watch it
    else
    {
      //const watcher = watch (() => selector (this._store.getState ()));
      const watcher = watch (() => this.getValueForSelector (selector, this._store.getState ()));

      const unsubscribe = this._store.subscribe (watcher ((newVal, oldVal) =>
      {
        if (propertyName != null)
        {
          console.log (`Store: changed property '${propertyName}' from '${oldVal}' to '${newVal}'`);
        }

        console.log("   %c shallow equal of new and old value: ", "color: gray", newVal === oldVal);

        let canCallChangeCallback = true;

        if (this._dispatchMap.has (selector))
        {
          if (this._dispatchMap.get (selector) === newVal)
          {
            canCallChangeCallback = false;
            console.log("   %c dispatch map contains the value, won't call change callback!", "color: red");
          }
        }

        if (canCallChangeCallback)
        {
          // pass new value into the change callback, may be useful
          changeCallback (newVal, oldVal);
        }
      }));

      // useful for pulling initial value of the property from the store at the app init!
      if (fireOnInit)
      {
        //const curValue = selector (this._store.getState ());
        const curValue = this.getValueForSelector (selector, this._store.getState ());
        changeCallback (curValue);
      }

      // Note: This is how we can watch using string path into definition
      // let w = watch(store.getState, 'materialSettings.pointSize')
      // store.subscribe(w((newVal, oldVal, objectPath) => {
      //     console.log('%s changed from %s to %s', objectPath, oldVal, newVal)
      // }));

      return unsubscribe;
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

const {
  createUniformUpdateCallbackFactory,
  uniformUpdateCallbackFactory,
} = StoreWatcherUtils;

export {
  StoreWatcher,

  uniformUpdateCallbackFactory,
  createUniformUpdateCallbackFactory,
};
