# Binary file format

## Introduction

*Binary file format* is a type of a runtime point cloud format. The original point cloud file (usually a huge TXT file) is converted via special program (**Dotconverter**), and many of small files (called *binary node files*) are created as a result of this conversion. To put it very simply, each of these files contain a small portion of the original point cloud. The application then loads these nodes at runtime and display them, and thus a pointcloud is visualized in the browser.

The binary node file is a actually a custom file format introduced by Potree, i.e. it's not a standard file format (unlike LAS, LAZ etc.).

## Binary node file layout

We'll demonstrate the layout of data stored in a binary node file by an example. Suppose we have a ```position```, ```intensity``` and ```color``` attributes stored in a binary file, in this order.  

We know number of items (fields) of each attribute:
 - position has 3 items (x, y, z)
 - intensity has only 1 item (i)
 - color has 3 items (r, g, b)

We know byte size of each item:

 - 4B for position item
   - (i.e. x has 4B, y has 4B, z has 4B )
 - 1B for intensity item
   - (i.e. i has 2B)
 - 1B for color item
   - (i.e. r has 1B, g has 1B, b has 1B)

The data layout looks like this - the points are stored one after another:  
  
```
x0 y0 z0 i0 r0 g0 b0 x1 y1 z1 i1 r1 g1 b1 x2 y2 z2 i2 r2 g2 b2  
```
  
0, 1, 2 denote "id" of a point, i.e. 0 is the first stored point, 1 is the second stored point etc. The `x0 y0 z0 i0 r0 g0 b0` is a point record for first point, `x1 y1 z1 i1 r1 g1 b1` is a point record for second point etc.
  
Furthermore, we know how many bytes does one point record takes (```.byteSizeInput```), so we know exactly where data for one point starts and ends. We also know byte lengths of attributes and offset of each attribute in a point record. With this in mind, our mental model of data layout (for our example) looks like this:  
 
```
      position offset
      |        intensity offset
      |        |  color offset
      |        |  |
      |        |  |           byteSizeInput         2*byteSizeInput        3*byteSizeInput
      |        |  |           |                     |                      |
Byte: 0  4  8  12 14 15 16   17 21 25 29 31 32 33   34 38 42 44 45 46 47   49
Data: x0 y0 z0 i0 r0 g0 b0 # x1 y1 z1 i1 r1 g1 b1 # x2 y2 z2 i2 r2 g2 b2 # ...
    :        Point 0       #        Point 1       #        Point 2       # ...
```

We process the node file attribute-by-attribute, i.e. in this case first we process position for ALL points, then we process intensity for ALL points, and then we process color for ALL points.  
  
So, the process goes like this:
```
process x0 y0 z0 (start reading from  0, i.e. position offset  + 0 * byteSizeInput)  
process x1 y1 z1 (start reading from 17, i.e. position offset  + 1 * byteSizeInput)  
process x2 y2 z2 (start reading from 34, i.e. position offset  + 2 * byteSizeInput)  
process i0       (start reading from 12, i.e. intensity offset + 0 * byteSizeInput)  
process i1       (start reading from 29, i.e. intensity offset + 1 * byteSizeInput)  
process i2       (start reading from 44, i.e. intensity offset + 2 * byteSizeInput)  
process r0 g0 b0 (start reading from 14, i.e. color offset     + 0 * byteSizeInput)  
process r1 g1 b1 (start reading from 31, i.e. color offset     + 1 * byteSizeInput)  
process r2 g2 b2 (start reading from 45, i.e. color offset     + 2 * byteSizeInput)  
  ```
  
Let's explain a little further, for example the following line:
``` 
process x1 y1 z1 (start reading from 17, i.e. position offset  + 1 * byteSizeInput)  
```
  
... means that data for position attribute of point 1 starts at byte 17. Which translates to the following wisdom:
```
Byte 17, 18, 19, 20 correspond to x1 (remember, items of position have 4B)  
Byte 21, 22, 23, 24 correspond to y1  
Byte 25, 26, 27, 28 correspond to z1  
```

Well, that's it. Hopefully you understand (from the ASCII layout example) how we got to the number 17, but just to be sure: When we start processing an attribute, we set the byte address pointer to the offset of that attribute. We call this "first byte address of the current attribute". The pointer then points to that attribute's data of the first point (Point 0). When we want to read that attribute's data for the second point, we need to add ```.byteSizeInput``` (i.e. byte length of one point record) to the first address. When we want to read that attribute's data for the third point, we need to add ```2*byteSizeInput``` to the first address.

## Related source code files:
    BinaryNodeProcessing.ts
