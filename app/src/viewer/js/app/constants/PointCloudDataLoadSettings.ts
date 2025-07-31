
/*
 * Constant (!) settings associated with loading of point cloud nodes and
 * point data in general.
 */

export const HIERARCHY_FILES_EXTENSION = ".hrc";

export const ROOT_NAME = "r";
export const BASE_NODE_DIRECTORY = "r/";

export const MAX_SIMULTANEOUSLY_LOADING_NODES = 3;

// e.g. value of 2 means that we can preload at most twice the value
// of visiblePointsTarget points; affects memory,
// higher = higher memory requirements (possibly can cause less
// performance), lower = lower memory requirements
// (possibly more performance);
export const MAX_POINT_LOAD_LIMIT_COEFFICIENT = 2;
