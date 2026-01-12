import {
  Vector2,
  Vector3,
  Vector4,
  Matrix3,
  Matrix4,
} from "three";
import {EnumInfos} from "../enums/EnumInfos";
import {StoreObservation} from "./StoreObservation";
import {MiscUtils} from "../utils/MiscUtils";
import {ValueVariantTypes} from "../enums/EnumInfos";

////////////////////////////////////////////////////////////////////////////////

/**
 * Enum used by ._detectTransformationDefinitionType() and
 * ._generateTransformationsInStoreDefinition() methods to denote in which
 * format are the transformation defined in the store definition template.
 *
 * NAMESPACE_CONTAINER_OBJECT: null, it's not a definition
 *
 * EXPLICIT_FUNCTIONS: StoreTransformations type
 *
 * GENERATE_FROM_ENUM: EnumDefinition type
 *
 * GENERATE_FROM_DATA_TYPE: ObservableType type
 *
 * EXPLICIT_FUNCTIONS_AND_DATA_TYPE: {dataType: ObservableType, transformations: StorePropertyTransformations} type
 * combination of EXPLICIT_FUNCTIONS and GENERATE_FROM_DATA_TYPE,
 * transformations defined in .transformations (the inner one; the whole
 * transformation definition object is stored also under .transformations
 * property) are used, the rest is generated based on the data type
 *
 * i.e. the whole definition looks like this:
 *
 * //
 * pointSize:
 * {
 *   // {dataType: ObservableType, transformations: StorePropertyTransformations}
 *   transformations:
 *   {
 *     dataType: ObservableType type
 *
 *     // the inner .transformations
 *     transformations: StoreTransformations type
 *   }
 * }
 *
 * See StorePropertyDefinitionInTemplate typedef for more info.
 *
 * @typedef {EnumDefinition} TransformationDefinitionTypes
 */

/**
 * @typedef {EnumValue|null} TransformationDefinitionType
 */

/**
 * @type {TransformationDefinitionTypes}
 */
