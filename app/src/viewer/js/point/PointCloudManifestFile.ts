import {BoundingBoxNode} from "../../../types/types";
import {
  BinaryFormatInputPointAttributeNames,
  LasFormatInputPointAttributeName, LazFormatInputPointAttributeName
} from "./PointCloudFileFormats";
import {SVector3} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

// TODO don't delete this part of doc, may be useful
/**
 * Holds variables which would be otherwise global, the "less important" stuff
 * like point cloud path etc.
 *
 * ---
 *
 * Relationship between various paths - example:
 *
 * Format:  pointCloudOctreeNodesDirectoryPath/pointCloudOctreeNodesDirectoryPath/BASE_NODE_DIRECTORY/
 * Example: "../pointclouds/development/pointcloud_data/data/r/"
 *          (pointCloudDirectoryPath = "../pointclouds/development/pointcloud_data/"
 *          (pointCloudOctreeNodesDirectoryPath = "data/"
 *          (BASE_NODE_DIRECTORY = "r/"
 *
 * @typedef   {Object}  GlobalInfoXXX
 * @property  {number}  currentFrame                        counter of frames which has elapsed since the application start
 * @property  {string}  pointCloudDirectoryPath             file path (url) to the directory where the pointcloud is stored (e.g. "../pointclouds/development/pointcloud_data/")
 * @property  {string}  pointCloudManifestFilePath              url of the pointcloud info file (e.g. "../pointclouds/development/pointcloud_data/cloud.js")
 * @property  {string}  pointCloudSceneSettingsPath         url of the scene settings for the pointcloud (e.g. "../pointclouds/development/pointcloud_data/scene_settings.json")
 * @property  {string}  pointCloudOctreeNodesDirectoryName  e.g. "data/"
 */



/**
 * JSON file downloaded from the server which contains information about
 * the point cloud. It's usually called "cloud.js".
 */
export type PointCloudManifestFile =
  {
    /**
     * The original Potree Converter Program uses this to denote which version
     * of the program was used to convert the point cloud. Since our Dotconverter
     * Converter Program is a fork of it, it uses it as well.
     *
     * Should be >= 1.7, or in other words, don't use old versions of
     * converter programs.
     */
    version: string,

    /**
     * Path to the directory where (octree) point cloud nodes are stored. Path
     * is resolved from the location where PointCloudManifestFile file is stored. Usually
     * it's in the same directory and named "data", so its value will be
     * something like "data".
     */
    octreeDir: string,

    /**
     * Total number of points in the point cloud.
     */
    points: number,

    /**
     * Cubic bounding box (so it's actually a cube) for the root node, i.e. for
     * the whole point cloud. It's cubic because octree nodes are cubes. In
     * other words, the following will hold:
     *
     * (BoundingBoxNode.ux - BoundingBoxNode.lx) == (BoundingBoxNode.uy - BoundingBoxNode.ly) == (BoundingBoxNode.uz - BoundingBoxNode.lz)
     *
     * ... which is a fancy way of expressing that width, height and depth of
     * a box are same.
     */
    boundingBox: BoundingBoxNode,

    /**
     * Tight bounding box for the root node, i.e. for the whole point cloud.
     * This is the box around the actual point data, so it will (probably) have
     * different width, height and depth (unlike .boundingBox).
     */
    tightBoundingBox?: BoundingBoxNode,

    /**
     * String enums corresponding to point attributes that can appear in
     * the PointCloudManifestFile file. If it's an array, it's a binary file format and
     * all present point attributes are specified in that array (as strings).
     * If it's a string "LAS" or "LAZ", it means that the format of the file
     * is LAS or LAZ - there's no need to specify which point attributes are
     * present, since LAS/LAZ is a standard format which clearly defines
     * which point attributes are present.
     */
    pointAttributes: BinaryFormatInputPointAttributeNames[] | LasFormatInputPointAttributeName | LazFormatInputPointAttributeName,

    /**
     * Distance between points at the root level. Distance halves each level.
     */
    spacing: number,

    /**
     * Specifies the precision of point coordinates. For example, value of 0.01
     * gives centimeter precision for point clouds with metric coordinate units.
     * In other words, how much is node scaled compared to the real
     * world coordinates. Used only for BIN format.
     *
     * Although info file for LAS/LAZ point cloud also contain this property,
     * it's currently not used for points from LAS/LAZ node files in any way.
     * LAS/LAZ node files contain their own scale. However, it could be certainly
     * possible to use this property to "override" the scale defined in
     * LAS/LAZ node files (just watch out, scale in LAS/LAZ files is SVector3,
     * not a single number)).
     */
    scale: number,

    /**
     * Each hierarchy file (*.hrc) stores hierarchy info for hierarchyStepSize-th
     * levels.
     *
     * In other words, defines how many depth-levels are kept in the same
     * directory (further levels are stored in subdirectories).
     *
     * Is related to the concept of hierarchy:
     * - files are organized in subdirectories inside ./data
     * - the cloud.js (PointCloudManifestFile file) contains only the hierarchy information
     *   of the root (which keeps this file small independently of
     *   the cloud size)
     * - the hierarchy is stored in .hrc files, in packets of 5 bytes
     *  - this list of 5-byte packets is a breadth-first traversal of the tree,
     *   starting in itself:
     *   - 1 byte with a mask of this node's children
     *    - E.g: 00000011 in the file r.hrc refers to the nodes r0 and r1
     *   - 4 bytes (unsigned long int) storing the number of points in that node
     *
     * See the docs at the end of the file for further info.
     */
    hierarchyStepSize: number,

    // TODO remove?
    /**
     * It seems this is our custom attribute from Dotconverter, but currently we
     * use regular Potree Converter, so it's optional.
     */
    laszPointFormatId?: number,
  };

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*
Example regarding .hierarchyStepSize:

Consider the following output of PotreeConverter:

    ./data/r
    ./data/r.bin
    ./data/r.hrc
      ./data/r/r0.bin
      ./data/r/r0.hrc
      ./data/r/r1.bin
      ./data/r/r1.hrc

The file ./cloud.js will contain information only about the root: "hierarchy": [ ["r", 13291] ]

The file ./data/r.hrc will contain 2 packs of 5-bytes with the following data:

    (3,$number_of_points_in_r.bin)
    (0,$number_of_points_in_r0.bin)
    (0,$number_of_points_in_r1.bin)

    The byte containing the value 3 (00000011 in binary) shows that the root
    contains the nodes r0 and r1. The tree is traversed breadth-first, so the
    following two lines correspond to r0 and r1, respectively:

    r0 has a value 0 for the mask (so no more children)
    r1 has a value 0 for the mask (so no more children)
 */
