import fse from "fs-extra";

// TODO watch out, file must be < 4GB, see https://stackoverflow.com/a/9004545

// const tiffFile = fse.readFileSync("C:\\projects\\web\\job\\komin\\geotiffs\\strechy_hypsometrie\\tiffs\\18-90_MB_ENERGO_hypsometrie_03.tif");
//
// const xRes1 = tiffFile.readDoubleLE(178);
// const xRes2 = tiffFile.readFloatLE(178);
// const xRes3 = tiffFile.readDoubleBE(178);
// const xRes4 = tiffFile.readFloatBE(178);
//
// console.log("xRes double LE: ", xRes1);
// console.log("xRes float LE: ", xRes2);
// console.log("xRes double BE: ", xRes3);
// console.log("xRes float BE: ", xRes4);

// http://www.omg.unb.ca/~jonnyb/processing/geotiff_tifw_format.html




import GeoTIFF, {fromFile} from "geotiff/dist/geotiff.js";

//console.log(GeoTIFF);

const kosmonosyTiff = String.raw `C:\projects\web\job\komin\geotiffs\kosmonosy\rgb_images\kosmonosy_rgb_884.tif`;
const kominGeotiff = String.raw `C:\projects\web\job\komin\geotiffs\old_komin_tiffs\01_SMB_komin.tif`;

(async function geotiffPixelSizeReadExample()
{
  // refer to docs: https://geotiffjs.github.io/geotiff.js/GeoTIFF.html
  let gtiff;

  try
  {
    gtiff = await fromFile (kosmonosyTiff);
    //gtiff = await fromFile (kominGeotiff);
  }
  catch (err)
  {
    console.error("Error loading geotiff: ", err);

    return;
  }

  console.log(gtiff);

  const image1 = await gtiff.getImage();

  console.log(image1);

  console.log("file dir: ")
  console.log(image1.getFileDirectory());

  console.log("\nGDAL METADATA:")
  console.log(image1.getGDALMetadata());

  // pixel size X is at [0], Y at [1]
  try
  {
    const res = image1.getResolution();

    console.log(res);
  }
  catch (err)
  {
    console.error("Pixel resolution couldn't have been retrieved: ", err);
  }

})();

import {Matrix3, Vector3} from "three";

var rgbTfw =
  {
    A: 0.0067081008,
    D: -0.0043591298,
    B: -0.0043591347,
    E: -0.0067081082,
    C: -701613.4701050373,
    F: -1011059.0559973572,
  };

var hypsoTfw =
  {
    A: 0.23184231889455,
    D: -0.15475377747801,
    B: -0.15475377747801,
    E: -0.23184231889455,
    C: -701620.69226488587447,
    F: -1011075.49242553394288,
  };


// (row major, .set uses row major as well)
// A B C
// D E F
// 0 0 1
var rgbTfwMatrix = new Matrix3().set (
  rgbTfw.A, rgbTfw.B, rgbTfw.C,
  rgbTfw.D, rgbTfw.E, rgbTfw.F,
  0, 0, 1
);

var rgbTfwMatrixInv = new Matrix3().getInverse(rgbTfwMatrix);

var hypsoTfwMatrix = new Matrix3().set (
  hypsoTfw.A, hypsoTfw.B, hypsoTfw.C,
  hypsoTfw.D, hypsoTfw.E, hypsoTfw.F,
  0, 0, 1
);

var hypsoTfwMatrixInv = new Matrix3().getInverse(hypsoTfwMatrix);

function transformCoordinates (coord: Vector3, transformationMatrix: Matrix3)
{
  return coord.clone().applyMatrix3(transformationMatrix);
}

var rgbReferenceCoords = new Vector3(27351,3550,1);


var hypsoImage =
  {
    width: 1438,
    height: 934,
  };

var rgbImage =
  {
    width: 55539,
    height: 38344,
  };


var hypsoTopLeft = new Vector3(0,0,1);
var hypsoTopRight = new Vector3(hypsoImage.width,0,1);
var hypsoBottomLeft = new Vector3(0,hypsoImage.height,1);
var hypsoBottomRight = new Vector3(hypsoImage.width,hypsoImage.height,1);

var hypsoTopLeftInGlobal = transformCoordinates (hypsoTopLeft, hypsoTfwMatrix);
var hypsoTopRightInGlobal = transformCoordinates (hypsoTopRight, hypsoTfwMatrix);
var hypsoBottomLeftInGlobal = transformCoordinates (hypsoBottomLeft, hypsoTfwMatrix);
var hypsoBottomRightInGlobal = transformCoordinates (hypsoBottomRight, hypsoTfwMatrix);

var hypsoTopLeftInRgb = transformCoordinates (hypsoTopLeftInGlobal, rgbTfwMatrixInv);
var hypsoTopRightInRgb = transformCoordinates (hypsoTopRightInGlobal, rgbTfwMatrixInv);
var hypsoBottomLeftInRgb = transformCoordinates (hypsoBottomLeftInGlobal, rgbTfwMatrixInv);
var hypsoBottomRightInRgb = transformCoordinates (hypsoBottomRightInGlobal, rgbTfwMatrixInv);

console.log("Hypso original (in hypso): ", [
  hypsoTopLeft,
  hypsoBottomLeft,
  hypsoBottomRight,
  hypsoTopRight,
]);

console.log("Hypso in global: ", [
  hypsoTopLeftInGlobal,
  hypsoBottomLeftInGlobal,
  hypsoBottomRightInGlobal,
  hypsoTopRightInGlobal,
]);

console.log("Hypso in rgb: ", [
  hypsoTopLeftInRgb,
  hypsoBottomLeftInRgb,
  hypsoBottomRightInRgb,
  hypsoTopRightInRgb,
]);

var rgbTopLeft = new Vector3(0,0,1);
var rgbTopRight = new Vector3(rgbImage.width,0,1);
var rgbBottomLeft = new Vector3(0,rgbImage.height,1);
var rgbBottomRight = new Vector3(rgbImage.width,rgbImage.height,1);

console.log("Rgb original (in rgb): ", [
  rgbTopLeft,
  rgbBottomLeft,
  rgbBottomRight,
  rgbTopRight,
]);

function transformHypsoCoordinatesToRgb (coord)
{
  return coord.clone().applyMatrix3(hypsoTfwMatrix).applyMatrix3(rgbTfwMatrixInv);
}

