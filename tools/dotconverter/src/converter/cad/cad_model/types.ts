
////////////////////////////////////////////////////////////////////////////////

export enum CadModelTypes
  {
    CadModelRenderable = "CadModelRenderable",

    // TODO add unconverted cad model type?
  }

export enum CadMeshColorStyle
{
  /**
   * All objects in layer A will be rendered in main material of the layer A.
   */
  ByLayer = "ByLayer",

  /**
   * (Some) Objects in layer A may be rendered in materials different than the
   * main material of the layer A.
   */
  ByEntity = "ByEntity",
}


/*
var cadManifest =
    {
      cadModelDir: "data/",
      cadModelFile: "cadmodel.json",
      cadModelName: "Regions and Surfaces (CAD)",
    }
 */