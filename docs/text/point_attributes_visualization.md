# Point attributes visualization

In this chapter, we'll explain the concept of point visualization and its intricacies. When we're talking about point visualization, we mean **visualization of its attributes**, i.e. point is colored depending on the value of an attribute (either one attribute or multiple attributes at once). However, point may not be displayed at all - that happen when it doesn't get past **filtering**.

## Filtering

The following table summarizes how attributes are **filtered**.  By filtering, we mean "clipping out" points that doesn't satisfy provided condition (or in other words, keeping points that does satisfy the condition). Additionally, it also shows in which point cloud file types the attributes can appear; it doesn't have anything to do with filtering, it's just nice to have it all in one place.

**Range filtering** means that we can choose an interval <min,max>, and only points whose value lie in the interval "pass" the filtering, i.e. are displayed. We can also invert the filtering, i.e. points whose values doesn't lie in the interval pass the filtering.

**Values filtering** means we can choose individual values, and only points whose values are among these values pass the filtering, i.e. are displayed.

Some attributes **encode data** in their color information, i.e. points are not used for visualization, but rather for obtaining/conveying some number information related to particular point. The prime example is pointIndex attribute - it's used during picking pass, and it colors each point according to its pickingIndex. When an attribute is used to encode data, we should be cautious about using color correction on it; generally we don't want to on such attributes, since color-correcting it would change the encoded data (because data is encoded by color). Think about attributes that encode data as "internal", the user won't know about them and won't be able to visualize them.

```
-----------------------------------------------------|-------------  
|     Attribute     |      Filtering      |  Encodes | File Types |  
|                   |---------------------|   data   |            |  
|                   | by range | by values|          |            |  
-----------------------------------------------------|------------|  
| position          |    -     |     -    |     -    | bin lasz   |  
| color             |    -     |     -    |     -    | bin lasz   |  
| normal            |    -     |     -    |     -    | bin        |  
| intensity         |    yes   |     -    |     -    | bin lasz   |  
| returnNumber      |    0     |     yes  |     -    | lasz       |  
| numberOfReturns   |    0     |     yes  |     -    | lasz       |  
| scanDirectionFlag*|    0     |     yes  |     -    | lasz       |  
| edgeOfFlightLine* |    0     |     yes  |     -    | lasz       |  
| classification    |    0     |     yes  |     -    | lasz       |  
| scanAngleRank*    |    yes   |     -    |     -    | lasz       |  
| userData*         |    yes   |     -    |     -    | lasz       |  
| pointSourceId     |    yes   |     -    |     -    | lasz       |  
|-----------------------------------------|----------|-------------  
| height            |    yes   |     -    |     -    | (all)      |  
| pointIndex        |    0     |     -    |     yes  | (all)      |  
| intensityGradient |    yes   |     -    |     -    | (all)      |  
| depth             |    0     |     -    |     yes  | (all)      |  
| treeDepth         |    0     |     -    |     yes  | (all)      |  
-------------------------------------------------------------------

Legend:
0 = no (possible, but not practical to use)
- = no
* = attribute value isn't available in the application (because Converter program doesn't parse it from source point cloud file and doesn't write it to node data files)
```

**How to read the table - examples:**

**returnNumber:** 
It says that filtering by range is possible, but we'll probably don't ever use it, since it's quite impractical; instead, only filtering by values is used. The attribute isn't used to encode data.

**pointIndex:**
It says that filtering by range is possible, but we don't use it; this time not because it's not practical, but rather because the user doesn't know about this attribute (since it's used to encode data) and we don't really need to be able to filter by range. Filtering by values isn't possible.

## Filtering in practice

Even though the table above lists several attributes that can be filtered (and visualized), we allow only for a few of them to be visualized and filtered. Attributes that encode data can be visualized, but it won't be possible for user to turn their visualization on - because, as was mentioned, those attributes are "internal". 

A lot of attributes (scanDirectionFlag, edgeOfFlightLine, scanAngleRank, userData) aren't actually available in the application (even though they're defined), because their values aren't written to converted node data files - this means we have no way to find out their values, so we don't visualize them, and thus of course also don't filter them. The user won't know about them. It's a TODO for us to modify converter program so it writes those attributes to converted node data files. Then we will be able to visualize and filter them.

This leaves us with the following attributes: position, color, normal, intensity, returnNumber, numberOfReturns, classification, pointSourceId, height, intensityGradient.

 - **position**
	 - we don't really visualize it in a sense of visualization - all points needs some position, so we know where to draw it
	 - neither we filter it in a sense of visualization filtering - that is already carried out by limitbox. So the position won't be even listed in visualization options
 - **color**
	 - we visualize it, all points have usually (but not always!) a color attached
	 - we support overriding point color to a single chosen color
		 - e.g. we can set that all points will be rendered in green color, or in red, or in whatever color we choose (this is useful for cases when a point cloud has no colors - we can turn on EDL shading and choose a color that we like, the whole visualization is then much more "pleasant")
	 - we don't support filtering, it wouldn't make much sense to filter by color values
 - **intensity, returnNumber, numberOfReturns, pointSourceId, height**
	 - we visualize it
	 - it would make sense to filter it, BUT currently we don't implement it
 - **classification**
	 - we visualize it
	 - we allow filtering by values
		 - i.e. the user will choose which classification classes (values) will be allowed to be displayed (visible)
 - **intensityGradient**
	- (visualization ok, dunno what values it have so what kind of filtering? maybe it cannot be filtered at all)

