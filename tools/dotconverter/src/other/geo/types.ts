/**
 * Contains coefficients from a world file.
 *
 * What is a world file? Definition from wikipedia:
 *
 * The generic meaning of the six parameters in a world file (as defined by Esri) is:
 *
 * Line 1: A: pixel size in the x-direction in map units/pixel
 * Line 2: D: rotation about y-axis
 * Line 3: B: rotation about x-axis
 * Line 4: E: pixel size in the y-direction in map units, almost always negative[3]
 * Line 5: C: x-coordinate of the center of the upper left pixel
 * Line 6: F: y-coordinate of the center of the upper left pixel
 *
 * This description is however misleading in that the D and B parameters are not
 * angular rotations, and that the A and E parameters do not correspond to
 * the pixel size if D or B are not zero. The A, D, B and E parameters are
 * sometimes named "x-scale", "y-skew", "x-skew" and "y-scale".
 *
 * A better description of the A, D, B and E parameters is:
 *
 * Line 1: A: x-component of the pixel width (x-scale)
 * Line 2: D: y-component of the pixel width (y-skew)
 * Line 3: B: x-component of the pixel height (x-skew)
 * Line 4: E: y-component of the pixel height (y-scale), typically negative
 * Line 5: C: x-coordinate of the center of the original image's upper left pixel transformed to the map
 * Line 6: F: y-coordinate of the center of the original image's upper left pixel transformed to the map
 *
 * All four parameters are expressed in the map units, which are described by
 * the spatial reference system for the raster.
 *
 * @see https://en.wikipedia.org/wiki/World_file
 */
export type WorldFileInfo =
  {
    A: number,
    D: number,
    B: number,
    E: number,
    C: number,
    F: number,
  };
