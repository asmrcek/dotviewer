import {
  Vector2,
  Vector3,
  Vector4,
  Matrix3,
  Matrix4,
} from "three";
import {ValueVariantTypes} from "../enums/EnumInfos";
import {StoreCreation} from "./StoreCreation";
import {PointAttributesDefinitions} from "../point/PointAttributesDefinitions";

////////////////////////////////////////////////////////////////////////////////

// [DEV]
Object.assign (window,
  {
    Vector2,
    Vector3,
    Vector4,
  });

// TODO watch out for classification comparison in initFilteringSettings()
// TODO btw seems that COLOR_LASZ has float range -1 to 1, weird... no?
// TODO handle .updateIntensityRangeInFilteringSettings()

// TODO implement dirty flags for serialization callbacks, add argument
//    like "obtainOnlyChanged" which will make .serialize() method to return
//    only properties that have been changed from the last time; in other words,
//    it will work like this - when .serialize() is called, it will check dirty
//    flags of properties. If the flag isn't set, serialization callback of
//    property will be called, and its new value wiil be included in the return
//    object of .serialize() method. If the flag is set, it means that the
//    property hasn't changed since the last time we invoked the .serialize(),
//    so we will not fire the callback, and if the obtainOnlyChanged === true,
//    we also will not include the property serialized value in the return object.

//    The idea is that in UI, we will set time interval of something like 10s.
//    When any property in store is changed, we remember that a change occurred,
//    it will be a boolean flag named like "changeOccurred".
//    (But we don't bother with remembering which property did change).
//    On each interval callback, we check changeOccurred flag, and if it's true,
//    we will call .serialize() with obtainOnlyChanged = true. This will yield
//    us object which contains only new values for properties that were changed
//    withing the last 10s. We sent that object to the server to achieve
//    synchronization (or we save to local storage, whatever), and reset
//    the changeOccurred back to false.

// TODO update: The problem is that in setValue of observable, we don't have
//      reference to store, so it's kinda cumbersome to set changeOccurred.
//      never mind, we'll just run the diff new vs old objects.

/**
 * Storage where the data that needs to be shared across the application
 * resides. It's created by passing a store "template" which specifies what
 * properties are present in the store and behavior when they are changed.
 *
 * Each store property can specify multiple value variants, each of them
 * suitable for a different purpose; e.g. variant suitable for passing into
 * shaders, normal variant, variant suitable for serialization and such.
 *
 * The properties from store can be observed by objects in the application
 * (from both UI and 3D viewer). To do that, objects can subscribe to a
 * particular property from store, e.g. some ouf our material object instance
 * can subscribe to a .pointShape property from a store, and then will be
 * able to access the property values "normally" like material.pointShape
 * and such.
 *
 * The subscription can be of 2 types:
 *
 * 1) Observe only
 *    - the property in subscriber object (e.g. the material.pointShape) will
 *      only receive values, e.g. doing material.pointShape = 7.9 will have
 *      no effect
 *
 * 2) Two-way data bind
 *    - the property in subscriber object will receive values AND will be able
 *      to change them, e.g. doing material.pointShape = 7.9 will cause the
 *      observed property in store to change, and of course ALL other objects
 *      that also subscribe to the property will be notified of this change
 *
 * Values in store can be of limited types; generally all primitive values
 * (like number, string, boolean) and also a few of selected special ones
 * (Array ans three.js Vectors, Matrices). It's not possible to observe general
 * Object,
 *
 * We don't have to use the same name as the property has
 * in the store, we can make a name alias for it on the subscriber object,
 * e.g. it can be material.pointShapeInMaterial or even material.winnieThePooh.
 *
 * This may not seem as something very useful, but it actually is. When making
 * a subscription to a property, we're usually interested only at one of its
 * variants; so in subscription specification for that property, we also specify
 * which value variant we want to "receive" on the subscriber object. In our
 * material instances, there are several properties which need to be shared
 * across the application (so they should be in the store) and for which we
 * also need not just their normal value variant, but also shader variant value,
 * since we need to pass them to shaders! The prime example of this is the
 * already mentioned .pointShape property. So in material instance, we do
 * something like this:
 *
 * material: "Subscribe to .pointShape from store, I want to receive normal
 * value of that property, and I want no name alias - I want to be able to
 * access the property like material.pointShape".
 * -> material.pointShape will then receive values like 1, 2.6, 8.9 etc.
 * Also, it will be able to change values of .pointShape in store through
 * assignments to material.pointShape.
 *
 * material: "Subscribe to .pointShape from store, I want to receive shader
 * value of that property, I want to only observe the value, and I want name
 * alias "pointShapeShader" - I want to be able to access
 * the property like material.pointShapeShader".
 * -> material.pointShapeShader will then receive values like "point_shape 1.0",
 * "point_shape 2.6", "point_shape 8.9" etc. It won't be able to change value
 * of .pointShape through material.pointShapeShader.
 *
 * The subscribers (e.g. material) can also define change callbacks which will
 * be fired whenever subscribed properties change (i.e. they receive new value),
 * which is an important feature. For example, material.pointShapeShader will
 * have change callback defined that updates shader sources whenever
 * .pointShape in store changes its value.
 *
 * ---
 *
 * To update (change) property/ies in store, we either change them through
 * their subscribers, or pass an update object into .updateStore() method.
 */
