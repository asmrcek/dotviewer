
# LAS/LAZ file format

## Introduction

LAS format is a standard file format for storing point clouds, so its layout is precisely defined. You can read about it at [https://www.asprs.org/a/society/committees/standards/LAS_1_4_r13.pdf](https://www.asprs.org/a/society/committees/standards/LAS_1_4_r13.pdf). It isn't actually a point cloud runtime format per se (like our custom **Binary file format**), but it's suitable for that role. 

Similarly like in the case of a Binary file format, the original point cloud file (large LAS/LAZ file with the entire point cloud) is converted via special program (**Dotconverter**), and many of small LAS/LAZ files (called *LAS/LAZ node files*) are created as a result of this conversion. To put it very simply, each of these files contain a small portion of the original point cloud. The application then loads these nodes at runtime and display them, and thus a pointcloud is visualized in the browser.

## Processing of LAS/LAZ

LAZ is practically the same as LAS, with a single difference ‒ it's compressed, so it takes up less space. Before a LAZ file can be processed, it needs to be decompressed. We decompress it runtime in the application with a help of a special **laz-perf** web worker, which is a script compiled from C/C++ to JavaScript using *Emscripten* tool (we didn't compile the script ourselves, its available on the internet).

The ```NodeProcessing``` instance (i.e. ```LaszNodeProcessing``` in this case) gets the decompressed LAZ. It has the same layout as LAS, so from that point, it matters not whether the file is LAS or LAZ.

The processing of LAS/LAZ node files is far simpler than processing of node files in the Binary format. For most attributes, we can use a general processing procedure ‒ we know all the info about attributes we need: its byte size, its offset in a point record, item size etc., so it's just a matter of a simple loop that reads appropriate number of items and interpret it as an appropriate number format. The functions that handle reading data automatically set correct byte indices so we always know from which byte we shall start reading the current attribute.

## LAS/LAZ node file layout

There's one important implementation difference of processing LAS/LAZ node files when compared to Binary files: we process LAS/LAZ node files point by point, and for each point, we read all attributes at once. Processing of Binary files happens attribute by attribute, and for each attribute, it reads all points at once. In other words, LAS/LAZ processing looks like below. Demonstrated on LAS/LAZ file that is in the **LAS point format 2** (LAS/LAZ can have different point formats, read about it in the specification):

```
process x0 y0 z0
process i0
process returnNumber0
process numberOfReturns0
process scanDirectionFlag0
process edgeOfFlightLine0
process classification0
process scanAngleRank0
process userData0
process pointSourceId0
process r0 g0 b0
process x1 y1 z1
process i1
process returnNumber1
process numberOfReturns1
process scanDirectionFlag1
process edgeOfFlightLine1
process classification1
process scanAngleRank1
process userData1
process pointSourceId1
process r1 g1 b1
```

> Note: the ```position``` and ```color``` attribute are actually not present in LAS/LAZ, there are ```X```, ```Y```, ```Z``` attributes and ```R```, ```G```, ```B``` attributes, but we parse them as whole ```position``` and ```color``` attributes.

The reason why we don't process LAS/LAZ nodes in the same way as Binary nodes is historical: the LAS/LAZ parsing was simply implemented from the start like this, since point-by-point is a more natural way of processing, at least for a human.

When I micro-benchmarked the two approaches, the attribute-by-attribute processing was faster (something like 5ms vs like 25ms), which is logical due to the how both are implemented (there are more buffer switches in point-by-point), but I don't think that the performance will differ in practice, so that's also a reason why the LAS/LAZ processing stays point-by-point.

Some LAS/LAZ attributes, however, need special care ‒ namely ```position``` and ```color```. We have to transform ```position``` by ```scale```, ```offset``` and ```bounding box```, to actually get real coordinates. Also, ```color``` needs to be converted to an appropriate value range so our application can display it correctly. The rest of attributes are handled generally.

## Related source code files:
    LaszNodeProcessing.ts
    LazNodeFileDecompressor.worker.ts
