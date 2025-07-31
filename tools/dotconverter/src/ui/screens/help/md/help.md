# Conversion troubleshooting

If the conversion failed for some reason, you should be able to find the reason by examining the conversion log which is present at the conversion screen.

## Point cloud conversion troubleshooting

No points converted? See if the conversion log contains notice like "some lines may be skipped because they do not match the given format". If it does, you forgot to mark some columns as skipped in the Column format section. You can read more about specifying column format in the corresponding Help section. To put it shortly, you'll have to edit the column format from e.g. "xyz" to something like "xyzsss". When you fix the column format, you
can click on the Convert button again to retry the conversion.

# Explanation of column format

For models with point clouds that are in non-standard formats (e.g. txt), it's necessary to specify their "column format". The column format tells us how to interpret the data in the file. Suppose you have a point cloud in txt format exported from some software, and you exported position and color attributes, in this order. The point cloud file may look something like this:

```
3.190 3.747 2.166 145 129 98
3.195 3.745 2.167 143 127 96
3.193 3.748 2.169 160 144 114
3.194 3.753 2.174 156 140 109
(... and many many more similar lines)
```

Each line contains data for exactly one point, and each line contains the same amount of numbers. The first number on line 1 (3.190) represents the same kind of data as the first number on line 2 (3.195), on line 3 (3.193) etc. etc. In our case, the first number represents x position of the point. The same applies also for other numbers on line. This is why we call it "column format" - all numbers from a column represent the same thing.

Let's get back to our example. The first number represents x position of the point in the 3D space, the second number represents y, the third number represents z. The fourth number represents red portion of the point's color, the fifth number represents green portion, the sixth represents the blue portion. The column format for this file would thus be "xyzrgb".  To help you better understand the whole thing, here's the example with columns visually separated:

```
-----------------------------------------
   x  |   y   |   z   |  r  |  g  |  b  |
-----------------------------------------
3.190 | 3.747 | 2.166 | 145 | 129 | 98  |
3.195 | 3.745 | 2.167 | 143 | 127 | 96  |
3.193 | 3.748 | 2.169 | 160 | 144 | 114 |
3.194 | 3.753 | 2.174 | 156 | 140 | 109 |
 ...  |  ...  |  ...  | ... | ... | ... |
```

**There's one more important thing you must know**: the number of letters in the column format that you specify MUST match number of columns in the point cloud input file. If you wish to "skip" one or multiple columns because that column/s contain attribute/s you wish not to include in the converted point cloud, write a letter "s" for each such column into the column format (see the examples below). If you fail to do this, nothing will be converted and the converter program will print an error like *"some lines may be skipped because they do not match the given format"*.

## Examples of column format
| Column format| Explanation|
| ------------ | ------- |
| xyzrgb       | column 1 contains x coordinate of the point position, column 2 contains y coordinate, column 3 contains z coordinate; columns 4, 5, 6 contain color (column 4 = red, column 5 = green, column 6 = blue) |
| xyz          | for point cloud that have only position stored (remember to turn on EDL shading, otherwise the point cloud would be entirely white) |
| xyzsss       | for point cloud that have position stored at columns 1-3, and some other attribute/s stored at columns 4-6 but we don't care about that attribute/s and we wish to skip it |
| xyzi         | position stored at columns 1-3, intensity stored at column |
| xyzXYZ       | position stored at columns 1-3, normal vector stored at columns 4-6 |
| xyzXYZrgbi   | position stored at columns 1-3, normal vector stored at columns 4-6, color stored at columns 7-9, intensity stored at column 10 |
| xyzsssrgb    | position stored at columns 1-3, some attribute or attributes stored at columns 4-6 but we don't care about that attribute/s (it/they will be skipped and thus won't be present in the converted point cloud), color stored at columns 7-9 |

## What if I don't know the column format?

You SHOULD know it. If not, try asking the person who provided the point cloud first. But if you really don't know, you will need to figure it out yourself by inspecting the point cloud file.

