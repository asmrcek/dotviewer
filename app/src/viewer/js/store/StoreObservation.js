import {
  Uniform,
} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Provides observation/subscription functionality for properties of
 * ObservableStore/s. Objects in the application can use this to listen for
 * changes in observed properties, and if the subscription is 2-way, they can
 * also change observed properties directly.
 *
 * The functions are in a separate namespace because they don't directly
 * operate on a particular ObservableStore (or Store instance). They operate
 * on definitions of observed properties (ObservableStorePropertyDefinition).
 *
 * The fact that subscriptions are not directly tied to a ObservableStore but
 * rather to a ObservableStorePropertyDefinition is useful because when an
 * object decides to subscribe to some properties
 * (using the .subscribeProperties() ), it passes an object which describes
 * to which properties it should subscribe to and how (SubscriptionDefinitions);
 * the important thing is that these properties do not have to be all from
 * a same store! We just pick an appropriate ObservableStorePropertyDefinitions
 * and put them in the SubscriptionDefinitions.
 *
 * @namespace
 */
const StoreObservation =
  {
    //////////////////////////////////////////////////////////////////////////////
    // MAKING A SUBSCRIPTION
    //////////////////////////////////////////////////////////////////////////////

    /////////////////////////////////////
    // --- TYPEDEFS ---
    /////////////////////////////////////

    /**
     * Object that has properties that subscribe to an observed property.
     *
     * @typedef {Object} Subscriber
     */

    /**
     * Map of objects that have some properties that subscribe to the observable
     * property.
     *
     * Stored in ObservableStorePropertyDefinition.
     *
     * @typedef {Map.<Subscriber,SubscribedPropertiesOnObjectInfo>} SubscribersOfProperty
     */

    /**
     * Key = name alias under which property is subscribed on the object.
     *
     * Stored in SubscribersOfProperty.
     *
     * @typedef {Object.<string,PropertySubscribeOptions>} SubscribedPropertiesOnObjectInfo
     */

    /**
     * Stored in SubscribedPropertiesOnObjectInfo.
     *
     * @typedef     {Object}                                PropertySubscribeOptions
     * @property    {ValueVariantType}                      desiredView               when accessing the subscribed variable on the subscriber, which variant of the value it will return
     * @property    {ChangeCallbackForSubscribedProperty}   [changeCallback]
     */

    /**
     * Function executed when subscribed property is notified of change in the
     * property that it observe. In other words, fired every time the property
     * changes.
     *
     * 'this' is of change callback will be automatically bound to Subscriber
     * object. Watch out though - when the Subscriber object is an empty
     * container object (i.e. we pass {} into .subscribeProperties() ), you
     * may unconsciously expect that the 'this' refers to the surrounding
     * context, but that's not the case.
     *
     * @typedef {function}                          ChangeCallbackForSubscribedProperty
     * @param   {ObservableType}                    value                                 new value for observed property, in a variant (we call this "a view") that was specified upon subscription; typically, it's a normal variant type
     * @param   {ObservablePropertyValueVariants}   allValues                             object holding ALL variants of new value for observed property
     */

    /**
     * Name alias under which will be property that subscribes to some observable
     * stored on a subscriber object.
     *
     * @typedef {string} PropertyNameAliasForSubscription
     */

    /**
     * Object typically passed into .subscribeProperties() method, created in
     * the subscriber object in which we subscribe. Contains definition of
     * subscription: which values to observe, under which name to susbcribe etc.
     *
     * @typedef {Object.<PropertyNameAliasForSubscription,SubscriptionDefinition>} SubscriptionDefinitions
     */

    /**
     * Specifies the whole subscription: to which observed property we want to
     * subscribe etc.
     *
     * @typedef   {Object}                                SubscriptionDefinition
     * @property  {boolean}                               [onlyObserve=false]
     * @property  {ObservableStorePropertyDefinition}     observedPropertyDefinition
     * @property  {ValueVariantType}                      observedView
     * @property  {ChangeCallbackForSubscribedProperty}   changeCallback
     */

    /////////////////////////////////////

    /**
     * Subscribes properties from subscriber object to observable properties in
     * a store.
     *
     * ---
     * Note on return value:
     * Usually the return value isn't needed, but can be useful if we e.g.
     * don't want to attach subscribed properties to an object instance, but
     * we still want to have a way how to access subscribed properties.
     *
     * Example:
     *
     * function Dog (name)
     * {
     *   this.dogName = name;
     *
     *   this.subscribedProperties = store.subscribeProperties (
     *   ... pass {} as .subscriber argument ...
     *   ... subscribe to "barkLoudness" under "barkLoudness" name alias ...
     *   );
     * }
     *
     * const azorTheDog = new Dog ("Azor");
     *
     * console.log (azorTheDog.barkLoudness) // undefined
     * console.log (azorTheDog.subscribedProperties.barkLoudness) // some number, e.g. 17
     *
     * Subscribed properties will still be available through .subscribedProperties
     * variable, but the Dog instance itself won't be "polluted" by them.
     * We don't even have to assign the return value to anything, but in that case,
     * we won't be able to get or set value of subscribed properties. That
     * may be ok though, e.g. for cases when we only need to fire associated
     * change callbacks and don't plan to get/set value through the subscribed
     * property.
     *
     * On the other hand, if we do something like this instead, which is
     * what we do usually:
     *
     * store.subscribeProperties (
     *   ... pass 'this' as .subscriber argument ...
     *   ... subscribe to "barkLoudness" under "barkLoudness" name alias ...
     *   );
     *
     * Then this is what we get:
     * console.log (azorTheDog.barkLoudness) // some number, e.g. 17
     *
     * ---
     *
     * @param   {Subscriber}              subscriber
     * @param   {SubscriptionDefinitions} subscriptionDefinitions
     * @param   {boolean}                 [fireChangeCallbacksOnInit=true]
     * @returns {Subscriber}
     */
    subscribeProperties (subscriber, subscriptionDefinitions, fireChangeCallbacksOnInit = true)
    {
      ///////////////////////////////////////
      // SAFETY CHECKS
      ///////////////////////////////////////

      // [DEV]
      // old devices doesn't support Proxy, so we have to stop right here so
      // we don't get a bunch of errors
      if (window._dev_oldDevicesTesting)
      {
        console.warn("[DEV] Won't subscribe properties because the flag for old devices testing is on.");

        return subscriber;
      }

      if (!subscriber)
      {
        throw new Error("Cannot subscribe properties. You must pass some object as subscriber (can be empty object {}).")
      }

      ///////////////////////////////////////
      // SUBSCRIBING
      ///////////////////////////////////////

      // register accessors for subscribed properties on subscriber object
      for (let [propertyNameAliasForSubscription, subscription] of Object.entries (subscriptionDefinitions))
      {
        /**
         * We need to pull correct fields from SubscriptionDefinition to create
         * a valid PropertySubscribeOptions object.
         *
         * @type {PropertySubscribeOptions}
         */
        const propertySubscribeOptions =
          {
            changeCallback: subscription.changeCallback,
            desiredView: subscription.observedView,
          };

        const propertyDescriptor = this._subscribeProperty (
          {
            subscriber: subscriber,
            propertyNameAliasForSubscription: propertyNameAliasForSubscription,
            observedPropertyDefinition: subscription.observedPropertyDefinition,
            propertySubscribeOptions: propertySubscribeOptions,
            onlyObserve: subscription.onlyObserve,
          },
        );

        Object.defineProperty (subscriber, propertyNameAliasForSubscription, propertyDescriptor);
      }

      // usually we want to fire change callbacks on init, because they contain
      // logic associated with setting the variable (and we're kind of setting
      // variables on subscriber now)
      if (fireChangeCallbacksOnInit)
      {
        for (let subscription of Object.values (subscriptionDefinitions))
        {
          // notice that we're not calling .notifySubscribers() here; we don't
          // want to notify ALL subscribers of observed property, we just want to
          // fire change callbacks of properties that we have just subscribed to
          // that observed property
          this._fireChangeCallbackOfSubscriber (subscriber, subscription.observedPropertyDefinition);
        }
      }

      return subscriber;
    },

    /**
     * Same as .subscribeProperties, but used by React UI components.
     * Generally, we need to re-render the React component when some of
     * subscribed property changes so the changes are reflected visually,
     * and we need to do it manually since we don't have subscribed properties
     * in React store. So to do that, we manually call the component's
     * force render method each time when a subscribed property changes.
     *
     * @param   {Component}               reactComponent                    React.js component that subscribes given properties
     * @param   {Subscriber}              subscriber
     * @param   {SubscriptionDefinitions} subscriptionDefinitions
     * @param   {boolean}                 [fireChangeCallbacksOnInit=false] usually we don't want to fire change init callbacks in case of UI
     * @returns {Subscriber}
     */
    subscribePropertiesForReactComponent (reactComponent, subscriber, subscriptionDefinitions, fireChangeCallbacksOnInit = false)
    {
      // add component re-render functionality: we'll do that by using change callbacks
      Object.values(subscriptionDefinitions).forEach (subscription =>
      {
        // if the property defines some change callback, we wrap it and call
        // force re-render after the original change callback
        if (subscription.changeCallback)
        {
          const changeCallback = subscription.changeCallback;

          subscription.changeCallback = function existingChangeCallbackForSubscribedProperty_wrappedWithForceRender (value, allValues)
          {
            changeCallback (value, allValues);

            reactComponent.forceUpdate();
          }
        }
        // if it doesn't define change callback, we just call the force re-render
        else
        {
          subscription.changeCallback = function noChangeCallback_wrappedWithForceRender (value, allValues)
          {
            reactComponent.forceUpdate();
          }
        }
      });

      // change callbacks now contain re-render functionality, so pass all stuff
      // to standard subscribe method
      return this.subscribeProperties (subscriber, subscriptionDefinitions, fireChangeCallbacksOnInit);
    },

    /**
     * Subscribes property from a subscriber to an observable property and returns
     * a descriptor that will be used for accessing the subscribed property and
     * will ensure the subscription behavior.
     *
     * @param   {Object}                            subscriber                        object that holds subscriber property
     * @param   {PropertyNameAliasForSubscription}  propertyNameAliasForSubscription  name alias under which the observed property will be accessible on the subscriber object
     * @param   {ObservableStorePropertyDefinition} observedPropertyDefinition        definition of observed variable; from store definition object
     * @param   {PropertySubscribeOptions}          propertySubscribeOptions          subscriber options, i.e. change callbacks and such
     * @param   {boolean}                           [onlyObserve=false]               if TRUE, then the subscribed property will be able to change (update) observed property; if FALSE, then it will only observe it and won't be allowed to change it
     * @returns {{get: function, set: function}}                                      descriptor (well, getter and setter) for the subscribed property that will be used for accessing the property on subscriber object
     * @private
     */
    _subscribeProperty ({
                          subscriber, propertyNameAliasForSubscription,
                          observedPropertyDefinition,
                          propertySubscribeOptions,
                          onlyObserve = false,
                        })
    {
      ///////////////////////////////////////////////////
      // SAFETY CHECKS
      ///////////////////////////////////////////////////

      if (!observedPropertyDefinition)
      {
        console.error(`Passed observed property definition doesn't exist. You have probably made a typo, or the property doesn't exist in the store at all. propertyNameAliasForSubscription: '${propertyNameAliasForSubscription}'`);
        throw new Error ("Passed observed property definition doesn't exist.");
      }

      ///////////////////////////////////////////////////

      // we want .this to be bound to subscriber in the given change callback
      // (this applies only to normal function definitions, callbacks defined
      // using arrow functions are not affected since arrow functions cannot
      // be re-binded; however, we often use normal function definitions so
      // we can give change callback a name and have a meaningful stack trace)
      if (propertySubscribeOptions.changeCallback)
      {
        propertySubscribeOptions.changeCallback = propertySubscribeOptions.changeCallback.bind (subscriber);
      }

      ///////////////////////////////////////////////////
      // SUBSCRIBE TO OBSERVED PROPERTY
      ///////////////////////////////////////////////////

      // Each observable property in store maintains a Map of keyed by Subscriber
      // objects, values of the Map contain information about properties from that
      // Subscriber that subscribe to observable property.

      // the given subscriber has no properties that subscribe yet, so we need to
      // init the info object for them now
      if (!observedPropertyDefinition.subscribers.has (subscriber))
      {
        observedPropertyDefinition.subscribers.set (subscriber, {});
      }

      const subscribedPropertiesOnObjectInfo = observedPropertyDefinition.subscribers.get (subscriber);

      // The subscriber already has a property named propertyNameAliasForSubscription
      // that observes the property defined by observedPropertyDefinition.
      // This is likely a mistake.
      if (subscribedPropertiesOnObjectInfo[propertyNameAliasForSubscription])
      {
        console.error(`Cannot observe property: `, observedPropertyDefinition,
          `\n The property already subscribes under the '${propertyNameAliasForSubscription}' name alias on the given subscriber object: `, subscriber,
          `\n Choose a different name alias.`);

        throw new Error("The property is already subscribed on the object under the same name alias.");
      }

      subscribedPropertiesOnObjectInfo[propertyNameAliasForSubscription] = propertySubscribeOptions;

      ///////////////////////////////////////////////////
      // CREATE GETTER & SETTER FOR SUBSCRIBED PROPERTY
      ///////////////////////////////////////////////////

      // grab a reference to the variants of observed variable
      const values = observedPropertyDefinition.values;

      /**
       * Setter that will be assigned to the subscribed property in Subscriber
       * object in case the subscribed variable shall only observe. It will be
       * invoked whenever we assign a new value to the subscribed variable.
       * Since the subscribed variable should only observe, the setter will do
       * nothing, or to be more precise, it will throw an error.
       *
       * @param {ObservableType} value    new value which we're trying to assign the observed property
       */
      function observationOnlySetter (value)
      {
        console.error(`The subscribed property with name alias '${propertyNameAliasForSubscription}' isn't subscribed in two-way data-bind fashion and thus cannot be changed.
      It's allowed only to observe the observable property, i.e. receive values.`);

        throw new Error("The subscribed property can only observe, and thus cannot be changed.");
      }

      /**
       * Setter that will be assigned to the subscribed property in Subscriber
       * object, and will be invokend whenever we assign a new value to it.
       * The new value will be also propagated to the observed property itself,
       * i.e. observed property will be changed.
       *
       * @param {ObservableType} value    new value for the observed property
       */
      function twoWayDataBindSetter (value)
      {
        // change value in the store (notification of observed)
        observedPropertyDefinition.setValue (value);
      }

      return {
        get ()
        {
          // grab value from store, the correct variant
          return values[propertySubscribeOptions.desiredView];
        },

        set: onlyObserve ? observationOnlySetter : twoWayDataBindSetter,
      };
    },

    //////////////////////////////////////////////////////////////////////////////
    // GENERATION VARIANTS OF VALUES, NOTIFICATION OF SUBSCRIBERS
    //////////////////////////////////////////////////////////////////////////////

    /**
     * Notification of subscribers about change that has occurred in the given
     * observed property. Called every time an observed propert from store is
     * changed.
     *
     * @param   {ObservableStorePropertyDefinition}   observedPropertyDefinition
     * @private
     */
    _notifySubscribers (observedPropertyDefinition)
    {
      for (let subscriber of observedPropertyDefinition.subscribers.keys())
      {
        this._fireChangeCallbackOfSubscriber (subscriber, observedPropertyDefinition);
      }
    },

    /**
     * Executes all change callbacks of observed property that were registered by
     * the given subscriber object.
     *
     * @param   {Object}                            subscriber                  object that has properties that subscribe to the given observed property
     * @param   {ObservableStorePropertyDefinition} observedPropertyDefinition  observed property from store
     * @private
     */
    _fireChangeCallbackOfSubscriber (subscriber, observedPropertyDefinition)
    {
      // get object with subscribe options of all properties that subscribe to the
      // given observed property on the subscriber
      const subscribedPropertiesInfo = observedPropertyDefinition.subscribers.get (subscriber);

      if (subscribedPropertiesInfo)
      {
        // execute change callbacks for all subscribed variables
        for (let propertySubscribeOptions of Object.values (subscribedPropertiesInfo))
        {
          if (propertySubscribeOptions.changeCallback)
          {
            propertySubscribeOptions.changeCallback (observedPropertyDefinition.values[propertySubscribeOptions.desiredView], observedPropertyDefinition.values);
          }
        }
      }
    },

    ////////////////////////////////////////////////////////////////////////////
    // FIX FOR REPEATED .setValue() CALLS ON OBJECTS WITH PROXIED PROPERTIES
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Will turn off calling of store's .setValue() method on object whose
     * inner properties are proxied (such as Vector2, Vector3, ...).
     * See ._ensureReferencesStaysSameOnChange().
     *
     * This may be generally used at the start of a code block in which we want
     * to prevent multiple invocations of .setValue() because inner properties
     * of proxied object are repeatedly modified. Always should be paired
     * with .turnOnStoreUpdateForProxiedObservedObject() which will be at the
     * end of such block.
     *
     * @param {ProxiedObjectInStore} proxyObject
     */
    turnOffStoreUpdateForProxiedObject (proxyObject)
    {
      proxyObject._noStoreUpdate = true;
    },

    /**
     * Will turn on again calling of store's .setValue() method on object whose
     * inner properties are proxied (such as Vector2, Vector3, ...), and calls
     * .setValue() if passed flag is true.
     *
     * See .turnOffStoreUpdateForProxiedObservedObject() for more info.
     *
     * @param {ProxiedObjectInStore}  proxyObject
     * @param {boolean}               [updateInStoreNow=true]   will update the value of observed object (property) in store if TRUE
     */
    turnOnStoreUpdateForProxiedObject (proxyObject, updateInStoreNow = true)
    {
      proxyObject._noStoreUpdate = false;

      if (updateInStoreNow)
      {
        proxyObject._observedPropertyDefinition.setValue (proxyObject._observedPropertyDefinition.rawValue, true);
      }
    },
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility function for store observation.
 *
 * @namespace
 */
const StoreObservationUtils =
  {
    /**
     * Function that updates uniform value. Can be used as change callback
     * for subscriber property, see SubscriptionDefinition.
     *
     * @param   {Uniform}                             uniformObject   three.js uniform object
     * @returns {ChangeCallbackForSubscribedProperty}
     */
    uniformUpdateCallback (uniformObject)
    {
      const uniformDataType = uniformObject.value.constructor;

      // see: https://threejs.org/docs/index.html#api/core/Uniform
      switch (uniformDataType)
      {
        // TODO as optimization, for uniforms that are of three.js type and are
        //      changing each frame (are there even some like that?),
        //      choose correct setter depending on data type, e.g. set for most of three.js objects
        // TODO UPDATE: Don't do that. It's useful that the object changes, we can compare
        //              and detect changes then by reference comparison only, no need to call equals() etc.
      }

      return function (value, values)
      {
        uniformObject.value = value;
      };
    },

    /**
     * Generates transformation function for generating string that can be
     * passed into the shader. Notice it's a higher-order function that
     * returns another function. It allows us to create shader defines that
     * have a passed value appended to them.
     *
     * Examples of an output:
     *
     * filter_intensity_weight 0.5
     * filter_classification_inverted false
     * edlNeighborCount 4
     *
     * @param   {string}                    shaderDefineKey
     * @returns {ShaderDefineTransformer}
     */
    generateShaderTransformerForDefineWithValue (shaderDefineKey)
    {
      return function defaultTransformerForDefineWithValue (defineValue)
      {
        // If the value is true or false, we convert it to int number.
        // We do that because it's easier to work with ints in shader macros.
        if (defineValue.constructor === Boolean)
        {
          if (defineValue === true)
          {
            defineValue = 1;
          }
          else
          {
            defineValue = 0;
          }
        }

        return `${shaderDefineKey} ${defineValue}`;
      };
    },

    generateShaderTransformerIncludeDefineOnlyIfTrue (shaderDefineKey)
    {
      return function transformerIncludeDefineOnlyIfTrue (defineValue)
      {
        if (defineValue)
        {
          return `${shaderDefineKey}`;
        }
        else
        {
          return "";
        }
      };
    },
  };

////////////////////////////////////////////////////////////////////////////////

export {StoreObservation, StoreObservationUtils};
