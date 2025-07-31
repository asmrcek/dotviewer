/**
 * Modes for CAD model rendering. They are similar to modes that can be found
 * among SW that works with CAD models.
 *
 * @see https://www.autodesk.com/techpubs/autocad/acad2000/dxf/viewport_dxf_06.htm, code 281 - Render mode
 */
export enum CadRenderingModes
{
  /**
   * Only wireframe meshes (lines) are visible. All wireframe lines are visible
   * regardless of whether they are occluded by a mesh (e.g. wall) or not.
   */
  WIREFRAME = "WIREFRAME",

  /**
   * Only wireframe meshes (lines) are visible. Only wireframe lines that are
   * not occluded by a mesh (e.g. wall) are visible.
   */
  WIREFRAME_HIDDEN_LINES = "WIREFRAME_HIDDEN_LINES",

  /**
   * Only standard meshes are visible. Flat shading is used.
   */
  FLAT_SHADED = "FLAT_SHADED",

  /**
   * Only standard meshes are visible. Gouraud-style shading is used.
   */
  SHADED = "SHADED",

  /**
   * Combination of WIREFRAME and SHADED modes.
   */
  SHADED_AND_WIREFRAME = "SHADED_AND_WIREFRAME",

  /**
   * Combination of WIREFRAME and FLAT_SHADED modes.
   */
  FLAT_SHADED_AND_WIREFRAME = "FLAT_SHADED_AND_WIREFRAME",
}
