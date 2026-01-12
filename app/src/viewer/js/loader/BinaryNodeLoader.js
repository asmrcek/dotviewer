import {NodeLoader} from "./NodeLoader.js";
import {PointCloudFileFormats} from "../point/PointCloudFileFormats";

////////////////////////////////////////////////////////////////////////////////

class BinaryNodeLoader extends NodeLoader
{
  /**
   * @param {number}  version   version used for converting the point cloud
   * @param {number}  [scale]   only for binary loader; used to multiply parsed X, Y, Z coordinates to convert them into real coordinates
   * @param {Picking} picking   reference to the Picking instance
   */
  constructor ({version, scale, picking})
  {
    super ({version, scale, picking});

    this.dataType = PointCloudFileFormats.BIN;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {BinaryNodeLoader};
