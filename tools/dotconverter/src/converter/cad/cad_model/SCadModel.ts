import {DepthModes, Side} from "three";
import {CadModel} from "./CadModel";

////////////////////////////////////////////////////////////////////////////////

// note: some properties/types may be missing/incorrect, the typing were done
// manually
/**
 * JSON obtained by calling CadModel.toJSON() (as happens in CAD converter) or
 * by calling JSON.parse(SCadModelAsString) (as happens in CAD viewer).
 * It's the serialized version of CAD model.
 *
 * @see CadModel
 */
export type SCadModel =
  {
    geometries: Array<{
      data:
        {
          attributes: {
            [attributeName: string]:
              {
                array: any[],
                itemSize: number,
                normalized: boolean,
                type: string,
              }
          },

          boundingSphere?:
            {
              center: [number, number, number],
              radius: number,
            },
        },
      type: "BufferGeometry",
      userData:
        {
          mergedUserData?: { [key: string]: any },

          [key: string]: any,
        },
      uuid: string,
    }>,

    materials: Array<{
      color: number,
      depthFunc: DepthModes,
      depthTest: boolean,
      depthWrite: boolean,
      emissiveIntensity: number,
      rotation?: any,
      side: Side,
      type: string,
      userData: { [key: string]: any },
      uuid: string,
      wireframeLinecap: number,
      wireframeLinejoin: number,
    }>,

    metadata:
      {
        generator: string,
        type: string,
        version: number,
      },

    object:
      {
        children: any[],
        layers: number,

        // 4x4 matrix
        matrix: [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number],

        type: string,

        userData: CadModel["userData"],

        uuid: string,
      },
  };

/**
 * SCadModel in its stringified form. Typically obtained by
 * calling JSON.stringify(SCadModel) (as happens in CAD converter) or by
 * downloading from the server (as happens in CAD viewer).
 */
export type SCadModelAsString = string;

////////////////////////////////////////////////////////////////////////////////