class Store
{
  /**
   * @param {StoreDefinitionTemplate} storeDefinitionTemplate
   * @param {StoreAsValuesObject}     [serializedStore]           serialized form of the store; fetched from the server (or local storage or whatever)
   */
  constructor ({storeDefinitionTemplate, serializedStore})
  {
    ////////////////////////////////////////////
    // STORE CREATION
    ////////////////////////////////////////////

    // First, create a store definition from the provided store template.
    /**
     * @type {StoreDefinition}
     */
    const storeDefinition = StoreCreation._createStoreDefinitionFromTemplate (storeDefinitionTemplate);

    // Then create a (observable) store from the store definition.
    /**
     * The store where our properties that can be observed reside.
     *
     * @type {ObservableStore}
     * @private
     */
    this._observableStore = StoreCreation.makeObservableStore (storeDefinition);

    ////////////////////////////////////////////
    // STORE CONTENT INITIALIZATION
    ////////////////////////////////////////////

    if (serializedStore)
    {
      // We have created a store, but it's empty, i.e. properties in it have
      // no values defined. If we have been passed a serialized form of the store,
      // we will deserialize it and use the result for filling it with initial
      // values.

      /**
       * @type {StoreAsValuesObject}
       */
      const deserializedStore = this.deserialize (serializedStore);

      // fill the store with initial values - we can conveniently use the
      // deserialized store object as an update object
      this.updateStore (deserializedStore);
    }
    else
    {
      console.warn("No initial values for the store were given. Will use the default ones.");
    }

    ////////////////////////////////////////////
    // STORE MONITORING
    ////////////////////////////////////////////

    // It's important to init the variables correctly - in this case, we only
    // need to init currently serialized store.
    // We'll init it to either the initial serialized version that we have
    // obtained, or if no such initial object has been passed, we create
    // a serialized version of current store shape right away.

    /**
     * Previously serialized version of the store.
     *
     * @type {StoreAsValuesObject}
     * @private
     */
    this._previouslySerializedStore = null;

    /**
     * The most recent serialized version of the store.
     *
     * @type {StoreAsValuesObject}
     * @private
     */
    this._currentSerializedStore = serializedStore || this.serialize();

    /**
     * Contains only differences (updates/changes) of properties against
     * the previous serialized version of the store.
     * In other words: Previous store + Update object = Current store
     *
     * @type {StoreAsValuesObject}
     * @private
     */
    this._updateObjectPreviousToCurrentStore = null;

    /**
     * Handler from setInterval, initialized by .startMonitoringStore().
     * We need it in case we decide to completely stop monitoring.
     *
     * @type {number}
     * @private
     */
    this._storeMonitoringIntervalHandler = null;

    /**
     * Flag that tells us whether the store is currently being monitored or not.
     * Can be used to pause/resume the monitoring.
     *
     * @type {boolean}
     * @private
     */
    this._isMonitoringStore = false;

    // TODO call .startMonitoringStore() ?
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {ObservableStore}
   */
  getObservableStore()
  {
    return this._observableStore;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // STORE UPDATE
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Object which holds values (that represent values of some ValueVariant type).
   * It has a same structure as a StoreDefinition, but instead
   * of StorePropertyDefinition, it contains values (ObservableType).
   *
   * Produced e.g. by .serialize() or .deserialize() methods.
   *
   * @typedef {Object.<string,StoreAsValuesObjectPropertiesNamespace>} StoreAsValuesObject
   */

  /**
   * Keys are names of properties in the
   * current StoreAsValuesObjectPropertiesNamespace, values are the values of
   * store properties.
   *
   * @typedef {Object.<string,ObservableType>} StoreAsValuesObjectPropertiesNamespace
   */

  /**
   * Object that defines update, i.e. new values for selected properties in
   * the store. It has a same structure as a StoreDefinition, but instead of
   * StorePropertyDefinition, it contains new values (ObservableType).
   *
   * @typedef {StoreAsValuesObject} StoreUpdateObject
   */

  /**
   * @typedef {StoreAsValuesObjectPropertiesNamespace} StoreUpdateObjectPropertiesNamespace
   */

  /**
   * Updates properties in the store with new values specified in the update
   * object.
   *
   * @param {StoreUpdateObject} storeUpdateObject   object with update values for store properties
   */
  updateStore (storeUpdateObject)
  {
    // TODO extract to prototype?
    /**
     * The method that actually will perform the update of properties in the
     * store with new values from update object. Since a store (and thus also
     * an update object - since it has almost the same structure) can have
     * a kind-of nested structure (i.e. properties found in store may not be
     * properties that we observe /ObservableType/, they may be just namespaces
     * /ObservableStorePropertiesNamespace/ for those), we need to process the
     * update object carefully.
     *
     * @param   {ObservableStore|ObservableStorePropertiesNamespace}      storePart
     * @param   {StoreUpdateObject|StoreUpdateObjectPropertiesNamespace}  storeUpdateObjectPart
     * @private
     */
    function _updateStore (storePart, storeUpdateObjectPart)
    {
      if (!storeUpdateObjectPart)
      {
        return;
      }

      // The principle is that we process the both objects "at once" (since
      // they have the same structure), recursively going into parts of objects,
      // and when we encounter a ObservableStorePropertyDefinition in the
      // storePart object (current part of the store that is being processed),
      // we grab a new value (ObservableType) for it from storeUpdateObjectPart
      // (current part of the update object that is being processed).

      // go through all properties in the current part of the update object
      for (let propName of Object.keys (storeUpdateObjectPart))
      {
        // does the property exists in store?
        const propExistsInStore = (typeof storePart[propName] !== "undefined");

        if (propExistsInStore)
        {
          const isActuallyPropDefinition = Boolean (storePart[propName].transformations);

          // it's object of type ObservableStorePropertyDefinition
          if (isActuallyPropDefinition)
          {
            const propUpdateValue = storeUpdateObjectPart[propName];
            if (typeof propUpdateValue !== "undefined")
            {
              storePart[propName].setValue (propUpdateValue);
            }
            // else: prop has undefined value (unlikely, but what do
            // you know..), don't update it
          }
          // container object (ObservableStorePropertiesNamespace), go deeper
          else
          {
            // problem: even though store definition says that the property
            // should be a container object, we haven't been given an object
            // in the update
            if (storeUpdateObjectPart[propName].constructor !== Object)
            {
              console.error(`Cannot update store. Property '${propName}' from update object shall be an object, but it isn't. Update object with property (relevant part of update object): `, storeUpdateObjectPart);
              throw new Error(`Cannot update store. Property '${propName}' shall be an object, but it isn't.`);
            }

            _updateStore (storePart[propName], storeUpdateObjectPart[propName]);
          }
        }
        // the property from update hasn't been found in the store
        else
        {
          // it shouldn't happen, but it's not a fatal error,
          // so just print a warning
          console.error(`Problem while updating store. Property '${propName}' isn't defined in the store. Store object (relevant part):`, storePart);
        }
      }
    }

    _updateStore (this._observableStore, storeUpdateObject);
  }

  //////////////////////////////////////////////////////////////////////////////
  // STORE SERIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Produces a serialized form of the store. Such form can be sent to a server.
   * This form of store is also used during the construction of Store to
   * initialize it with initial values.
   *
   * @returns {StoreAsValuesObject}
   */
  serialize()
  {
    /**
     * @param   {ObservableStore|ObservableStorePropertiesNamespace} storePart
     */
    function executeSerializationTransformationsInPartOfStore (storePart)
    {
      for (let propertyName of Object.keys (storePart))
      {
        // property definition (ObservableStorePropertyDefinition)
        if (StoreCreation.isPropertyDefinitionObject(storePart, propertyName))
        {
          const storePropertyDefinition = storePart[propertyName];

          /**
           * @type {StorePropertyTransformation}
           */
          const storePropertyTransformation = storePropertyDefinition.transformations[ValueVariantTypes.SERIALIZATION];

          // the desired transformation doesn't exist for the current property,
          // warn about it and obviously do nothing
          if (typeof storePropertyTransformation === "undefined")
          {
            console.warn(`Serialization value variant transformation for property name '${propertyName}' in store isn't defined. Property transformations: `, storePropertyDefinition.transformations);
          }

          const valueIsUpToDate = storePropertyDefinition.valuesUpToDateInfo[ValueVariantTypes.SERIALIZATION];

          // don't execute serialization transform if the value is up-to-date
          // (i.e. hasn't been changed since the last execution of serialization
          // transformation)
          if (!valueIsUpToDate)
          {
            // execute the transformation
            const transformationResult = storePropertyTransformation (storePropertyDefinition.rawValue);

            // We will save the transformation result into the corresponding store
            // value (the transformation will NOT do that for us)
            storePropertyDefinition.values[ValueVariantTypes.SERIALIZATION] = transformationResult;

            // Also, we need to manually update this flag.
            storePropertyDefinition.valuesUpToDateInfo[ValueVariantTypes.SERIALIZATION] = true;
          }
          else
          {
            // console.log(`Not necessary to call serialization callback of '${propertyName}', it's up to date.`);
          }
        }
        // container object (ObservableStorePropertiesNamespace),
        // not definition, go in
        else
        {
          executeSerializationTransformationsInPartOfStore (storePart[propertyName]);
        }
      }
    }

    ///////////////////////////////////////

    // (notice that unlike many other methods that are implemented similarly,
    // this one doesn't return a new object; it mutates the store)
    executeSerializationTransformationsInPartOfStore (this._observableStore);

    /**
     * @type {StoreAsValuesObject}
     */
    const serializedStore = this._obtainStoreAsObjectWithValueVariantType (ValueVariantTypes.SERIALIZATION);

    // TODO throw out properties that have undefined value, throw out objects that have no keys
    return serializedStore;
  }

  /**
   * Produces StoreAsValuesObject filled with values of the given variant type.
   *
   * Used e.g. for obtaining serialized form of the store that can be sent to
   * a server.
   *
   * @param   {ValueVariantType}    valueVariantType
   * @returns {StoreAsValuesObject}
   * @private
   */
  _obtainStoreAsObjectWithValueVariantType (valueVariantType)
  {
    /**
     * The method works similarly as the thousand methods in this class before,
     * so sorry, no explanation.
     *
     * @param   {ObservableStore|ObservableStorePropertiesNamespace}          storePart
     * @param   {StoreAsValuesObject|StoreAsValuesObjectPropertiesNamespace}  storeAsValuesObjectPart
     * @returns {StoreAsValuesObject}
     */
    function obtainObjectWithValues (storePart, storeAsValuesObjectPart)
    {
      for (let propertyName of Object.keys (storePart))
      {
        // property definition (ObservableStorePropertyDefinition)
        if (StoreCreation.isPropertyDefinitionObject (storePart, propertyName))
        {
          const observablePropertyDefinition = storePart[propertyName];
          const observablePropertyValues = observablePropertyDefinition.values;

          if (!observablePropertyValues)
          {
            console.error(`Cannot serialize property '${propertyName}' from store - it doesn't have values defined. Store part: `, storePart);
            throw new Error("Cannot serialize property from store - it doesn't have values defined.");
          }

          const desiredValueVariantOfProperty = observablePropertyValues[valueVariantType];

          if (typeof desiredValueVariantOfProperty !== "undefined")
          {
            // if we're grabbing serialization variant, include only if
            // the flag that prevents serialization of a property is falsy
            if (
              (valueVariantType === ValueVariantTypes.SERIALIZATION) &&
              (!observablePropertyDefinition.info ||
                (observablePropertyDefinition.info && !observablePropertyDefinition.info.preventSerialization)
              )
            )
            {
              storeAsValuesObjectPart[propertyName] = desiredValueVariantOfProperty;
            }
          }
          // else: the value of observed property is undefined, meaning that
          // it never received a value; we don't include such properties in
          // the return object. This is useful because store always contains
          // all properties from its definition, but some point clouds may
          // not need some properties from store and thus will never touch them.
          // We don't need those. However, what is important to know is that
          // properties that have null value WILL be included. The principle
          // why we do this is similar to why null and undefined exist in JS
          // in the first place - undefined means it doesn't exist, null means
          // it exists, but it's not set.
        }
        // container object (ObservableStorePropertiesNamespace),
        // not definition, go in
        else
        {
          storeAsValuesObjectPart[propertyName] = {};

          obtainObjectWithValues (storePart[propertyName], storeAsValuesObjectPart[propertyName]);
        }
      }

      // the return will actually "apply" only on the first call, which is what
      // we want, since in that case, it will be the entire store
      return storeAsValuesObjectPart;
    }

    ///////////////////////////////////////

    /**
     * @type {StoreAsValuesObject}
     */
    const storeAsValuesObject = obtainObjectWithValues (this._observableStore, {});

    ///////////////////////////////////////

    return storeAsValuesObject;
  }

  //////////////////////////////////////////////////////////////////////////////
  // STORE DESERIALIZATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Produces a deserialized form of the store.
   *
   * Such form can be passed to the .updateStore() method (since
   * StoreUpdateObject type equals to StoreAsValuesObject type) to update
   * values in the store. This is used during the construction of Store to
   * initialize it with initial values: the serialized form (produced by
   * .serialize()) is passed into this method, and the resulting object is
   * passed to the mentioned .updateStore().
   *
   * @param   {StoreAsValuesObject} serializedStore   serialized form of the store (produced by .serialize() method)
   * @returns {StoreAsValuesObject}
   */
  deserialize (serializedStore)
  {
    /**
     * @param   {ObservableStore|ObservableStorePropertiesNamespace}          storePart
     * @param   {StoreAsValuesObject|StoreAsValuesObjectPropertiesNamespace}  serializedStorePart
     * @param   {StoreAsValuesObject|StoreAsValuesObjectPropertiesNamespace}  deserializedStorePart
     * @returns {StoreAsValuesObject}
     */
    function executeDeserializationTransformationsInPartOfStore (storePart, serializedStorePart, deserializedStorePart)
    {
      for (let propertyName of Object.keys (storePart))
      {
        // property definition (StorePropertyDefinition)
        if (StoreCreation.isPropertyDefinitionObject (storePart, propertyName))
        {
          const storePropertyDefinition = storePart[propertyName];

          /**
           * @type {StorePropertyTransformation}
           */
          const storePropertyTransformation = storePropertyDefinition.transformations[ValueVariantTypes.DESERIALIZATION];

          // the desired transformation doesn't exist for the current property,
          // warn about it and obviously do nothing
          if (typeof storePropertyTransformation === "undefined")
          {
            console.warn(`Deserialization value variant transformation for property name '${propertyName}' in store isn't defined. Property transformations: `, storePropertyDefinition.transformations);
          }

          // execute the transformation
          const transformationResult = storePropertyTransformation (serializedStorePart[propertyName]);

          // Unlike in .serialize(), we don't mutate the store, i.e. we don't
          // save the transformation result to the corresponding .values slot.
          // The deserialized value variant type is actually
          // never used (accessed); it equals to the normal value variant type,
          // but it's better not to assign to normal value variant type either,
          // it's better to produce StoreAsValuesObject which can be
          // used as StoreUpdateObject that can set the normal values to
          // deserialized ones. Why it's better? Because we may want to process
          // the StoreUpdateObject before, possibly disallowing update of some
          // properties.
          deserializedStorePart[propertyName] = transformationResult;
        }
        // container object (ObservableStorePropertiesNamespace),
        // not definition, go in
        else
        {
          deserializedStorePart[propertyName] = {};

          // go in only if the container object exists in the serialized
          // store part
          if (typeof serializedStorePart[propertyName] !== "undefined")
          {
            executeDeserializationTransformationsInPartOfStore (storePart[propertyName], serializedStorePart[propertyName], deserializedStorePart[propertyName]);
          }
        }
      }

      // the return will actually "apply" only on the first call, which is what
      // we want, since in that case, it will be the entire store
      return deserializedStorePart;
    }

    ///////////////////////////////////////

    /**
     * @type {StoreAsValuesObject}
     */
    const deserializedStore = executeDeserializationTransformationsInPartOfStore (this._observableStore, serializedStore, {});

    return deserializedStore;
  }

  //////////////////////////////////////////////////////////////////////////////
  // STORE CHANGES MONITORING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Finds which properties have been updated in the current serialized version
   * of the store in comparison to the last serialized version of the store.
   *
   * @returns {StoreAsValuesObject}
   */
  findChangesInStore()
  {
    this._previouslySerializedStore = this._currentSerializedStore;

    this._currentSerializedStore = this.serialize();

    // compare previously serialized "version" of the store with the current one
    // and get the diff (update) object
    this._updateObjectPreviousToCurrentStore = this._makeObjectDiff (this._previouslySerializedStore, this._currentSerializedStore);

    return this._updateObjectPreviousToCurrentStore;
  }

  /**
   * Starts continuous monitoring of the store for updates. The updates will
   * be detected in intervals (e.g. after each 10s) and will be automatically
   * sent to server, local storage, or whatever.
   *
   * @param {number} monitoringInterval   the changes will be detected in intervals specified by this number (ms)
   */
  startMonitoringStore (monitoringInterval = 10000)
  {
    this._isMonitoringStore = true;

    this._storeMonitoringIntervalHandler = setInterval (function monitorStore()
    {
      if (!this._isMonitoringStore)
      {
        return;
      }

      const updateObject = this.findChangesInStore();

      if (updateObject)
      {
        // TODO send update object to server, or save to local storage
      }
    }.bind (this), monitoringInterval);
  }

  /**
   * Pauses monitoring of the store. The store will not produce updates and
   * save them to server, local storage etc.
   */
  pauseMonitoringStore()
  {
    this._isMonitoringStore = false;
  }

  /**
   * Resumes monitoring of the store. The store will again produce updates and
   * will save them to server, local storage etc.
   */
  resumeMonitoringStore()
  {
    this._isMonitoringStore = true;
  }

  // is this even necessary?
  /**
   * Stops monitoring of the store.
   */
  stopMonitoringStore()
  {
    clearInterval (this._storeMonitoringIntervalHandler);
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV] UTILITY METHODS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes a diff object of old and new object, i.e. returns an object
   * which contains only those properties which are changed in the new object.
   * Works for nested objects.
   *
   * @param   {Object}  oldObject
   * @param   {Object}  newObject
   * @returns {?Object}             diff object or NULL if the new object is the same as the old one
   * @private
   */
  _makeObjectDiff (oldObject, newObject)
  {
    /**
     * @param   {Object} oldObject
     * @param   {Object} newObject
     * @returns {Object}
     * @private
     */
    function __makeObjectDiff (oldObject, newObject)
    {
      const updateObject = {};

      for (let key of Object.keys (newObject))
      {
        const keyExistsOnOld = (typeof oldObject[key] !== "undefined");

        if (!keyExistsOnOld)
        {
          console.warn(`Warning during object diff: property '${key}' doesn't exist on old object.`);
        }

        if (keyExistsOnOld && (oldObject[key].constructor === Object))
        {
          if (newObject[key].constructor !== Object)
          {
            console.error (`Cannot make object diff. Property '${key}' on old object is Object, but it's not Object on new object.`);
            throw new Error("Cannot make object diff. Property on old object is Object, but it's not Object on new object.");
          }

          const updateObject_key = __makeObjectDiff (oldObject[key], newObject[key]);

          // store the returned object under the key only if it's non-empty
          if (updateObject_key)
          {
            updateObject[key] = updateObject_key;
          }
        }
        else
        {
          if (!keyExistsOnOld || (oldObject[key] !== newObject[key]))
          {
            // new value
            updateObject[key] = newObject[key];
          }
        }
      }

      // object not empty, return it
      if (Object.keys (updateObject).length !== 0)
      {
        return updateObject;
      }
      // the object is empty, return nothing
      else
      {
        return null;
      }
    }

    ///////////////////////////////

    const updateObject = __makeObjectDiff (oldObject, newObject);

    return updateObject;
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

}

////////////////////////////////////////////////////////////////////////////////

export {Store};
