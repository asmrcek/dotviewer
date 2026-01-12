import {
  Vector2,
  Vector3,
  Vector4,
  Matrix3,
  Matrix4,
} from "../../../../../node_modules/three/build/three.module.js";
//} from "three";

import {Enums} from "../enums/Enums.js";
import {Store} from "./Store.js";
import {ValueVariantTypes} from "../enums/EnumInfos.js";
import {SettingsStoreTemplate, rawInitialValuesSettingsSerialized} from "./SettingsStoreTemplate.js";
import {StoreObservation} from "./Store";

////////////////////////////////////////////////////////////////////////////////

const store = new Store({
  storeDefinitionTemplate: new SettingsStoreTemplate(),
  serializedStore: rawInitialValuesSettingsSerialized,
});

////////////////////////////////////////////////////////////////////////////////

class Material
{
  constructor ()
  {
    //////////////////////////////////////////

    // (for testing; simulation of uniforms in material)

    const uniforms =
      {
        pointSize:
          {
            // this shall get overwritten when we subscribe
            value: 9,

            type: "uniform",
          },


      };

    this.uniforms = uniforms;

    //////////////////////////////////////////

    // we probably want to init subscribed properties so we can have them in IDE...
    /**
     *
     * @type {number}
     */
    this.pointSize = null;

    this.pointShape = null;


    this.kunda = "jsem kunda";

    // function subscribeProperties2 (subscriber, subscriptionDefinitions)
    // {
    //   // register accessors
    //   for (let [propNameAliasForSubscription, subscription] of Object.entries (subscriptionDefinitions))
    //   {
    //     const propDescriptor = Store._subscribeProperty (subscriber, subscription.observedPropertyDefinition,
    //       {
    //         changeCallback: subscription.changeCallback,
    //       }, subscription.observedView);
    //
    //     Object.defineProperty (subscriber, propNameAliasForSubscription, propDescriptor);
    //   }
    //
    //   // fire change callbacks
    //   for (let subscription of Object.values (subscriptionDefinitions))
    //   {
    //     Store._fireChangeCallbackOfSubscriber(subscriber, subscription.observedPropertyDefinition);
    //   }
    // }

    StoreObservation.subscribeProperties (this,
      {
        pointSize:
          {
            defaultValue: 1.0,

            observedPropertyDefinition: store.getObservableStore().materialSettings.pointSize,
            observedView: ValueVariantTypes.NORMAL,

            changeCallback (newValues)
            {
              // we also can query this.pointSize instead of this.pointSize
              //uniforms.pointSize.value = newValues[VariantTypes.NORMAL];

              // TODO not available on init
              console.log("Setting new point size to: ", this.pointSize);

              console.log("Setting new point size to: ", newValues[ValueVariantTypes.NORMAL]);

              // possibly update shaders if we want by looking into newValues[VariantTypes.SHADER], whatever..
            }
          },

        pointShape:
          {
            defaultValue: Enums.MaterialSettings.pointShape.CIRCLE,

            observedPropertyDefinition: store.getObservableStore ().materialSettings.pointShape,
            observedView: ValueVariantTypes.NORMAL,

            // newValues = .values from the observed object prop
            changeCallback (newValues)
            {
              // we also can query this.pointSize instead of this.pointSize
              //uniforms.pointSize.value = newValues[VariantTypes.NORMAL];

              // TODO not available on init
              console.log ("this: ", this);
              console.log ("kunda: ", this.kunda);
              console.log ("Setting new point shape to: ", this.pointShape);
              console.log ("Setting new point shape to: ", newValues[ValueVariantTypes.NORMAL]);

              // possibly update shaders if we want by looking into newValues[VariantTypes.SHADER], whatever..
            },
          },

        // boxMatrix:
        //   {
        //     defaultValue: new Matrix4(),
        //
        //     observedPropertyDefinition: store.getObservableStore ().materialSettings.boxMatrix,
        //     observedView: ValueVariantTypes.NORMAL,
        //
        //     // newValues = .values from the observed object prop
        //     changeCallback (newValues)
        //     {
        //       console.log ("boxMatrix change cb: ", this.boxMatrix);
        //       console.log ("*boxMatrix change cb: ", newValues[ValueVariantTypes.NORMAL]);
        //     },
        //   },
      }
    );

    // Store.subscribeProperties (this,
    //   {
    //     pointShape_shader:
    //       {
    //         onlyObserve: true,
    //
    //         observedPropertyDefinition: store.getObservableStore ().materialSettings.pointShape,
    //         observedView: VariantTypes.SHADER,
    //
    //         // newValues = .values from the observed object prop
    //         changeCallback (newValues)
    //         {
    //           // we also can query this.pointSize instead of this.pointSize
    //           //uniforms.pointSize.value = newValues[VariantTypes.NORMAL];
    //
    //           // TODO not available on init
    //           console.log ("Xthis: ", this);
    //           console.log ("Xkunda: ", this.kunda);
    //           console.log ("XSetting new point shape to: ", this.pointShape_shader);
    //           console.log ("XSetting new point shape to: ", newValues[VariantTypes.SHADER]);
    //
    //           // possibly update shaders if we want by looking into newValues[VariantTypes.SHADER], whatever..
    //         },
    //       },
    //   }
    // );
  }
}



//////////////////////////////////////

var mat = new Material();

Object.assign (window,
  {
    store,
    mat,
  });