To sum it up, we only allow filtering of **classification**, since turning on/off visibility of individual classification classes is kinda important feature. Filtering of attributes like **intensity** etc. would make sense, but currently we chose not to implement it (the implementation and UI necessary for it would take some time, and that time is currently better invested somewhere else; it's definitely a candidate for future improvement).

## Visualization of multiple attributes at once

As you're certainly aware, a single point has usually many attributes associated with it. At the most minimum, it has position - point clouds with such points are pretty boring, but they exist. Very often, there are point clouds with points that have position and color attribute. Visualization of these is simple - we have actually only one attribute that can be visualized (color), so we either visualize it or not. More interesting cases are point clouds whose points have several attributes, for example LAS/LAZ point clouds - we can visualize not just color, but also intensity, classification and some other attributes. Obviously, we allow the user to choose which attribute will be visualized - whether the most usual color, or whether intensity or classification value or whatever of that point. Ok, but what about the situation when we want to visualize multiple of those attributes at once? How to cope with that?

The solution is very simple. Instead of a "binary concept" where attribute can be merely on/off (i.e. visible / hidden), meaning all visualizable attributes are off except the visualized one (which is on), we use the "weight concept". All attributes are assigned a weight (number in [0,1]) which indicates how much they contribute to the final color of a point. The example will show it best - let's say we have a LAS/LAZ file, visualizable attributes are [color, intensity, returnNumber, numberOfReturns, pointSourceId, classification], and we want to visualize color and classification attribute at once. This is how the weights may look:

color = 0.5
intensity = 0
returnNumber = 0
numberOfReturns = 0
pointSourceId = 0
classification = 0.5

As you have noticed, attributes that aren't visualized have a weight of 0. This means they don't contribute to the final point color at all. Attributes that are visualized - color and classification - have a non-zero weights. In this example, both color and classification have weight of 0.5, which means they will equally contribute to a point's final color. Sum of weights of all attribute that are to be visualized MUST be equal to 1, however, it's NOT a requirement that both are the same. For example, by setting weight of color = 0.8 and weight of classification = 0.2, we'll make it so that the final point's color will be from 80% dependent on color attribute, and from 20% dependent on classification attribute.

Note that currently, as for UI, we don't allow assignment of custom weights to attributes. We allow only turning attributes on/off. If there are 2 attributes turned on, both will get an equal weight of 0.5 (i.e. 1/2), if there are 3 attributes turned on, both will get an equal weight of 0.33 (i.e. 1/3) and so on. The feature is a candidate for a future improvement. We chose not to allow it now because there is a fundamental conceptual problem with it for which we don't have solution yet: how to ensure that sum of weights is equal to 1 and make the manipulation with weights comfortable? Imagine for example a situation where color has 0.8 and classification 0.2 weight, and then the user turns on intensity. Which weight will be assigned to intensity, how will be weights for color and classification adjusted? We haven't found an ideal user-friendly solution yet...

Filtering - Implementation



...

TODO
For some comments regarding range filtering implementations and such, consider exploring pointcloud_advanced_filtering.vs file which contains prototypical implementation that was done a while ago. It contains valuable comments and explanations which may be useful if we ever decide to implement range filtering, improve filtering by values to support arbitrary values (now it assumes that values are consecutive, positive and start from 0).

**Limitations of WebGL shaders**
GLSL used in WebGL 1.0 (which we're targeting) is JavaScript implementation of GLSL ES 2.0. This makes for a few unpleasant surprises, since some code constructs are forbidden. The most "interesting" us are the following:

 - variables may be initialized only inside function bodies (no "globals")
	 - not such a big problem, just don't do that, if you need something to be "global", initialize in `main()`
 - arrays may be accessed only with constant index
	 - the index through which you access an array element must be compile time constant, so if you want to access element at index 2 in the array `filterValues`, you have to either use `define` or `const int`
	 - there's a workaround that allows us to use dynamic indices to some degree, will be seen at the example below
 - arrays may be *initialized* only at compile time
	 - we cannot do something like `float[4] = {0.6, 1.7, 46.11, 21.6}` or similar, even though it does work sometimes, according to the specification, it's not allowed
	 - workaround solution is *constructing* the array at runtime

The following example demonstrates mentioned problems and presents workaround solutions:

```
void main() // or any other function
{
  ...
  
  // Array construction at runtime:
  #define LENGTH 4 // or const int LENGTH = 4;
  float filterValues[LENGTH];

  filterValues[0] = 0.6;
  filterValues[1] = 1.7;
  filterValues[2] = 46.11;
  filterValues[3] = 21.6;

  // Access element at index 2:
  #define INDEX 2 // or const int INDEX = 2;
  const float elementAt1 = filterValues[INDEX];

  // Workaround for dynamic index:
  int indexDynamic = 1 + 2; // or passed as a function parameter, whatever
  for (int i = 0; i < LENGTH; i++)  
  {
    if (i == LENGTH) break;  
    
    if (i == indexDynamic)  
    {  
      return filterValues[indexDynamic];
    }  
  }

  ...
}
```
The workarounds aren't ideal and you can certainly see potential problems and limitations, but it's better than nothing. We use such workarounds for example when we filter point attributes by values.


