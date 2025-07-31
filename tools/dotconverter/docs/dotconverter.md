# Dotconverter

Dotconverter is a desktop/Node.js program that converts point clouds and CAD models into runtime format that can be visualized by Dotviewer. It's written in Node.js and HTML/CSS/JavaScript (actually in TypeScript, but that doesn't matter), but thanks to Electron ([https://electronjs.org/](https://electronjs.org/)), it's possible to turn this web application into a desktop one.

Conversion of point clouds is currently done via Potree Converter C++ program. Conversion of CAD models is done via our own code (JavaScript). The Dotconverter actually just provides an UI through which we can configure the conversion (input files, output directories, conversion options etc.). It's not necessary to use it - we can convert both point clouds and CAD models manually by launching PotreeConverter and CAD converter from command line, but using Dotconverter is VERY convenient.

> Big advantage of using Dotconverter is that, apart from convenient configuration of conversion, it automatically generates "model manifest file". This file has an information inside it that tells Dotviewer that the model contains a CAD model. Without it, the Dotviewer isn't able to load the CAD model. You can, of course, create model manifest file manually as well, but I don't think that's something you want to waste your time on...

## Webpack config

Webpack config is also written in TypeScript, for better dev experience. You don't need to do anything to set this up, but we'll explain how we managed to do that. It's actually very simple - just follow the official guide at Webpack web ([https://webpack.js.org/configuration/configuration-languages/](https://webpack.js.org/configuration/configuration-languages/)).

In a nutshell, it involves an installation of a few packages, creating custom typescript config JSON (tsconfig) and setting environment variable properly. The process is below.

Install the necessary dependencies:
```
npm install --save-dev typescript ts-node @types/node @types/webpack
```

Install tsconfig-paths module which will allow us to use special tsconfig just for webpack config file:
```
npm install --save-dev tsconfig-paths
```

Create the following tsconfig file:

**tsconfig-for-webpack-config.json**

```
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "es5",
    "lib": ["es2018"],
    "esModuleInterop": true
  }
}
```
The original guide didn't have lib property in it, but I have discovered it's necessary in our case.

All there's left is to pass path to our tsconfig for webpack into TS_NODE_PROJECT variable. The official guide recommends the following format:

**package.json** (doesn't work on Windows!)
```
{
  "scripts": {
    "build": "TS_NODE_PROJECT=\"tsconfig-for-webpack-config.json\" webpack"
  }
}
```

... however, this doesn't work on Windows, the environment variable TS_NODE_PROJECT isn't set. We'll use cross-env module to solve this. Install the module:

```
npm install --save-dev cross-env
```
Use the cross-env like this:

**package.json**
```
{
  "scripts": {
    "build": "cross-env TS_NODE_PROJECT='tsconfig-for-webpack-config.json' webpack"
  }
}
```

> Obviously, our scripts in package.json are more complicated and longer, the package.json above was just an example.

## Compilation and packaging

Like Dotviewer and any other modern web-based application, Dotconverter has to be compiled before we can actually run it. Additionally, if we want it to distribute to another PC (which may not have node.js and Electron installed), we need to package it so we obtain a classic executable file. The instructions for compilation, packaging and how to run the application are below.

 1. Compile the dotconverter application by wepack
	 - The directory which is an output from webpack compilation should be present in the root directory of dotconverter and should be named ```app```, and the generated application HTML entry point should be named ```index.html```. If you want to change these, you also have to edit appropriate variables in the ```main.js``` file (located in the root directory of the Dotconverter project).
	 - if you're just developing, you don't need to continue with the next step (packaging) - you can just run the Dotconverter from the command line (```npm run start``` or ```electron .```)
 2. Package the whole application into an electron application
	- this step is necessary if you need to distribute the Dotconverter as a regular desktop application (i.e. if you need to transfer it to another computer and launch it there simply via executing the exe file)
	- when in project root directory, run the following command: ```electron-packager .```
	- the packaged app will be generated into a new folder named like ```dotconverter-win32-x64```; you can grab this folder and distribute it (run the app by launching ```dotconverter.exe``` which is inside that folder)

The packaged app folder contains many DLL files, executable, ```locales``` folder, and ```resources``` folder - the resources folder contains ```app``` subdirectory where all files of our project are located, i.e. the contents of root directory of dotconverter are here (in the same form as they are when we compiled the application in the previous step). If you don't like this for any reason, you can try different packaging strategies, like generating ASAR archive (see [https://electronjs.org/docs/tutorial/application-distribution](https://electronjs.org/docs/tutorial/application-distribution) and [https://electronjs.org/docs/tutorial/application-packaging](https://electronjs.org/docs/tutorial/application-packaging)), or maybe using another packager like electron-builder ([https://github.com/electron-userland/electron-builder](https://github.com/electron-userland/electron-builder)) or electron-forge ([https://github.com/electron-userland/electron-forge](https://github.com/electron-userland/electron-forge))

We decided that the current packaging strategy is sufficient, since point cloud converter is a C++ program (not authored by us and it's a compiled C++ executable so even if it were authored by us, source code cannot be easily retrieved) and the CAD converter code - and even the whole code of the desktop converter including UI and stuff - is in the "compiled" form outputted by webpack, so the source is quite obfuscated. And most importantly, Dotconverter should not be ever distributed to public, it's an internal tool for us, so there's no need to worry about source code exposure anyway.

## Project structure

The directory of project contains several directories:

 - pointcloud_converter_program
	 - contains Potree Converter C++ executable and other related files (used for converting point clouds)
	 - for updating to a new version, just download a new release from PotreeConverter GitHub ([https://github.com/potree/PotreeConverter](https://github.com/potree/PotreeConverter)) and replace the old one in the directory
 - pointcloud_converter_bat_files
	 - dotconverter actually doesn't convert point clouds itself, it just generates and execute BAT files (command line scripts) that launch PotreeConverter with appropriate parameters; this directory is used for storing generated BAT files
	 - you don't need to touch the directory, but it may be useful to inspect the BAT files if the conversion of point clouds seems fucked up (it may e.g. happen that Dotconverter generates BAT files wrongly, so it's useful that you can see how the BATs look like)
 - viewer_app_stubs
	 - there are several versions of compiled viewer application (i.e. Dotviewer)
	 - the compiled viewer application has only a little modification when compared to the viewer application for web - it will load cloud/CAD from fixed destination (this enables us to output the viewer application that is bootstrapped to load converted point cloud/cad)
	 - you need to touch the directory only if you want to update the versions of compiled viewer application (just replace them with new ones)
 - other
	 - other stuff which didn't fit anywhere else
 - examples_to_convert	
	 - contains small example point cloud and CAD model that can be converted (so you can always test the converter how it works without tedious finding of suitable point clouds and CADs)
 - app
	 - this contains the compiled Dotconverter application, it's the output of the webpack compilation script
	 - you don't create this folder manually, and you don't modify it; in other words, you don't touch it at all
 - node_modules
	 - node modules used by Electron app
	 - you don't touch it

> When the application is packaged using ```electron-packager``` ([https://github.com/electron-userland/electron-packager](https://github.com/electron-userland/electron-packager)), the entire content of the project root (i.e. all directories) will be present in the packaged app. See the "Compilation and Packaging" section.

## Updating Electron

Occasionally, you may want to update the Electron version. That's useful e.g. because new Electron versions will ship with newer versions of Chromium browser. The easiest way of updating the Electron is uninstalling it and installing it again :-) Open command line, navigate to the project root and then execute the following commands:

```
npm uninstall electron
npm install electron --save-dev
```
Obviously, if you want to launch Dotconverter via exe and have it use new Electron version you just installed, you need to package it again.

