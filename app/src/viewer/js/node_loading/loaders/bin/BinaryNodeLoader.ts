import {
  NodeLoader,
  NodeLoaderImplementationOpts,
} from "../NodeLoader";
import {PointCloudFileFormats} from "../../../point/PointCloudFileFormats";
import {
  MessageInputSpecificForProcessingDataFromBinaryNode,
} from "../../types";
////////////////////////////////////////////////////////////////////////////////

/**
 * Loader that handles loading of nodes in binary format (BIN).
 */
class BinaryNodeLoader extends NodeLoader
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (
    {
      version,
      scale,
      picking,
      nodeProcessingWorkerPool,
    }: NodeLoaderImplementationOpts)
  {
    super ({
      version,
      scale,
      picking,
      nodeProcessingWorkerPool,
      dataType: PointCloudFileFormats.BIN,
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  _prepareMessageInputForProcessingDataFromNode({
                                                  node,
                                                  nodeData,
                                                  pointCloudAttributesInfo,
                                                }): MessageInputSpecificForProcessingDataFromBinaryNode
  {
    const messageWithInput: MessageInputSpecificForProcessingDataFromBinaryNode =
      {
        bufferWithNodeData: nodeData,
        numPoints         : nodeData.byteLength / (pointCloudAttributesInfo.byteSizeInput),
        scale             : this._scale,
        offset            : node.getBoundingBox().min.toArray (),
      };

    return messageWithInput;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {BinaryNodeLoader};
