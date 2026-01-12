This is source code for dotviewer from July 2018. The code is quite documented, but further documentation and cleanup is necessary. The code covers stuff from phase1 - limitbox rotation etc.

If you just want to convert pointcloud to dotviewer application format, download dotconverter_v012.zip from g4d server. It ships with the application that is built from this source code.

The instructions how to compile the application from the source code follows.

---
How to compile dotviewer for deployment (publishing, i.e. production version)
---

1) Install node.js

Install node.js:
 see https://nodejs.org/en/download/current/
 install the "current" version, not the LTS.

2) Install dependencies

Run terminal (command line).

Navigate into the project directory. If the application is in C:\projects\web\job\dotviewer\application\browser, then you type something like this into the terminal:

cd C:\projects\web\job\dotviewer\application\browser

When you're in the project directory, type this into the terminal:

npm install

You will have to wait around 1-5 minutes until all of them are installed.

3) Compile

(assuming you're in the project directory; if not, navigate here - see the 2) how to do that)

type into terminal the following command:

npm run deploy

You will have to wait around 1-2 minutes.

4) Copy pointcloud

You need to copy the pointcloud you wish to have in the application by creating "pointcloud" directory in dist/ folder and putting the pointcloud converted using potree converter in here.

5) See the result

The compiled application is available in dist/ directory. Launch dotviewer.html to execute it.
You can copy the whole dist/ directory onto the server.

6) Changing pointcloud

Just replace the contents of "pointcloud" directory with another pointcloud. You don't need to compile the application again! This is useful if you need to upload multiple pointcloud onto the server. Compile once, copy the whole dist/ into folders on server (e.g. into folders "karlstejn", "vranov", "smrzovka"). Then in each of those folders, create "pointcloud" folder, and upload appropriate pointcloud in here.

---
How to compile dotviewer for development
---

Development build differs from deployment in these things:
- faster compilation
- source maps
- source is not obfuscated, nor minified

Do step 1) and 2) from "How to compile dotviewer for deployment".

1) Same as 1) in "How to compile dotviewer for deployment". If you did that step already, don't do it again - you need to do that only once per project.

2) Same as 2) in "How to compile dotviewer for deployment". If you did that step already, don't do it again - you need to do that only once per project.

3) As default, the application loads pointcloud from pointcloud/ folder located in build/, so you can just place any pointcloud from potree converter in here.
However, it's necessary to manually create the folder and copy the pointcloud here, which is cumbersome.
So, for development, I recommend to have pointclouds have stored e.g. one directory up from the project directory.

If your project directory is C:\projects\web\job\dotviewer\application\browser, then store pointclouds in C:\projects\web\job\dotviewer\application\pointclouds\

For example:
C:\projects\web\job\dotviewer\application\pointclouds\lion_takanawa
C:\projects\web\job\dotviewer\application\pointclouds\smrzovka
C:\projects\web\job\dotviewer\application\pointclouds\opatov

C:\projects\web\job\dotviewer\application\pointclouds\lion_takanawa, 
C:\projects\web\job\dotviewer\application\pointclouds\smrzovka, C:\projects\web\job\dotviewer\application\pointclouds\opatov contain appropriate pointcloud (output from the potree converter)

Next, open app\src\viewer\js\app\PointCloudGeneralSettings.js

Change .pointCloudPath variable to the "../../pointclouds/lion_takanawa" or "../../pointclouds/opatov" or whatever. Note that the path is resolved from the directory where the dotviewer.html is located, not from the directory where the PointCloudGeneralSettings.js is.

4) 
type into terminal the following command:

npm run watch

Now, every time you change something the app will get recompiled. Sometimes you have to focus on the window with the command line, though.

5) See the result

The compiled application is available in build/ directory. Launch dotviewer.html to execute it.
Don't copy this directory onto the server!!! This version is for development, is not obfuscated, minified etc.