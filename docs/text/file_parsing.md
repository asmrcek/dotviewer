# Point cloud loading and file parsing

## Introduction

Node files with points are parsed and pushed into the application structures based on the info in PointCloudManifestFile. The file contains information about the point cloud bounding box, directory where data is stored etc. The most important information regarding parsing is which point attributes are present in the point cloud. It's either a string list of point attributes, or string identificator of some supported standard format (like LAS or LAZ). Based on this, PointAttributeInfo structure is initialized with appropriate attributes, sum of byte size for all attributes etc. Such information is vital for correct parsing of node files, pushing parsed data to application data structures, and also for reading the data from application structures - for example, we pick a point from point cloud and want to know which color it has. By application data structures, we mainly mean three.js buffers (stored in THREE.BufferGeometry.attributes). Three.js buffers are 1-dimensional arrays, so it's not easy to read information back from them; but since we know data type of color and that it comprises of 3 UINT8 numbers, we are able to fetch the correct data and return them in THREE.Vector3 object.

Nodes are downloaded on-demand, which is handled by a NodeLoader (different point cloud data formats have different loaders, e.g. LAZ has its own loader). The loader also takes care of reading from the node file, which is important because it's really painful to read from formats like LAS/LAZ. By reading, we mean extracting chunks of data that can be passed into "node processing function". This function is executed in Web Workers which gives us a nice speed boost.

## Node processing

Node processing function is responsible for correctly parsing the chunk - its output are three.js buffers, one buffer per point attribute.

> It's important to note that data for a point are not stored together
> in a single buffer. Instead, we have a separate buffer for each point
> attribute, where data of that attribute are stored for all points. In other words, the layout is like this: 
> position buffer: point0_x point0_y point0_z point1_x point1_y point1_z ... 
> color buffer: point0_r point0_g point0_b point1_r point1_g point1_b ...

For example, if we have a file in binary format whose point attributes are POSITION_CARTESIAN (position) and COLOR_PACKED (color), in this exact order, a data chunk passed into node processing function may look like this:

    UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8 UINT8

With some concrete numbers:

    254 124 23 240 
    126 0 14 198 
    230 41 26 79 
    126 136 58 16 
    240 128 56 255 
    154 114 24 210 
    76 0 34 140 
    130 49 26 128 
    29 136 127 69 
    210 186 16 255 
    11 214 98 242 
    19 8 149 148 
    244 11 78 71 
    123 119 58 16 
    50 61 181 255

Yeah, not very informative, is it? However, we know that input data type of POSITION_CARTESIAN is defined as 3 UINT32 numbers and input data type of COLOR_PACKED is defined as 4 UINT8 numbers. So we know that a single point is represented by consecutive groups of 16 UINT8 (one UINT32 has 4 UINT8 in it, we have 3 of them for position so 4*3, plus 4 UINT8 for color). We also know that first 4 UINT8s actually represent 1 UINT32, second 4 UINT8s represent UINT32 as well, third 4 UINT8s too. So, this is how we "see" the structure now:

point0: UINT32 UINT32 UINT32 UINT8 UINT8 UINT8 UINT8
point1: UINT32 UINT32 UINT32 UINT8 UINT8 UINT8 UINT8
point2: UINT32 UINT32 UINT32 UINT8 UINT8 UINT8 UINT8

Let's put some concrete example numbers there. Also, we know that 3 UINT32 represent position, and 4 UINT8 represent color, so this is how we see the data now:

point0: position = 245789 647 6587989 | color = 240 128 56 255
point1: position = 0 12647 38769 | color = 210 186 16 255
point2: position = 87987898 1466647 87681 | color = 50 61 181 255

> Please note that this is just an example, and numbers representing
> UINT32 in the example do NOT correspond to "their" 4 UINT8 numbers, i.e. these 4 UINT8s: 254 124 23 240 does not correspond to UINT32: 245789.

Important thing to note is that input data type of a point attribute (how it's stored in node files) and application data type (how it's stored in three.js buffers) may differ. For example, POSITION_CARTESIAN (position) is 3 UINT32 in input, but 3 FLOAT in app. COLOR_PACKED (color) is 4 UINT8 in input, but 3 UINT8 in app. Node processing function handles the correct "initialization" of data for application, e.g. in case of color, it just omits the 4th value, which you will see also in our example a while later. Perhaps more understandable example: NORMAL_SPHEREMAPPED attribute for efficienmt storing of normals encode single normal as 2 UINT8, which is very efficient for storage (but not for performance in app). Node processing function then decodes those 2 UINT8 and produces 3 INT8s, since that's how normals are represented in our app (which is not that efficient for storage, but efficient for performance).

Remember: output from parsing is one buffer per each point attribute that contains data for all points together. Also, POSITION_CARTESIAN (position) undergo special transformation when being "initialized" for application (it's multiplicated by a scale constant, and then an offset is added to it; let's say we'll multiply by 0.001 and add offset of [100,200,300]).
COLOR_PACKED (color) will omit its 4-th input value (as we have explained earlier), so the final output from node processing function may be something like:

    position buffer: [345.789, 200.647, 6887.989, 100, 212.647, 338.769, 88087.898, 1666.647, 387.681]
    color buffer: [240, 128, 56, 210, 186, 16, 50, 61, 181]

The application receives these buffers and then proceeds to initialize three.js objects that will store the data, and eventually display. When we want to read point attribute data - e.g. want to know color of some point - we read it from those buffers.
