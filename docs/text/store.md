# Store

This chapter will explain how various non-pointcloud data (settings, measurements etc.) are managed. This management isn't trivial. We need to be able to serialize the data (so we can save them on the server, local storage or whatever), de-serialize them and hydrate application structures (so we can "load" the application "snapshot" from the server), and last but not least, we need to be able to manage the data realtime - react to changes in particular properties and such.

We use Redux for data management, so our key concepts (which aren't exactly ours) are immutability, one central object where all data live (store) and all that stuff. We won't explain all those (Redux) principles here, refer to [https://redux.js.org/](https://redux.js.org/) for more info.

## Key concepts

The 2 most important things, as was already mentioned, are the central object (**store**) and **immutability**. Using store in our 3D application isn't as easy as using it in a classic web application. The store shall contain easily serializable and de-serializable data, i.e. primitives and their arrays. However, our application uses a lot of objects like Vector3, Matrix4. We can't save them into the store like they are; we save them into the store as number arrays (calling Vector3#toArray etc.).  As you may guess, this have one important consequence: we need to ensure that the data in store and application structures are synchronized, i.e. have the same values.

> We'll often use words "store" and "state", sometimes interchangeably, which is actually wrong, since they're not the same thing. Redux store is an object which holds .state ("state") and contains .dispatch() method for executing actions and such. State is the actual object where the data is stored. In other words, store is an object that manages state. Just be aware of it that when we say that we need to update property in store, we actually mean that we need to update property in state (that is stored in store).

## Store and application structures synchronization

It's important to note that the data doesn't need to be, and often shouldn't be, synchronized at all times. Updating a property in store produces a new copy of the entire store, so we should be careful with updates. 

An example: limitbox has its matrix saved in the store (the matrix encompasses position, rotation and scale/size). The user can drag the limitbox around, which will cause it to change its position (and thus matrix). If the application runs at something like 60 frames per second and the user drags the limitbox for 3 seconds, a 180 store updates (and thus store copies) will be made. Copying a small store 180 times may not be a problem for small stores, but this approach won't scale up well. Moreover, 179 of those 180 updates are not important for us and "pollute" the "history" of store - we're interested only in the final result, i.e. in the final position of the limitbox, not in the intermediate positions. So, instead of blindly updating the limitbox matrix in the store each time, we update the matrix only once - at the moment when manipulation with the limitbox is finished.

It's also important to be aware of the "direction" of the synchronization, i.e. whether we changed value in application and now need to update the store (app -> store), or whether the value was changed in store (this is usually triggered by UI) and now we need update the application (store -> app). Most changes are in the store -> app direction, however, the are some exceptions.

**Store -> App synchronization**
These are the most common ones. It includes changes of various settings (e.g. change of point shape). The "trigger" is usually a UI action. Example:

User opens window with display settings
User changes point shape to square
[action for changing point shape to square is created and dispatched to the store]
[store receives the action, runs the conversionOptionsReducer and produces a new copy of the state (store) where point shape is square]

Ok, we have a new point shape value in store, but the application doesn't know about it. How do we achieve the synchronization? Simply: the Redux store provides a callback that is fired whenever some property in store is changed. It doesn't let us know which property did change, though. Luckily, there are some smart libraries that does that. We chose one of such libraries, added some convenience functions and build a "store watcher" mechanism. It works like this:

```
// PointCloudMaterial.ts
class PointCloudMaterial
{
  ...
  
  constructor(...)
  {
    ...
    
    const storeWatcher = new StoreWatcher (store);

    storeWatcher.watchChange (  
    {  
      selector: pointShapeSelector,  
      changeCallback: (newPointShapeValue) =>  
      {  
        // (do action necessary to achieve point shape change, e.g. change uniform with point shape/change #define with point shape/whatever)

        // note: we can also use pointShapeSelector (store.getState()) to get the new point shape value, but it's not necessary since we get the new value as an argument
      },  
      fireOnInit: true,  
      propertyName: "point shape selector in point cloud material",  
    });
  }

  ...
}

// Selectors.ts
const pointShapeSelector = (state) => state.options.materialSettings.pointShape;
```

We registered a store watcher callback in the point cloud material. It watches the store property defined by the `pointShapeSelector`, i.e. the property saved in the state at `.options.materialSettings.pointShape`. Whenever this property is changed, the callback is fired; this callback makes appropriate changes to application structures, thus achieving synchronization. Note the `.fireOnInit` property set to true - we often do this. It means that the callback is executed during its registration, which is useful for initial store -> app synchronization.

**App -> Store synchronization**
This direction of synchronization happens with limitbox, camera and measurements. The most important thing is to ensure we update "realtime changing" properties only at appropriate times (see the example with limitbox a few paragraphs above). Another important thing is the way how we dispatch action to the store for changing a property. We MUST NOT use the `store.dispatch()` method. We must use `storeWatcher.dispatch()` method, which wraps the store.dispatch() method with some additional logic. This logic is crucial for correct functioning of synchronization - back to the example with limitbox: The limitbox matrix can be updated both from the application (user drags the box) and UI (user can change the position from UI). This means that limitbox object in the application will need to have a store watcher callback (for limitbox matrix) registered. If we would use the regular `store.dispatch()` to update value in store, then after the store updates itself, the store watcher callback for limitbox will be executed as well! But we don't want that. Limitbox already has up-to-date value in its matrix. By using `storeWatcher.dispatch()` method for updating limitbox matrix in store, we ensure that when matrix is updated in the store, watcher callback in limitbox for the matrix is not fired.

from the serialization and de-serialization point of view. We'll talk about the store, which
