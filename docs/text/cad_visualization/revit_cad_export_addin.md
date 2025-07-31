# Revit CAD export add-in

This chapter explains why we have created [Autodesk Revit](https://en.wikipedia.org/wiki/Autodesk_Revit) Add-In for exporting CAD files and how it complements Dotconverter. It also generally describes the entire process of creation and development of Revit add-in ‒ we explain what an add-in is, how it's different from macro, take a look how Revit loads add-ins, and provide full instructions on how to create, develop and distribute a new Revit add-in.

> Note: The version of Revit we have used is 2019. Although unlikely, be aware that that some information may not be true anymore in newer Revit versions.

## Introduction

### Motivation

The initial implementation of CAD portion of Dotconverter (which is responsible for producing CAD models into a runtime format for Dotviewer) takes 2 files as the input: 
- DXF file of CAD model
- FBX file of CAD model exported via Revit

The implementation worked quite alright when objects in CAD had names assigned, because often the corresponding meshes in FBX retained those names to some degree and we were able to match/link meshes to their definitions in DXF file, and find into which layer they belong to (and thus we were able to assign them a correct color).

Then some more complex models came along, and even without names. This was a problem, since we weren't able to match objects to their definitions in DXF. Still, we have discovered that Revit saves layer color of CAD object into ```.ACADByObjectColor``` property of mesh in FBX, so at least we knew the correct layer color for each object. 

We didn't want to give up, so we tried to match layer colors against colors defined for layers in **Layer Definition Table** in DXF (the idea was that if a mesh has e.g. green color and layer A-WALL has its color defined as green, then the mesh belongs to A-WALL layer). However, this approach didn't work every time, since sometimes objects were colored not by layer color, but by their own entity color. Moreover, we didn't have enough CAD files to test on to be absolutely sure that ```.ACADByObject``` property is present every time when names are missing. To sum it up, our mechanism of layer matching was one big guessing game 😕.

### Main Idea of Revit CAD export add-in

So, after carefully thinking about the situation and how to make it better, I have come up with a different solution. I have found out that in Revit, it's possible to insert CAD file (be it DXF or DWG), hide some of its layers and then when we export to FBX, only visible layers are exported to the FBX. Thus, the main idea of solution is simple:
- Insert CAD file into Revit
- Hide all layers except Layer1, export to FBX
- Hide all layers except Layer2, export to FBX
- Hide all layers Except Layer3, export to FBX
- ... repeat for all layers
 
In the end, we'll end up with one FBX per layer. Each FBX will contain only objects (meshes) which belong to that layer, so we won't need to perform complex and uncertain layer matching in Dotconverter! 

We know that when we load the FBX corresponding to Layer1, then all meshes from that FBX belong to Layer1. And the color of Layer1 can be easily read from **Layer Table Record** in DXF file (actually, we don't do that in the final code, more on that later). The solution is really simple, and it works wonderfully.

However, doing all this manually isn't a viable option. Fortunately, Revit exposes a Revit API through which we can access Revit features and programatically trigger Revit actions which we normally have to do manually. Additionally, Revit allows to execute our custom programs (that use Revit API) through two mechanisms:
- Macros
- Add-Ins

### Revit API, add-ins and macros

We won't thoroughly explain differences between Macros and Add-Ins here. In short, Macros:
- are always distributed "openly" in source-code exposed form
  - (i.e. the whole macro solution is uncompiled and Revit compiles it automatically each time before executing the macro)
- must be executed via *Macro Manager*

The exposure of source code, distribution and launching macros are macro's downside (at least in my opinion).

Moreover, Revit officially supports only [SharpDevelop IDE](https://en.wikipedia.org/wiki/SharpDevelop) (comes bundled with Revit) for macro development. The upside is that it's easy and fast to write and execute a macro. The downside is that SharpDevelop sucks BIG TIME compared to [Visual Studio](https://en.wikipedia.org/wiki/Microsoft_Visual_Studio). You can use Visual Studio to develop macros, but there's NO WAY to debug the macro (breakpoints and such).

Contrary to macros, add-ins behave like you would expect for plugins: 
- they're compiled (so their source code isn't exposed)
- their distribution and execution is more user-friendly,
- you can use Visual Studio (or any other IDE) for development AND debugging

There's a catch, of course: it's not as easy to get add-in into Revit, to prepare it for the distribution, and to set it up on YOUR machine for a nice developer experience. However, it's worth it, so I decided to go with the add-in route rather than macro route. It's also forethoughtful planning decision should we ever need to distribute the add-in in public.

Revit API is a [.NET](https://en.wikipedia.org/wiki/.NET_Core) API which means it's possible to use any of the .NET compliant programming languages (C#, VB.NET, F#, etc.) to develop a plug-in. It's also possible to even use Ruby or Python, but I haven't explored these options in depth (I guess it would certainly be a pain to set these up 😖). For our purposes, the natural pick was C# ‒ the majority of resources for Revit add-in/macro stuff are in C#, and also C# is the most similar language of all these to JavaScript/TypeScript.

## Revit add-ins in general

> This guide is written for Revit 2019. It's likely it would work for older/newer versions as well, but it's not guaranteed.

We will use [Visual Studio](https://visualstudio.microsoft.com/) for development. If you don't have access to the Visual Studio, don't fret ‒ you can download a free version (which is almost the same as paid *Professional* version) called *Community*.

If you don't have ```.NET Framework 4.7``` installed (required for Revit 2019 API programming), you will need to download it and install. Watch out: you should actually install:
- ```.NET Framework 4.7 Developer Pack``` (which contains ```.NET Framework 4.7```),
- the ```.NET 4.7 Targeting Pack```,
- and the ```.NET 4.7 SDK```

The filename of the appropriate setup should be something like ```NDP47-DevPack-KB3186612-ENU.exe```, and you can try the following link for download: [https://www.microsoft.com/en-us/download/details.aspx?id=55168](https://www.microsoft.com/en-us/download/details.aspx?id=55168).

This guide tries to cover all necessary info, but in case something is missing or you want to dwell further into the stuff, here are the most useful resources:
 - [https://thebuildingcoder.typepad.com/](https://thebuildingcoder.typepad.com/)
 - [https://forums.autodesk.com](https://forums.autodesk.com) (the official Revit API forum)

If you encounter some problem, just try to google it (e.g. "revit api add-in debugging"), it will usually lead you to related article/post at one of the two mentioned sites.

### How Revit loads add-ins

Revit API applications (i.e. add-ins) are registered with Revit via a ```.addin``` manifest file. Manifest files are read automatically by Revit when they are placed in one of the two locations on a user's system:

 1. User add-ins: ```%appdata%\Autodesk\Revit\Addins\2019```
	- these are add-ins available only for the particular user
	- the exact path depends on the current user so it will be different for different people
	  - for me, it's ```C:\Users\antonin\AppData\Roaming\Autodesk\Revit\Addins\2019```
	  - you can copy and paste the ```%appdata%\Autodesk\Revit\Addins\2019``` into any Windows Explorer window to jump into the appropriate path for YOU
 2. Machine add-ins: ```%programdata%\Autodesk\Revit\Addins\2019```
	- these are add-ins available for all users on the machine
	- on most machines, it will be ```C:\ProgramData\Autodesk\Revit\Addins\2019```

All files named ```.addin``` in these locations will be read and processed by Revit during the startup.

### How to add add-in to Revit

Suppose that we have already made and compiled our add-in **DotviewerCadExport**. How do we get into the Revit? 

First, we copy the DLL of our add-in (```DotviewerCadExporter.dll```) into the **Machine add-ins** folder (```%programdata%\Autodesk\Revit\Addins\2019```). We could have used **User add-ins** folder as well, but we want the add-in to be available for all users, so that's why we went with **Machine add-ins**. 

Then, we need to create a ```.addin``` file for it and place it into the **Machine add-ins** folder (```%programdata%\Autodesk\Revit\Addins\2019```). So, create a new ```DotviewerCadExporter.addin``` file in the ```%programdata%\Autodesk\Revit\Addins\2019``` directory, with the following contents:

```xml
<?xml version="1.0" encoding="utf-8"?>

<RevitAddIns>
  <AddIn Type="Command">
    <Name>DotviewerCadExporter</Name>
    <FullClassName>DotviewerCadExporter.Command</FullClassName>
    <Text>DotviewerCadExporter</Text> 
    <Description>Exports stuff</Description>
    <VisibilityMode>AlwaysVisible</VisibilityMode>
    <Assembly>DotviewerCadExporter.dll</Assembly>
    <AddInId>3cc0e304-de5c-478f-9cf0-8360d9d95635</AddInId>
    <VendorId>com.dotviewer</VendorId>
    <VendorDescription>Dotviewer, www.dotviewer.com</VendorDescription>
  </AddIn>
</RevitAddIns>
```
I believe that a majority of properties are self-explanatory, but to pinpoint the most important ones:
- ```Assembly```
  - this is the path to the compiled DLL of your add-in
    - it can be both relative or absolute path
  - in our case, it's a relative path and it simply contains the DLL name
    - we can do this because the manifest file and DLL are in the same directory (in the ```%programdata%\Autodesk\Revit\Addins\2019```)
- ```FullClassName```
  - this is the name of your main class in the source code (including namespaces and such)
  - very important to set this right!
  - in our case, the name of our main class is ```Command``` and since it resides in the ```DotviewerCadExporter``` namespace, we write ```DotviewerCadExporter.Command``` as the value
- ```AddInId```
  - a 128-bit integer number used for identification (aka GUID) of the add-in
  - you can generate GUID e.g. at [https://www.guidgenerator.com](https://www.guidgenerator.com)

More info about properties and generally about manifest and add-in stuff can be found at "Add-In Registration" article at Autodesk Help web:
- [http://help.autodesk.com/view/RVT/2016/ENU/?guid=GUID-4FFDB03E-6936-417C-9772-8FC258A261F7](http://help.autodesk.com/view/RVT/2016/ENU/?guid=GUID-4FFDB03E-6936-417C-9772-8FC258A261F7)
- [https://knowledge.autodesk.com/search-result/caas/CloudHelp/cloudhelp/2016/ENU/Revit-API/files/GUID-4FFDB03E-6936-417C-9772-8FC258A261F7-htm.html](https://knowledge.autodesk.com/search-result/caas/CloudHelp/cloudhelp/2016/ENU/Revit-API/files/GUID-4FFDB03E-6936-417C-9772-8FC258A261F7-htm.html)

That's it. If you launch Revit, your add-in should be available under the ```Add-Ins -> External Tools -> DotviewerCadExporter```.

> Note that if you did have Revit already opened while you were adding the manifest file to the **Machine add-in directory**, you'll have to close and open the Revit again for the add-in to be available. Generally, each time you add or edit manifest file/s (or DLLs), you have to re-launch Revit.

## Developing Revit add-in

We already know how to get our add-in (well, generally any add-in) into the Revit. Let us present a simple way of developing an add-in. 

Suppose that we have performed **DotviewerCadExport** add-in registration (**How to add add-in to Revit** section), and that:
- we have ```DotviewerCadExport.dll``` and ```DotviewerCadExporter.addin``` in the ```%programdata%\Autodesk\Revit\Addins\2019\``` directory
- also, suppose that we develop our add-in in the ```C:\DotviewerCadExporter``` directory (i.e. this is where the Visual Studio project/solution is located), and the project is in the ```Debug``` configuration.

Do the following:

 1. Delete the ```%programdata%\Autodesk\Revit\Addins\2019\DotviewerCadExport.dll```
	- actually, this isn't necessary, but it's better to do it to prevent confusion
 2. Modify the ```%programdata%\Autodesk\Revit\Addins\2019\DotviewerCadExporter.addin``` manifest so that it points to the DLL located in build output path of Visual Studio
	 - replace the ```<Assembly>DotviewerCadExporter.dll</Assembly>``` property with ```<Assembly>C:\DotviewerCadExporter\DotviewerCadExporter\bin\x64\Debug\DotviewerCadExporter.dll</Assembly>```
	 - if the layout of the Visual Studio project is different, you need to modify the path accordingly
	 - when you want to switch project over to the *Release configuration*, just replace the ```Debug``` in the path with ```Release```

Alternatively, you don't need to bother with creating/editing ```.addin``` file at all and you can just use a *Revit Add-In Template* for Visual Studio:

 1. Download the template from https://github.com/jeremytammik/VisualStudioRevitAddinWizard
	- on GitHub, click ```Clone or Download``` then ```Download ZIP```
 2. Open the downloaded ZIP with the template, and zip the **contents**(!) of ```cs/``` folder into a file named ```Revit2019AddinWizardCs0.zip```
 3. Move the ```Revit2019AddinWizardCs0.zip``` to the ```C:\Users\%USERNAME%\Documents\Visual Studio 2015\Templates\ProjectTemplates\Visual C#```
	- the actual path will depend on your username, but it's easy to get into the folder it points to: just copy the path above and paste it into any Windows Explorer window and you will jump to the appropriate location (then insert the zip here)

If you open the Visual Studio and create a new project, you should have **Revit 2019 Addin** template available among C# templates.

> If the template isn't showing up, make sure you inserted the zip file into appropriate location and that it contains CONTENTS of the ```cs/``` folder, not the ```cs/``` folder itself. If you're sure you did this alright, try googling for "Visual Studio Template" not showing, you would probably need to delete *template cache*. Try instructions e.g. at the [https://developercommunity.visualstudio.com/content/problem/10872/item-template-does-not-show-when-added-as-zip-file.html](https://developercommunity.visualstudio.com/content/problem/10872/item-template-does-not-show-when-added-as-zip-file.html).

If you create a new project in Visual Studio using the template (name it e.g. ```RevitAddin1```), it will prepare the skeleton of the app and a default manifest file. Open ```Command.cs```, and replace the ```Execute``` method with the following:

```c#
public Result Execute(
          ExternalCommandData commandData,
          ref string message,
          ElementSet elements)
        {
            TaskDialog.Show("My Title", "My message.");
            
            return Result.Succeeded;
        }
```

```.addin``` manifest was generated automatically by the template, you don't even need to edit it. Now, each time you build the project, the Visual Studio will automatically copy the DLL and manifest file (from where your solution is located) to the appropriate Revit directory (by the way, template is set up so that it copies to **User add-in** Revit folder; in our manual approach, we copied to **Machine add-in** folder, but it really doesn't matter during development since add-in will be loaded in both cases).

> More info about the template can be found at [https://thebuildingcoder.typepad.com/blog/2018/09/revit-2019-visual-studio-net-add-in-wizards.html](https://thebuildingcoder.typepad.com/blog/2018/09/revit-2019-visual-studio-net-add-in-wizards.html). 

> More info about manifest file can be found e.g. at [https://thebuildingcoder.typepad.com/blog/2010/04/addin-manifest-and-guidize.html](https://thebuildingcoder.typepad.com/blog/2010/04/addin-manifest-and-guidize.html).

### Actually developing your add-in

Now, irrespective of whether you used template or set up everything manually, your development workflow looks like this:

 1. Open Visual Studio, edit add-in code, build.
 2. To run your add-in:
     - If Revit is opened, close it
       - Open Revit again and run the add-in from ```Add-Ins -> External Tools -> DotviewerCadExporter```.
 3. Suppose now that you want to change something in your add-in.
     - Switch to Visual Studio, edit add-in code, build. 
     - Go to step 2.
 
The good thing is that this workflow actually works. The bad thing is, obviously, that each time you make a change to the code and recompile, you have close and open the Revit again to be able to launch your (updated) add-in. This is extremely inconvenient, but luckily, we will show how to address this issue in the next section.

## Developing Revit add-in (without restarting Revit)

Normally, each time you update your add-in (i.e. build/compile it), you have to close the Revit and open it again to be able to run the updated version of your add-in. What a waste of time, right 😫? Fortunately!!! There is a better solution. You can use **Add-In Manager** by Autodesk (which is actually also an add-in) to circumvent this issue.

### Obtaining Add-In Manager

 1. Download Revit SDK 2019.
	- you should be able to find it on Autodesk web somewhere ([https://www.autodesk.com/developer-network/platform-technologies/revit](https://www.autodesk.com/developer-network/platform-technologies/revit))
	- the direct link to the SDK as of 12/2019 is [http://download.autodesk.com/us/revit-sdk/REVIT_2019_SDK.msi](http://download.autodesk.com/us/revit-sdk/REVIT_2019_SDK.msi), but that may change over time, so don't count on this link to work forever
	- there's also ```Revit SDK 2019.1``` available, but I haven't tested it, so it's better if you stick to Revit SDK 2019
 2. Install Revit SDK 2019.
	 - you can install it anywhere, it doesn't matter
	 - for the purpose of this guide, suppose we have installed to ```E:\Revit 2019 SDK```
 3. Copy ```Add-In Manager``` folder from SDK (```E:\Revit 2019 SDK\Add-in Manager```) to ```%programdata%\Autodesk\Revit\Addins\2019```, and go to that location.
 4. Move ```Autodesk.AddInManager.addin``` from the ```%programdata%\Autodesk\Revit\Addins\2019\Add-in Manager``` to one folder up, i.e. to the ```%programdata%\Autodesk\Revit\Addins\2019```.
 5. Edit the ```Autodesk.AddInManager.addin``` such that you replace ```[TARGETDIR]AddInManager.dll``` with ```Add-In Manager\AddInManager.dll```.

With this procedure completed, you'll have **Add-In Manager** available in Revit under the ```Add-Ins -> External Tools -> Add-In Manager```. More on that later.

> Note: As was already mentioned in the general explanation about add-ins, if you did have Revit opened during the procedure, the Add-In Manager won't be available yet. You have to close the Revit and open it again.

### Developing your add-in with Add-In Manager

Now that we have **Add-In Manager** available in Revit, we can use it to execute our add-in without the need to restart Revit each time we re-compile our add-in. The development workflow looks like this:

 1. Launch Revit.
 2. Open Visual Studio, edit add-in code, build.
	  - if you already built your add-in in the past, you can skip the build step
 3. To open Add-In Manager:
    - in Revit, click ```Add-Ins -> External Tools -> Add-In Manager -> Add-In Manager (Manual Mode)``` to launch Add-In Manager
 4. To register your add-in into the Add-in Manager:
     - in the opened Add-In Manager, click **Load**, and select the built DLL file of your add-in (it will be in the directory where you're developing the add-in, e.g. ```C:\DotviewerCadExporter\DotviewerCadExporter\bin\x64\Release```
       - be aware that sometimes the ```x64``` folder isn't here and it's straight in the ```bin```, or  in ```C:\DotviewerCadExporter\DotviewerCadExporter\bin\x64\Debug```
     - Now the Add-In Manager has the DLL of you add-in added. You don't need to do this step again.
 5. To run your add-in
    - In the opened Add-In Manager, unroll the ```DotviewerCadExporter.dll``` if not unrolled already, click on ```DotviewerCadExporter.Command```, and click the **Run** button.
 6. Suppose now that you want to change something in your add-in.
     - Switch to Visual Studio, edit add-in code, build.
 7. Switch to Revit and perform step 5 to run your updated add-in.

To further improve the developer experience, we can set the following keyboard shortcuts in Revit:

 1. In Revit, click ```File -> Options -> User Interface```, and ```Customize``` next to ```Keyboard Shortcuts```
 2. Search for "add-in" to quickly locate shortcuts associated with **Add-In Manager**
 3. Add shortcut for ```External Tools: Add-In Manager (Manual Mode)```, for example "AA" (i.e. hitting "a" letter twice)
	 - It may happen that the "AA" (or whatever shortcut you choose) is already assigned
	   - in that case, Revit will warn you about it
	   - You have then 3 options:
	     - either choose a different shortcut (one that isn't yet assigned to any command), 
	     - remove that shortcut from the command that has it assigned (type that command's name to the search field to quickly locate it),
	     - or ignore the warning.
	   - I recommend the first two options.
 4. Add shortcut for ```External Tools: Add-In Manager (Manual Mode, Faceless)```, for example "SS"

Now with shortcuts set up, you can open **Add-In Manager** just by hitting A key twice (i.e. type "aa", you don't have to hold Shift) and you no longer have to navigate to ```Add-Ins -> External Tools -> Add-In Manager -> Add-In Manager (Manual Mode)```. This speeds up **Step 3**. However, the second shortcut we have set up is more important: whenever you hit "ss", **Add-In Manager** will be opened in so-called *faceless* mode (which means without UI dialog) and it will execute the last command it has run. This speeds up **Step 5**. So from now on, every time you want to run your add-in again, just type "ss" and it will run.

> For more information about **Add-In Manager**, open ```Add-In Manager\AddInManagerHelpENU.chm``` in the folder where you have installed Revit SDK, e.g. for our example, it would be located in ```E:\Revit 2019 SDK\Add-In Manager\AddInManagerHelpENU.chm```.

## Revit Add-in Code Skeleton

**Revit 2019 Addin Template** provides a nice skeleton for your Revit add-in. When you want to create a new add-in, you can create a new project in Visual Studio using that template and you're all set. Just don't forget to go into ```Properties``` of the project, then to ```Build Events```, and delete the entire content of ```Post-build events command line``` (the commands there copy DLL and manifest to Revit User add-in folder, but since we use Add-In Manager, we don't need that anymore). 

Don't forget to update generated ```.addin``` manifest file, namely the ```VendorDescription```, ```Description```. ```VendorId``` and ```ClientId``` already contain new, unique GUID, so you don't have to change them. According to [https://thebuildingcoder.typepad.com/blog/2010/06/clientid-versus-addinid.html](https://thebuildingcoder.typepad.com/blog/2010/06/clientid-versus-addinid.html), ```ClientId``` is an older version of ```AppId``` property. So, better to rename the ```ClientId``` to ```AppId``` then. 

You can also create the project from scratch without the template whatsoever, here's how to do that:

 1. Open Visual Studio, click ```File -> New -> Templates -> Visual C#```, choose ```Class Library```, choose ```DotviewerCadExporter``` as ```Name```. Choose path where the whole project will be saved, e.g. ```C:\DotviewerCadExporter```. Ensure that ```.NET Framework 4.7``` is selected at the top. Click ```OK``` to create the new project.
 2. Delete ```Class1.cs``` from the project.
 3. In Solution Explorer, right click on ```References```, choose ```Add Reference```, click ```Browse```, add ```C:\Program Files\Autodesk\Revit 2019\RevitAPI.dll``` and ```C:\Program Files\Autodesk\Revit 2019\RevitAPIUI.dll```
 4. In Solution Explorer, under ```References```, right click on ```RevitAPI``` and choose ```Properties```, and there set ```Copy Local``` to false. Do the same for ```RevitAPIUI```.
 5. Add **App.cs**, **Command.cs** (right click on project in Solution Explorer, ```Add -> New Item -> Class```) and **DotviewerCadExporter.addin** (```Add -> New Item -> Text File```, and don't forget to rename the extension from .txt to .addin)files with the following contents:

**App.cs**

```c#
#region Namespaces
using System;
using System.Collections.Generic;
using Autodesk.Revit.ApplicationServices;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
#endregion

namespace DotviewerCadExporter
{
    class App : IExternalApplication
    {
        public Result OnStartup(UIControlledApplication a)
        {
            return Result.Succeeded;
        }

        public Result OnShutdown(UIControlledApplication a)
        {
            return Result.Succeeded;
        }
    }
}
```

**Command.cs**

```c#
#region Namespaces
using System;
using System.Collections.Generic;
using System.Diagnostics;
using Autodesk.Revit.ApplicationServices;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using Autodesk.Revit.UI.Selection;
#endregion

namespace DotviewerCadExporter
{
    [Transaction(TransactionMode.Manual)]
    [Regeneration(RegenerationOption.Manual)]
    public class Command : IExternalCommand
    {
        public Result Execute(
          ExternalCommandData commandData,
          ref string message,
          ElementSet elements)
        {
            TaskDialog.Show("Greeting Dialog", "Hello world!");

            // (you can gain access to stuff via following variables, should you need it):
            //UIApplication uiapp = commandData.Application;
            //UIDocument uidoc = uiapp.ActiveUIDocument;
            //Application app = uiapp.Application;
            //Document doc = uidoc.Document;
            
            return Result.Succeeded;
        }
    }
}
```

**DotviewerCadExporter.addin**

```xml
<?xml version="1.0" encoding="utf-8"?>
<RevitAddIns>
  <AddIn Type="Command">
    <Text>Command DotviewerCadExporter</Text>
    <Description>Converts stuff</Description>
    <Assembly>DotviewerCadExporter\DotviewerCadExporter.dll</Assembly>
    <FullClassName>DotviewerCadExporter.Command</FullClassName>
    <ClientId>5f960e80-3198-4f5f-9872-4d1604d72e21</ClientId>
    <VendorId>com.dotviewer</VendorId>
    <VendorDescription>Dotviewer, www.dotviewer.com</VendorDescription>
  </AddIn>
  <AddIn Type="Application">
    <Name>Application DotviewerCadExporter</Name>
    <Assembly>DotviewerCadExporter\DotviewerCadExporter.dll</Assembly>
    <FullClassName>DotviewerCadExporter.App</FullClassName>
    <ClientId>cbad07e9-0bf2-4d7a-83b4-e7ae5d761266</ClientId>
    <VendorId>com.dotviewer</VendorId>
    <VendorDescription>Dotviewer, www.dotviewer.com</VendorDescription>
  </AddIn>
</RevitAddIns>

```
Note that the ```DotviewerCadExporter.addin``` file won't be used during development (remember, we use **Add-In Manager** to run add-ins), it will be however used when the application is distributed to the users and they install it. The process of distribution and setup (installer) creation will be described later, but for now, you should know that our installer will:
 - put ```DotviewerCadExporter.addin``` straight to the **Machine add-ins** Revit folder (`%programdata%\Autodesk\Revit\Addins\2019`, aka `C:\ProgramData\Autodesk\Revit\Addins\2019`)
 - create ```DotviewerCadExporter``` folder in the **Machine add-ins** Revit folder, and put ```DotviewerCadExporter.dll``` into it

For that reason, the value of the ```Assembly``` is ```DotviewerCadExporter\DotviewerCadExporter.dll```.

> As discussed earlier, you should manually generate unique GUIDs for ```ClientId``` properties. So please, don't use ```5f960e80-3198-4f5f-9872-4d1604d72e21``` and ```cbad07e9-0bf2-4d7a-83b4-e7ae5d761266``` ‒ generate new GUIDs and insert them to ```ClientId``` properties.
> 
> Also, please choose a better ```Description``` 😁

Now the project can be built. Be aware that you'll probably get a warning like ```"There was a mismatch between the processor architecture of the project being built "MSIL" and the processor architecture of the reference "RevitAPI, Version=2014.0.0.0, Culture=neutral, processorArchitecture=x86", "AMD64". This mismatch may cause runtime failures. Please consider changing the targeted processor architecture of your project through the Configuration Manager so as to align the processor architectures between your project and references, or take a dependency on references with a processor architecture that matches the targeted processor architecture of your project"```. 

Don't bother with it, you can safely ignore it (see [https://thebuildingcoder.typepad.com/blog/2013/06/processor-architecture-mismatch-warning.html](https://thebuildingcoder.typepad.com/blog/2013/06/processor-architecture-mismatch-warning.html) for more info, e.g. how to make the warning disappear if it bothers you).

To run the add-in, launch Revit and use **Revit Add-In Manager** (as described in **Developing your add-in with Add-In Manager** section).

## Distribution of Revit add-in

We know how to create and develop Revit add-in, and how to run it on OUR machine. But how to get the add-in to other machines? Actually, it's not much different from what we already know (as described in **How to add add-in to Revit** section. All we have to do is to distribute (compiled) add-in DLL, ```.addin``` manifest file, and make sure they get into appropriate Revit directories on the other machine.

The first, and the easiest option, is to zip the DLL and manifest file along with a ```README``` file that explains where to put the DLL and manifest file. The user would need to place files into Revit folders manually, which is cumbersome for him, so we won't do that.

The second option is to also zip the DLL and manifest file, but instead of requiring the user to place the files into appropriate Revit folders manually, we would include a ```BAT``` file (i.e. ```cmd``` script) which does this automatically. That's better, the user would just need to unzip the zip and execute the BAT file, but we could improve the idea.

The third option is to create an ```EXE``` setup installer (actually a ```MSI``` installer, but that's a detail) which would place the DLL and manifest file to the Revit folders automatically. We won't need to distribute zip anymore ‒ just the EXE ‒ and the user would just need to click the EXE. Neat, right?

We'll use **Visual Studio 2015 Installer** template to produce the setup/installer. It's not the best solution out there, but it's easy and sufficient. So, download the [Microsoft Visual Studio 2015 Installer Projects](https://marketplace.visualstudio.com/items?itemName=VisualStudioClient.MicrosoftVisualStudio2015InstallerProjects) extension for Visual Studio 2015 and install it.

Now that we have the installer extension installed, we can continue further. Switch *Configuration* of the whole solution in Visual Studio to *Release*:
- right click to the solution in Solution Explorer
- choose ```Properties```
- then click ```Configuration Manager```
- then in ```Active Solution Configuration``` field choose ```Release ```

Then:
 1. In Visual Studio, add a new project to the solution, choose ```Other Project Types -> Visual Studio Installer -> Setup Project```, name it ```DotviewerCadExporterAddinSetup```.
 2. Left click on the newly appeared setup project in *Solution Explorer*, ```Properties``` tab should open on the right side of the screen:
	-  Change ```Author``` and ```Manufacturer``` to ```Dotviewer```
	-  Change ```TargetPlatform``` to ```x64```
	-  Change ```Description``` to ```Dotviewer CAD Exporter add-in for Revit 2019```
 3. File System tab should be already opened in the center of the Visual Studio. Click on ```Application Folder``` there, ```Properties``` tab should open on the right side of the screen:
	 - change ```DefaultLocation``` to ```[CommonAppDataFolder]\Autodesk\Revit\Addins\2019```
 4. Right click on ```Application Folder```, select ```Add -> Folder```, name it ```DotviewerCadExporter```.
 5. Right click on the ```DotviewerCadExporter``` folder, select ```Add -> Project Output```, choose ```Primary Output```.
 6. At the *File System* tab, in its right pane, there should be many DLLs now and ```Primary Output from DotviewerCadExporter``` record. Select everything except the primary output and exclude it (```Properties``` on the right side of the screen, set ```Exclude``` property to true).
 7. Right click on ```Application Folder```, select ```Add -> File```, and add the ```DotviewerCadExporter.addin``` from the solution (you have to navigate through the open file dialog all the way into your project's solution).
 8. In *Solution Explorer*, there's a toolbar with multiple icons, some of them may be hidden behind the ```''``` button (```Explorer Toolbar Options```). With ```DotviewerCadExporterAddinSetup``` project selected:
     - click the ```Launch Conditions Editor``` icon at the toolbar
     - in the opened ```Launch Conditions``` tab, click ```Launch Conditions``` folder and ```.NET Framework```, and in the ```Properties``` at the right side of the screen, set ```Version``` to ```.NET Framework 4.7```
 
### Making installer for a new version of add-in

It's very probable that at some point, you will update you add-in somehow (fix bugs, maybe add some new functionality etc.), in other words, you will make a new version of the add-in. 

It's not sufficient to build the add-in project again and build the installer (setup) project again and distribute the new installer to the users ‒ such installer would refuse to install and print an error *"Another version of this product is already installed. Installation of this version cannot continue. To configure or remove the existing version of this product, use Add/Remove Programs on the Control Panel."*. 

That's very inconvenient ‒ to force user to go into Control Panel to remove the app, uninstall and then launch the installer again. In order to avoid this, we need to do the following:

 1. In *Solution Explorer*:
     - click on the setup project, and in ```Properties```, increment the ```Version``` property
       - (it's in major-minor-patch format, visit e.g. [https://semver.org/](https://semver.org/) for more info)
     - let's say that currently the value is ```1.0.0``` and we made only a small change in our add-in, thus we'll increment the "patch" portion of the version: change the value to ```1.0.1```
	 - Visual Studio will probably prompt/warn you about changing the ```ProductCode```.
	   - click ```Yes```, and it will update ```ProductCode``` automatically
 2. Make sure that ```DetectNewerInstalledVersion``` is set to true.
	 - this will prevent users from installing older version of add-in if they already have a newer one installed (they can still install the older version of course, but they will need to remove the newer version manually from *Control Panel*)
 3. Make sure that ```RemovePreviousVersions``` is set to true.
	 - to be honest, I'm not really sure what this actually does 🤔, but the name suggests that it will probably remove files from previous versions, which is good
 4. I recommend putting the value of ```Version``` also into the ```ProductName``` field:
   - this isn't needed, but it's good thing to do since version of your add-in will be displayed in installer title, in **Control Panel** (should you want to remove it) etc
   - change it to ```DotviewerCadExporter Add-In for Revit 2019 (1.0.1)```
 6. Open ```AssemblyInfo.cs``` of ```DotviewerCadExporter``` project and change ```AssemblyFileVersion``` to ```1.0.1.0```.
	 - (we ignore the fourth number in the version and treat it like *major-minor-patch* for consistency reasons)

Now, if you build the project, build the installer (setup) project and execute the newly produced installer, the installer will install the new version of add-in even if older version is already installed (everything from old version will be removed of course). Which is exactly what we want.

> Actually, if you haven't made any changes into the add-in code (e.g. maybe you just modified the manifest file), you don't need to change ```AssemblyFileVersion```. However, I recommend you change it nevertheless to avoid screwing up. Because if you update add-in code and don't increment the version, then the DLL will not be updated even when you run the new installer 😨.

When you start to distribute your add-in installers, you should always increment the versions, obviously. However, during the development (when you're just experimenting with all this setup/installer stuff), you can always return back to ```1.0.0``` version easily ‒ just uninstall the add-in (which is e.g. ```1.0.3```) via **Control Panel** (```Apps&Features``` tab in Win10, and ```Add/Remove Programs``` or something like that in Win7) and you're good (i.e. you can safely build an ```1.0.0``` installer).

> One final note: you shouldn't bundle any dependencies in your installer, so if some dependency magically appeared in the installer project, exclude it.

### Customization of the installer

#### **Customizing installer text**

You can change the text that installer displays by right clicking in *Solution Explorer* on the installer project and selecting ```View -> User Interface```. A tab will open with several fields, explore them, they're quite self-explanatory.

#### **Customizing icon in Control Panel**

To change icon that will be displayed in **Control Panel** (e.g. in **Add/Remove programs** section), first you actually need to have some icon (```ICO``` file with ```*.ico``` extension). How to generate an [ICO](https://en.wikipedia.org/wiki/ICO_(file_format)) file from an image is out of scope of this guide and it's not as simple as one would think (an ICO file may contain different image in different resolutions ‒ ```32x32```, ```64x64``` etc.), please search the internet for more info.

> Since the whole Dotviewer project is JavaScript/TypeScript project, we use an [icon-gen](https://www.npmjs.com/package/icon-gen) NPM package in our build step to generate ICO files from images. It can generate ICO files with images in multiple resolutions in it, and it can even generate ICO from SVG image. If you're familiar with JavaScript and NPM (which you're probably are if you're reading this), you can use that to generate your icon.

Assuming you have an ICO file:
- add the ICO to your ```Resources``` folder in Visual Studio
- left click it and in ```Properties```, change ```Build Action``` to ```None```
- then in the ```File System``` tab of the installer project, go into ```Application Folder -> DotviewerCadExporter```, and add the ICO file from you ```Resources``` folder there
- then, left click it and in ```Properties```, set ```Exclude``` to true (this will make sure that the ICO file won't actually be "installed" into Revit folder
- finally, left click the installer project in *Solution Explorer* and in ```Properties```, click on the ```AddRemoveProgramsIcon```, select ```Browse``` and select the ICO file

#### **Customizing title background in installer**

The installer has several steps ("screens"), each step has its title (e.g. the first screen has title like *"Welcome to the DotviewerCadExporter Add-in for Revit 2019 (1.0.0) Setup Wizard"*). The background of the title (called *"banner icon"*) is a ```500x70``` image. 

The default banner icon is a ```500x70``` image where's a small picture of the computer with a CD in front of it near the right border of the image. This banner icon can be changed. Create your own banner icon image (remember, it must be ```500x70px```) in ```BMP```, ```JPG``` or ```PNG``` format, add it to your ```Resources``` in the ```DotviewerCadExporter``` project and to ```Application Folder``` in the installer project in the same way you added the ICO in the **Customizing icon in Control Panel** section.

To change the banner icon in the installer:
- open ```View -> User Interface``` as described in the **Customizing installer text** section, and click on some screen (e.g. on the ```Welcome```).
- In ```Properties```, there's a ```BannerBitmap``` property which you can change.
- ```Files of type``` field says that you can use only ```.bmp``` and ```.jpg``` files, but that's actually not true - PNG will work as well (haven't tested other file formats, but maybe they will work as well), you just need to change ```Files of type``` to ```All Files```.
- Select the appropriate image from your ```ApplicationFolder``` and it's done. You have to do this for all screens (```Installation Folder```, ```Confirm Installation``` etc.).

> TODO: 
> - Unsigned add-ins problematic (security stuff - "The publisher of this add-in could not be verified" warning)
> - Try "Always Load" option and see what it does

## Revit Add-in code: Advanced stuff

Let's look at some more advanced stuff related to Revit add-in development.

### Adding UI controls for our add-in into Revit

Currently, we are able to run our add-in in Revit by clicking on the ```Add-Ins -> External Tools -> DotviewerCadExporter```. It would be nicer if our add-in would have its own tab/panel/button with a representative icon. To do that:

 1. Add a new folder named ```Resources``` to the ```DotviewerCadExporter``` project
     - right click the project, ```Add -> New Folder```
 2. In an image editor of your choice, create a ```32x32``` PNG named ```icon-dotviewer-revit-addin-32x32.png```.
 3. Add the PNG to the ```Resources``` folder
     - you can drag and drop the PNG from explorer to the folder in Visual Studio
 4. Click on the PNG in Solution Explorer, and in the ```Properties```, change ```Build Action``` to ```Embedded Resource```.
 5. In *Solution Explorer*, right click on ```References``` and add a reference to the ```PresentationCore``` DLL.
     - we need this to be able to access ```System.Windows.Media.Imaging``` (see the ```App.cs``` code below)
 6. Replace the contents of ```App.cs``` with the content below:

**App.cs**

```c#
#region Namespaces
using System;
using System.Collections.Generic;
using Autodesk.Revit.ApplicationServices;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using System.Windows.Media.Imaging;
using System.IO;
#endregion

namespace DotviewerCadExporter
{
    class App : IExternalApplication
    {
        public Result OnStartup(UIControlledApplication a)
        {
            String addinTabNameInRevitMenu = "Dotviewer";
            a.CreateRibbonTab(addinTabNameInRevitMenu);

            Autodesk.Revit.UI.RibbonPanel ribbonPanel = a.CreateRibbonPanel(addinTabNameInRevitMenu, "CAD");
            string thisPath = System.Reflection.Assembly.GetExecutingAssembly().Location;

            PushButtonData exportCadButtonData = new PushButtonData("export_cad_file", "Export CAD file", thisPath, "DotviewerCadExporter.Command");
            exportCadButtonData.AvailabilityClassName = "DotviewerCadExporter.Availability";

            PushButton exportCadButton = ribbonPanel.AddItem(exportCadButtonData) as PushButton;
            exportCadButton.ToolTip = "Exports CAD file (DWG/DXF) into file which may be imported into Dotconverter (Dotconverter can then convert this file into the runtime format that can be visualized in Dotviewer)";
            exportCadButton.LargeImage = PngImageSource("DotviewerCadExporter.Resources.icon-dotviewer-revit-addin-32x32.png");

            return Result.Succeeded;
        }

        public Result OnShutdown(UIControlledApplication a)
        {
            return Result.Succeeded;
        }

        /// <summary>
        /// Retrieves PNG from resources as ImageSource object which can then be used for UI button image.
        /// </summary>
        /// <param name="embeddedPath">Path to PNG in assembly resource</param>
        /// <returns></returns>
        private System.Windows.Media.ImageSource PngImageSource(string embeddedPath)
        {
            Stream stream = this.GetType().Assembly.GetManifestResourceStream(embeddedPath);
            var decoder = new System.Windows.Media.Imaging.PngBitmapDecoder(stream, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.Default);

            return decoder.Frames[0];
        }
    }

    /// <summary>
    /// Having this class and returning true from it allows our add-in button 
    /// to be active in zero-document state (i.e. no document opened in Revit).
    /// </summary>
    public class Availability : IExternalCommandAvailability
    {
        public bool IsCommandAvailable(
          UIApplication a,
          CategorySet b)
        {
            return true;
        }
    }
}
```

I think the code is quite self-explanatory. It's best if you launch Revit to see what it does to get a better picture. One interesting thing is the ```Availability``` class. We need to have it there, otherwise our button wouldn't be clickable in so-called *zero document state* (= no document opened in Revit, i.e. right after you launch it), and that would be bad for our case. Notice that in ```OnStartup``` we set the value of ```exportCadButtonData.AvailabilityClassName``` to the appropriate value.

Since we now have a button in UI for our add-in, we can also modify our add-in manifest file. We modify it such that we remove everything between the ```<AddIn Type="Command">``` and ```</AddIn>``` including the tags itself. By removing it, command of our add-in will no longer be accessible in ```Add-Ins -> External Tools```, but that's okay ‒ the command can now be executed via UI button. So, replace the contents of manifest file with the following:

**DotviewerCadExporter.addin**
```xml
<?xml version="1.0" encoding="utf-8"?>
<RevitAddIns>
  <AddIn Type="Application">
    <Name>Dotviewer CAD Exporter</Name>
    <Assembly>DotviewerCadExporter\DotviewerCadExporter.dll</Assembly>
    <FullClassName>DotviewerCadExporter.App</FullClassName>
    <ClientId>cbad07e9-0bf2-4d7a-83b4-e7ae5d761266</ClientId>
    <VendorId>com.dotviewer</VendorId>
    <VendorDescription>Dotviewer, www.dotviewer.com</VendorDescription>
  </AddIn>
</RevitAddIns>
```

For more info about all this, you can visit the following links:

 - [https://forums.autodesk.com/t5/revit-api-forum/ribbon-panel-button-image-from-embedded-resource/td-p/6439563](https://forums.autodesk.com/t5/revit-api-forum/ribbon-panel-button-image-from-embedded-resource/td-p/6439563)
 - [https://forums.autodesk.com/t5/revit-api-forum/adding-custom-add-ins-to-a-new-tab-or-ribbon/td-p/6986027](https://forums.autodesk.com/t5/revit-api-forum/adding-custom-add-ins-to-a-new-tab-or-ribbon/td-p/6986027)
 - [https://thebuildingcoder.typepad.com/blog/2011/02/enable-ribbon-items-in-zero-document-state.html](https://thebuildingcoder.typepad.com/blog/2011/02/enable-ribbon-items-in-zero-document-state.html)
 - [http://help.autodesk.com/view/RVT/2019/ENU/?guid=Revit_API_Revit_API_Developers_Guide_Introduction_Add_In_Integration_Add_in_Registration_html](http://help.autodesk.com/view/RVT/2019/ENU/?guid=Revit_API_Revit_API_Developers_Guide_Introduction_Add_In_Integration_Add_in_Registration_html)
