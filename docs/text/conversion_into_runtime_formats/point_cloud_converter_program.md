# Conversion of point cloud into runtime format

Dotviewer/Potree doesn't display original point cloud files. That wouldn't be feasible in the browser, because of myriad of reasons, main ones being the necessity to wait ages before the huge point cloud file would be downloaded, and performance reasons. Instead, the original point cloud is pre-processed (**converted**) into a so-called *runtime format*. During the conversion, points from the original point cloud are partitioned into a hierarchical spatial data structure called [octree](https://en.wikipedia.org/wiki/Octree). 

The partitioning algorithm isn't your standard octree partitioning where you just distribute points into octants, though. The points are distributed such that each level of the octree contains more detailed representation of the ENTIRE point cloud. To put it simply, if you look at the point cloud from a far distance, only the root octree node has to be downloaded and displayed; the root node contains e.g. just 1000 points, but that's totally sufficient, given that we look at the point cloud from afar! When we get closer, deeper levels of octree are being downloaded and displayed, so we get an appropriate detail. It is a very clever mechanism.

So, the term *runtime format* is more of an abstract term, since the result of the conversion isn't a single file, but MANY files. These files are called *nodes*, because, well, they correspond to the nodes of the octree data structure. They're usually around hundreds of KB, generally ranging from 1KB to 2MB. Because of that, they're fast to download, and since we only need a subset of nodes at once (and not all of them), the browser is able to handle that.

The Dotviewer supports 3 runtime formats:
- Custom Potree binary format (from 2015)
- LAS
- LAZ

All of these runtime formats represent the octree data structure. The only thing that differs is how the points inside the node files are stored. Binary format is suitable for point clouds that have only ```position``` and ```color``` information (and/or ```intensity```) ‒ these are typically obtained via photogrammetry. For point clouds that come from [LiDAR](https://en.wikipedia.org/wiki/Lidar) measurements, LAS/LAZ is used.

Since Dotviewer has roots in **Potree**, it uses its converter program for converting point clouds into a runtime format ‒ **PotreeConverter**. The converter is written in C++. It's open-source (as the whole Potree is), so for what it's worth, we're able to modify it if necessary. Modifications, however, require recompilation of the C++ program and that's not such a simple thing, so in this file, we provide instructions how to do that.

> The instructions are a little bit dated now, but I hope nothing has changed that much with newer Visual Studio and Windows.

We also created a **Dotconverter**, which acts as an UI for the **PotreeConverter**. More on this later.

## How to compile PotreeConverter in Visual Studio 15 on Windows 7 (64-bit)

The instructions are a little bit dated now, since the guide was created in August 2016 and tested on Win7 (64-bit), but I hope it would work even for newer Visual Studios and Windows. If not, may god be with you 😨😁

Sources which were used to create these instructions, and useful links:
- https://github.com/potree/PotreeConverter
- https://groups.google.com/forum/#!topic/lastools/zDfLAcbSR7o0
- http://www.boost.org/

### **1) LAStools download**

#### **1.1a)**

Run following in the windows command line (you can save it into the ```lastools_cmake.bat``` and execute):

> Note: I have decided that I want to have all shit in the ```C:\Job\pointcloud\c_workspace\dot_converter``` directory, if you decide for a different directory (e.g. ```D:\workspace\projects\converter```) ‒ which is likely to happen ‒ you have to use it instead. I will assume ```C:\Job\pointcloud\c_workspace\dot_converter``` for the rest of this file.

```cmd
cd C:\Job\pointcloud\c_workspace\dot_converter\
mkdir lastools
cd lastools

git clone https://github.com/m-schuetz/LAStools.git master
cd master
mkdir build
cd build
cmake -G "Visual Studio 14 2015 Win64" ../
```

#### **1.1b)** 

Alternatively (I haven't tested it, but it should work), I have downloaded ```LAStools-master.zip``` which is content of the https://github.com/m-schuetz/LAStools.git, so if the git is somehow fucked up or non-existent now, run this script instead:

```cmd
cd C:\Job\pointcloud\c_workspace\dot_converter\
mkdir lastools
```
Do not close the command line. Unzip ```LAStools-master.zip``` inside the ```lastools``` folder.
Rename the unzipped folder ```LAStools-master``` to ```master```. Then run the following:

```cmd
cd master
mkdir build
cd build
cmake -G "Visual Studio 14 2015 Win64" ../
```

#### **1.2)** Everything should be done by now 

Inside ```C:\Job\pointcloud\c_workspace\dot_converter\```, there should be the ```lastools``` directory:

```
lastools
  master
    (contents of lastools - directories like ArcGIS_toolbox, bin, build, data, LASlib, LASzip, ...)
```

> Note: It is probably unuseful, but I have captured changes of https://github.com/m-schuetz/LAStools.git vs original LAStools, so if the https://github.com/m-schuetz/LAStools.git is not available and unzipping ```LAStools-master.zip``` does not work either, try to fork LAStools and add the changes which are described in the ```git_diff__lastools_mschuetz__vs_normal_lastools__26_8_2016.htm``` file.

> Note: The command line scripts are from https://github.com/potree/PotreeConverter

### **2) LASlib compilation**

#### **2.1)** 

Open ```LASlib/LASlib.dsw``` (inside ```lastools/master/```), convert to Visual Studio 15 (VS15) solution by clicking OK.

#### **2.2)** 

Make the following changes to source code as described below.

##### **2.2.1)** 

Comment out lines 56-60 of ```mydefs.hpp``` to remove the ```typedef of BOOL```.

##### **2.2.2)**

Replace all instances of ```BOOL``` with ```bool``` in all files. All necessary files are most probably in these directories: 
- ```LASlib/src```
- ```LASlib/inc```
- ```LASzip/src```

It will be around 1000 replaced entries, and watch out ‒ replace only whole words, otherwise ```typedefs``` like ```laszip_BOOL``` would be renamed as well, which is bad.

##### **2.2.3)** 

Rename or delete the ```stl``` directory. I have renamed it to ```stl_FUCK_YOU``` and it works well 😅

##### **2.2.4a)**

In ```lasindex.hpp```, ```lasinterval.hpp``` (inside the ```LASzip/src```), insert the following line:

```cpp
#define _SILENCE_STDEXT_HASH_DEPRECATION_WARNINGS
```

Insert it for examaple before ```#include "mydefs.hpp"```, e.g. at lines 40 (```lasindex.hpp```) and 35 (```lasinterval.hpp```).

##### **2.2.4b)** 

Alternatively, find and replace ```hash_map``` for ```unordered_map```, as suggested on the internet. It should work too, but I haven't tested it.

#### **2.3) Set up the project for 64bit compile** 

- Open ```Build -> Configuration Manager```
- Selecting ```"<New...>"``` under "Active solution platform", set the name of the new platform to "X64", and copy settings from Win32
- Close the Configuration Manager

#### **2.4) Change the ```Runtime Library to DLL```** 

- Right-click on the ```LASlib``` project (in the ```Solution Explorer``` window on the left), choose ```Properties```
- On the top, select the ```Debug configuration``` and the new x64 platform
  - Note: the x64 may be already selected
- Navigate to ```Configuration Properties --> C/C++ --> Code Generation```
- Change Runtime Library to ```"Multi-threaded Debug DLL (/MDd)"```
- Now select the ```Release configuration``` (click OK if popup window about saving changes appears) and the new x64 platform
- Change its ```Runtime Library``` to ```"Multi-threaded DLL (/MD)"```
- Save all changes

#### **2.5) Disable benign warnings to make finding errors easier** 

- Go to ```Project Properties```
- ```Configuration Properties -> C/C++ -> Advanced -> Disable Specific Warnings```
- Copy following to the input field: ```4800;4996;4267;4244```
- Repeat for ```Release``` and ```Debug``` builds

#### **2.6)** OPTIONAL, I.E. NOT NECESSARY STEP

I have never done this, but I leave it here for a reference. Change the copy target for the lib files:
- Go to ```Project Properties```
- ```Configuration Properties -> Build Events -> Post-Build Event```
- Change command line to the ```lib64``` directory instead of ```lib```
- Create the ```lastools\LASlib\lib64 directory```
- Repeat for both ```Debug``` and ```Release```, except for debug change the filename to ```LASlibD.lib```

Finally, add an extra line to the post-build steps to also copy the ```vc100.pdb``` debug objects. To do this, you must have separate ```lib``` directories for debug and release: in my case, ```lib64``` and ```lib64D```.

#### **2.7) Compiling ```LASlib```** 

Now you can compile ```LASlib```:
- Right-click on the ```LASlib``` project (in the ```Solution Explorer``` window on the left), and choose ```Build```

#### **2.8)** 

To be able to compile ```lasexample``` projects (```lasexample```, ```lasexample_write_only```; ```laszippertest``` is OK as it is), you have to change also their project properties just like with ```LASlib``` project (steps **2.3**, **2.4**, **2.5**). 

The most important is to set ```"MD"``` (for ```Release```) and ```"MDd"``` (for ```Debug```) in ```Configuration Properties -> C/C++ -> Code Generation```.
Also, it seems that before compiling ```lasexample``` project, you have to compile ```LASlib``` project first (so the LIB file is generated).

### **3) LASzip compilation**

We need to compile the ```LASzip``` because we need the "LIB" file.

#### **3.1)** 

Open ```LASzip/LASzip.dsw``` project, convert to VS15 solution. If you have been curious and already compiled ```laszippertest``` project (from the ```LASlib``` solution), click ```"Yes"``` when popup appears, saying something about overwriting.

#### **3.2)** 

When trying to build ```LASzip```, you may encounter Command line error ```D8016: '/ZI' and '/Gy-' command-line options are incompatible```. I don't know how, but it got magically away as I tried to build again. I think I clicked again on ```Debug```, or switched ```Debug-Release``` forth and back. Maybe changing those command-line settings would work as well.

#### **3.3)** 

Add ```4996;4800``` to ```Configuration Properties -> C/C++ -> Advanced -> Disable Specific Warnings```.

#### **3.4)** 

If you get compiler complain shit about ```laszip_bool```, you have messed up in replacing ```BOOL``` to ```bool``` in previous steps 😫. Just replace ```laszip_bool``` with ```laszip_BOOL``` in all files in ```LASzip``` directory. 

I have discovered that replacing in files when you choose an entire directory somehow does not work (at least not for me), so really be sure you have replaced all occurrences (look into ```laszip.cpp```, ```laszip_dll.h``` and similar files).

#### **3.5)** 

Compile in ```Release``` (```Debug``` is fucked up, don't know why), and be sure you compile for ```x64```.

If you don't see ```x64``` option in ```Configuration Manager```, just do the same thing as when compiling ```LASlib``` (see the **2.3) Set up the project for 64bit compile** part)

### **4)** Boost C++ library download

#### **4.1)** Download Boost 

Download the library from http://www.boost.org/. I have used Boost 1.60, but newer versions would probably work as well. Just to be sure, just click OK to everywhere during the Setup (Boost shall install itself into the Program Files).

### **5)** Creating PotreeConverter solution for VS15

#### **5.1)**

Run following script in the command line. You need to modify it so it points to the correct directories. 

> Just as I have mentioned earlier, I have decided that I want to have all shit in the ```C:\Job\pointcloud\c_workspace\dot_converter``` directory. If you decide for another directory, you have to replace ```C:\Job\pointcloud\c_workspace\dot_converter``` with your directory in the script.

> Note: the lines starting with ```#``` will not be executed, i.e. they are treated as comments (which they are), but if it fucks the script up, just delete them.

```cmd
###################################
# make sure you've got these environment variables set with your directory structure
###################################
set LASZIP_INCLUDE_DIRS=C:\Job\pointcloud\c_workspace\dot_converter\lastools\master\LASzip\dll
set LASZIP_LIBRARY=C:\Job\pointcloud\c_workspace\dot_converter\lastools\master\LASzip\Release\LASzip.lib

set BOOST_ROOT=C:\Program Files\boost\boost_1_60_0
set BOOST_LIBRARYDIR=C:\Program Files\boost\boost_1_60_0\stage\lib

###################################
# smrceant: this is sufficient to do just once, if you have done that already, you can comment it out
# compile boost
###################################
cd boostDir
cd C:\Program Files\boost\boost_1_60_0
b2 toolset=msvc-14.0 address-model=64 link=static link=shared threading=multi --build-type=complete stage --width-system --with-thread --with-filesystem --with-program_options --with-regex

###################################
# checkout PotreeConverter
###################################

cd C:\Job\pointcloud\c_workspace\dot_converter\
mkdir converter
cd converter

git clone https://github.com/potree/PotreeConverter.git develop
cd develop
mkdir build
cd build

###################################
# VS2015 64bit project
###################################
cmake -G "Visual Studio 14 2015 Win64" -DBoost_USE_STATIC_LIBS=ON -DBOOST_ROOT=%BOOST_ROOT% -DBOOST_LIBRARYDIR=%BOOST_LIBRARYDIR% -DLASZIP_INCLUDE_DIRS=%LASZIP_INCLUDE_DIRS% -DLASZIP_LIBRARY=%LASZIP_LIBRARY%  ..\

# copy ./PotreeConverter/resources/page_template to your binary working directory.
```

> Note: As the note inside the script says, if you have already compiled Boost library before (for example, in case you fucked up and now you are executing the script for the second time 🙂), you don't need to compile it again. Just delete or comment out the ```cd boostDir, cd blabla, b2 blabla```.

Some additional info:
- ```LASZIP_INCLUDE_DIRS``` should point to ```LASzip\dll``` directory where LASzip DLL is present
- ```LASZIP_LIBRARY``` should point to the .lib file generated by compilation of ```LASzip``` (step 3)
- ```BOOST_ROOT``` should point to directory where BOOST C++ library is installed
- ```BOOST_LIBRARYDIR``` should point to the sub-directory inside ```BOOST_ROOT``` where ```.lib``` files are present

If https://github.com/potree/PotreeConverter.git does not work, you can use contents of ```PotreeConverter-develop.zip```, but make sure that the directory structure would be identical (contents of ZIP file must be in ```C:\Job\pointcloud\c_workspace\dot_converter\converter\develop\```, and you have to create the build directory there manually).

### **6)** Compiling Potree Converter

#### **6.1) Open solution** 

Open solution ```C:\Job\pointcloud\c_workspace\dot_converter\converter\develop\build\Potree.sln```

#### **6.2) Build the project** 

Build the ```PotreeConverter``` project. It shall proceed without any errors (be sure you build in ```Release```, ```x64```). After a successfull compilation, continue with the next step.

#### **6.3)** 

Copy ```laszip.dll``` (from ```LASzip/dll```) to directory where VS15 outputted EXE file (e.g. ```C:\Job\pointcloud\c_workspace\dot_converter\converter\develop\build\PotreeConverter\Release```).

The path where VS15 outputted the file can be read from the VS Build log output which is displayed when the ```Build``` is complete.

#### **6.4) Potree Converter EXE distribution** 

When you distribute the EXE file (i.e. deploy on a backend server), you also need to put ```msvcp140.dll``` and ```vcruntime140.dll``` into the same directory as the EXE, otherwise you may not be able to run it on a different PC.

#### **6.5) Relax, it's fucking done 🥳**  


## Dotconverter

**Dotconverter** is a desktop application which is basically an UI for the conversion process. We can drag and drop an original (source) point cloud file into it, set conversion parameters etc., hit the button and the application will convert the point cloud for us (by calling **PotreeConverter** EXE under the hood).

> More information about Dotconverter can be found in the [dotconverter.md](dotconverter.md).
