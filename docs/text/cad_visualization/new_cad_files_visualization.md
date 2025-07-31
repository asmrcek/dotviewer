# New CAD files visualization

TODO merge with the older document somehow.

## Displaying CAD objects - rendering modes

We support multiple rendering modes for visualization of CAD model, all of them can be found in regular CAD programs:

 1. Wireframe
	 - only wireframes of objects are visible
 2. Wireframe (hidden lines)
	 - only wireframes of objects are visible, visibility of objects is respected (hard to describe, but for example if you have a bulding with a roof, you won't see objects inside that building through the roof; in Wireframe only mode, you would also see wireframes of whatever is inside the building, i.e. under the roof)
 3. Shaded
	 - meshes (objects) are displayed "classically", i.e. their shading is computed using an illumination model
 4. Shaded and wireframe
	 - same as Shaded, but wireframes of objects are visible a well
 5. Flat shaded
	 - similar to Shaded, but the color is always the same across the faces (simplified illumination model)
 6. Flat shaded and wireframe
	 - same as Flat shaded, but wireframes of objects are visible as well

## Displaying CAD objects - materials and colors

**Displaying meshes of objects**

We use MeshLambertMaterial for materials that are assigned to CAD objects (and LineBasicMaterial as materials for their wireframes, but more on that later). We don't use MeshPhongMaterial because we don't need specular stuff and we rather want to have better performance.

Using MeshLambertMaterial instead of MeshPhongMaterial comes with one disadvantage: it doesn't support flat shading (as of three.js r102). Because of this, we need to patch (hack) the material shader code (using three.js' .onBeforeCompile() method). I would normally use MeshPhongMaterial so we wouldn't have to hack shader code to have flat shading (even though the performance would be worse), but we have to hack shader code anyway. That's because CAD objects should be visualized with a "special" formula where SHADEDIF variable (from DXF/DWG format) specifies percent of diffuse and ambient light that should be used to illuminate the object.  To quote the DXF documentation of SHADEDIF:

```
Percent ambient/diffuse light, range 1 - 100, default 70
```

So, back to our explanation - this is the standard formula for illumination:

```
vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
```

> Note: totalEmissiveRadiance is the emissive color of the object, which is ambient color of CAD object.

However, we should use the following formula with SHADEDIF:

```
vec3 outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)*SHADEDIF + totalEmissiveRadiance*(1-SHADEDIF);
```

SHADEDIF is a number between 0 and 1 (0 = 0%, 1 = 100%). Since default value for SHADEDIF is 70%, it's value is 0.7. Moreover, most often the value of SHADEDIF isn't changed in CAD files, so we assume it's a constant (i.e. it's always 0.7). So, the formula we should use is:

```
vec3 outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)*0.7 + totalEmissiveRadiance*0.3;
```
However, this doesn't quite work as expected. It's better not to modulate ```totalEmissiveRadiance```, i.e. we actually use the following formula:

```
vec3 outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)*0.7 + totalEmissiveRadiance;
```
To account for emissive, we set ```.emissiveIntensity``` property on material (all three.js materials have this property) to a number between 0 and 1, in our case, to ```0.3```. We also have to make sure that we set emissive color of each created CAD standard material to the color of that material. Otherwise, we wouldn't get the desired "CAD-like rendering" we want.

**Displaying wireframes of objects**

Nothing fancy about displaying wireframes of CAD objects. We use LineBasicMaterial with "same" color as the material in which the regular CAD object (mesh) is rendered. However, the color shouldn't actually be the same - we need to darken (or lighten) it a little bit. That's because when we turn on flat shading, then wireframe wouldn't be visible if they had the exact same colors.
