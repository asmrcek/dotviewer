import {Group} from "three";
import {FbxSceneGraphOfLayer} from "../../converter/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Object returned by our modified three.js FBX loader.
 */
export type FbxLoaderResult =
  {
    /**
     * Three.js scene graph (root) node that represents a FBX file, i.e.
     * contains meshes.
     */
    parsedFbxResult: Group,

    fbxTree: FbxTree,
  };

/**
 * Object which contains information about a parsed FBX file. It's produced by
 * three.js' FBX Loader. This object is then used by the loader to produce
 * an actual scene graph node with geometries, meshes, materials etc.
 *
 * Note:
 * This type declaration is incomplete. See FBXLoader.ts for the entire
 * structure of FBXTree class.
 */
export type FbxTree =
  {
    Connections: object,
    CreationTime: object,
    Creator: object,
    Definitions: object,
    Documents: object,
    FBXHeaderExtension: object,
    FileId: object,
    GlobalSettings: object,
    Objects:
      {
        /**
         * If the geometry property is missing, it means that the FBX file
         * doesn't contain any geometry (often happens with FBX of layer 0).
         */
        Geometry?: {[refId: number]: object},
        Model: {[refId: number]: object},
        NodeAttribute: {[refId: number]: object},
        Object: {[refId: number]: object | ADSKAssetReference},
        ObjectMetaData: {[refId: number]: object},
      },
    References: object,
    Takes: object,
  };

export type ADSKAssetReference =
  {
    ADSKAssetReferenceID: object,
    attrName: string,
    id: number,
    name: string,
    propertyList: any[],
    singleProperty: boolean,
  };
