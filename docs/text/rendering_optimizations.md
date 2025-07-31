# Rendering and optimizations

TODO write introduction

## Separate scene for point cloud and application objects

We split the scene into 2 scenes: the main scene (with point cloud) and the drawn-over scene (with application objects). There are several reasons for this: the first one is that this is necessary preparation for "Optimization: Rendering only if view changes" where we render the main scene only when it's needed - rendering of the point cloud (millions of points) is very intensive on CPU resources. Rendering of application objects (measurements, glyphs, ...) is cheap, so we can afford to render it each frame.  Another reason is that the user may choose to decrease resolution of the application to gain a speedup; if we had application objects in the main scene with point cloud though, they will be rendered in decrease resolution as well - but that's very bad (e.g. text glyphs became very distorted, line aliasing became very apparent) and we don't want that at all. Having application objects in the separate drawn-over scene allows us to render the main scene in a decreased resolution, and at the same time, render application objects (measurements etc.) in full, standard resolution.

## Optimization: Rendering only if view changes

The main rendering optimization we utilize is simple in concept: we just don't render the main scene (with point cloud) if the view didn't change, since rendering it is very demanding on CPU resources (remember, we're rendering millions of points). It would be a waste of resources, since exactly the same image would be rendered on the screen. This speeds up application significantly when the user isn't manipulating with the camera (navigation) view - most notable during measuring and interactions with UI. Without this optimization, the app may feel sluggish. With the optimization, since measurements and UI interactions is always smooth, the user experience is much, much better.

Although the concept is simple, the execution isn't so simple. We have to track (detect) all situations that change the view, and manually re-render the main scene. Here's a list of actions/events that should be tracked and the main scene should be re-rendered when they occur:

 - shader is recompiled
 - uniform is changed
 - background color is changed
 - set of visible nodes change
 - node finishes loading
 - camera (navigation) changes position, orientation, zoom, fov, etc. (in other words, when camera's matrix or projection matrix changes)
 - limitbox (or generally any box volume) is changed (changes position, size, or active state)
	 - both limitbox and (measurement) box volumes have some of their parts placed in the main scene, so we need to re-render the main scene every time limitbox or box volume change so we get a correct image (i.e. boxes respect point cloud and depths, e.g. if box is behind the point cloud, it will respect it and won't be rendered); more on this in the section **"Limitbox rendering with rendering optimizations"**
	 - also, limitbox may clip points, thus changing rendered image
 - ... generally all actions/events that somehow influence the view (i.e. the rendered image)

Needless to say, tracking those view changes is painful. **Shader** and **uniform** change tracking is easy (shader's are compiled by concrete function, uniform changes can be tracked by store watch callbacks). **Background color** can be tracked by store watch callback as well. Detecting change in **set of visible nodes** is a little bit harder, we have to remember the previous set, sort it by node names, and deep compare. A concrete function is called when node finishes loading, so that's easy. Camera and limitbox + box volumes are the real pain, though.

As for **camera**: we remember camera's world matrix and projection matrix from the last frame and deep-compare them with its current world and projection matrix. If we detect a change, a view must have changed. An alternative approach would be to track every single action/event/method that may change directly or even indirectly camera's world or projection matrix, but that's extremely difficult, so we don't do that.

Tracking of **limitbox** and **box volume** changes is easier than with camera since they have fewer properties than affect the view and also they're not changed that much. However, we decided to employ the same solution as with camera: we remember important properties of each limitbox/box volume (these are world matrix, visibility, and in case of limitbox its active state) and compare them with the current ones. It's easier and safer. Of course, if there were something like... I don't know, 1000? 10 000? box volumes in the scene, the solution would probably slow the application down. However, I think it's unlikely that such high number of box volumes would be present in the scene. So for now, this solution is sufficient.

## Problem: Limitbox rendering with rendering optimizations

The rendering optimization where we render main scene with point cloud only sometimes is a great one, but there's a problem if there are application objects in the main scene. Every time an application object should re-render (e.g. because we hovered with mouse over it), we have to render the entire main scene again. This hinders performance for example during measurements where the user is picking points, dragging graph nodes and such. You may say - alright, just don't put any application objects into the main scene, put them all in the drawn-over scene, problem solved. Unfortunately, that's not always possible. Consider the case of limitbox and box volumes in general: we want wireframe lines of limitbox to respect the point cloud, i.e. if a wireframe line is behind the point cloud, we don't want to render it. 

> Note: We will use terms limitbox and box volume interchangeably. They are practically identical. The only difference is cosmetic: limitbox has wireframes visible and box faces hidden (transparent in fact), box volume has wireframes hidden and box faces visible (partly transparent, colored).

If the limitbox was in the drawn-over scene, all wireframe lines would render, not respecting the point cloud (since the drawn-over scene just renders over the rendered image of the main scene - we can say that drawn-over scene doesn't even know that there is some main scene). At the same time, we DO NOT want box handles (for changing box resizing and moving) to respect point cloud - we want them to be always drawn over it.

> Note: Having wireframe lines (and box faces in case of box volumes) respect point cloud is important because it vastly improves feel for the 3D and orientation in the space, similar to like shadows improve perception of models in games. On the other hand, having box handles always visible is good from practical reasons - handles are quite small and if they're occluded by the point cloud, manipulation can be cumbersome.

By the way, the inverse solution - putting the entire limitbox to the main scene - also won't work well. Handles react to mouse events (they highlight itself), in having them in the main scene would mean that the entire main scene would need to be re-rendered. That's not the worst thing, though - the worst thing is that we would need to manually trigger the re-render in all such events and situations. That's almost unmaintainable and there's a huge error potential.

So, to sum it up: we have a box (limitbox), it has many objects in its scene graph, and we want some objects from that scene graph to be rendered in main scene alongside point cloud, and some objects to be rendered in drawn-over scene over the point cloud. That's a problem: three.js cannot natively render different objects of box scene graph in different scenes. It's just that this situation is kind of rare, so there's no built mechanism for it. An illustration of the situation where we cannot render like we want:

```
Object A (we want to render in scene 1)
|
Object B (we want to render in scene 2)
|
Object C (we want to render in scene 1)
```

The Object B is children of Object A, and Object C is children of Object B. Now, imagine we're currently rendering scene 1. The problem is with Object B. If we hide it (`ObjectB.visible = false`), then three.js won't render it - which is what we want, but it also won't render all its descendants. in this case Object C, and that's wrong.

Let's quickly go over some possible solutions:

 1. Duplicate scene graph in both scenes, turn visibilities on/off
	- in main scene, make wireframe and box faces visible, everything other (handles) hidden
	- in drawn-over scene, do the opposite: wireframe and box faces will be hidden, everything other visible
	- problem 1: wireframe lines (or box faces) cannot have children that should be rendered in drawn-over scene, and inversely: handles cannot have children that should be rendered in main scene.
		- this is actually not a problem in case of limitbox since its scene graph is not that complicated, but it is a problem in general (as demonstrated in the example with Objects A, B, C) and we may encounter it
	- problem 2: changes in scene graph
		- would need to reflect any change that are made in both scene graphs
 2. Duplicate scene graph in both scenes, replace objects that should be hidden by Object3D nodes
	- we can fix the problem 1 like this: don't hide objects that do not belong to the scene, instead replace them by Object3D that has same transformation matrix
		- this preserves the correct transformations in the whole scene graph (that's important! bear in mind that objects must have retain its parents so they are rendered at correct place), and makes the objects that do not belong to the scene not to be rendered (since the Object3D isn't renderable object, it has no geometry and material)


The second solution looks like it could work, but it would be a lot of work, and it didn't address the problem 2 - when scene graph would get changed, we would need to update both scene graphs. That would be a fucking pain and a very, very large potential for errors. Luckily, we have come up with a better solution!

**Solution:** The box scene graph won't be duplicated at all. It will live in drawn-over scene. The idea is that we *mark* some objects from box scene graph as "present in multiple scenes, but rendered only in one". We call the concept "**selective object rendering**", since we select in which scene the object should be rendered. 

So, we define (select) in which scene such object is rendered. We add the box scene graph as child to the main point cloud scene, but we won't use the standard three.js `Object3D.add()` method for that, since that would change `.parent` of scene graph (and would remove it from drawn-over scene), which we don't want. Instead, we just manually insert it into `.children` of main point cloud scene. 

Then, we register 2 callbacks on drawn-over scene: `onBeforeRender()` and `onAfterRender()`. In `onBeforeRender()`, we traverse the whole drawn-over scene and gather marked objects. If the marked object should be rendered in main scene, we'll need to make it hidden somehow. Now comes the important part, the trick: we CAN make the marked object hidden WITHOUT setting `.visible = false` (which we cannot do because then all descendants of that marked object would not be rendered, and that may be a problem if some of them should be rendered in drawn-over scene). Three.js `BufferGeometry` has `.drawRange` object with `.start` and `.count` properties that influence how many vertices of object are allowed to be drawn. `.start` is usually `0`, `.count` is usually `Infinity`. 

Guess what happens when we set `.count` to `0` as well? Yeah, the object isn't actually rendered. But as far as three.js is concerned, it's still "visible", so it will try to render it descendants, which is what we want. So, to recap: if the marked object was defined such that it should be rendered in main scene, we'll make it hidden by setting its `drawRange.count = 0` (remember, this happens during rendering of drawn-over scene). Before we do that though, we'll remember its original `.drawRange` values. In `onAfterRender()`, we iterate through all marked objects and restore their original drawRanges. When main scene is rendered, it will contain the box scene graph as children, so

This approach also solves the problem 2 we had with earlier solutions. Since the `onBeforeRender()` and `onAfterRender()` runs before each render, and since we restore drawRanges at the end of each `onAfterRender()`, we may modify scene graph freely and don't care about reflecting that changes anyway.

Back to the limitbox issue: It can be solved by the solution above. However, don't forget to correctly select rendering scene for all objects in the limitbox's scene graph. So:

 - make all objects in the limitbox's scene graph to be selectively rendered in the drawn over scene, except for the wireframe lines and box faces mesh
 - make wireframe lines and box faces mesh to be selectively rendered in the main scene
 - manually attach limitbox's scene graph node as child to the main scene
 
> Note: The process above is encapsulated in a convenience function
> configureForSelectiveRenderingInMainAndDrawnOverScene().

There's one little caveat with rendering of limitbox' wireframe lines (and generally with rendering of any application object in the main scene) you should be aware of: if the resolution of the renderer which we use for rendering main scene is decreased (which may happen if the user decides to save some performance and decrease the resolution from UI), the wireframe lines will be drawn in decreased resolution as well. So render application objects in the main scene only if you REALLY need it, like in the limitbox wireframe / box faces case.

**Related source code files:**

    SelectiveObjectRendering.ts
    BoxVolume.ts

