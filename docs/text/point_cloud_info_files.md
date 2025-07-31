# Point cloud info files/classes

There are several classes with information about a point cloud and they're all very similar, yet there are some differences, which we'll explain now.

## Point cloud manifest file (PointCloudManifestFile)

JSON file downloaded from the server which contains information about a point cloud. It's usually called `"cloud.js"`. Used for creating **Point cloud info** (see below), otherwise it's not used (and it isn't modified in any way).

## Point cloud info (PointCloudInfo)

Almost the same as **Point cloud manifest file**, but contains information about point attributes in an application-friendly way (not just their list as string/strings, but as objects), as well as bounding boxes (as `THREE.Box3` objects instead of arrays). Also, bounding boxes are modified by an `offset`. Used throughout the application to fetch info about a point cloud, and to create **Point cloud octree info**.

## Point cloud octree info (OctreeInfo)

Almost the same as **Point cloud info**, but contains additional information about an octree data structure that a point cloud uses for rendering (and storage of nodes), e.g. it maintains list of all loaded octree nodes, contains appropriate node loader (depending on point cloud data format). Used for actions related to point cloud node files downloading and rendering.


## Related source code files:
    PointCloudManifestFile.ts
    PointCloudInfo.ts
    OctreeInfo.ts
