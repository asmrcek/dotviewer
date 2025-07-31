# Dotconverter

**Dotconverter** is a desktop program that converts point clouds (and experimentally also CAD models) into a runtime format that can be visualized by Dotviewer. The application is actually a web application (Node.js, TypeScript, React etc.), but we use the [Electron](https://www.electronjs.org/), which turns it into a desktop application. It's quite magical, but simple at the same time ‒ the desktop application produced by Electron is actually a [Chromium browser](https://www.chromium.org/Home) with our web application inside!

Conversion of point clouds is currently done via **Potree Converter** C++ program (for more info, read the [point_cloud_converted_program.md](point_cloud_converted_program.md). Experimental conversion of CAD models is done via our own code. 

The Dotconverter actually just provides a UI through which we can configure the conversion (input files, output directories, conversion options etc.). It's not necessary to use it ‒ we can convert both point clouds and CAD models manually by launching **PotreeConverter** and **CAD converter** from the command line, but using Dotconverter is VERY convenient.

> Big advantage of using Dotconverter is, apart from convenient configuration of conversion, it automatically generates a so-ca;;ed *Model manifest file*. This file has an information inside that tells Dotviewer that the model contains also a CAD model. Without it, the Dotviewer isn't able to load the CAD model. Model manifest file can be created manually as well, but it's a pain in the ass to do that 😫.

## Webpack config - TypeScript setup

Webpack config for Dotconverter is written in TypeScript (for better dev experience). You don't need to do anything to set this up, but we'll explain how we managed to do that. It's actually very simple ‒ just follow the official guide at Webpack web ([https://webpack.js.org/configuration/configuration-languages/](https://webpack.js.org/configuration/configuration-languages/)).

In a nutshell, it involves an installation of a few packages, creating custom TypeScript config JSON (```tsconfig```) and setting environment variable properly. The process is described below.

### Install the necessary dependencies

First, run the following:
```cmd
npm install --save-dev typescript ts-node @types/node @types/webpack
```

Then, install ```tsconfig-paths``` module which will allow us to use special ```tsconfig``` just for the webpack config file:

```cmd
npm install --save-dev tsconfig-paths
```

### Create tsconfig file

Create the following ```tsconfig``` file (named ```tsconfig-for-webpack-config.json```):

**tsconfig-for-webpack-config.json**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "es5",
    "lib": ["es2018"],
    "esModuleInterop": true
  }
}
```
> Note: The original guide didn't have ```lib``` property in it, but I have discovered it's necessary in our case.

### Set ```TS_NODE_PROJECT``` environment variable

All there's left is to pass path to our ```tsconfig``` for webpack into ```TS_NODE_PROJECT``` environment variable. The official guide recommends the following format:

**package.json** (doesn't work on Windows!)
```json
{
  "scripts": {
    "build": "TS_NODE_PROJECT=\"tsconfig-for-webpack-config.json\" webpack"
  }
}
```

... however, this doesn't work on Windows, the environment variable ```TS_NODE_PROJECT``` isn't set. We'll use ```cross-env``` module to solve this. Install the module:

```cmd
npm install --save-dev cross-env
```

Now, use the ```cross-env``` inside the ```package.json``` like this:

**package.json**
```json
{
  "scripts": {
    "build": "cross-env TS_NODE_PROJECT='tsconfig-for-webpack-config.json' webpack"
  }
}
```

> Obviously, our scripts in ```package.json``` are more complicated and longer, the ```package.json``` above was just an example.

## Compilation and packaging

Like Dotviewer and any other modern web-based application, Dotconverter has to be compiled (bundled) before we can actually run it. Additionally, if we want it to distribute to another PC (which may not have ```Node.js``` and ```Electron``` installed), we need to package it so we obtain a classic executable file (EXE). The instructions for compilation, packaging and how to run the application are below:

 1. Compile the Dotconverter application by ```Webpack```
	 - the directory which is an output from Webpack compilation should be present in the root directory of Dotconverter and should be named ```app```, and the generated application HTML entry point should be named ```index.html```.
	   - if you want to change these, you also have to edit appropriate variables in the ```main.js``` file (located in the root directory of the Dotconverter project).
	 - if you're just developing, you don't need to continue with the next step (packaging) ‒ you can just run the Dotconverter from the command line (```npm run start``` or ```electron .```)
 2. Package the whole application into an ```Electron``` application
	- this step is necessary if you need to distribute the Dotconverter as a regular desktop application (i.e. if you need to transfer it to another computer and launch it there simply via executing the EXE file)
	- when in project root directory, run the following command: ```electron-packager .```
	- the packaged app will be generated into a new folder named like ```dotconverter-win32-x64```
	  - you can grab this folder and distribute it (run the app by launching ```dotconverter.exe``` which is inside that folder)

The packaged app folder contains many DLL files, executable, ```locales``` folder, and ```resources``` folder ‒ the resources folder contains ```app``` subdirectory where all files of our project are located, i.e. the contents of root directory of Dotconverter are here (in the same form as they are when we compiled the application in the previous step). 

If you don't like this for any reason, you can try different packaging strategies:
- generating ASAR archive
  - [https://electronjs.org/docs/tutorial/application-distribution](https://electronjs.org/docs/tutorial/application-distribution)
  - [https://electronjs.org/docs/tutorial/application-packaging](https://electronjs.org/docs/tutorial/application-packaging)
- or maybe use another packager like [electron-builder](https://github.com/electron-userland/electron-builder) or [electron-forge](https://github.com/electron-userland/electron-forge)

We decided that the current packaging strategy is sufficient, because of these reasons:
- point cloud converter is a C++ program
  - not authored by us anyway, and it's a compiled C++ executable so even if it were authored by us (or we decide to modify it), its source code cannot be easily retrieved
- CAD converter code (and even the whole code of the Dotconverter) is in the "compiled" form outputted by webpack, which is quite obfuscated
- and most importantly, Dotconverter should not be ever distributed to public, it's an internal tool for us, so there's no need to worry about source code exposure anyway

## Dotconverter project structure

The directory of the project contains several directories:

 - ```pointcloud_converter_program/```
	 - contains **Potree Converter** C++ executable and other related files (used for converting point clouds)
	 - for updating to a new version, just download a new release from PotreeConverter GitHub ([https://github.com/potree/PotreeConverter](https://github.com/potree/PotreeConverter)) and replace the old one in the directory
 - ```pointcloud_converter_bat_files/```
	 - Dotconverter actually doesn't convert point clouds itself, it just generates and executes BAT files (command line scripts) that launch PotreeConverter with appropriate parameters
	   - the directory is used for storing generated BAT files
	 - you don't need to touch the directory, but it may be useful to inspect the BAT files if the conversion of point clouds seems fucked up 🤔
	   - it may e.g. happen that Dotconverter generates BAT files wrongly, so it's useful that you can see how the BATs look like
 - ```viewer_app_stubs/```
	 - there are several versions of compiled viewer application (i.e. **Dotviewer**)
	 - the compiled viewer application has only a little modification when compared to the viewer application for web ‒ it will load cloud/CAD from a fixed destination (this enables us to output the viewer application that is bootstrapped to load converted point cloud/CAD)
	 - you need to touch the directory only if you want to update the versions of compiled viewer application (just replace them with new ones)
 - ```other/```
	 - other stuff which didn't fit anywhere else
 - ```examples_to_convert/```	
	 - contains a small example point cloud and CAD model that can be converted
	   - so you can always test the converter how it works without tedious finding of suitable point clouds and CADs
 - ```app/```
	 - this contains the compiled **Dotconverter** application, it's the output of the webpack compilation script
	 - you don't create this folder manually, and you don't modify it
	   - in other words, you don't touch it at all
 - ```node_modules/```
	 - node modules used by Electron app
	 - you don't touch it

> When the application is packaged using [electron-packager](https://github.com/electron-userland/electron-packager), the entire content of the project root (i.e. all directories) will be present in the packaged app. See the **"Compilation and Packaging"** section.


## Updating Electron

Occasionally, you may want to update the Electron version. That's useful e.g. because new Electron versions will ship with newer versions of Chromium browser. The easiest way of updating the Electron is uninstalling it and installing it again 😄 Open the command line, navigate to the project root and then execute the following commands:

```cmd
npm uninstall electron
npm install electron --save-dev
```

> Note: Obviously, if you want to launch Dotconverter via EXE and have it use the new Electron version you just installed, you need to package it again.

## Output structure of conversion

This chapter will explain structure of the Dotconverter's output.

### Conversion output and the manifest file

The output of the Dotconverter is the whole ```model``` directory which may be seen below:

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

> The ```...``` denote that there are a lot of other files.

The ```model/``` directory is called *model root*, since it's the root directory where all the stuff related to the model is located. The model root contains 2 directories, ```cad/``` and ```pointcloud/``` (these contain runtime formats of CAD and point cloud).

Next, there's a ```manifest.json``` file, a so-called *model manifest*, which is a file with a general information about the model. It's a very important file ‒ most importantly, it specifies where is the CAD and/or point cloud of the model located. Currently, it always specifies that CAD and/or point cloud are located in the "sibling" ```cad/``` and ```pointcloud/``` directories. However, this isn't a requirement! The manifest file may specify that both lie in different locations. This feature may be useful in the future, e.g. for the case when we need several models to share same CAD or point cloud.

### Future: Several models sharing same point cloud or CAD

Let's expand on the idea of several models sharing the same point cloud or CAD. Imagine you obtained a point cloud of some factory in 2015, and you also obtained a CAD of it. In 2018, the factory was painted in a different color. The physical structure of the factory didn't change, so CAD from 2015 is still valid, but of course the factory now looks different, so its point cloud which you obtained in 2018 will visually look different than the one from 2015. So all you have to do is to specify in ```models/factory_2018/manifest.json``` that it should use CAD at ```models_data/factory_2015/cad/```, and you're done: 
- you have factory 2015 model (point cloud 2015, CAD 2015)
- and you also have factory 2018 model (point cloud 2018, still-valid CAD 2015)

In order for this to work, it would be necessary to detach manifest files from ```model/``` folders itself (you can see that the actual data of models are in ```models_data/``` folder, whereas the definitions of models itself are in ```models/``` folder where are also the manifest files).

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

> REMINDER: This isn't how the things work now. This is just an outline how they may work in the future, if needed.

### Backwards compatibility

If you convert a model using our own Dotconverter app, it will always produce the ```model/``` directory and the manifest files as outlined at the beginning of this chapter (of course, if the model e.g. doesn't contain point cloud, the ```pointcloud/``` directory won't be present, vice-versa if it doesn't contain CAD).

For now, we have decided to keep a backwards compatibility (with the original **PotreeConverter** output) for point cloud conversion and visualization ‒ this means that if the 3D viewer app (Dotviewer) doesn't find the *model manifest*, it will then assume that the model contains only point cloud and assume the following structure:
```
model/
  data/
    r/
      r.bin
      r.hrc
      ...
  cloud.js
```
And it will attempt to load the *point cloud manifest file* (```cloud.js```). If it's loaded successfully, then everything in 3D viewer app will work the same as if there was a regular model manifest file that specifies only the point cloud.
