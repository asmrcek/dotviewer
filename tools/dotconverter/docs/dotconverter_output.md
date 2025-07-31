# Output structure of conversion

This chapter will explain structure of the converter's output.

## Conversion output and the manifest file

The output of the converter is the whole ```model``` directory which may be seen below:

```
model/
  cad/
    data/
      cad.json
    cadmanifest.json
  pointcloud/
    data/
      r/
        r.bin
        r.hrc
        ...
    cloud.js
  manifest.json
```
The ```model``` directory is called "model root", since it's the root directory where all stuff related to model is located. The model root contains 2 directories, ```cad``` and ```pointcloud```. Not surprisingly, they contain stuff related to CAD and point cloud of the model. 

Next, there's a ```manifest.json``` file, a so-called model manifest, which is a file with general information about the model. It's a very important file - most importantly, it specifies where is the CAD and/or point cloud of the model located. Currently, it always specifies that CAD and/or point cloud are located in the "sibling" ```cad``` and ```pointcloud``` directories. However, this isn't a requirement! The manifest file may specify that both lie in a whole different location. This feature may be useful in the future, e.g. for the case when we need several models to share same CAD or point cloud. 

A silly example may be: imagine you obtained a point cloud of some factory in 2015, and you also obtained a CAD of it. In 2018, the factory was painted in a different color. The physical structure of the factory didn't change, so CAD from 2015 is still "valid", but of course the factory now looks differently, so its point cloud which you obtain in 2018 will visually look different than the one from 2015. So all you have to do is to specify in ```models/factory_2018/manifest.json``` that it should use CAD at ```models_data/factory_2015/cad/```, and you're done: you have factory 2015 model (point cloud 2015, CAD 2015) and you also have factory 2018 model (point cloud 2018, still-valid CAD 2015). In order for this to work, it would be necessary to detach manifest files from model folders itself (you can see that the actual data of models are in "```models_data/```" folder, whereas the definitions of models itself are in "```models/```" folder where are also the manifest files).
```
models_data/
  factory_2015/
    cad/
    pointcloud/
  factory_2018/
    pointcloud/
models/
  factory_2015/
    manifest.json
  factory_2018/
    manifest.json
```
REMINDER: This isn't how the things work now. This is just an outline how they may work in the future, if needed.

## Backwards compatibility

If you convert a model using our own Converter app, it will always produce the ```model/``` directory and the manifest files as outlined at the beginning of this chapter (of course, if the model e.g. doesn't contain point cloud, the ```pointcloud``` directory won't be present, vice-versa if it doesn't contain CAD).

For now, we have decided to keep a backwards compatibility for point clouds conversion and visualization - this means that if the 3D viewer app doesn't find the model manifest, it will then assume that the model contains only point cloud and assume the following structure:
```
model/
  data/
    r/
      r.bin
      r.hrc
      ...
  cloud.js
```
And it will attempt to load the point cloud manifest file (```cloud.js```). If it's loaded successfully, then everything in 3D viewer app will work the same as if there was a regular model manifest file that specifies only the point cloud.
