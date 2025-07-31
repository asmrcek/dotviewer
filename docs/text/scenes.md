# Scenes

The application uses several scenes. Each scene contains different kind of objects and server different purpose, which we'll explain now.

## Main scene

The main scene is where a point cloud resides. Apart from point cloud, it may contain also some application objects (but only very few of them!), like limitbox wireframe or (limit)box faces, because we need those to be rendered such that they respect point cloud (depth testing).

Scene graph structure of the main scene is following:
```
scenePointCloud  
|
|
referenceFrame  
|
|
pointCloud
```
`scenePointCloud` is the main scene root, and it's an instance of three.js `Scene` object, nothing special here. `referenceFrame` is a node which makes it so that the world origin [0,0,0] lies exactly at the center of the point cloud's bounding sphere. Finally, `pointCloud` is the node with the point cloud itself; it must be children of the `referenceFrame` so the stuff with origin lying at the bounding sphere center works.

## Drawn Over Scene

Next, we have a drawn over scene. As the name suggests, it's drawn over the point cloud, which means it doesn't "respect" it, i.e. no depth tests against point cloud. We can say that the drawn over scene "doesn't know" about the main scene. Everything in the drawn over scene will be rendered on top of the main scene. This scene contains most of the application objects (graph nodes, glyphs, ...).

## Drawn Over Scene - Limitbox

The second drawn over scene contains only the limitbox (parts of it, to be precise - handles; wireframe is rendered in the main scene, see **rendering_optimizations.md** for more info). The reason why we don't put limitbox into the first drawn over scene is that the first drawn over scene is subject to clipping using three.js clipping mechanism (`THREE.WebGLRenderer.clippingPlanes`), and since the clipping planes are actually limitbox faces, the rendering of limitbox would be a little bit fucked up, so we need to have limitbox in a separate drawn over scene which is NOT subject to clipping. Although another objects (which we want to exclude from clipping) may be added to this drawn over scene as well, currently we only have (part of) limitbox here.
