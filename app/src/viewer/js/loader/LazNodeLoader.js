import {LaszNodeLoader} from "./LaszNodeLoader.js";
import {PointCloudFileFormats} from "../point/PointCloudFileFormats";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that is used for loading (creating) nodes from LAZ files.
 */
class LazNodeLoader extends LaszNodeLoader
{
  /**
   * @param {number}  version
   * @param {Picking} picking
   */
  constructor ({version, picking})
  {
    super ({version, picking});

    this.dataType = PointCloudFileFormats.LAZ;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LazNodeLoader};