Open the input point cloud file and try to guess. However, don't use ordinary text-editors to open point cloud files! They're very big and would likely cause the text-editor to crash. Instead, open them in a program specialized for opening large files, e.g. glogg ([https://glogg.bonnefon.org/](https://glogg.bonnefon.org/)).

In 99% cases, columns 1-3 will contain Position (xyz). Color and Normals come in triplets (i.e. 3 consecutive columns) and you can usually differentiate between them easily: if the values in those three columns are in interval [\-1,1\], then the columns represent Normal vector (XYZ). If the values are in interval \[0,1\], \[0,255\] or \[0,65535\], the columns represent Color (rgb).

The only tricky case which you are likely to encounter is when the point cloud file contains 7 columns, and columns 4-7 have values in the same interval. Then, the column format could be either "xyzrgbi" (Position at columns 1-3, color at columns 4-6, intensity at column 7) or "xyzirgb" (Position at columns 1-3, Intensity at column 4, Color at columns 5-7). In this case, just convert with the "xyzrgbi" column format, open in dotviewer and see if the point cloud looks alright. If it doesn't, convert with the "xyzirgb" column format.


# How to upload to a server

Suppose you converted a model (in a standalone mode), and the conversion process created a folder called "factory" somewhere on your disk.

 1. Launch WinSCP program for connecting to the server (download from https://winscp.net)
 2. Set correct file protocol (SCP), Host name (e.g. "g4d.masterinter.net"), User name (e.g. "root"). If this is the first time you're connecting to the server, click "Save" to save the settings so you don't have to set  them every time you want to connect to the server. Click "Login" and enter the password.
 3. Navigate to a folder where you want do put the model (e.g. "/var/www/html/demo")
 4. Copy the model directory (output from the conversion, i.e. that "factory" directory) to that folder
 5. The dotviewer application will then be accessible at http://g4d.masterinter.net/demo/factory/dotviewer.html

> Note: When you reupload the same model, the browser may still display the old model (due to browser caching) and not the newly uploaded one. There are two workarounds:
>
>  1. You can force the browser to do full reload by pressing CTRL+F5 when it displays the old model. Everybody who previously accessed the old model on their machines needs to do that as well.
>  2. When you upload the new version of the model, rename the model directory (e.g. from "factory" to "factory2") on the server.



# Advanced: Faster server upload

This file describes useful information and commands revolving around uploading to server etc.

Throughout the file, we assume server running on Ubuntu/Apache (which is what on g4d.masterinter.net runs, as of spring 2019).

## Downloading/Uploading a lot of files

Usually, point clouds and other geo-stuff projects (like Skodovka Mlada Boleslav with ortophotos and Acute 3D models) include MANY MANY files (even like 100.000 files). This makes it very time consuming to upload (or download), because uploading (downloading) such amount of files pose a significant overhead. Fortunately there's an approach which reduces these times greatly - zipping the files:

When you want to download project (typically a folder) from the server:

 - zip it on the server
 - download the zip from server
 - unzip on your PC

When you want to upload project to the server:

 - zip it on your PC
 - upload the zip to the server
 - unzip on the server

The rest of this part explains in-depth how to zip/unzip files on server. If you don't particularly care and just want a quick summary, jump to the next section with real-life example.

**Zipping files on your PC**

If you have a project (a folder, or a folder with subfolders) already on your PC, unpacked (e.g. it's a point cloud), just use something like ```WinZip```, ```WinRAR``` or ```zip``` utility (if you're on Linux) or whatever. I assume you know how to zip files. The important thing is that you should choose no compression (i.e. ```store``` option) when zipping, otherwise the zipping would may take a lot of time.

> Note: Make sure you actually produce a zip file, not a rar file (when using WinRAR or similar).

**Zipping files on server - using terminal**

Use PuTTy to log into the server and navigate to the folder where the folder you want to zip is located.

> Note: Often, when you log into the server, you end up in the folder where nothing appears to be when you type "ls" command. That's because you're in the folder where only hidden files are. Type "ls ../" to get into the real root. Then, you can type "ls" and see available folders and structure of the server. Type "cd nameOfFolder" where nameOfFolder is name of the folder you want to enter. Do this repeatedly until you get into the folder which CONTAINS the folder you want to zip.

Assume that the folder you want to zip is named ```SKO_Energo_2018```. To zip it, enter the following into the terminal:

```zip -r -0 SKO_Energo_2018.zip SKO_Energo_2018```

> Note: If the zip command isn't available (you get an error like "zip: command not found"), you need to install it by:
> ```sudo apt-get install zip```

This will produce ```SKO_Energo_2018.zip``` in the current folder. You can then use WinSCP to easily download the file.

Alternatively, you can "tar" the file instead of zipping it:

```
tar -c -f SKO_Energo_2018.tar SKO_Energo_2018
```

Actually, it's better to tar the files instead of zipping them, since tar is almost always installed (unlike zip).

**Zipping files on server - using WinSCP**

It's possible not to bother with the terminal and just zip/tar folders right from the WinSCP. However, you don't get progress info about zipping/tarring and WinSCP may appear as it "hanged" (will be unresponsive) during the zipping/tarring/unzipping/untaring.

To be able to zip a file from WinSCP, we need to add our custom remote command for it that WinSCP will execute on server. In WinSCP, go to menu and click ```Options -> Preferences -> Commands -> click Add```. Enter "Zip" as description, and ```zip -r -0 !.zip !``` as Custom command. Make sure that ```Remote Command``` option is turned on.

To zip a file, right click on it and choose ```Custom Commands -> Zip```. Often, you would get a warning dialog like ```"Host is not communicating for more than 15 seconds. Still waiting..."```. DO NOT press any buttons on that dialog, but click somewhere inside that dialog so that the counter after ```Abort``` button disappears. Then just leave it be and wait until the whole dialog disappears - your archive (named same as the folder you zipped) should now be visible in the WinSCP directory explorer.

> Note: If you don't click inside the dialog, then - when the counter after "Abort" button finishes - WinSCP will terminate the connection, and unzipping of the file will fail. So this step is vital. Alternatively, you don't need to click inside the dialog each time like an idiot, you can increase Server response timeout from 15s to something like 999999s. To do that, in WinSCP, go to menu and click ```Session -> Sites -> Site Manager```, choose your server from left pane, click ```Edit``` in the right pane, then click ```Advanced``` button (still in the right pane), in the opened window go to ```Connection``` and change ```Server response timout``` to e.g. 999999.
> Be aware that this dialog that can terminate the connection will happen not just during zipping/taring, but also during unzipping/untaring.

To tar a file, right click on it and choose ```Custom Commands -> Tar/Gzip```, choose a name for the archive and press OK.

As mentioned earlier, it's recommended you tar the file instead of zipping.

**Unzipping files on server - using terminal**

Similar to zipping files using terminal. Just go to the folder with the file and unzip it if it's a zip:

```
unzip archive.zip
```

If it's a tar, untar it:
```
tar -xvf archive.tar
```

**Unzipping files on server - using WinSCP**

Similar to zipping files. 

To unzip zip files, we first need to add custom command to WinSCP: In WinSCP, go to menu and click ```Options -> Preferences -> Commands -> click Add```. Enter "Unzip here" as description, and ```unzip !``` as Custom command. Make sure that ```Remote Command``` option is turned on.

If you want to unzip zip file, right click on it and choose ```Custom Commands -> Unzip here```.

If you want to unzip tar file, right click on it and choose ```Custom Commands -> UnTar/Gzip```.

## Downloading/Uploading a lot of files: real-life example

Suppose we want to transfer a project with many folders (that contain point clouds, Acute models, orthophotos etc.) from g4d server to another server. We'll be taring/untaring files (not zipping/unzipping) and we'll be only using WinSCP (no terminal).

Open WinSCP, log into g4d server, go to folder where the folder with the project is located. Tar the entire folder by right clicking on that file and choosing ```Custom Commands -> Tar/Gzip```, click somewhere inside the obnoxious dialog which appears, and wait until it disappears. When it disappears, download the tar file to your PC. Delete the tar file from server.

Now log into the another server. Upload the tar file to it. Then untar it by right clicking on that file and choosing ```Custom Commands -> UnTar/Gzip```, again clicking then inside the obnoxious dialog which appears, then wait until it disappears. When it does, the tar archive has just been unpacked. You can delete the tar archive from server now.

IMPORTANT: Likely, the folder with your project will be huge. It's possible and likely that you won't be able to tar it entirely in one shot - for example, if your server has 200 GB capacity and your project is 150 GB, there's not enough space on the server to produce the tar. In that case, you need to tar parts of the project (its subfolders - typically such project will contain one or more folders with Acute model, one or more folders with point clouds etc.). When you tar part of the project, download it to your PC and delete the tar from server and also directories that were already tarred. Rinse and repeat until you have the entire project tarred in several archives and on your PC. Then untar all those archives on the another server. Finally, delete all tar archive on the another server.

