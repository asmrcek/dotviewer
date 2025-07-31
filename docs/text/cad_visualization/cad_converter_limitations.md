# CAD Converter limitations

The CAD Converter has some limitations, and thus there are some rules you should obey if you want to successfully convert and visualize a CAD model. This section lists those limitations and provides explanations.

**Object should always inherit color of its layer**
Objects in source CAD model shouldn't specify individual color, they should always be colored according to the layer they belong to. 

Why? First, having objects with different colors in the same layer makes it harder to optimize converted CAD model and degrades the quality of optimization, which may result in poor performance of visualization.

More importantly, it may also make it impossible to match objects to appropriate layers in some cases.

Example: CAD model with complex object structure (like REGIONS) where layer A-WALL has green color, and then there are some objects which belong to another layer A-DOOR (which has brown color) that specify their individual color as brown. Since we're not able to fully parse DXF files of CAD models with complex objects (we're only able to parse general info and info about layers such as their names and colors; we're not able to parse information about objects), our only chance is to rely on .ACADByObjectColor attached to each mesh in FBX file, which specifies color of the mesh.

> .ACADByObjectColor is not always attached to a mesh in FBX file, but luckily, for objects with complex structure, it often is.

If we obey the rule that all objects (meshes) that belong to one layer have the same color, we are able match objects (meshes) to corresponding layers, since we know for sure that if the mesh is green, it belongs to A-WALL layer. However, if there are meshes that are also green but belong to a different layer, we have no way of knowing that they actually belong to a different layer (to A-DOOR) and not to A-WALL!
