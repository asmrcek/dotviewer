import {BufferGeometry} from "three";
import {CadMeshGeometry, CadMeshGeometryEnumTypes} from "./types";

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MESH GEOMETRY - TYPES
////////////////////////////////////////////////////////////////////////////////

const CadStandardMeshGeometryThreeJs = BufferGeometry;
export type CadStandardMeshGeometryType = BufferGeometry & CadMeshGeometry;

/**
 * Geometry used by standard CAD meshes. These geometries come from FBX file.
 * We don't modify these geometries at all (the only exception is during mesh
 * merging optimization where we apply mesh's world matrix to the geometry's
 * attributes).
 */
export interface CadStandardMeshGeometry extends CadStandardMeshGeometryType
{
  userData: CadMeshGeometry["userData"] &
    {
      cadEnumType: CadMeshGeometryEnumTypes.CadStandardMeshGeometry,

      // FIXME remove
      // /**
      //  * The geometry in FBX sometimes contains direct color information.
      //  * This is kept only for development/verification purposes;
      //  * currently, the only information in it which interests us is the
      //  * color (.value), and it may not be normalized, which is a problem.
      //  * So we normalized the color value and store it in .ACADByObjectColorNormalizedValue
      //  * property. (!) You should use .ACADByObjectColorNormalizedValue if you
      //  * want to access color defined in .ACADByObjectColor.
      //  *
      //  * @see DxfLayerInfo.colorOverride
      //  */
      // ACADByObjectColor?:
      //   {
      //     /**
      //      * (Note: the hex color may NOT be normalized, it's the value
      //      * directly read by FBX parser. If you need to access this color,
      //      * rather use .ACADByObjectColorNormalizedValue instead).
      //      */
      //     value: DxfColor,
      //
      //     // allow other values in which we're not interested in
      //     [key: string]: any,
      //   },

      // FIXME remove
      // /**
      //  * The normalized value of hex color from .ACADByObjectColor.
      //  *
      //  * @see normalizeHexColor
      //  */
      // ACADByObjectColorNormalizedValue?: DxfColor,
    }
}

////////////////////////////////////////////////////////////////////////////////
// CAD STANDARD MESH GEOMETRY - IMPLEMENTATION
////////////////////////////////////////////////////////////////////////////////

/**
 * Initializes received geometry instance (obtained by merging of CAD standard
 * meshes' geometries) to identify as a CAD standard mesh geometry.
 *
 * @param   geometry      geometry that was obtained by merging several CAD standard mesh geometries
 * @param   geometryName  how the geometry shall be named; will be only used if the geometry doesn't yet have a name assigned
 * @returns               the same geometry instance which was passed in, but decorated with custom properties of CAD standard mesh geometry
 */
export function createMergedCadStandardMeshGeometry (
  {
    geometry,
    geometryName,
  }:
    {
      geometry: BufferGeometry,
      geometryName?: string,
    }
)
{
  return createCadStandardMeshGeometry({
    geometry,
    geometryName,
  });
}

/**
 * Creates or initializes geometry for a CAD wireframe mesh.
 *
 * If an instance of geometry is passed, the instance is just decorated with
 * our custom properties that will make it into CAD standard geometry. This
 * situation happens e.g. during mesh merging.
 *
 * If no geometry is passed, an empty one will be created. The actual
 * "filling" of the geometry with attributes (vertices - i.e. position attribute,
 * and potentially other attributes) will happen later in the code. In our
 * application, the "filling" will most often happen in FBX Loader (during
 * parsing of geometries in FBX file, this factory method is called, it returns
 * a geometry instance, and then the geometry instance is filled accordingly).
 */
export function createCadStandardMeshGeometry (
  {
    geometry,
    geometryName,

    // FIXME remove
    //ACADByObjectColor,
  }
    :
    {
      geometry?: CadStandardMeshGeometryType | BufferGeometry,
      geometryName?: string,

      // FIXME remove
      //ACADByObjectColor?: CadStandardMeshGeometry["userData"]["ACADByObjectColor"],
    })
{
  ///////////////////////////////////////
  // GEOMETRY CREATION/INIT
  ///////////////////////////////////////

  const cadMeshGeometry = geometry || new CadStandardMeshGeometryThreeJs();

  (cadMeshGeometry as CadStandardMeshGeometry).userData =
    {
      cadEnumType: CadMeshGeometryEnumTypes.CadStandardMeshGeometry,

      // FIXME remove
      // // some mesh geometries (e.g. those in sample_tonda.fbx) have
      // // .ACADByObjectColor property which specifies color of geometry, which
      // // may be useful
      // ACADByObjectColor: ACADByObjectColor ? ACADByObjectColor : undefined,
      // ACADByObjectColorNormalizedValue: ACADByObjectColor ? normalizeHexColor (ACADByObjectColor.value) : undefined,
    };

  ///////////////////////////////////////
  // GEOMETRY NAMING
  ///////////////////////////////////////

  if (!cadMeshGeometry.name)
  {
    if (typeof geometryName !== "undefined")
    {
      cadMeshGeometry.name = geometryName;
    }
  }

  ///////////////////////////////////////

  return cadMeshGeometry as CadStandardMeshGeometry;
}

/**
 * Checks if the given object instance is CadStandardMeshGeometry type.
 * You can think of this function as an instanceof operator.
 */
export function isCadStandardMeshGeometry (potentialCadStandardMeshGeometry: any)
{
  return (potentialCadStandardMeshGeometry.userData && (potentialCadStandardMeshGeometry.userData.cadEnumType === CadMeshGeometryEnumTypes.CadStandardMeshGeometry));
}
