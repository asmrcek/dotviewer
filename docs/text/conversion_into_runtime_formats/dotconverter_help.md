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

In 99% cases, columns 1-3 will contain Position (xyz). Color and Normals come in triplets (i.e. 3 consecutive columns) and you can usually differentiate between them easily: if the values in those three columns are in interval [-1,1], then the columns represent Normal vector (XYZ). If the values are in interval [0,1], [0,255] or [0,65535], the columns represent Color (rgb).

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