const TransformationsDefinitionTypes =
  {
    NAMESPACE_CONTAINER_OBJECT: null,

    EXPLICIT_FUNCTIONS: 0,
    GENERATE_FROM_ENUM: 1,
    GENERATE_FROM_DATA_TYPE: 2,
    EXPLICIT_FUNCTIONS_AND_DATA_TYPE: 3,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around creation of a store.
 *
 * The creation process goes like this:
 * StoreDefinitionTemplate -> StoreDefinition -> ObservableStore
 *
 * First, we get a StoreDefinitionTemplate object, which is (tries to be)
 * a succinct representation of properties in a store. This template is used to
 * generate a StoreDefinition object, which is similar to the template, but
 * not that succinct - creating by the definition by a hand would be tedious.
 * Finally, we create an ObservableStore object from the definition which adds
 * the subscription functionality and allows us to to subscribe to properties
 * in the store. To complete the explanation: An instance of Store class
 * then holds a single ObservableStore object and provides methods for
 * serialization/deserialization of the store.
 *
 * @namespace
 */
const StoreCreation =
  {
    //////////////////////////////////////////////////////////
    // GENERATING STORE DEFINITION FROM TEMPLATE
    //////////////////////////////////////////////////////////

    /////////////////////////////////////
    // --- TYPEDEFS ---
    /////////////////////////////////////

    ////////////////////////
    // STORE TEMPLATE
    ////////////////////////

    /**
     * Keys are names of property namespaces, e.g. "materialSettings",
     * "cameraSettings" and such.
     *
     * Example:
     *
     * // StoreDefinitionTemplate
     * settingsTemplate
     * {
     *   // StorePropertiesNamespaceInTemplate
     *   menuSettings:
     *   {
     *     // StorePropertyDefinitionInTemplate
     *     captionFontSize:
     *     {
     *       transformations: Number,
     *     }
     *   }
     * }
     *
     * @typedef   {Object.<string,StorePropertiesNamespaceInTemplate>} StoreDefinitionTemplate
     */

    /**
     * Keys are names of properties in the current StorePropertiesNamespace.
     *
     * Namespaces can be nested!
     * Example:
     *
     * // StoreDefinitionTemplate
     * settingsTemplate:
     * {
     *   // StorePropertiesNamespaceInTemplate
     *   menuSettings:
     *   {
     *     // StorePropertiesNamespaceInTemplate
     *     captionSettings:
     *     {
     *       // StorePropertyDefinitionInTemplate
     *       captionFontSize:
     *       {
     *         transformations: Number,
     *       }
     *     }
     *   }
     * }
     *
     * @typedef {Object.<string,StorePropertyDefinitionInTemplate>|Object.<string,StorePropertiesNamespaceInTemplate>} StorePropertiesNamespaceInTemplate
     */

    /**
     * Additional information about a store property.
     *
     * @typedef   {Object}          StorePropertyDefinitionInfo
     * @property  {ObservableType}  [defaultValue]                  default (i.e. initial) value that will be assigned to the property
     * @property  {boolean}         [preventSerialization]          if TRUE, then the property won't be included in serialized version of store returned by Store#serialize() method
     */

    /**
     * Transformations for a store property in template can be defined in
     * several ways - explicitly (StorePropertyTransformations), generating
     * automatically in case when property is an enum (EnumDefinition) or
     * when it's an observable type data (ObservableType). The last way is
     * a hybrid between explicit definition and definition based on provided
     * data type - some of transformations are defined explicitly, the rest of
     * them are generated automatically based on the data type.
     *
     * @typedef   {Object}                          StorePropertyDefinitionInTemplate
     * @property  {StorePropertyDefinitionInfo}     info
     * @property  {StorePropertyTransformations|EnumDefinition|ObservableType|{dataType: ObservableType, transformations: StorePropertyTransformations}}   transformations
     */

    ////////////////////////
    // STORE DEFINITION
    ////////////////////////

    /**
     * Keys are names of property namespaces, e.g. "materialSettings",
     * "cameraSettings" and such.
     *
     * @typedef   {Object.<string,StorePropertiesNamespace>} StoreDefinition
     */

    /**
     * Keys are names of properties in the current StorePropertiesNamespace.
     *
     * @typedef {Object.<string,StorePropertyDefinition>} StorePropertiesNamespace
     */

    /**
     * @typedef   {Object}                        StorePropertyDefinition
     * @property  {StorePropertyDefinitionInfo}   info                      (transferred from the template)
     * @property  {StorePropertyTransformations}  transformations
     */

    /**
     * Transformation callbacks associated with a property (for all variant types).
     *
     * Callback for ValueVariantType.NORMAL is ALWAYS an identity function, i.e.
     * it does no transformation - in other words, it preserves (contains) the
     * raw value that was assigned to the property. Is always defined.
     *
     * ValueVariantType.SERIALIZATION callback is used for converting value into
     * the serialized form (i.e. from raw value, aka from ValueVariantType.NORMAL)
     * and must be always defined. It's important to understand that serialization
     * values of properties are NOT equal to their raw values (i.e.
     * ValueVariantType.NORMAL, which are EnumValue types) since these values are
     * usually integers, which is good for performance in the application, but
     * it's not very convenient for serialization: imagine you inspect a
     * serialized version of store and see a "pointShape: 2" - what will you make
     * of it? How do you know what shape does it represent?
     * If you don't own a crystal ball, you will have no idea; you would have to
     * search for the corresponding enum definition in the code of the application
     * and here look what does the 2 corresponds to. But, if you instead see
     * something like "pointShape: square", you immediately know that the point
     * have a square shape.
     *
     * ValueVariantType.DESERIALIZATION callback is used for converting value
     * from the serialized form into the raw value (aka ValueVariantType.NORMAL)
     * and must be always defined.
     *
     * @typedef {Object.<ValueVariantType,StorePropertyTransformation>} StorePropertyTransformations
     */

    /**
     * Transformation callback that transforms value that is being assigned to a
     * property in a store to a different value that corresponds to a ValueVariantType
     * with which this transformation is associated with.
     *
     * Example:
     * Imagine you have .pointSize property in store.
     * Imagine that numeric value 1 is assigned to it.
     *
     * StorePropertyTransformation callback for shader ValueVariantType may transform
     * the value into something like "point_size 1.0".
     * Callback for serialization ValueVariantType may not transform it at all, i.e.
     * transform callback will just return the given value (i.e. will return 1).
     *
     * @typedef {function}        StorePropertyTransformation
     * @param   {ObservableType}  value                         the new value that was assigned to the observable property
     * @returns {*}
     */

    /////////////////////////////////////

    /**
     * Checks if the given property stored on object is a property definition,
     * i.e. object of type StorePropertyDefinition or
     * ObservableStorePropertyDefinition.
     *
     * @param   {Object}  obj
     * @param   {string}  property
     * @returns {boolean}
     */
    isPropertyDefinitionObject (obj, property)
    {
      return (typeof obj[property].transformations !== "undefined");
    },

    /**
     * Checks if the given object is a property definition, i.e. object of
     * type StorePropertyDefinition or ObservableStorePropertyDefinition.
     *
     * @param   {Object}  obj
     * @returns {boolean}
     */
    isObjectDefinitionObject (obj)
    {
      return (typeof obj.transformations !== "undefined");
    },

    /**
     * Creates a (complete) store definition from its template.
     *
     * @param   {StoreDefinitionTemplate} storeDefinitionTemplate
     * @returns {StoreDefinition}
     * @private
     */
    _createStoreDefinitionFromTemplate (storeDefinitionTemplate)
    {
      // (currently we only execute one method, but we may want to execute
      // also other ones)
      return this._generateTransformationsInStoreDefinitionTemplate (storeDefinitionTemplate);
    },

    /**
     * Finds out in which "format" are transformations for a given property
     * in a store definition template given.
     *
     * @param   {StoreDefinitionTemplate}           storeDefinitionTemplatePart   currently processed part of the store template
     * @param   {string}                            propertyName                  for which property stored on currently processed part of the store template we want to find out transformations definition type
     * @returns {TransformationDefinitionType}                                    if NULL is returned, it means that property is a container object (namespace)
     * @private
     */
    _detectTransformationsDefinitionType (storeDefinitionTemplatePart, propertyName)
    {
      ////////////////////////////////////////////
      // HELPER FUNCTIONS
      ////////////////////////////////////////////

      function isDataTypeSupportedForObservation (dataType)
      {
        const isDataType = [
          Array,
          Number, String, Boolean,
          Vector2, Vector3, Vector4,
          Matrix3, Matrix4,
        ].includes (dataType);

        if (!isDataType)
        {
          console.error(`Transformations definitions for property '${propertyName}' contain unsupported data type '${dataType.name}', in store definition template part: `, storeDefinitionTemplatePart);
          throw new Error("Transformations definitions contain unsupported data type.")
        }

        ///////////////////////////////

        return TransformationsDefinitionTypes.GENERATE_FROM_DATA_TYPE;
      }

      ////////////////////////////////////////////

      const storePropertyDefinitionInTemplate = storeDefinitionTemplatePart[propertyName];
      const possibleTransformationsDefinition = storePropertyDefinitionInTemplate.transformations;

      const hasTransformations = (typeof possibleTransformationsDefinition !== "undefined");

      if (hasTransformations)
      {
        // if the .transformations value is an object, it could be
        // an enum definition object, object that contains
        // transformation functions or hybrid object with data type
        // and transformation functions
        if (possibleTransformationsDefinition.constructor === Object)
        {
          const transformationKeys = Object.keys (possibleTransformationsDefinition);

          ///////////////////////////////
          // SAFETY CHECKS
          ///////////////////////////////

          if (transformationKeys.length === 0)
          {
            console.error(`Empty transformations definitions for property '${propertyName}' in store definition template part: `, storeDefinitionTemplatePart);
            throw new Error("Empty transformations definitions for property.");
          }

          ///////////////////////////////
          // DETECT DEFINITION FORMAT
          ///////////////////////////////

          if (possibleTransformationsDefinition.transformations)
          {
            const isDataTypeSupported = isDataTypeSupportedForObservation (possibleTransformationsDefinition.dataType);

            if (isDataTypeSupported)
            {
              return TransformationsDefinitionTypes.EXPLICIT_FUNCTIONS_AND_DATA_TYPE;
            }
          }

          // just check the value stored at the first key, that should
          // be sufficient to differentiate between enum object vs object which
          // contains functions for transformations (since enum object SHOULD
          // contain only primitive values, never functions or anything like that)
          const explicitFunctions = (possibleTransformationsDefinition[transformationKeys[0]].constructor === Function);

          if (explicitFunctions)
          {
            return TransformationsDefinitionTypes.EXPLICIT_FUNCTIONS;
          }
          else
          {
            return TransformationsDefinitionTypes.GENERATE_FROM_ENUM;
          }
        }
        // if it's not an object, it's probably a data type constructor
        else
        {
          return isDataTypeSupportedForObservation (possibleTransformationsDefinition);
        }
      }
      else
      {
        // it's a container object, i.e. StorePropertiesNamespaceInTemplate type
        return TransformationsDefinitionTypes.NAMESPACE_CONTAINER_OBJECT;
      }
    },

    /**
     * Generates transformation callbacks for properties that don't have them
     * defined explicitly (i.e. properties that are enums or marked as a data type,
     * e.g. three.js vector, number, etc.). By doing this, we obtain a complete
     * store definition.
     *
     * @param   {StoreDefinitionTemplate} storeDefinitionTemplate
     * @returns {StoreDefinition}
     * @private
     */
    _generateTransformationsInStoreDefinitionTemplate (storeDefinitionTemplate)
    {
      /**
       * @param   {StoreDefinitionTemplate|StorePropertiesNamespaceInTemplate} storeDefinitionTemplatePart
       * @returns {StoreDefinition}
       * @private
       */
      const _generateTransformations = (storeDefinitionTemplatePart) =>
      {
        for (let propertyName of Object.keys (storeDefinitionTemplatePart))
        {
          /**
           * @type {TransformationDefinitionType}
           */
          const transformationsDefinitionType = this._detectTransformationsDefinitionType (storeDefinitionTemplatePart, propertyName);

          switch (transformationsDefinitionType)
          {
            // the property at storeDefinitionTemplatePart[propertyName] is
            // actually a container object, i.e. StorePropertiesNamespaceInTemplate type
            case TransformationsDefinitionTypes.NAMESPACE_CONTAINER_OBJECT:
            {
              // go inside the namespace
              _generateTransformations (storeDefinitionTemplatePart[propertyName]);
            }
              break;

            case TransformationsDefinitionTypes.EXPLICIT_FUNCTIONS:
            {
              // no need to do anything, we have transformation callbacks
              // available
            }
              break;

            // the property is an enum, we will generate transformation
            // callbacks for it by inspecting its enum definition
            case TransformationsDefinitionTypes.GENERATE_FROM_ENUM:
            {
              /**
               * @type {EnumDefinition}
               */
              const enumDefinition = storeDefinitionTemplatePart[propertyName].transformations;

              // init empty object for generated transformations and immediately
              // assign it to the (relevant part) store
              const transformations = {};
              storeDefinitionTemplatePart[propertyName].transformations = transformations;

              // Now we will actually generate the transformations. However, we
              // need to do a several digging and safety checks before we can
              // do that...

              /**
               * @type {EnumInfo}
               */
              const enumInfo = EnumInfos.get (enumDefinition);

              if (!enumInfo)
              {
                console.error (`No enum info found for enum: `, enumDefinition);
                throw new Error ("No enum info found.");
              }

              const enumValueInfos = enumInfo.enumValueInfos;

              // find out which transformations are defined for the enum
              const enumInfoKeys = Object.keys (enumValueInfos);

              if (enumInfoKeys.length === 0)
              {
                throw new Error ("Enum info is empty.");
              }

              // pick e.g. the first enum value, defined transformation variants
              // should be same also for all remaining enum values of an enum
              const firstEnumValueTransformationVariants = Object.keys (enumValueInfos[enumInfoKeys[0]].transformations);

              ////////////////////////////////////
              // SAFETY CHECKS
              ////////////////////////////////////

              if (
                firstEnumValueTransformationVariants.includes (ValueVariantTypes.NORMAL) ||
                firstEnumValueTransformationVariants.includes (ValueVariantTypes.DESERIALIZATION)
              )
              {
                console.error (`Enum transformations must not define normal or deserialized variants of transformation - it's generated automatically. Please remove it from enum transformation definition, since it's likely a mistake. Property name '${propertyName}', enum reference: `, enumDefinition);
                throw new Error ("Enum transformations must not define normal or deserialized variant of transformation.");
              }

              if (firstEnumValueTransformationVariants.length === 0)
              {
                throw new Error ("Enum transformations are empty.");
              }

              const enumTransformationsVariantTypes = firstEnumValueTransformationVariants;

              ////////////////////////////////////

              // generate transformation function for each of transformations that
              // are defined on enum values
              for (let transformationType of Object.values (enumTransformationsVariantTypes))
              {
                Object.assign (transformations,
                  {
                    // transformationType = e.g. NORMAL, SHADER
                    // value = current raw value being assigned to the property in store, i.e. particular EnumValue in this case
                    [transformationType]: (value) =>
                    {
                      // use the value of the enum as a key into
                      // transformation definition of the enum
                      /**
                       * @type {EnumValueInfo}
                       */
                      const enumValueInfo = enumValueInfos[value];

                      ///////////////////////////////
                      // SAFETY CHECKS 1
                      ///////////////////////////////

                      // (is the given value a valid enum value of the enum?)

                      if (!enumValueInfo)
                      {
                        console.error (`Enum value info object for given value '${value}' isn't available. The value probably doesn't belong to the enum. Enum: `, enumInfo);
                        throw new Error ("Enum value info object for given value isn't available.");
                      }

                      ///////////////////////////////

                      /**
                       * @type {EnumValueTransformations}
                       */
                      const enumValueTransformations = enumValueInfo.transformations;

                      /**
                       * @type {EnumValueTransformation}
                       */
                      const enumValueTransformation = enumValueTransformations[transformationType];

                      ///////////////////////////////
                      // SAFETY CHECKS 2
                      ///////////////////////////////

                      if (typeof enumValueTransformation === "undefined")
                      {
                        // EnumValueTransformation for the enum value isn't defined,
                        // it's bad, it shouldn't happen, but don't throw an error
                        console.error (`No transformation found for given enum value '${value}', property name '${propertyName}'.`);

                        return "ERROR_transformation_not_defined";
                      }

                      if (enumValueTransformation.constructor === Function)
                      {
                        console.error (`Enum value transformation cannot be a function. Enum value '${value}', property name '${propertyName}', enumValueTransformation: `, enumValueTransformation);

                        throw new Error ("Enum value transformation cannot be a function.");
                      }

                      ///////////////////////////////

                      return enumValueTransformation;
                    },
                  });
              }

              Object.assign (transformations,
                {
                  // identity transform
                  [ValueVariantTypes.NORMAL]: (value) =>
                  {
                    return value;
                  },
                });

              Object.assign (transformations,
                {
                  // Deserialization of serialized enum values is a little bit
                  // tricky, since serialized values DO NOT equal to normal
                  // values. We have prepared dictionary for each enum that
                  // will help us with the conversion of serialized enum value
                  // to their deserialized (normal) form
                  [ValueVariantTypes.DESERIALIZATION]: (value) =>
                  {
                    /**
                     * @type {EnumDeserializationDictionary}
                     */
                    const enumDeserializationDictionary = enumInfo.enumDeserializationDictionary;

                    return enumDeserializationDictionary[value];
                  },
                });
            }
              break;

            case TransformationsDefinitionTypes.GENERATE_FROM_DATA_TYPE:
            {
              const dataType = storeDefinitionTemplatePart[propertyName].transformations;

              const valueVariantsToGenerateFromDataType = ValueVariantTypes;

              generateTransformationsFromDataType (storeDefinitionTemplatePart, propertyName, dataType, valueVariantsToGenerateFromDataType);
            }
              break;

            case TransformationsDefinitionTypes.EXPLICIT_FUNCTIONS_AND_DATA_TYPE:
            {
              const dataType = storeDefinitionTemplatePart[propertyName].transformations.dataType;

              const explicitlyProvidedTransformations = storeDefinitionTemplatePart[propertyName].transformations.transformations;
              const providedValueVariantTypesKeys = Object.keys (explicitlyProvidedTransformations);

              const valueVariantsToGenerateFromDataType = Object.assign ({},
                ...Object.entries (ValueVariantTypes).map (([enumIdentifier, enumValue]) =>
                {
                  // if the enum from ValueVariantTypes isn't found among the
                  // provided types, we include it
                  // IMPORTANT: necessary to use type coercion !=, since enumValue
                  // may be a number and elements in providedValueVariantTypesKeys
                  // are always strings (even though they may be really numbers
                  // as well)
                  if (!providedValueVariantTypesKeys.find (providedVariantType => providedVariantType == enumValue))
                  {
                    return {
                      [enumIdentifier]: enumValue,
                    }
                  }
                }));

              generateTransformationsFromDataType (storeDefinitionTemplatePart, propertyName, dataType, valueVariantsToGenerateFromDataType);

              // add explicitly provided transformations
              Object.assign (storeDefinitionTemplatePart[propertyName].transformations, explicitlyProvidedTransformations);
            }
              break;
          }
        }

        return storeDefinitionTemplatePart;
      };

      /**
       * Generates default value transformation callbacks for property based on
       * the data type. Transformations callbacks are generated only for specified
       * value variants.
       *
       * @param {StoreDefinitionTemplate} storeDefinitionTemplatePart                     part of the store definition template where the property is stored
       * @param {string}                  propertyName                                    name of the observed property in the store definition template
       * @param {ObservableType}          dataType                                        data type of the observed property
       * @param {ValueVariantTypes}       valueVariantTypesToGenerateTransformationsFor   object similar to ValueVariantTypes enum, but contains only those enums for which we shall generate transformation functions
       */
      function generateTransformationsFromDataType (storeDefinitionTemplatePart, propertyName, dataType, valueVariantTypesToGenerateTransformationsFor)
      {
        const dataTypeName = dataType.name;

        // init empty object for generated transformations and immediately
        // assign it to the (relevant part) store
        const transformations = {};
        storeDefinitionTemplatePart[propertyName].transformations = transformations;

        switch (dataType)
        {
          case Array:
          case Number:
          case String:
          case Boolean:
          {
            // in case of primitive value types, all transformations are
            // identity, i.e. the primitive value will always stay the same
            for (let transformationType of Object.values (valueVariantTypesToGenerateTransformationsFor))
            {
              Object.assign (transformations,
                {
                  // identity
                  [transformationType]: function identityTransformationForPrimitiveType (value)
                  {
                    return value;
                  },
                });
            }
          }
            break;

          ////////////////////////////////////
          // THREE.JS VECTOR/MATRIX
          ////////////////////////////////////

          case Vector2:
          case Vector3:
          case Vector4:
          case Matrix3:
          case Matrix4:
          {
            // is the transformation among those for which we shall generate?
            // (check for undefined is important, since ValueVariant enum value
            // can be 0 as well)
            if (typeof valueVariantTypesToGenerateTransformationsFor.NORMAL !== "undefined")
            {
              Object.assign (transformations,
                {
                  // identity
                  [ValueVariantTypes.NORMAL]: function identityTransformationForThreeJsDataType (value)
                  {
                    return value;
                  },
                });
            }

            // don't define shader transformation, three.js types
            // are usually passed as uniforms into shaders, and
            // three.js handles this by itself
            // if (typeof valueVariantTypesToGenerateTransformationsFor[ValueVariantTypes.SHADER] !== "undefined")
            // {
            //   Object.assign (transformations,
            //     {
            //
            //       [ValueVariantTypes.SHADER]: (value) =>
            //       {
            //         return value.toArray();
            //       },
            //     });
            // }

            if (typeof valueVariantTypesToGenerateTransformationsFor.SERIALIZATION !== "undefined")
            {
              Object.assign (transformations,
                {
                  [ValueVariantTypes.SERIALIZATION]: function serializationThreeJsDataType (value)
                  {
                    return value.toArray ();
                  },
                });
            }

            if (typeof valueVariantTypesToGenerateTransformationsFor.DESERIALIZATION !== "undefined")
            {
              Object.assign (transformations,
                {
                  [ValueVariantTypes.DESERIALIZATION]: function deserializationThreeJsDataType (value)
                  {
                    if (!value)
                    {
                      console.error (`Cannot deserialize Vector/Matrix - no object given. Property name '${propertyName}', store: `, this._observableStore);
                      throw new Error ("Cannot deserialize Vector/Matrix - no object given.");
                    }

                    // the three.js Vector and Matrix objects are always
                    // serialized in an array form
                    if (!Array.isArray (value))
                    {
                      console.error (`Cannot deserialize Vector/Matrix - the given object isn't an array. Given object: `, value);
                      throw new Error ("Cannot deserialize Vector/Matrix - the given object isn't an array.");
                    }

                    let threeJsDataType;

                    // we can use number of elements in passed array to detect
                    // what type does the array represents
                    // (alternatively we could do cases for each three.js
                    // vector/matrix in our switch, but this is nicer I think)
                    switch (value.length)
                    {
                      case 2:
                      {
                        threeJsDataType = Vector2;
                      }
                        break;

                      case 3:
                      {
                        threeJsDataType = Vector3;
                      }
                        break;

                      case 4:
                      {
                        threeJsDataType = Vector4;
                      }
                        break;

                      case 9:
                      {
                        threeJsDataType = Matrix3;
                      }
                        break;

                      case 16:
                      {
                        threeJsDataType = Matrix4;
                      }
                        break;

                      default:
                      {
                        console.error (`Cannot deserialize Vector/Matrix - unexpected number of elements in array of Vector/Matrix: ${value.length}.
                          Array: `, value);
                        throw new Error ("Cannot deserialize Vector/Matrix - unexpected number of elements in array of Vector/Matrix.");
                      }
                        break;
                    }

                    return new threeJsDataType ().fromArray (value);
                  },
                });
            }
          }
            break;

          default:
          {
            console.error (`No instructions how to generate transformations for given data type '${dataTypeName}'.
                You have probably forgot to write code for it.`);
            throw new Error ("No instructions how to generate transformations for given data type.");
          }
            break;
        }
      }

      ////////////////////////

      // The store definition template has became a store definition now.
      /**
       * @type {StoreDefinition}
       */
      const storeDefinition = _generateTransformations (storeDefinitionTemplate);

      return storeDefinition;
    },

    //////////////////////////////////////////////////////////
    // GENERATING OBSERVABLE STORE FROM STORE DEFINITION
    //////////////////////////////////////////////////////////

    /////////////////////////////////////
    // --- TYPEDEFS ---
    /////////////////////////////////////

    /**
     * Types of values that we can observe.
     *
     * @typedef {number|string|boolean|Array|Vector2|Vector3|Vector4|Matrix3|Matrix4} ObservableType
     */

    /**
     * Keys are names of property namespaces, e.g. "materialSettings",
     * "cameraSettings" and such.
     *
     * @typedef   {Object.<string,ObservableStorePropertiesNamespace>} ObservableStore
     */

    /**
     * Keys are names of properties in the current ObservableStorePropertiesNamespace.
     *
     * @typedef {Object.<string,ObservableStorePropertyDefinition>} ObservableStorePropertiesNamespace
     */

    /**
     * @typedef   {Object}                            ObservableStorePropertyDefinition
     * @property  {ObservableType}                    rawValue                            (shouldn't be accessed directly from outside)
     * @property  {SetValueOfObservable}              setValue                            public function that can be used to set a new value for the observed property
     * @property  {GetValueOfObservable}              getValue                            public function that can be used to get a value of the observed property
     * @property  {SubscribersOfProperty}             subscribers                         (shouldn't be accessed directly from outside)
     * @property  {ObservablePropertyValueVariants}   values                              (shouldn't be accessed directly from outside - use .getValue() for that)
     * @property  {Object.<ValueVariantType,boolean>} valuesUpToDateInfo                  information which tells us whether a transformation callback for corresponding value variant type was called, i.e. whether the corresponding value variant stored in .values is up to date or not; currently used mainly for detecting whether it's necessary to run serialization transformation in .serialize() or not
     * @property  {StorePropertyTransformations}      transformations                     (shouldn't be accessed directly from outside)
     *
     */

    /**
     * Object that holds different variants of the current observable property
     * value.
     *
     * @typedef {Object.<ValueVariantType,*>} ObservablePropertyValueVariants
     */

    /**
     * Function that is used to change value of observable property.
     * Note that the this will be bound manually in the code to
     * the ObservableStorePropertyDefinition.
     *
     * @typedef {function}        SetValueOfObservable
     * @param   {ObservableType}  value
     * @param   {boolean}         [innerPropertyWasUpdated=false]
     *
     * @this    ObservableStorePropertyDefinition
     */

    /**
     * Function that is used to get a value of observable property. The variant
     * of value which we want to get is passed as an argument; the argument
     * may be omitted, in that case, a normal value variant will be returned
     * (since it's the most usually desired one).
     *
     * Note that the this will be bound manually in the code to
     * the ObservableStorePropertyDefinition.
     *
     * @typedef {function}          GetValueOfObservable
     * @param   {ValueVariantType}  [valueVariantType]
     *
     * @this    ObservableStorePropertyDefinition
     */

    /////////////////////////////////////

    /**
     * Creates an ObservableStore object from store definition.
     *
     * @param   {StoreDefinition} storeDefinition
     * @returns {ObservableStore}
     * @private
     */
    makeObservableStore (storeDefinition)
    {
      const _this = this; // StoreCreation object

      /**
       * @function  SetValueOfObservable
       * @this      ObservableStorePropertyDefinition
       */
      function setValueOfObservable (value, innerPropertyWasUpdated)
      {
        ////////////////////////////////
        // SAFETY CHECKS
        ////////////////////////////////

        // the value is same, don't bother setting it
        // (we don't do this check if an inner property of observed object has
        // been updated, because the === compares by reference, and the reference
        // will always stay the same regardless of what we do with inner
        // properties of object; so the check )
        if ((this.rawValue === value) && !innerPropertyWasUpdated)
        {
          return;
        }

        ////////////////////////////////
        // UPDATING VALUE
        ////////////////////////////////

        // if we know that an inner property of observed property has been
        // changed (happens e.g. when we change .x of three.js vector), we know
        // we MUST NOT assign the new value)
        if (!innerPropertyWasUpdated)
        {
          if (value instanceof Object) // or use .constructor?
          {
            _this._ensureReferencesStaysSameOnSet (this, value);
          }
          else
          {
            this.rawValue = value;
          }
        }

        // generate variants of the new property value
        _this._transformValueToVariants (this);

        // notify subscribers of this property that it has changed
        //_this._notifySubscribers (this);
        StoreObservation._notifySubscribers (this);
      }

      /**
       * @function  GetValueOfObservable
       * @this      ObservableStorePropertyDefinition
       */
      function getValueOfObservable (valueVariantType = ValueVariantTypes.NORMAL)
      {
        return this.values[valueVariantType];
      }

      /**
       * This is a function which actually produces the ObservableStore object.
       * Since not each property inside store definition object is of
       * StoreDefinition type - it can also be of StorePropertiesNamespace type -
       * we have to proceed carefully.
       *
       * @param   {StoreDefinition|StorePropertiesNamespace} storeDefinitionPart
       * @returns {ObservableStore}
       */
      function createStore (storeDefinitionPart)
      {
        for (let propertyName of Object.keys (storeDefinitionPart))
        {
          // property definition (StorePropertyDefinition)
          //if (typeof storeDefinitionPart[propertyName].transformations !== "undefined")
          if (_this.isPropertyDefinitionObject (storeDefinitionPart, propertyName))
          {
            storeDefinitionPart[propertyName].rawValue = undefined;
            storeDefinitionPart[propertyName].values = {};
            storeDefinitionPart[propertyName].valuesUpToDateInfo = {};
            storeDefinitionPart[propertyName].subscribers = new Map ();
            storeDefinitionPart[propertyName].setValue = setValueOfObservable.bind (storeDefinitionPart[propertyName]);
            storeDefinitionPart[propertyName].getValue = getValueOfObservable.bind (storeDefinitionPart[propertyName]);

            if (storeDefinitionPart[propertyName].info && typeof storeDefinitionPart[propertyName].info.defaultValue !== "undefined")
            {
              // TODO [DEV] log
              console.log(`setting default value for '${propertyName}', will be '${storeDefinitionPart[propertyName].info.defaultValue}'`);
              storeDefinitionPart[propertyName].setValue (storeDefinitionPart[propertyName].info.defaultValue);
            }
          }
          // container object (StorePropertiesNamespace), not definition, go in
          else
          {
            createStore (storeDefinitionPart[propertyName]);
          }
        }

        // the return will actually "apply" only on the first call, which is what
        // we want, since in that case, it will be the entire store
        return storeDefinitionPart;
      }

      ///////////////////////////////////////

      /**
       * @type {ObservableStore}
       */
      const observableStore = createStore (storeDefinition);

      ///////////////////////////////////////

      return observableStore;
    },

    ////////////////////////////////////////////////////////////////////////////
    // EXECUTING TRANSFORMATIONS OF OBSERVED PROPERTY
    ////////////////////////////////////////////////////////////////////////////

    // (Didn't find a suitable section for this...)

    /**
     * Generates different variants of the observed property's value (i.e.
     * variant for shader, normal variant, ...).
     *
     * @param   {ObservableStorePropertyDefinition}   observedPropertyDefinition
     * @private
     */
    _transformValueToVariants (observedPropertyDefinition)
    {
      // execute all allowed transformations so we have values
      // for their value variants
      for (let [transformationName, transformationCallback] of Object.entries (observedPropertyDefinition.transformations))
      {
        // we execute only normal and shader transformations, serialization and
        // deserialization aren't necessary; we will execute them when we need to
        // (in .serialize() and .desrialize()), but that is not now

        // IMPORTANT: we use == here, since our enums are integers, but
        // .transformationName is string, so using === would cause false negatives
        if (
          (transformationName == ValueVariantTypes.NORMAL) ||
          (transformationName == ValueVariantTypes.SHADER)
        )
        {
          const transformedValue = transformationCallback (observedPropertyDefinition.rawValue);

          observedPropertyDefinition.values[transformationName] = transformedValue;
          observedPropertyDefinition.valuesUpToDateInfo[transformationName] = true;
        }
        else
        {
          observedPropertyDefinition.valuesUpToDateInfo[transformationName] = false;
        }
      }
    },

    ////////////////////////////////////////////////////////////////////////////
    // ENSURING IMMUTABILITY OF REFERENCES
    // DETECTING CHANGE OF INNER PROPERTIES
    ////////////////////////////////////////////////////////////////////////////

    /**
     * When an observed property isn't a primitive one, but Object-like like
     * number array, three.js Vector or similar, we want to make sure that
     * even if we're assigning a whole new object (i.e. whole new array, whole
     * new Vector, ...), the object stored in observable definition will remain
     * the same. It's important because if we would have replaced the object
     * with an entirely new one, it may break our code if we have passed such
     * object by reference across the application (since that references would
     * now point to a "dead", old value object /old value/); though unlikely
     * that this will happen given the current implementation of subscriber
     * system, one can never be sure.
     *
     * Also there's a problem with properties of Object-like objects. When we
     * don't want to set a new object entirely and just want to change some
     * of its inner properties (which is usually the case, e.g. we want to
     * change .x of three.js vector), we don't know about this change, since
     * we only detect changes in assignment to the whole object!
     *
     * have to make sure that we know about
     * this change.
     *
     * @param   {ObservableStorePropertyDefinition} observedPropertyDefinition
     * @param   {ObservableType}                    value                       the new value for the observed property
     * @private
     */
    _ensureReferencesStaysSameOnSet (observedPropertyDefinition, value)
    {
      // doesn't exist yet, we can assign the value right away
      if (!observedPropertyDefinition.rawValue)
      {
        observedPropertyDefinition.rawValue = value;

        this._ensureReferencesStaysSameOnChange (observedPropertyDefinition);
      }
      else
      {
        switch (observedPropertyDefinition.rawValue.constructor)
        {
          // we don't need immutability of reference for primitive types (well,
          // there's no such concept anyway)
          case Number:
          case String:
          case Boolean:
          {
            // nothing needs to be done, but we explicitly define this so we can
            // later in default case catch object-like observed property types
            // for which we forgot to define cases
          }
            break;

          // if the value is an array, make its reference immutable
          // (we cannot change individual elements of the array since
          // that wouldn't trigger observer/subscriber mechanism;
          // we have to assign a whole new one)
          case Array:
          {
            // different array assigned
            if (observedPropertyDefinition.rawValue !== value)
            {
              // this is necessary, otherwise inserting new values using .splice
              // would fail because of our safety guard against modification
              // of arrays (see _ensureReferencesStaysSameOnChange() )
              StoreObservation.turnOffStoreUpdateForProxiedObject (observedPropertyDefinition.rawValue);

              // this will replace contents of the array with contents
              // of the new array
              observedPropertyDefinition.rawValue.length = 0;
              observedPropertyDefinition.rawValue.splice (0, 0, ...value);

              StoreObservation.turnOnStoreUpdateForProxiedObject (observedPropertyDefinition.rawValue, false);
            }
          }
            break;

          // update three.js vector or matrix, while ensuring that reference
          // to vector or matrix stored in value stays the same
          case Vector2:
          case Vector3:
          case Vector4:
          case Matrix3:
          case Matrix4:
          {
            // (note: both three.js vector and matrix objects have similar API in
            // which we're interested in, i.e. they have .copy and .fromArray)

            // if the object is wrapped in proxy, take its unproxied variants
            // (this way, we won't inadvertently trigger .setValue calls when
            // .copy() and .fromArray() modifies inner x, y, z, w properties)
            const rawValueNoProxy = observedPropertyDefinition.rawValue._unproxiedRawValue || observedPropertyDefinition.rawValue;

            // we can pass new value either as a normal array, or
            // as a three.js vector/matrix
            if (value.constructor === Array)
            {
              rawValueNoProxy.fromArray (value);

              // modify value so it's actually vector/matrix - change
              // callbacks assume that they will receive three.js
              // vector/matrix instance as changed value argument, not
              // an array
              // Do NOT pass possibly unproxied version of raw value!
              // (it's a little sloppy to modify argument of a function, but
              // we need to do that! So beware that value argument is actually
              // an output argument as well in this case)
              value = observedPropertyDefinition.rawValue;
            }
            else
            {
              rawValueNoProxy.copy (value);
            }
          }
            break;


          default:
          {
            console.error(`You probably forgot to implement case for the given observable type: `, observedPropertyDefinition.rawValue.constructor);
            throw new Error("Unsupported observable type.");
          }
            break;
        }
      }
    },

    /**
     * When observed property is Object-like object (number array, three.js
     * vectors), there's a problem regarding its inner properties. When we don't
     * want to set a new object entirely and just want to change some of its
     * inner properties (which is usually the  case, e.g. we want to
     * change .x of three.js vector), we don't know about this change, since
     * we only watch for changes in assignment to the whole object! This isn't
     * a problem with properties that have primitive values because their change
     * is always carried out by an assignment of a whole new value, but it's not
     * the case with object-like properties.
     *
     * We solve this by wrapping all object-like properties in a Proxy object
     * that can detect when inner property of object-like property is changed.
     *
     * (Note: This is also the reason why our system doesn't support observation of
     * general Objects, since having possibly nested general Objects with several
     * levels would vastly complicate subscription mechanism
     * and implementation. Well, to be precise, we CAN observe general Objects,
     * that's not hard, but detecting changes in their inner properties IS hard.)
     *
     * The method should be called once, after the first assignment to the
     * observed property. It's called from ._ensureReferencesStaysSameOnSet().
     *
     * @param   {ObservableStorePropertyDefinition} observedPropertyDefinition
     * @private
     */
    _ensureReferencesStaysSameOnChange (observedPropertyDefinition)
    {
      const _this = this;

      ///////////////////////////
      // SAFETY CHECKS
      ///////////////////////////

      if ((typeof observedPropertyDefinition.rawValue === "undefined") || (observedPropertyDefinition === null))
      {
        console.error(`You must assign a value to a observed property before calling this function.`);
        throw new Error("Cannot ensure references will stay same on change - observed property has no value assigned yet.");
      }

      ///////////////////////////

      switch (observedPropertyDefinition.rawValue.constructor)
      {
        case Number:
        case String:
        case Boolean:
        {
          // nothing needs to be done, but we explicitly define this so we can
          // later in default case catch object-like observed property types
          // for which we forgot to define cases
        }
          break;

        case Array:
        {
          observedPropertyDefinition.rawValue = new Proxy (observedPropertyDefinition.rawValue,
            {
              set (target, key, value)
              {
                // TODO maybe we CAN allow changing number elements in this new implementation?
                // if we're trying to change some number element (i.e. index),
                // we throw an error - we don't want to allow
                // modification of individual element (you have to
                // assign a whole new array if you want to change
                // some element)
                // (see case below for _noStoreUpdate explanation)
                //if (!target.arrayBeingChangedArtificially && MiscUtils.isNumber (key))
                if (!target._noStoreUpdate && MiscUtils.isNumber (key))
                {
                  console.error(`Cannot modify property '${key}' of the object with the new value '${value}', because the object is immutable - probably for a good reason. Try not modyfing the object, instead assign a whole new. Object: `, target);
                  throw new Error("Cannot modify property of the object - the object is immutable.");
                }
                else
                {
                  return Reflect.set (...arguments);
                }
              }
            });
        }
          break;

        case Vector2:
        case Vector3:
        case Vector4:
        {
          /**
           * Object from store that is observed, whose (some or all) inner
           * properties are proxied, and .setValue() in store is called
           * whenever an inner property changes.
           *
           * @typedef   {Vector2|Vector3|Vector4|Array}     ProxiedObjectInStore
           * @property  {Boolean}                           _noStoreUpdate
           * @property  {ObservableStorePropertyDefinition} _observedPropertyDefinition
           * @property  {ProxiedObjectInStore}              _unproxiedRawValue            original object from store without the proxy wrapped around it
           */

          Object.defineProperties (observedPropertyDefinition.rawValue,
            {
              _noStoreUpdate:
                {
                  enumerable: false,

                  value: false,
                },

              // we need the reference to observed variable definition on the
              // object itself (useful for .turnOnStoreUpdateForProxiedObject())
              _observedPropertyDefinition:
                {
                  enumerable: false,
                },

              // used by ._ensureReferencesStaysSameOnSet(), to prevent
              // inadvertent calls of .setValue() when .copy() or similar
              // functions that access .x, .y, .z etc. are called
              _unproxiedRawValue:
                {
                  enumerable: false,

                  value: observedPropertyDefinition.rawValue,
                },
            });

          observedPropertyDefinition.rawValue = new Proxy (observedPropertyDefinition.rawValue,
            {
              set (target, key, value)
              {
                // when we're changing data fields of the vector...
                if ((key === "x") || (key === "y") || (key === "z") || (key === "w"))
                {
                  // perform standard action (changes the field)
                  const ret = Reflect.set (...arguments);

                  // if this flag is set to true, it means we have manually
                  // requested that this object won't notify store about its update
                  // (typically, the flag may be set at the beginning of some
                  // function /which repeatedly modifies x y z w fields/, which
                  // circumvents the problem with repeated calls of .setValue,
                  // see the IMPORTANT comment below; at the end of such section,
                  // we may do something like vector.copy (vector)
                  if (!target._noStoreUpdate)
                  {
                    // we invoke the setter method of the observed property, but we
                    // pass true as a second argument which denotes that only
                    // inner property of observed property was changed
                    observedPropertyDefinition.setValue (observedPropertyDefinition.rawValue, true);
                  }

                  // IMPORTANT:
                  // Be aware that when we call methods like .set, .normalize, .lerp and
                  // a lot of other methods that modify vector fields consecutively like
                  // .x = 7
                  // .y = 9
                  // .z = 10
                  //
                  // ... then when such function will be invoked, this set trap
                  // will be called 3 times (once for x, once for y, once for z),
                  // so the setValue will be called 3 times in a row.
                  // That also means that if property (i.e. vector) has change
                  // callback defined, it will be called 3 times as well.

                  // You can use .turnOffStoreUpdateForProxiedObject() and
                  // .turnOnStoreUpdateForProxiedObject() to get around this
                  // issue in some cases.

                  // Suppose now that we observe a vector.
                  // Ideally, you should strive to modify vectors that are
                  // observed as little as you can. When you have to, use
                  // a pattern like this:

                  // For code that is inside viewer part of app:
                  //
                  // turnOffStoreUpdateForProxiedObject(vector)
                  //
                  // ... computations that modify vector values ...
                  //
                  // // when vector will be no longer modified:
                  //
                  // vector.copy (newVector) // or vector.set (newX, newY, newZ)
                  // turnOnStoreUpdateForProxiedObject (vector)
                  //
                  // For code that is inside UI part of app:
                  // vector = newVector
                  //

                  return ret;
                }
                // perform standard action - we don't want to trigger
                // subscription notification when we change or add other
                // properties (which we shouldn't be doing by the way, but you
                // never know)
                else
                {
                  return Reflect.set (...arguments);
                }
              }
            });
        }
          break;

        case Matrix3:
        case Matrix4:
        {
          // We could have created a proxy similarly as we do with vectors,
          // but since matrix values are stored in .elements property and no one
          // in their sane mind should access and change it directly, we don't
          // create proxy.
        }
          break;

        default:
        {
          console.error(`You probably forgot to implement case for the given observable type: `, observedPropertyDefinition.rawValue.constructor);
          throw new Error("Unsupported observable type.");
        }
          break;
      }
    },
  };

////////////////////////////////////////////////////////////////////////////////

export {StoreCreation};
