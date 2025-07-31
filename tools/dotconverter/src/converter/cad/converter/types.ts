import {CadLayer, ColorRgb} from "../layers/CadLayer";
import {Group} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * JSON object that represents layer info. This is the exact shape of the
 * "layer_info.txt" file found in the CAD archive file.
 */
export type LayersInfoInCadArchiveFile =
  {
    [layerName: string]: LayerInfoInCadArchiveFile,
  };

export type LayerInfoInCadArchiveFile =
  {
    layerColor: ColorRgb,

    layerFile: string,

    // possibly other layer info, like whether it's visible or not...
  }

/**
 * In-memory representation of CAD archive. It's created manually by us by
 * combining FBX files and layer info from CAD archive file.
 */
export type CadArchive =
  {
    layers: {[layerName: string]: CadLayerInfo},
  };

/**
 * Information about a layer and its data.
 */
export type CadLayerInfo =
  {
    layerName: string,
    layerColor: ColorRgb,

    /**
     * FBX with objects that belong to the layer.
     */
    fbxFile: ArrayBuffer,
  };

export type FbxSceneGraphOfLayer = Group &
  {
    userData:
      {
        cadLayer: CadLayer,
      }
  };

/**
 * Group node whose children are of FbxSceneGraphOfLayer type. This node will
 * actually later became the CadModel type itself (after some additional data is
 * added to it).
 */
export type NodeWithObjectsFromAllFbxFiles = Group;
