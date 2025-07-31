import {Matrix3, Vector2, Vector3} from "three";
import {WorldFileInfo} from "./types";
import {parseWorldFile} from "./worldFileUtils";

import proj4 from "proj4";

////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// TRANSFORMATION MATRICES BETWEEN COORDINATE SPACES
////////////////////////////////////////////////////////////////////////////////

// energo:
//

//var point = [ -747963.64999999851, -1041493.3299999982 ]; // example

// jakoby y, x
var point = [ -701759.8102536753, -1011416.2758676157 ];

// (X = -y od pointu, Y = -x od pointu
var pointFerro = [ 701759.8102536753, 1011416.2758676157];

// https://cs.wikipedia.org/wiki/K%C5%99ov%C3%A1kovo_zobrazen%C3%AD
// zaporny Krovak, format X Y (napr. -701759.81, -1011416.27)
// (takto ze zobrazuje v GIS programech)
proj4.defs( "EPSG:5514", "+title=KrovakZapornyXY +proj=krovak +lat_0=49.5 +lon_0=24.83333333333333 +alpha=30.28813972222222 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +units=m +towgs84=570.8,85.7,462.8,4.998,1.587,5.261,3.56 +no_defs" );

// (alias)
proj4.defs( "KrovakZapornyXY", proj4.defs( "EPSG:5514"));

// http://freegis.fsv.cvut.cz/gwiki/S-JTSK
// kladny Krovak, format Y X (napr. 701759.81, 1011416.27)
// (takto geodeti meri v terenu)
proj4.defs( "EPSG:2065", "+title=KrovakKladnyYX +proj=krovak +lat_0=49.5 +lon_0=42.5 +alpha=30.28813972222222 +k=0.9999 +x_0=-0 +y_0=-0 +ellps=bessel +pm=ferro +to_meter=-1 +towgs84=570.8,85.7,462.8,4.998,1.587,5.261,3.56 +no_defs" );
// (alias)
proj4.defs( "KrovakKladnyYX", proj4.defs( "EPSG:2065"));

console.log("point: ", point);
var coord_wgs = proj4( "EPSG:5514" ).inverse( point );
// lon, lat
console.log("wgs: ", coord_wgs);
var coord_jtsk = proj4( "EPSG:5514" ).forward( coord_wgs );
console.log("jtsk: ", coord_jtsk);
console.log("diff: ", [Math.abs(point[0] - coord_jtsk[0]), Math.abs(point[1] - coord_jtsk[1])]);

console.log("point Ferro: ", pointFerro);
var coord_wgsFerro = proj4( "EPSG:2065" ).inverse( pointFerro );
// lon, lat
console.log("wgs Ferro: ", coord_wgsFerro);
var coord_jtskFerro = proj4( "EPSG:2065" ).forward( coord_wgsFerro );
console.log("jtsk Ferro: ", coord_jtskFerro);
console.log("diff Ferro: ", [Math.abs(pointFerro[0] - coord_jtskFerro[0]), Math.abs(pointFerro[1] - coord_jtskFerro[1])]);



// TODO extract to own file?

enum GeoCoordinatesSystems
  {
    SJTSK = "SJTSK",
    UTM = "UTM",
    UNKNOWN = "UNKNOWN",
  }



/**
 * Provides means to transform coordinates between a geo-referenced image and
 * (an unspecified) world space.
 */
class GeoreferencedImage
{
  /**
   * Path to the world file associated with the image.
   *
   * @see GeoreferencedImage#_worldFilePath
   */
  private readonly _worldFilePath: string;

  /**
   * Parsed world file info.
   */
  _worldFileInfo: WorldFileInfo;

  /**
   * Transformation matrix for transforming coordinates that are given
   * in the world space to the local (image) space.
   */
  private _worldCoordsToImageCoordsMatrix: Matrix3;

  /**
   * Transformation matrix for transforming coordinates that are given
   * in the local (image) space to the world space.
   *
   * It's the following matrix (written in row-major form):
   * A B C
   * D E F
   * 0 0 1
   *
   * ... where A, B, C, D, E, F are coefficients from a world file.
   */
  private _imageCoordsToWorldCoordsMatrix: Matrix3;

  /**
   * Width of the image, in pixels.
   */
  private readonly _width: number;

  /**
   * Height of the image, in pixels.
   */
  private readonly _height: number;

  /**
   * FIXME update doc ,, Width of the image, in pixels.
   */
  private readonly _nativeWidth: number;

