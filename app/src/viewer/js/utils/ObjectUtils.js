
////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around objects.
 *
 * @namespace
 */
const ObjectUtils =
  {
    ////////////////////////////////////////////////////////////////////////////
    // UPDATING, MERGING
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Updates properties in the object with their new values. Only values that
     * are specified in the objectWithUpdatedProperties are actually updated,
     * the rest of them are not modified.
     *
     * @param {Object}    objectToUpdate                object whose values will be updated (modified)
     * @param {Object}    objectWithUpdatedProperties   object that specifies values that will be updated and with what; shall have same structure as updatedObject
     * @param {boolean}   [recursive=false]             if TRUE, then properties which are Objects themselves will not be updated (replaced); instead, their properties will be updated
     */
    updateObjectProperties: function updateObjectProperties (objectToUpdate, objectWithUpdatedProperties, recursive = false)
    {
      // assign (change) all properties listed in the object
      for (let prop in objectWithUpdatedProperties)
      {
        ///////////////////////////////////////////
        // SAFETY CHECKS
        ///////////////////////////////////////////

        // just to be safe, allow only own properties
        if (!objectWithUpdatedProperties.hasOwnProperty(prop))
        {
          continue;
        }

        // mismatch between types (old vs new property), warn since that could
        // be a nasty error
        if ((typeof objectToUpdate[prop] !== typeof objectWithUpdatedProperties[prop]) &&
          objectWithUpdatedProperties[prop] !== null &&
          typeof objectWithUpdatedProperties[prop] !== "undefined"
        )
        {
          // (toSource() isn't available e.g. in Chrome)
          const objectToUpdateString = objectToUpdate.toSource ? objectToUpdate.toSource() : objectToUpdate.toString();
          const objectWithUpdatedPropertiesString = objectWithUpdatedProperties.toSource ? objectWithUpdatedProperties.toSource(): objectWithUpdatedProperties.toString();

          console.warn(`Mismatch between object property type and its new (update) type. 
          Property name '${prop}', type is '${typeof objectToUpdate[prop]}', new type is '${typeof objectWithUpdatedProperties[prop]}'. 
          This may be an error, but doesn't necessarily need to be. 
          Object which is being updated: ${objectToUpdateString}, 
          Object with update info: ${objectWithUpdatedPropertiesString}`);
        }

        ///////////////////////////////////////////
        // CAN WE GO RECURSIVE?
        ///////////////////////////////////////////

        const assignValue = () => {objectToUpdate[prop] = objectWithUpdatedProperties[prop]};

        if (recursive)
        {
          // can we go deeper in update object?
          if (objectToUpdate[prop] instanceof Object)
          {
            // can we go deeper in update info object?
            if (objectWithUpdatedProperties[prop] instanceof Object)
            {
              // we can, go deeper and skip to next iteration
              updateObjectProperties (objectToUpdate[prop], objectWithUpdatedProperties[prop]);

              continue;
            }
            // else we cannot - we'll get outside the whole recursive if branch,
            // and will assign the value
          }
          // else we cannot - we'll get outside the whole recursive if branch,
          // and will assign the value
        }
        // else not recursive, will assign the value

        // (this is not executed always, watch the if branch above)
        objectToUpdate[prop] = objectWithUpdatedProperties[prop];
      }
    },

    /**
     * Merges properties of mergedObject into the mergeIntoObject, in-place.
     * If the property in the mergeIntoObject is a primitive (not an Object), it
     * will get overwritten if it's also present in the mergedObject.
     * If the property from the mergedObject doesn't exist in the mergeIntoObject,
     * it's copied into the mergeIntoObject (merged into).
     *
     * The method is similar to Object.assign(), however the .assign() doesn't
     * work recursively, but only for the first level of an object.
     *
     * @param {Object} mergeIntoObject    the object into which we will be merging; it will be modified
     * @param {Object} mergedObject       the object from which we will be merging; won't be modified
     */
    mergeObject (mergeIntoObject, mergedObject)
    {
      for (let prop of Object.keys (mergedObject))
      {
        if (mergedObject[prop].constructor === Object)
        {
          if (mergeIntoObject[prop])
          {
            ObjectUtils.mergeObject (mergeIntoObject[prop], mergedObject[prop]);
            continue;
          }
        }

        mergeIntoObject[prop] = mergedObject[prop];
      }

      return mergeIntoObject;
    },

    /**
     * Merges multiple objects (calls .mergeObject()). The objects are defined
     * in an array, each element of the array is one definition containing at
     * [0] the object into which we merge, and at [1] the object that is being
     * merged.
     *
     * Example:
     *
     * mergePairs =
     * [
     *   [Enums.NavigationTypes, // object into which we merge
     *     { // merged object
     *       [Enums.ENUM_PROPERTIES_KEY]:
     *         {
     *           [Enums.NavigationTypes.ORBIT_NAVIGATION]:
     *             {
     *               [Enums.Serialization.SERIALIZATION_KEY]: "orbit",
     *             },
     *
     *           [Enums.NavigationTypes.FLY_NAVIGATION]:
     *             {
     *               [Enums.Serialization.SERIALIZATION_KEY]: "fly",
     *             },
     *
     *           [Enums.NavigationTypes.DRAG_NAVIGATION]:
     *             {
     *               [Enums.Serialization.SERIALIZATION_KEY]: "drag",
     *             },
     *         },
     *     }
     *   ],
     *
     *   // ... another pair
     * ]
     *
     * @param {Object[][]} mergePairs   array with definitions of merge objects
     */
    mergeObjects (mergePairs)
    {
      for (let [mergeIntoObject, mergedObject] of mergePairs)
      {
        ObjectUtils.mergeObject (mergeIntoObject, mergedObject);
      }
    },

    ////////////////////////////////////////////////////////////////////////////
    // ENUMS
    ////////////////////////////////////////////////////////////////////////////

    // TODO maybe it's not used anymore
    findEnumObjectByTypeName (enumObjectTypeName, objectWithEnums)
    {
      const stack = [objectWithEnums];

      while (stack.length > 0)
      {
        const curObjectWithEnums = stack.pop();

        const curEnumObjectTypeName = curObjectWithEnums[Enums.ENUM_OBJECT_TYPE_KEY];
        if (curEnumObjectTypeName === enumObjectTypeName)
        {
          return curObjectWithEnums;
        }

        Object.values (curObjectWithEnums).forEach (property =>
        {
          if (property.constructor === Object)
          {
            stack.push (property);
          }
        });
      }

      return null;
    },

    ////////////////////////////////////////////////////////////////////////////
    // ENUMERATION
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Makes given list of properties non-enumerable in the given object and
     * all its descendants.
     *
     * @param {Object}    obj                       object where given properties will be made non-enumerable, recursively
     * @param {string[]}  propertiesNotToEnumerate  names of properties which will be made non-enumerabke
     */
    makePropertiesNonEnumerableOnObject (obj, propertiesNotToEnumerate)
    {
      // console.log("obj:                ", obj);
      // console.log("keys:                ", Object.keys (obj));
      // console.log("getOwnPropertyNames: ", Object.getOwnPropertyNames (obj));

      Object.keys(obj).forEach (prop =>
      {
        //const propExistsOnObj = (typeof obj[prop] !== "undefined");

        if (propertiesNotToEnumerate.includes (prop))
        {
          Object.defineProperties (obj,
            {
              [prop]:
                {
                  enumerable: false,
                }
            });
        }

        if (obj[prop] && (obj[prop].constructor === Object))
        {
          ObjectUtils.makePropertiesNonEnumerableOnObject (obj[prop], propertiesNotToEnumerate);
        }
      });
    },

    ////////////////////////////////////////////////////////////////////////////
    // MISC
    ////////////////////////////////////////////////////////////////////////////

    /**
     * Makes it so that it won't be possible to change properties of the given
     * object. Can be used for arrays as well.
     *
     * IMPORTANT: Works only for the "first" level, i.e. if the object contains
     * nested objects, it WILL be possible to change their properties.
     *
     * It's used mainly for safety reasons so we won't inadvertently, during
     * the development, write code that modifies object when it should replace
     * it completely. This is the case e.g. for observed properties (settings).
     * If the setting is an array, we must replace the whole array so the
     * observer/subscriber mechanism works; if we modify elements of the
     * observed array, it wouldn't work. So we wrap arrays like these in
     * proxy created by this method, because then we will be notified that
     * we messed up.
     *
     * @param   {*}     object    any object, can be also an array
     * @returns {Proxy}           proxy that makes the object kind-of immutable
     */
    makeNonNestedObjectImmutable (object)
    {
      const objectProxy = new Proxy (object,
        {
          set (obj, prop, value)
          {
            console.error(`Cannot modify property '${prop}' of the object with the new value '${value}', because the object is immutable - probably for a good reason. Try not modyfing the object, instead assign a whole new. Object: `, obj);
            throw new Error("Cannot modify property of the object - the object is immutable.");

            // return false;
          }
        });

      return objectProxy;
    },

    // TODO I don't know, do we use this?
    /**
     * Collects names of keys (settings) in objects and creates a non-enumerable
     * field that holds these names in a form of a set, so it's easy to check
     * whether given name is part of object (usually enum).
     *
     * The best would be to show it on an example - see below.
     *
     * Example:
     *
     * Settings.presets =
     * {
     *   materialSettings:
     *   {
     *     quality:
     *     {
     *       LOW:
     *       {
     *         pointShape: "SQUARE",
     *         interpolate: false
     *       },
     *
     *       HIGH:
     *       {
     *         pointShape: "CIRCLE",
     *         interpolate: true
     *       }
     *     },
     *
     *     visual:
     *     {
     *       DEFAULT:
     *       {
     *         pointSize: 1,
     *         opacity: 0.8
     *       }
     *     }
     *   },
     *
     *   // another collection like materialSettings
     * }
     *
     * So, now we call:
     * initEnumFields (Settings.presets);
     *
     * ... and then Settings.presets becomes:
     *
     * Settings.presets =
     * {
     *   materialSettings:
     *   {
     *     quality:
     *     {
     *       _fields: [[[Set]]]
     *       {
     *         "pointShape",
     *         "interpolate"
     *       },
     *
     *       LOW:
     *       {
     *         pointShape: "SQUARE",
     *         interpolate: false
     *       },
     *
     *       HIGH:
     *       {
     *         pointShape: "CIRCLE",
     *         interpolate: true
     *       }
     *     },
     *
     *     visual:
     *     {
     *       _fields: [[[Set]]]
     *       {
     *         "pointSize",
     *         "opacity"
     *       },
     *
     *       DEFAULT:
     *       {
     *         pointSize: 1,
     *         opacity: 0.8
     *       }
     *     }
     *   },
     *
     *   // another collection like materialSettings
     * }
     *
     * IMPORTANT: We assume that each enum of the same type has same keys. So that
     * means quality.LOW must have same keys as quality.HIGH, you get it.
     *
     * @param {Object.<string, Object>} collectionWithSettings    e.g. Settings.presets object from the example above
     */
    initEnumFields (collectionWithSettings)
    {
      /**
       *
       * @param   {Object.<string, Object>} collectionWithEnumsOfSameType    e.g. quality object from the example above
       * @private
       */
      function _initEnumFields (collectionWithEnumsOfSameType)
      {
        if (!collectionWithEnumsOfSameType._fields || (collectionWithEnumsOfSameType._fields.size === 0))
        {
          const collectionEnums = Object.values (collectionWithEnumsOfSameType);
          if (collectionEnums.length === 0)
          {
            throw new Error ("Cannot init enum fields - no enums (objects) in the given collection.");
          }

          const firstEnum = collectionEnums[0];

          collectionWithEnumsOfSameType._fields = new Set (Object.keys (firstEnum));
        }

        // make the field non-enumerable so it won't mess Object.keys()
        Object.defineProperty (collectionWithEnumsOfSameType, "_fields",
          {
            enumerable: false,
          });
      }

      for (let collectionObject of Object.values (collectionWithSettings))
      {
        // collectionWithEnum is object like materialSetting from the example in function documentation
        for (let collectionWithEnum of Object.values (collectionObject))
        {
          _initEnumFields (collectionWithEnum);
        }
      }
    },
  };

////////////////////////////////////////////////////////////////////////////////

export {ObjectUtils};
