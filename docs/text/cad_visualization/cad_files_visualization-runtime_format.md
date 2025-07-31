# CAD files visuzalization - runtime format

## Motivation

In summer 2019, we decided to add a CAD visualization feature to the Dotviewer. The motivation for this was to be enable Dotviewer to be used as a visualization tool for CADs for the purpose of another G4D project, **Scan Manager**.

The CAD feature visualization is more of a proof-of-concept, rather than a full-fledged solution, so we say that the feature is experimental. The feature was successfully used during the presentation of the initial Scan Manager prototype for customers. However, in the end, we decided not to pursue it further and rather integrate a third-party solution from Autodesk (and later Trimble).

This file explains our approach to obtain suitable runtime format for CAD files in order to be able to visualize them in Dotviewer. To get the full picture, it also describes the requirements we had on the visualization. It explains the problems we encountered and the solutions we explored.

## Functionality

Assumptions:
- CAD file comes from some CAD program, e.g. **Revit**

The following functionality is mandatory:
 - Display contents of CAD file in 3D
   - be able to navigate through the 3D
     - rotate, zoom etc.
 - Objects should be colored
   - either in their own color (if it's defined in CAD file),
   - or in color according to the layer they belong to
 - Layers can be turned on/off
 
 The following functionality is highly desired:
 - Picking of CAD objects
   - be able to click on a CAD object and display its name, layer info etc.
   - visual highlighting of picked objects

## Problem

3D formats like DAE, 3DS, FBX, OBJ and similar are easy to display because they contain meshes (= they're composed of triangles). They formats are runtime formats. That's not the case with CAD files (DWG, DXF), because their purpose is fundamentally different ‒ they're not used primarily for rendering, but rather for "computing". Unlike mesh formats, CAD files don't contain triangulated models, which is a necessity for displaying in 3D. Unfortunately, there is no such format that would contain both CAD information and a triangulated 3D mesh.

What it means for us is, that we somehow need to obtain a triangulated 3D model of a CAD file and at the same time, be able to link 3D meshes (from the triangulated 3D model) to their corresponding original CAD objects, in order to be able to access their CAD information and know in which color a mesh should be drawn, which meshes should be visible when a layer is turned and so on.

### CAD runtime format vs Point cloud runtime format

For point clouds, runtime formats solves 2 issues of a original point cloud file ‒ large size and performance limitation of browsers. The runtime format consists of many small files, which are "streamed" as the user browses throgh the model.

In case of CAD runtime format, things are a little bit easier:
- size isn't that much of a big problem
  - the average size of the usual 3D CAD file is around 40MB
  - this means that the CAD runtime format doesn't need to consist of many files like in the case of point cloud, it can be just a single file, which is downloaded at the application start
    - the user has to wait at the application start a little bit, but it's bearable 
- performance of CAD visualization is less of a problem
  - performance may still pose a problem ‒ rendering of thousands of (small) objects is slow, but there are multiple approaches how to solve this, so really it isn't so bad

For a production-grade CAD visualization, CAD runtime format should work similarly to point cloud runtime formats, i.e. be "stream-based" and consist of many files, to solve both size and performance issues. As mentioned, these issues aren't that bad with CADs as are with point clouds, but for a production-grade visualization, they should be solved.

**We don't aim for production-grade CAD visualization.**

## The solution idea

It's usually possible to export a CAD file (from a CAD program like Revit) into some 3D mesh format and obtain its triangulated 3D model. Then, all we need is to link ("*match*") 3D meshes from triangulated 3D model to CAD objects from CAD file. For that, we need to parse the original CAD file for the CAD information.

## The solution in practice

We'll export CAD file to FBX format to obtain a triangulated 3D model, and we'll use DXF format (which we either have, or it can be exported from CAD program) for the CAD information.

> Note: It wasn't mentioned, but the solution will be written in Node.js (JavaScript/TypeScript), since that's what we have the most experience with.

### Why DXF and not DWG instead?

Because DWG is closed, proprietary format of Autodesk, so working with it is pretty hard. Freeware programs doesn't support it in most cases, same goes for parsing libraries, and parsing it ourselves would be a nightmare. 

DXF can be considered as DWG's "open" variant, it's kinda well-documented and there are free programs and libraries that can work with it. We can also parse it ourselves, though parsing it completely would be also very hard and unfeasible in our case. Luckily, there are free libraries that support DXF parsing and even though they usually don't extract all the data, it's sufficient. If there's some data we need and it wasn't parsed, we can parsed it ourselves. More on that later.

### Why the need for FBX?

As said before, we need it for a triangulatd 3D model. It is possible to do without FBX ‒ in theory, we can construct the triangulated 3D model ourselves from DXF. However, that would be pretty complicated. We have found no free libraries that could convert DXF (or DWG) to a triangulated 3D model. We have also tried the most obvious way, i.e. import CAD file into **Blender** (version 2.79b) and export as a  triangulated 3D model, but importing sample DXF into it crashes the whole program (it becomes unresponsive), so the conclusion is that we're fucked in this regard 😥.

> Note: Available production-grade solutions for displaying DWG/DXF use SDK like the one from https://www.opendesign.com/products/drawings. As far is I know, the authors had to reverse-engineer the DWG/DXF, and then they were able to create the SDK. It must have took a ton of time and personnel, so it's not surprise it's a paid product (and quite expensive, at least for our use case).

## Solution 1: Matching FBX and DXF (failed)

The first solution we tried did work, but only partly. Soon we found out it doesn't work reliably for all models. 

The solution's algorithm was created after careful observation of the structure of exported FBX files. The algorithm tried to match meshes in FBX to their "CAD counterparts" in DXF and relied on a presence of a few specific attributes in FBX. Unfortunately, as already mentioned, we found that the algorithm doesn't work for every model, because the specific attributes it relied on were sometimes missing in the exported FBX.

Even though the solution isn't working reliably, we still leave its explanation here for reference purposes.

### Expectations/Constraints for our solution

We expect that a CAD file is available in **Autodesk Revit** and the desired DXF and FBX for the CAD file are exported from Revit. It's unclear at this time whether our approach to processing of CAD file would work with DXF and FBX exported from another software, since we didn't try that. It should work too, but it depends on how the exported FBX looks like, because we assume that CAD objects in FBX retain their ID ("**dxfId**", more on that later).

### Linking meshes to CAD objects

**Three.js FBX Loader** outputs scene graph corresponding to the CAD model, which is all good and nice, but it doesn't contain information which object belongs to which layer, which is kind of very important. Fortunately, it's possible to deal with ‒ we have to link (*match*) objects (called "entities" in CAD) from scene graph to entities in parsed DXF. Parsed DXF is obtained with the help of [dxf-parser](https://github.com/gdsestimating/dxf-parser) NPM module.

To see an example of how parsed DXF looks (when we talk about parsed DXF, we mean JSON output from **dxf-parser)**, see [parsed_dxf_example.md](parsed_dxf_example.md) file. We won't go into much detail about the structure (it's quite self-explanatory). The most important thing for us are:
 - `parsedDxf.tables.layer.layers` object that contains a record for each layer with information about it (for example, color of layer A-WALL is stored in `parsedDxf.tables.layer.layers["A-WALL"].color`).
   - we look here to find out the correct color of a layer
 - `parsedDxf.entities` array that contains info objects for all CAD objects
   - we inspect `.name` property of entity objects stored in the array (more on this below)

> An interesting (but probably not useful) observation: CAD blocks are stored in `parsedDxf.blocks`, and entity names can only come from "inheriting" block names. In other words, if entity has name "dick", we can be sure there's a block with name "dick". Also, there may be multiple entities with "dick" name, but only one block with "dick" name.

The linking is possible due to the fact that objects in FBX retain their original DXF names to some degree and, more importantly, their names contain number ID (we call this **dxfId**) that identifies the object in the original DXF. We can use **dxfId** to find information about the object in parsed DXF. In some cases, parsed DXF doesn't contain information about object with given **dxfId** ‒ in that case, we can search original DXF for this id and get the job done.

The following table demonstrates how a name from original DXF file is "transformed" by ```dxf-parser``` and FBX. The **dxfId** (**283003**) is highlighted in **bold**.

|Name source        | Name value
|--                 |--
|Original DXF name  | "Stěna2 - Stěna2-**283003**-3D Celý objekt ZAO"
|Parsed DXF name    | "Stěna2 - Stěna2-**283003**-3D Celý objekt ZAO"
|FBX mesh name      | "Stěna2 Stěna2 [283005]"
|FBX geometry name  | "Stěna2 Stěna2 [283005]_[**283003**] Geometry"

Explanations for the table:
 - Original DXF name = name written in DXF file with CAD model parsed
 - DXF name = name written in output of ```dxf-parser``` 
 - FBX mesh name = name of mesh in scene graph produced by FBX Loader
   - this name is stored in FBX file
   - FBX loader that produces three.js scene graph will assign the name to meshes in scene graph
 - FBX geometry name = name of geometry that is attached to FBX mesh above
   - this name is stored in FBX file (beware: it's slightly different than FBX mesh name!)
   - FBX loader that produces three.js scene graph assigns the name to geometries owned by meshes in scene graph
 
> Note: We sometimes use terms FBX and FBX Loader interchangeably, since FBX Loader doesn't modify the object names, it just reads them from FBX file.

```dxf-parser``` doesn't alter object names at all. FBX, however, does 🙄. Some CAD objects are actually "instanced" (think of a street lamp ‒ its geometry is always the same, but we may have multiple street lamps positioned at different places), FBX assigns an unique name to each CAD object. The name consists of transformed DXF name (we'll call this **fbxGeoName**; how the DXF name is transformed into **fbxGeoName** will be explained) and unique mesh id (**dxfUniqId**) which is actually written in the original DXF as well (more on that later). Names of mesh geometries consist of transformed DXF name, **fbxId** and ‒ most importantly ‒ original **dxfId**. See the structure below:

```
fbxGeoName      dxfUniqId dxfId
 |              |        |    
“Stěna2 Stěna2 [283005]_[283003] Geometry”
```

The process of linking is straightforward: for each mesh, we look at name of its geometry, parse **dxfId** from it, and then search parsed DXF records for a record with a name that contains the **dxfId**. Such record contains information about the CAD object that corresponds to the mesh, and we can easily read info about layerId, possible explicit color etc. from it.

#### **Linking when dxfId is missing**

Unfortunately, not all meshes have geometry names with **dxfId**. Some of them have only **dxfUniqId**, for example:

```
fbxGeoName                  dxfUniqId 
 |                           |            
“Základní stěna Obecné, 100 [1023060] Geometry”
```

That's a problem, because parsed DXF by ```dxf-parser``` doesn't have record for it. So, what we have to do is to look into the DXF file ourselves. We will search the DXF (from the beginning) for the **dxfUniqId**.

An excerpt from DXF file (`ZAO_obal_ciste_3D_pohled_3D_cely_objekt_ZAO.dxf`, we appended line number and semicolon before each line for easier identification):

```
3122424:{
3122425:1070
3122426:     3
3122427:1000
3122428:-2000946
3122429:1002
3122430:}
3122431:  0
3122432:POLYLINE
3122433:  5
3122434:1E9FF
3122435:330
3122436:70
3122437:100
3122438:AcDbEntity
3122439:  8
3122440:A-WALL // <-- layerId
3122441:100
3122442:AcDbPolyFaceMesh
3122443: 66
3122444:     1
3122445: 10
3122446:0.0
3122447: 20
3122448:0.0
3122449: 30
3122450:0.0
3122451: 70
3122452:    64
3122453: 71
3122454:     8
3122455: 72
3122456:     2
3122457:1001
3122458:REVIT
3122459:1002
3122460:{
3122461:1070
3122462:     1
3122463:1000
3122464:1023060 // <-- dxfUniqId
3122465:1002
3122466:}
3122467:1002
3122468:{
3122469:1070
3122470:     5
3122471:1000
3122472:343862 // <-- dxfDictId (will be explained)
3122473:1002
3122474:}
3122475:1002
3122476:{
3122477:1070
3122478:     4
3122479:1000
3122480:25
3122481:1002
3122482:}
3122483:1002
3122484:{
3122485:1070
3122486:     2
3122487:1000
3122488:-2000011
3122489:1002
3122490:}
3122491:  0
3122492:VERTEX
3122493:  5
3122494:1EA00
3122495:330
3122496:1E9FF
3122497:100
3122498:AcDbEntity
3122499:  8
3122500:A-WALL
3122501:100
3122502:AcDbVertex
3122503:100
3122504:AcDbPolyFaceMeshVertex
3122505: 10
3122506:-28889.090131
3122507: 20
3122508:-18719.055084
3122509: 30
3122510:429.000013
3122511: 70
3122512:   192
3122513:  0
3122514:
```
You can see that we found **dxfUniqId** at line 3122464. Unfortunately, it seems there's no reliable way to find out to which parsed DXF record this object belongs. However, since we're interested mostly in **layerId**, it isn't such a big problem. The **layerId** is here a few lines above, at line 3122440. It seems that **layerId** is always surrounded by a block of lines that look like this:

```
3122438:AcDbEntity //              entityLineIdx (will be explained)
3122439:  8        //              entityLineIdx+1
3122440:A-WALL     // <-- layerId, entityLineIdx+2
3122441:100        //              entityLineIdx+3
```

So when we found **dxfUniqId** line, we then search up from that line until we find line with "AcDbEntity" string (lets call this **entityLineIdx**). Then we check whether the **entityLineIdx**+1 line has "xx8" on it (x denotes space, there are 2 spaces but it renders as a single one in docs if we write it as literal space character, so we denote it like this) and whether **entityLineIdx**+3 line has "100" on it. If yes, then we extract **layerId** from **entityLineIdx**+2 line.

You may have noticed a new variable called **dxfDictId** with the value of 343862 in the excerpt before. If we search the DXF file from the end, we encounter a block of lines like this:

```
3133170:283093
3133171:  1
3133172:stěna4 : stěna1
3133173:  1
3133174:283397
3133175:  1
3133176:Základní stěna : Obecné, 350 : Obecné, 350
3133177:  1
3133178:300568
3133179:  1
3133180:Základní stěna : Obecné, 170 : Obecné, 170
3133181:  1
3133182:325388
3133183:  1
3133184:ZAO dveře_jednokřídlé_plné : 800x2000
3133185:  1
3133186:338197
3133187:  1
3133188:M_Pevné : 1100 x 1800mm
3133189:  1
3133190:342337
3133191:  1
3133192:M_Pevné : 1100 x 1100mm
3133193:  1
3133194:342927
3133195:  1
3133196:Základní stěna : Obecné, 180 : Obecné, 180
3133197:  1
3133198:343862 // <-- dxfDictId
3133199:  1
3133200:Základní stěna : Obecné, 100 : Obecné, 100 // <-- dxfDictName
3133201:  1
3133202:346172
3133203:  1
3133204:Základní stěna : Obecné, 400 : Obecné, 400
3133205:  1
3133206:365213
3133207:  1
3133208:Dveře, dvoukřídlé, hladké, panel : 1500 x 2000mm
```

2 lines below the line with **dxfDictId**, there's a **dxfDictName** which is actually a "basis" from where the name of geometry that has only **dxfUniqId** comes from. The name of geometry is "Základní stěna Obecné, 100 [1023060] Geometry" and the basis is "Základní stěna : Obecné, 100 : Obecné, 100", so how did geometry get its name? Read below.

#### **Transformations of FBX names**

It turns out that when CAD file is exported into FBX, names are transformed. How exactly? We'll now list observed patterns, and below is an example of some names. As you will see, the way how names from DXF are transformed aren't 100% clear to us and it would probably require more thorough investigation. So, the example:

```
DXF name: "Dveře_ dvojité_ GAK - 1750 x 2200mm-1023958-3D Celý objekt ZAO"
FBX mesh: "Dveře,_dvojité,_GAK_1750_x_2200mm_1024073"
FBX geo : "Dveře, dvojité, GAK 1750 x 2200mm [1024073]_[1023958] Geometry"

// DXF name in the following example is actually dxfDictName, it's not present anywhere else in the DXF than near the end
DXF name: "Základní stěna : Obecné, 100 : Obecné, 100"
FBX mesh: "Základní_stěna_Obecné,_100_1023060"
FBX geo : "Základní stěna Obecné, 100 [1023060] Geometry"
```

Now the observed patterns:
- FBX geometry name ‒ transforms DXF name in the following way:
  - DXF name "suffix", i.e. part that starts with dash and **dxfId**, is removed (e.g. "-1023958-3D Celý objekt ZAO")
  - underscores ("_") are replaced by commas (",")
  - if there's a dash (" - ") or underscore (" _ ") with spaces around them from both sides, its removed
  - if both **dxfUniqId** and **dxfId** is available, it's appended to the end of the name, i.e. " [dxfUniqId]\_[dxfId]", where **dxfUniqId** and **dxfId** are number IDs, e.g. "Dveře, dvojité, GAK 1750 x 2200mm [1024073]_[1023958] Geometry")
  - if only **dxfUniq** is available, then only that is appended, like "Základní stěna Obecné, 100 [1023060] Geometry"

- FBX mesh name ‒ transforms FBX geometry name in the following way:
  - spaces (" ") are replaced by underscores ("_")
  - only **dxfUniqId** is appended to the end, and a little differently, i.e. no square brackets, just something like "_1024073"

It seems that FBX replaces "dangerous" characters like commas, dashes, semicolons and such since it may pose a problem if such characters would appear in a name. For the purposes of picking and displaying name, for meshes that have only **dxfUniqId** and we don't have parsed DXF record available for them with original DXF name, it's probably best if we just remove the "[1024073]_[1023958] Geometry" suffix from FBX geometry name and display that as a name rather than look ourselves into DXF file and find **dxfDictName**.

> Note: To observe the relationship between DXF names and FBX mesh and FBX geometry names, the easiest way is to open three.js editor [three.js editor](https://threejs.org/editor/), import the FBX here and inspect the scene tree. Also open original DXF in some text editor (e.g. Notepad++) so you can search for **dxfId** and **dxfUniqId** in it to find out the original DXF name.

## Solution 2: Exporting several FBX from Revit

> TODO write about it

## Displaying CAD model

> TODO: Extract to another file (along with the new text in new_cad_files_visualization.md)

Average (tested) CAD model has about ~ 2000 meshes and 1 500 000 triangles. In the three.js scene graph we obtain from FBX Loader, each mesh also has its own material (a "dummy" one, since FBX we obtain is without colors). Some geometries are shared across multiple meshes, but that doesn't happen much.

If we display the scene naively, we get around 15 FPS, which is not very good. The triangle count isn't a problem - GPUs are optimized to handle very large count of triangles. The problem is a high count of WebGL draw calls and material switches:

Draw calls: O (cntMeshes) ~ O (2000) for our example
Material switches: O (cntMeshes) ~ O (2000) for our example

We have to optimize. First, we'll optimize material usage. All meshes in a layer will use the same material (a layer material). This isn't good just for the optimization, it's also practical - if we want to turn on/off the layer OR just adjust its transparency, we need to simply modify the layer material and all meshes of the layer will render (or not render) accordingly. There are usually about ~30 layers, so we decrease the number of material switches dramatically.

> It's true that if a mesh is colored explicitly, it will need to have its own material and that material cannot be shared. But it's not very common, so we can count with the fact that number of materials equals to number of layers.

Now, we optimize draw calls. Having hundreds/thousands of draw calls is the performance killer. Luckily for us, our scene is static - it doesn't ever change (it's not a game with stuff moving around). That is extremely convenient! We can merge meshes that use same material (i.e. meshes from the same layer) into one huge mesh. That's it, that's the trick. The FPS skyrockets and we celebrate.

The disadvantage is that as far as rendering goes, we don't have individual meshes anymore, we have merged (big) meshes whose parts are usually all around the scene, so frustum culling becomes way less effective. But that doesn't matter very much, since often we see the entire scene anyway - in which case, frustum culling saves us nothing. And even in the case when we see only a little part of scene, the mesh merging is worth it. The bigger disadvantage is that picking of individual meshes and highlighting them becomes harder, but that can be solved quite easily (will be explained later in **Picking CAD model section**).

The time complexity of rendering after our optimizations is:

Draw calls: O (cntMaterials) ~ O (30) for our example
Material switches: O (cntMaterials) ~ O (30) for our example

We may take it one step further and merge the merged mesh into one humongous mesh, but it's really not necessary - it doesn't matter if we have 1 draw call or O (cntMaterials) draw calls when cntMaterials is less than, say, 100, which it is.

## Picking CAD model

We want to be able to pick CAD objects from CAD model (i. e. 3D meshes from the triangulated 3D CAD model). The question is whether to do that "traditionally" using a separate picking pass (i. e. assign an unique cadPickingId to each 3D mesh and render all triangles that belong to the mesh in color corresponding to that id) or whether use three.js raycasting only.

> Using three.js raycasting naively results in linear complexity, since three.js just tests all meshes sequentially; well, it first tests against a mesh's bounding box and only then it tests against all its triangles, so the time complexity is something like O (cntMeshes + avgTestedBoundingBoxes * avgTrianglesPerMesh).
> If we would build some acceleration data structure above the bounding boxes (like 3D AABB Tree, as explained later in **"Displaying CAD model alongside point cloud (concept)"**), then complexity can be reduced to something like O (avgIntersectedBvhNodes + avgBoundingVolumesInBvhLeafNode*avgTrianglesPerMesh), which I approximate to be 2-3 times faster in practice than naive solution.

I really don't know at this point. Not having to do a picking pass would be definitely more comfortable, though. But in the end, maybe it will be easier than to deal with 3D AABB Tree :) One important side note: even with a picking pass, we would still need to do a little raycasting - we would need to raycast all triangles of the picked mesh so we can obtain exact intersection point on a mesh surface; that way, we have a 3D point and we can use measurements even on CAD objects! Our measurement system doesn't care from where a point comes from, it just receives 3D location and that's it. Another important note is that if we were to use three.js raycasting only, we would need to be able to link the triangle intersected during the raycasting to its 3D mesh, but we'll need to do that anyway (see the **Highlighting of a picked CAD object (3D mesh)**), so it's not an issue.

**Highlighting of a picked CAD object (3D mesh) - computation**
Highlighting of a picked 3D mesh is straightforward if we know which mesh was picked, right? We just draw it differently (e. g. assign material with a different opacity). However, given the fact that we optimize rendering performance by merging meshes together, the situation becomes a little harder (but fortunately not that much). The nice thing about three.js raycasting is that it gives us, apart from exact hit point location on the intersected triangle of the 3D mesh), also index of the face (faceIndex) which was intersected in context of the intersected. In other words, it gives us index of the triangle that was hit in the merged mesh. All that's left is to link triangles of individual meshes in the merged mesh back to the original meshes.

How to link triangles back to their meshes? That's easy. We'll do that during the creation of a merged mesh. Remember that merged mesh is created simply by sequentially adding (merging) a new mesh into the merged mesh, i.e. the process looks like this - example when we have three meshes (A with 4 triangles, B with 2 triangles, C with 1 triangles):

```
*** Before merging: ***
mergedMesh = []
meshesToMerge = [[tri0_A, tri1_A, tri2_A, tri3_A], [tri0_B, tri1_B], [tri0_C]]

*** After merging mesh A: ***
mergedMesh = [tri0_A, tri1_A, tri2_A, tri3_A]
meshesToMerge = [[tri0_B, tri1_B], [tri0_C]]

*** After merging mesh B: ***
mergedMesh = [tri0_A, tri1_A, tri2_A, tri3_A, tri0_B, tri1_B]
meshesToMerge = [[tri0_C]]

*** After merging mesh C: ***
mergedMesh = [tri0_A, tri1_A, tri2_A, tri3_A, tri0_B, tri1_B, tri0_C]
meshesToMerge = []
```

The merged mesh has 7 triangles. You can observe by looking at the merged mesh that the triangles were simply concatenated together into a single array. That's the crucial thing! We just need to remember at which index (in the merged mesh) triangles of an original mesh start, and at which index they "end". In our case:

```
Mesh A: triangles at 0 to 3
Mesh B: triangles at 4 to 5
Mesh C: triangles at 6 to 6
```

I hope the idea is clear, so onto the implementation:

```
*** Before merging: ***
mergedMesh = []
meshesToMerge = [[tri0_A, tri1_A, tri2_A, tri3_A], [tri0_B, tri1_B], [tri0_C]]
triangleToOriginalMeshMapping = {}
curTriangleIdx = 0

*** After merging mesh A: ***
mergedMesh = [tri0_A, tri1_A, tri2_A, tri3_A]
meshesToMerge = [[tri0_B, tri1_B], [tri0_C]]
(curTriangleIdx is still 0 now)
triangleToOriginalMeshMapping =
{
  [curTriangleIdx]: mesh A // 0: mesh A, since currently curTriangleIdx = 0
}
curTriangleIdx += 4 (number of mesh A triangles)

*** After merging mesh B: ***
mergedMesh = [tri0_A, tri1_A, tri2_A, tri3_A, tri0_B, tri1_B]
meshesToMerge = [[tri0_C]]
(curTriangleIdx is 4 now)
triangleToOriginalMeshMapping =
{
  0: mesh A,
  [curTriangleIdx]: mesh B // 4: mesh B, since currently curTriangleIdx = 4
}
curTriangleIdx += 2 (number of mesh B triangles)

*** After merging mesh C: ***
mergedMesh = [tri0_A, tri1_A, tri2_A, tri3_A, tri0_B, tri1_B, tri0_C]
meshesToMerge = []
(curTriangleIdx is 6 now)
triangleToOriginalMeshMapping =
{
  0: mesh A,
  4: mesh B,
  [curTriangleIdx]: mesh C, // 6: mesh C, since currently curTriangleIdx = 6
}
curTriangleIdx += 1 (number of mesh C triangles; not actually needed though since it's the last mesh)
```

The final mapping is thus:
```
triangleToOriginalMeshMapping =
{
  0: mesh A,
  4: mesh B,
  6: mesh C,
}
```

I think it's evident how to read the mapping, but just to be sure: mesh stored at i-th record occupies triangles that have index in range `<key[i], key[i+1 - 1]>`. In our case:

```
0: mesh A is the 0-th record
4: mesh B is the 1-th record
6: mesh C is the 2-th record

key[0] is 0
key[1] is 4
key[2] is 6

value[0] is mesh A
value[1] is mesh B
value[2] is mesh C
```

So we read the mapping like this:
```
triangleToOriginalMeshMapping =
{
  0: mesh A, // triangles <0,3>, i.e. 0 1 2 3
  4: mesh B, // triangles <4,5>, i.e. 4 5
  6: mesh C, // triangles <6,6>, i.e. 6
}
```

That explanation was probably more exhaustive that it needed to be, but whatever. Now that we have the mapping and know how to read in it, this is how we'll find out the original mesh given the information about faceIndex that was hit by raycasting - essentially, we'll be finding an "interval" into which the faceIndex "falls" in:

```
function findOriginalMesh (triangleToOriginalMeshMapping, hitFaceIndex)
{
  let origMesh = null;

  const keys = Object.keys (triangleToOriginalMeshMapping);
  for (let i = 0; i < keys.length; i++)
  {
    const curFaceIndex = parseInt (faceIndices[i], 10); // important implementation detail! The mapping is actually a dictionary, so the keys will be strings, not numbers, but we need a number to compare against hitFaceIndex
  
    // the triangle with given hitFaceIndex belongs to the mesh stored at i-th (current) record
    if (hitFaceIndex === curFaceIndex)
    {
      origMesh = triangleToOriginalMeshMapping[curFaceIndex];
    
      break;
    }
    // the triangle with given hitFaceIndex belongs to the mesh stored at (i-1)th record
    else if (hitFaceIndex < curFaceIndex)
    {
      const previousFaceIndex = triangleToOriginalMeshMapping[i-1];
      origMesh = triangleToOriginalMeshMapping[previousFaceIndex];
  
      break;
    }
  }
  
  if (origMesh)
  {
    return origMesh;
  }
  else
  {
    // throw an Error or something - this should never happen!
  }
}
```

**Highlighting of a picked CAD object (3D mesh) - visualization**
As for the highlighting itself, we can keep original individual meshes in the memory even after they're merged together. Then when a mesh is picked, we will render the in-memory-kept individual mesh differently (it will render over the "merged version" of a picked mesh - I tried that already and it renders alright; if, for some reason, it would stop to work, we may try to shift the in-memory-kept individual mesh a little bit along the vector from hit point to the camera). A little disadvantage is twice memory usage (since we would keep original meshes in memory), but given the usual size of a CAD model (like 2 000 000 triangles), I don't think that's an issue. If it proved to be a problem, we can recreate the original mesh on-fly from the merged mesh. That would be a little hassle, but what's more annoying is that we would need to create a new data structure that would hold 3D mesh (CAD object) info - name and such. But it would be probably a good idea to separate this from THREE.Mesh objects anyway, so... not a problem.

## Putting all together

Let's recap what we have to do:

 1. Export CAD file from Revit into FBX and DXF
 2. Import FBX using three.js FBX Loader and obtain three.js scene graph with CAD objects as three.js meshes and geometries
 3. Parse DXF using dxf-parser
 4. Create a single material for each layer (layer info is in parsed DXF)
 5. Link meshes (obtained at step 2) to parsed DXF info to find out to which layer they belong (in that case, assign corresponding layer material), or which explicit color they have (in that case, assign a material with that explicit color). Also find layer and name for meshes that doesn't have record in parsed DXF.
 6. Merge meshes with same material (same layer) into one large mesh, create mapping info that allows us to map triangles of merged mesh back to original meshes. Remember original mesh OR add an info to the mapping such that it's possible to reconstruct it from the merged mesh (for highlighting and displaying name).
 7. Ensure that the scene graph is "clean" - i.e. remove original meshes (add merged meshes instead), etc.
 8. Serialize the scene graph using `.toJSON()` method. (more on this later)

At step 7, we finally have a final scene graph with all CAD objects as three.js meshes, with correct layers assigned, optimized for rendering, with support for displaying CAD object info and highlighting individual meshes.

The whole ordeal is quite time intensive (about 12s for example FBX/DXF file) and it's always same. So we better do all this stuff in a pre-processing step and serialize the resulting three.js scene graph to a JSON (three.js JSON file format). Then, when the application launches, we'll download the JSON and just revive it using three.js JSONLoader. We'll probably also save some bandwidth since we would no longer have to transmit FBX and DXF, we just need the JSON.

> Note: three.js serialization mechanism ignores properties that are not from three.js, i.e. if we attach a custom property to a three.js object, it won't be serialized. We can, however, use a special three.js property .userData whose purpose is exactly this: we can put any data in it and it will be serialized along.

## Displaying CAD model alongside point cloud (concept)

An interesting idea would be to combine displaying of a CAD model and its point cloud  (**assuming that both are in the same coordinate system**). Simple combination of CAD model display and point cloud display is straightforward (just render both into the same scene). By applying partial transparency to CAD model, we would be able to achieve the effect that it would be evident to which CAD object, and thus to which layer, points belong to. However, we would likely want that when a layer is turned off, corresponding points will be hidden as well, which is something that cannot be achieved by simple overlaying.

**Solution proposal**
Similar to how we matched/linked 3D meshes to CAD objects, we would need to match points to 3D meshes. The good thing is that given the fact that both 3D meshes and point cloud are in the same coordinate system, we should be able to find out corresponding mesh for each point based on spatial position of both. For this, we need some kind of bounding volume/convex hull of each mesh to test the point against to (our problem then corresponds to the well-known task in computer graphics - "point in bounding box/convex hull detection").

**Solution implementation**
The million-dollar question is - can we simply use a bounding box of a mesh, or do we need to use some better approximation, i.e. convex hull, and if we do, how much precise of a convex hull? After some thought, I think we can get away using simple bounding boxes! In cases where a point will be inside several bounding boxes (I think it would be rare, but can definitely happen), we would need to determine which of the boxes encompasses the point "most tightly". And that, I think, can be done by simply calculating sum of point distance to box's min and max vertex (corner) for each encompassing box. The most tightly encompassing box will then be the one with the smallest sum.

We can actually approach the computation in two ways:

 1. Iterate over bounding boxes
    - for each bounding box, determine which points lie inside it
    - for efficient implementation, it would be necessary to intersect box with the point cloud octree to get octree nodes with points that are likely inside the box, and then test against all points from such nodes
    - time complexity: O (cntBoxes * avgIntersectedOctreeNodes * avgPointsInOctreeNode)
      - assuming around 5 000 000 points in a point cloud, then roughly:
      - O (2000 * 50 * 5 000) = 500 000 000
 2. Iterate over points
    - for each point, determine in which box it lies
    - for efficient implementation, it would be necessary to build some data acceleration structure (bounding volume hierarchy, 3D AABB Tree would be probably ideal) over 3D meshes' bounding boxes to get boxes that likely contain the point, and then test the point against all those boxes
    - time complexity: O (cntPoints * avgIntersectedBvhNodes + avgBoundingVolumesInBvhLeafNode)
      - assuming around 5 000 000 points in a point cloud, 2000 meshes (bounding volumes) and search in BVH in something like 2 * O (log n), then roughly:
      - O (5 000 000 * (20 + 5)) = 125 000 000

The time complexity computations are very rough, I don't consider myself very good at it :) Nevertheless, I think that it holds some ground. Moreover, I think that the second approach with bounding boxes is easier to implement, so we'll probably go with that.

Initially, I thought that it would be better to perform point-to-mesh matching in a pre-processing step and save the obtained layerId and cadColor (will be explained later in "**Displaying points in CAD colors**") from matching into the node data files, but currently I vouch for the computation on-fly. The matching would be performed during the node processing. The advantages are:

 - no need for pre-processing step
     -  it will be way easier to write layerId and colorCad to points inside node processing function than to go through all node data files, read them, write layerId and colorCad into them, and save them back to hard drive
 - point cloud node data wouldn't be altered
    - less network transmission, since neither layerId, nor colorCad needs to be present in node data files

The disadvantage is evident: slow-down of node processing. I have no idea how much will the matching will affect node processing speed, maybe it would be ok. In the worst case, we may do the node processing normally and write dummy data into layerId and colorCad buffer, then perform the matching (using a Web Worker of course) and when the matching is done, update the layerId and colorCad buffers of points with an appropriate data. The user would have points displayed without CAD colors, which is better than to have no points displayed at all. We would display a small loading indicator (something like "Loading layer colors for points") that would inform the user that the CAD colors are about to be present, but he has to wait a little bit for it (the indicator would need to be displayed only if points are currently affected by CAD colors, otherwise we may do that "silently").

**Displaying points in CAD colors**
Remember a CAD object can either have its color defined explicitly, or it "inherits" it from a layer it belongs to. Explicitly defined colors are cumbersome for us in this case. If it weren't for them, it would be simply possible to assign layer name (id) to a point (we would need a new layerId attribute for that), and provide shaders with a mapping from layer ids -> to layer colors. Inside the shader, we would read the layer id and lookup the corresponding color. The storage overhead would be minimal, since we could probably use something like UINT16 (maybe even UINT8) for the layer id, and that's just +2B per point. But with explicit colors present, we would also need a new colorCad attribute (+3B) per point AND also the layerId attribute (+2B). When a point would have an explicit color defined, it will be stored in colorCad attribute. When it wouldn't, colorCad attribute will be unused (zero data, but the zeroes will need to be here since each point must have same set of attributes) and its associated layerId would be used for determintation of its color. Well, as I'm thinking about it, maybe we'll have no other choice than to have both colorCad and layerId - I suspect that it may happen that a CAD object (thus point) can have an explicit color and at the same time, belong to a layer.

> **Note:** You may think of using pickingId of a point for linking the point to its corresponding 3D mesh (CAD object) and just look up the color. However, it's not useful for us - we need the color (and possibly layer) information inside the shaders. But 3D meshes live in the main application and that's not accessible from shaders.

Another annoying thing is how to determine (inside the shader!) whether a point have color explicitly defined or whether it should inherit from its layer. There's no way to find out by looking at layerId, since both explicitly-colored points and points that inherit color from layer can belong to a layer. There's no way to find out by looking at colorCad, since any color can be used for explicit coloring. The most clean solution would be to add yet another attribute which may be called something like hasExplicitColor, it would be a boolean flag, but we would still need UINT8 to represent it, so another +1B per point. Feasible workaround would be to pick some color, e.g. (R 1, G 2, B 3), and if a point has this color stored in its colorCad, interpret it as that the point inherit color from its layer. If any other color would be stored in colorCad, interpret is that the point is colored explicitly, and that color is its explicit color. The problem with this approach is of course the fact that when the explicit color from CAD is (R 1, G 2, B 3), then we would mistakenly color the point by its layer and not by its explicit color (R 1, G 2, B 3). However, it's a 1:16 777 216 chance that there's a CAD object with the color we treat as flag. As long as we won't pick some common color like black, white, red, magenta etc., we should be alright.

## Displaying CAD model alongside point cloud (user interaction considerations)

If we were to display CAD model alongside point cloud, we need to think about how to handle interactions with CAD model and point cloud at the same time. It would be best if we avoid patterns that work differently in point cloud only and CAD only apps, example of situation to avoid: double click in CAD-only app picks a CAD object under the mouse, double click in point cloud-only app changes camera target (pivot). This particular example really shines, since it's exactly what I wanted to do. 

*But wait...* why can't we pick CAD object (and maybe even points) with a simple mouse click? Maybe we can. Determining whether a mouse click is intended for picking can be done similarly like how we determine whether to manipulate with the camera navigation - i. e. if no application object (like glyphs etc.) is under the mouse, the click can be safely used for picking.