  /**
   * FIXME update doc ,,  Height of the image, in pixels.
   */
  private readonly _nativeHeight: number;

  /**
   * Geographic coordinate system of the image. Both image space and world space
   * coordinates are in this system.
   */
  private readonly _geoCoordinateSystem: GeoCoordinatesSystems;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      worldFilePath,

      width,
      height,

      nativeWidth,
      nativeHeight,

      geoCoordinateSystem = GeoCoordinatesSystems.UNKNOWN,
    }:
      {
        worldFilePath: string,
        width: number,
        height: number,
        nativeWidth: number,
        nativeHeight: number,
        geoCoordinateSystem?: GeoCoordinatesSystems,
      })
  {
    this._worldFilePath = worldFilePath;

    this._width = width;
    this._height = height;

    this._nativeWidth = nativeWidth;
    this._nativeHeight = nativeHeight;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  async loadAndParseWorldFile()
  {
    this._worldFileInfo = parseWorldFile (this._worldFilePath);

    if (!this._worldFileInfo)
    {
      throw new Error("World file cannot have been loaded and parsed.");
    }

    //console.log("this._worldFileInfo: ", this._worldFileInfo)

    this._imageCoordsToWorldCoordsMatrix = GeoreferencedImage.createImageToWorldTransformationMatrix (this._worldFileInfo);
    //console.log("this._imageCoordsToWorldCoordsMatrix:", this._imageCoordsToWorldCoordsMatrix)
    this._worldCoordsToImageCoordsMatrix = GeoreferencedImage.createWorldToImageTransformationMatrix (this._imageCoordsToWorldCoordsMatrix);
  }

  //////////////////////////////////////////////////////////////////////////////
  // COORDINATE CONVERSION LOCAL IMAGE SPACE <-> WORLD SPACE (UTM, S-JTSK, ...)
  //////////////////////////////////////////////////////////////////////////////

  // TODO better names for these privates

  // The problem why we need to normalize etc.:
  // In M6, the native (original) image size is 55540x38344.
  // World file we obtained is "from" such image size.
  // But we finally used images in 13885x9586 size.
  // And we still use the "old" world file.
  // Since we don't have new world file currently, we added support to overcome this.
  // We have to specify original image dimension, and "real" image dimensions.
  // When converting to image coords, we first convert to [0,1] normalized and then
  // transform to correct image coord system ("real" or native).
  // The thing is that world -> image, we get native image coord, but we need real image coord.
  // Of course if we get a "correct" world file we don't need to do this.
  // So, TODO detect if we get correct world file somehow, or/and whether we even need to do all this stuff

  private _normalizeImageCoordinates (imageSpaceCoordinates: Vector2, width: number, height: number)
  {
    return imageSpaceCoordinates.clone()
                                .set (imageSpaceCoordinates.x / width, imageSpaceCoordinates.y / height);
  }

  private _transformToNativeImageCoordinates (imageSpaceCoordinates: Vector2)
  {
    const imageSpaceCoordinatesNorm = this._normalizeImageCoordinates (imageSpaceCoordinates, this._width, this._height);

    const nativeImageSpaceCoordinates = imageSpaceCoordinatesNorm.clone().multiply(new Vector2(this._nativeWidth, this._nativeHeight));

    return nativeImageSpaceCoordinates;
  }

  private _transformToImageCoordinates (nativeImageSpaceCoordinates: Vector2)
  {
    const nativeImageSpaceCoordinatesNorm = this._normalizeImageCoordinates (nativeImageSpaceCoordinates, this._nativeWidth, this._nativeHeight);

    const imageSpaceCoordinates = nativeImageSpaceCoordinatesNorm.clone().multiply(new Vector2(this._width, this._height));

    return imageSpaceCoordinates;
  }

  /**
   * Transforms coordinates from the (local) image space to the world space.
   *
   * @see transformWorldCoordinatesToImage
   *
   * @param   imageSpaceCoordinates   coordinates in image space
   * @returns                         coordinates in world space
   */
  transformImageCoordinatesToWorld (imageSpaceCoordinates: Vector2)
  {
    imageSpaceCoordinates = this._transformToNativeImageCoordinates(imageSpaceCoordinates);

    const imageSpaceCoordinatesHomo = new Vector3 (imageSpaceCoordinates.x, imageSpaceCoordinates.y, 1);

    const worldSpaceCoordinatesHomo = imageSpaceCoordinatesHomo.applyMatrix3 (this._imageCoordsToWorldCoordsMatrix);

    return new Vector2 (worldSpaceCoordinatesHomo.x, worldSpaceCoordinatesHomo.y);
  }

  /**
   * Transforms coordinates from the world space to the local image space.
   *
   * Note:
   * As far as transforming goes, we actually don't  care in what system
   * the coordinates are. However, for interpretation, you NEED to know what
   * the system is (S-JTSK, UTM or whatever).
   *
   * @param   worldSpaceCoordinates   coordinates (in some geo system), in world space
   * @returns                         coordinates (in some geo system), in image space
   */
  transformWorldCoordinatesToImage (worldSpaceCoordinates: Vector2)
  {
    const worldSpaceCoordinatesHomo = new Vector3 (worldSpaceCoordinates.x, worldSpaceCoordinates.y, 1);

    // actually nativeImageSpaceCoordinatesHomo
    const imageSpaceCoordinatesHomo = worldSpaceCoordinatesHomo.applyMatrix3 (this._worldCoordsToImageCoordsMatrix);

    const imageSpaceCoordinatesHomoX = this._transformToImageCoordinates(new Vector2(imageSpaceCoordinatesHomo.x, imageSpaceCoordinatesHomo.y));

    //return new Vector2 (imageSpaceCoordinatesHomo.x, imageSpaceCoordinatesHomo.y);
    return new Vector2 (imageSpaceCoordinatesHomoX.x, imageSpaceCoordinatesHomoX.y);
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Creates a transformation matrix for transforming coordinates that are given
   * in the local space to the world space.
   *
   * @see GeoreferencedImage#_imageCoordsToWorldCoordsMatrix
   */
  static createImageToWorldTransformationMatrix (worldFileInfo: WorldFileInfo)
  {
    // (note: we use .set() instead .fromArray() since .set()
    // uses a row-major convention)
    const imageCoordsToWorldCoordsMatrix = new Matrix3 ().set (
      worldFileInfo.A, worldFileInfo.B, worldFileInfo.C,
      worldFileInfo.D, worldFileInfo.E, worldFileInfo.F,
      0, 0, 1,
    );

    return imageCoordsToWorldCoordsMatrix;
  }

  /**
   * Creates a transformation matrix for transforming coordinates that are given
   * in the world space to the local space.
   */
  static createWorldToImageTransformationMatrix (worldFileInfoOrImageToWorldTransformationMatrix: WorldFileInfo | Matrix3)
  {
    let imageCoordsToWorldCoordsMatrix: Matrix3;

    if (worldFileInfoOrImageToWorldTransformationMatrix instanceof Matrix3)
    {
      imageCoordsToWorldCoordsMatrix = worldFileInfoOrImageToWorldTransformationMatrix;
    }
    // if it's not matrix, it's world file info, so we need to
    // find out image -> world matrix ourselves
    else
    {
      const worldFileInfo = worldFileInfoOrImageToWorldTransformationMatrix;

      imageCoordsToWorldCoordsMatrix = GeoreferencedImage.createImageToWorldTransformationMatrix (worldFileInfo);
    }

    const worldCoordsToLocalCoordsMatrix = new Matrix3 ().getInverse (imageCoordsToWorldCoordsMatrix);

    return worldCoordsToLocalCoordsMatrix;
  }
}

////////////////////////////////////////////////////////////////////////////////
// MAPY.CZ AND GOOGLE MAPS LINKS
////////////////////////////////////////////////////////////////////////////////

//
// document.getElementById("mapycz").innerHTML = '<a href="http://mapy.cz/zakladni?q='+encodeURI(coord.wgs84_latitude+" "+coord.wgs84_longitude)+'" target="_new">Odkaz mapy.cz</a>';
// document.getElementById("googlemaps").innerHTML = '<a href="https://www.google.cz/maps/place/'+encodeURI(coord.wgs84_latitude+" "+coord.wgs84_longitude)+'" target="_new">Odkaz maps.google.com</a>';
//
// form.latitude.value=coord.wgs84_latitude;
// form.longitude.value=coord.wgs84_longitude;
// form.vyska.value=coord.vyska + " m";

// https://mapy.cz/?q=JTSK%3A 868208.52 1095793.96
// https://mapy.cz/?q=JTSK%3A 868208.52 1095793.96
// https://mapy.cz/?q=JTSK%3A 701965 1009416

function generateMapyCzLinkFromJtskCoords (y, x)
{
  const mapyCzAddress = "https://mapy.cz/";
  const query = `JTSK: ${y} ${x}`;

  return `${mapyCzAddress}?q=${encodeURI(query)}`;
}

////////////////////////////////////////////////////////////////////////////////
// CONVERSION BETWEEN DIFFERENT COORDINATE TYPES
////////////////////////////////////////////////////////////////////////////////

// source: http://martin.hinner.info/geo/

// coord = jtsk_to_wgs(X,Y,H);

/**
 * Conversion from S-JTSK coordinate system (aka Krovak East North, EPSG 5514)
 * to WGS84. The conversion is approximate.
 *
 * Source code adapted from: http://martin.hinner.info/geo/
 * Original comments in czech were retained, the code was "rewritten" into ES6
 * and refactored a little bit (but not much).
 *
 * S-JTSK is used in Czech and Slovakia Republic.
 *
 * Some important info (see https://forum.matematika.cz/viewtopic.php?id=17945):
 * S-JTSK má body o souřadnicích [Y;X], kde Y je vodorovná a příbývá vlevo,
 * X je svislá a přibývá dolů (na jih). Je to dáno tím, že počátek tohoto
 * systému je kdesi ve Finském zálivu - je třeba s tím počítat. Další vlastnost
 * JTSK - Y je vzdy v této republice menší než X.
 *
 * In practice:
 * The 5th line in World File with S-JTSK coordinates will contain Y coordinate,
 * 6th line will contain X coordinate. However, if you mess up and will instead
 * pass 5th line as X and 6th as Y, the function will automatically detect it
 * and swap them.
 *
 * @see http://martin.hinner.info/geo/ (adapted source code of this function)
 * @see http://www.geospeleos.com/Mapovani/WGS84toSJTSK/WGS_JTSK.pdf (info about conversion between WGS and S-JTSK)
 * @see https://cs.wikipedia.org/wiki/Syst%C3%A9m_jednotn%C3%A9_trigonometrick%C3%A9_s%C3%ADt%C4%9B_katastr%C3%A1ln%C3%AD (general info about S-JTSK)
 * @see https://forum.matematika.cz/viewtopic.php?id=17945 (general info)
 * @see http://uhulag.mendelu.cz/files/pagesdata/cz/dika/2_dika_temakarto.pdf (info about negative Krovak)
 *
 * @param X   JTSK X coordinate (in meters).
 * @param Y   JTSK Y coordinate (in meters)
 * @param H   height coordinate (in meters); probably often not needed..
 */
function jtsk_to_wgs (X: number, Y: number, H: number = 0)
{
  //////////////////////////////////////////////////////
  // PREPROCESSING
  //////////////////////////////////////////////////////

  // (this roughly corresponds to calc() and calcall() function in source page)

  H += 45;

  // negativni Krovak (aka zaporny Krovak, Krovak Negative, Krovak EastNorth, Krovak1)
  if (X < 0 && Y < 0)
  {
    // Transformace funguje jako překlopení os kolem přímky orientované SZ-JV;
    // dochází při tom k záměně křovákovských os X a Y za standardní kartézský systém.
    // Znamená to, ze +y(sever) je křovákovské –X, a +x(východ) je křovákovské –Y.
    // Pak jsou obě souřadnice stále záporné a pro celou ČR platí Y<X.
    X = -X;
    Y = -Y;
  }

  // in S-JTSK, Y is always smaller than X, so if it's larger, swap X with Y
  if (Y > X)
  {
    const tmp = X;
    X = Y;
    Y = tmp;
  }

  //////////////////////////////////////////////////////
  // COMPUTATION
  //////////////////////////////////////////////////////

  const coord =
    {
      wgs84_latitude:"",
      wgs84_longitude:"",
      lat: 0,
      lon: 0,
      vyska: 0
    };

  // Prepocet vstupnich udaju - vychazi z nejakeho skriptu na Internetu

  let a;

  // Vypocet zemepisnych souradnic z rovinnych souradnic
  const e = 0.081696831215303;
  const n = 0.97992470462083;
  const konst_u_ro = 12310230.12797036;
  const sinUQ = 0.863499969506341;
  const cosUQ = 0.504348889819882;
  const sinVQ = 0.420215144586493;
  const cosVQ = 0.907424504992097;
  const alfa = 1.000597498371542;
  const k = 1.003419163966575;
  let ro = Math.sqrt (X * X + Y * Y);
  const epsilon = 2 * Math.atan (Y / (ro + X));
  const D = epsilon / n;
  const S = 2 * Math.atan (Math.exp (1 / n * Math.log (konst_u_ro / ro))) - Math.PI / 2;
  const sinS = Math.sin (S);
  const cosS = Math.cos (S);
  const sinU = sinUQ * sinS - cosUQ * cosS * Math.cos (D);
  const cosU = Math.sqrt (1 - sinU * sinU);
  const sinDV = Math.sin (D) * cosS / cosU;
  const cosDV = Math.sqrt (1 - sinDV * sinDV);
  const sinV = sinVQ * cosDV - cosVQ * sinDV;
  const cosV = cosVQ * cosDV + sinVQ * sinDV;
  const Ljtsk = 2 * Math.atan (sinV / (1 + cosV)) / alfa;
  let t = Math.exp (2 / alfa * Math.log ((1 + sinU) / cosU / k));

  let pom = (t - 1) / (t + 1);
  let sinB;

  do
  {
    sinB = pom;
    pom = t * Math.exp (e * Math.log ((1 + e * sinB) / (1 - e * sinB)));
    pom = (pom - 1) / (pom + 1);
  } while (Math.abs (pom - sinB) > 1e-15);

  const Bjtsk = Math.atan (pom / Math.sqrt (1 - pom * pom));


  // Pravouhle souradnice ve S-JTSK
  a = 6377397.15508;
  let f_1 = 299.152812853;

  let e2 = 1 - (1 - 1 / f_1) * (1 - 1 / f_1);
  ro = a / Math.sqrt (1 - e2 * Math.sin (Bjtsk) * Math.sin (Bjtsk));

  const x = (ro + H) * Math.cos (Bjtsk) * Math.cos (Ljtsk);
  const y = (ro + H) * Math.cos (Bjtsk) * Math.sin (Ljtsk);
  const z = ((1 - e2) * ro + H) * Math.sin (Bjtsk);

  // Pravouhle souradnice v WGS-84
  const dx = 570.69;
  const dy = 85.69;
  const dz = 462.84;

  const wz = -5.2611 / 3600 * Math.PI / 180;
  const wy = -1.58676 / 3600 * Math.PI / 180;
  const wx = -4.99821 / 3600 * Math.PI / 180;
  const m = 3.543e-6;

  const xn = dx + (1 + m) * (x + wz * y - wy * z);
  const yn = dy + (1 + m) * (-wz * x + y + wx * z);
  const zn = dz + (1 + m) * (wy * x - wx * y + z);

  // Geodeticke souradnice v systemu WGS-84
  a = 6378137.0;
  f_1 = 298.257223563;

  const a_b = f_1 / (f_1 - 1);
  const p = Math.sqrt (xn * xn + yn * yn);
  e2 = 1 - (1 - 1 / f_1) * (1 - 1 / f_1);

  const theta = Math.atan (zn * a_b / p);
  const st = Math.sin (theta);
  const ct = Math.cos (theta);

  t = (zn + e2 * a_b * a * st * st * st) / (p - e2 * a * ct * ct * ct);

  let B = Math.atan (t);
  let L = 2 * Math.atan (yn / (p + xn));
  H = Math.sqrt (1 + t * t) * (p - a / Math.sqrt (1 + (1 - e2) * t * t));

  //////////////////////////////////////////////////////
  // OUTPUT
  //////////////////////////////////////////////////////

  // Format vystupnich hodnot

  B = B / Math.PI * 180;

  coord.lat = B;
  let latitude = "N";

  if (B < 0)
  {
    B = -B;
    latitude = "S";
  }

  const st_sirky = Math.floor (B);
  B = (B - st_sirky) * 60;
  const min_sirky = Math.floor (B);

  B = (B - min_sirky) * 60;
  const vt_sirky = Math.round (B * 1000) / 1000;

  latitude = `${st_sirky}°${min_sirky}'+${vt_sirky}${latitude}`;
  //latitude = st_sirky+"°"+min_sirky+"'"+vt_sirky+latitude;
  coord.wgs84_latitude = latitude;

  L = L / Math.PI * 180;
  coord.lon = L;

  let longitude = "E";

  if (L < 0)
  {
    L = -L;
    longitude = "W";
  }

  const st_delky = Math.floor (L);
  L = (L - st_delky) * 60;
  const min_delky = Math.floor (L);

  L = (L - min_delky) * 60;
  const vt_delky = Math.round (L * 1000) / 1000;

  longitude = st_delky + "°" + min_delky + "'" + vt_delky + longitude;
  coord.wgs84_longitude = longitude;

  coord.vyska = Math.round ((H) * 100) / 100;

  return coord;
}

//const test1 = jtsk_to_wgs ()





const exampleAreaM6 = {
  "vertices": [
    {
      "x": -701609.357288458,
      "y": -1011151.188049622
    },
    {
      "x": -701610.6345026848,
      "y": -1011151.559517416
    },
    {
      "x": -701611.8873233462,
      "y": -1011151.425418732
    },
    {
      "x": -701612.5299565141,
      "y": -1011151.325334367
    },
    {
      "x": -701613.2060935447,
      "y": -1011151.542099008
    },
    {
      "x": -701613.534339469,
      "y": -1011152.033044435
    },
    {
      "x": -701613.1750678841,
      "y": -1011152.569614848
    },
    {
      "x": -701612.8537565272,
      "y": -1011153.195537394
    },
    {
      "x": -701612.8720809248,
      "y": -1011153.884871303
    },
    {
      "x": -701613.1661053788,
      "y": -1011154.54068456
    },
    {
      "x": -701613.6671295034,
      "y": -1011155.065119985
    },
    {
      "x": -701614.3060954291,
      "y": -1011155.374545495
    },
    {
      "x": -701615.0120093765,
      "y": -1011155.462363074
    },
    {
      "x": -701616.3380965976,
      "y": -1011155.050625137
    },
    {
      "x": -701616.8151134877,
      "y": -1011154.589899985
    },
    {
      "x": -701617.09493889,
      "y": -1011153.997427462
    },
    {
      "x": -701617.057475498,
      "y": -1011152.649606171
    },
    {
      "x": -701616.4840999114,
      "y": -1011151.391546482
    },
    {
      "x": -701616.3234356922,
      "y": -1011150.819152712
    },
    {
      "x": -701616.4399658624,
      "y": -1011150.28334468
    },
    {
      "x": -701617.3856502816,
      "y": -1011149.3400983
    },
    {
      "x": -701618.6623700865,
      "y": -1011148.731225432
    },
    {
      "x": -701619.1861672921,
      "y": -1011149.020615583
    },
    {
      "x": -701619.6514820942,
      "y": -1011149.510616433
    },
    {
      "x": -701620.174466591,
      "y": -1011149.608547227
    },
    {
      "x": -701620.7679378414,
      "y": -1011149.311089033
    },
    {
      "x": -701623.2909253055,
      "y": -1011147.706057498
    },
    {
      "x": -701624.2550995392,
      "y": -1011146.970649317
    },
    {
      "x": -701624.7387022047,
      "y": -1011145.935667449
    },
    {
      "x": -701624.9914787007,
      "y": -1011144.620248621
    },
    {
      "x": -701625.6571891219,
      "y": -1011143.472348317
    },
    {
      "x": -701626.784830357,
      "y": -1011142.99566068
    },
    {
      "x": -701628.0982994216,
      "y": -1011142.740195146
    },
    {
      "x": -701629.1845217543,
      "y": -1011141.965302482
    },
    {
      "x": -701629.5879708303,
      "y": -1011140.81057299
    },
    {
      "x": -701629.0550818908,
      "y": -1011138.108435849
    },
    {
      "x": -701628.5063708207,
      "y": -1011136.982691308
    },
    {
      "x": -701627.5026784485,
      "y": -1011136.402897545
    },
    {
      "x": -701624.8126212443,
      "y": -1011135.599379647
    },
    {
      "x": -701623.552451762,
      "y": -1011135.135449433
    },
    {
      "x": -701622.9797304941,
      "y": -1011135.124372338
    },
    {
      "x": -701622.4527372519,
      "y": -1011135.362848679
    },
    {
      "x": -701620.4661579076,
      "y": -1011137.169960791
    },
    {
      "x": -701618.3164539903,
      "y": -1011138.550806811
    },
    {
      "x": -701616.0067166497,
      "y": -1011139.699524847
    },
    {
      "x": -701615.4170622211,
      "y": -1011139.975006686
    },
    {
      "x": -701614.8125002207,
      "y": -1011139.707072301
    },
    {
      "x": -701613.5789731446,
      "y": -1011139.303161246
    },
    {
      "x": -701612.2938516242,
      "y": -1011139.352631706
    },
    {
      "x": -701611.1118391437,
      "y": -1011138.899086355
    },
    {
      "x": -701607.0293973178,
      "y": -1011135.650194459
    },
    {
      "x": -701605.9402204707,
      "y": -1011134.946980346
    },
    {
      "x": -701604.6274615563,
      "y": -1011134.808424079
    },
    {
      "x": -701604.0735034981,
      "y": -1011135.077956799
    },
    {
      "x": -701603.6992570845,
      "y": -1011135.575511761
    },
    {
      "x": -701603.3899478643,
      "y": -1011136.943240088
    },
    {
      "x": -701603.4807583974,
      "y": -1011138.325824268
    },
    {
      "x": -701603.8228282932,
      "y": -1011139.578333869
    },
    {
      "x": -701604.8057344807,
      "y": -1011141.939395199
    },
    {
      "x": -701605.7086531481,
      "y": -1011144.369580616
    },
    {
      "x": -701606.9493196702,
      "y": -1011146.630766938
    },
    {
      "x": -701608.3687780639,
      "y": -1011148.795939073
    },
    {
      "x": -701609.3572884578,
      "y": -1011151.188049622
    }
  ]
};

console.log("will create m6 example")
const m6 = new GeoreferencedImage ({
  width: 13885,
  height: 9586,
  nativeWidth: 55540,
  nativeHeight: 38344,
  worldFilePath: "C:\\projects\\web\\job\\komin\\geotiffs\\m6\\old\\worldfile.txt",
});

(async () => await m6.loadAndParseWorldFile())();


console.log("world file parsed, I hope... : ", m6._worldFileInfo);

const topLeftInWorld = m6.transformImageCoordinatesToWorld(new Vector2(0,0));

console.log("topLeftInWorld: ", topLeftInWorld);

var link = generateMapyCzLinkFromJtskCoords(topLeftInWorld.y, topLeftInWorld.x)

console.log("link top left world: ", link);

const topLeftWorldInImage = m6.transformWorldCoordinatesToImage(new Vector2(-701613.471,-1011059.05));
console.log("topLeftWorldInImage", topLeftWorldInImage)

const topRightWorldInImage = m6.transformWorldCoordinatesToImage(new Vector2(-701240.910,-1011301.152));
console.log("topRightWorldInImage", topRightWorldInImage)

const bottomRightWorldInImage = m6.transformWorldCoordinatesToImage(new Vector2(-701408.057,-1011558.368));
console.log("bottomRightWorldInImage", bottomRightWorldInImage)

const bottomLeftWorldInImage = m6.transformWorldCoordinatesToImage(new Vector2(-701780.618,-1011316.266));
console.log("bottomLeftWorldInImage", bottomLeftWorldInImage)

// m6 tiff orig size: 55540, 38344
// reduced m6 size: 13885, 9586 (factor of 4)

// FIXME: shit, if we have images in smaller resolution than original tiffs (info in tiff world file), we have incorrect measurements!


// at point  X=-701613.471  Y=-1011059.050  Z=    0.000
// at point  X=-701240.910  Y=-1011301.152  Z=    0.000
// at point  X=-701408.057  Y=-1011558.368  Z=    0.000
// at point  X=-701780.618  Y=-1011316.266  Z=    0.000

const poruchaBodWorld = new Vector2 (exampleAreaM6.vertices[0].x, exampleAreaM6.vertices[0].y);

console.log("porucha bod world: ", poruchaBodWorld);

var linkPoruchaBod = generateMapyCzLinkFromJtskCoords(poruchaBodWorld.y, poruchaBodWorld.x)

console.log("linkPoruchaBod: ", linkPoruchaBod);

const poruchaBodImage = m6.transformWorldCoordinatesToImage(poruchaBodWorld);
console.log("poruchaBodImage: ", poruchaBodImage);

const testPolygonVerts = exampleAreaM6.vertices.map (vertex =>
{
  return m6.transformWorldCoordinatesToImage(new Vector2(vertex.x ,vertex.y));
});

exampleAreaM6.vertices = testPolygonVerts;

const testPolygonStr = JSON.stringify(exampleAreaM6, null, 2);

console.log(testPolygonStr);




// m6.loadAndParseWorldFile().then ((res) =>
//   {
//
//   }
// ).catch (err =>
// {
//   console.error("shit", err);
// };

// 13885, 9586