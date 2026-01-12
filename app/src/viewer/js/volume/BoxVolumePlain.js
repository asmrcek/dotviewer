import {BoxVolume} from "./BoxVolume";
import {VisualizationAppearance} from "../other/VisualizationAppearance";

////////////////////////////////////////////////////////////////////////////////

/**
 * For measuring box volumes.
 */
class BoxVolumePlain extends BoxVolume
{
  constructor ({
                 scene, appControl, masterCamera, masterRenderer, picking,
                 uiInterfaceForViewer, applicationWindow, objectManager,
                 visible = true, displayCaption = true,
                 boxMesh = VisualizationAppearance.Meshes.BLUE_UNIT_BOX.clone(),
               })
  {
    super ({...arguments[0]});
  }
}

////////////////////////////////////////////////////////////////////////////////

export {BoxVolumePlain};
