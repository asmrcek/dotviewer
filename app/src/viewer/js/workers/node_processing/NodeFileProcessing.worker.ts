// Web worker that processes (octree) node file binary data and returns
// WebGL buffers filled with points from that node + some additional info like
// (tight) bounding box. These buffers can be used in the viewer for rendering
// and such.
// The node file binary data is assumed to be decompressed (e.g. if the node
// file is a LAZ file, the data this worker receives has been already
// decompressed, which is - incidentally - done also in a web worker /in another
// worker, of course)).

////////////////////////////////////////////////////////////////////////////////

import {NodeProcessing} from "../../node_loading/processing/NodeProcessing";
import {
  MessageInputForProcessingDataFromNodeAll
} from "../../node_loading/types";
import {
  SupportedFileFormatNames
} from "../../point/PointCloudFileFormats";
import {createNodeProcessingForDataType} from "../../node_loading/processing/utils/processingUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * For each file format, we store an instance of NodeProcessing implementation
 * that is able to process that format. We do that so we don't unnecessarily
 * create new instance each time a worker is executed (i.e. receives a message).
 * Keep in mind that the worker may be reused - thus one time, it may receive
 * message e.g. with LAZ file, and other time, it may receive message
 * with BIN file, so we MUST have multiple NodeProcessing implementation
 * instances.
 */
const nodeProcessingInstancesForDataTypes = new Map<SupportedFileFormatNames, NodeProcessing>();

////////////////////////////////////////////////////////////////////////////////

onmessage = (messageEvent: MessageEvent) =>
{
  const messageInput = messageEvent.data as MessageInputForProcessingDataFromNodeAll;
  const formatName = messageInput.dataType.formatName;

  let nodeProcessingInstanceToUse: NodeProcessing;

  if (nodeProcessingInstancesForDataTypes.has (formatName))
  {
    // reuse existing instance
    nodeProcessingInstanceToUse = nodeProcessingInstancesForDataTypes.get (formatName);
  }
  else
  {
    nodeProcessingInstanceToUse = createNodeProcessingForDataType (messageInput.dataType);

    nodeProcessingInstancesForDataTypes.set (formatName, nodeProcessingInstanceToUse);
  }

  nodeProcessingInstanceToUse.processNodeDataInWorker (messageInput);
};

////////////////////////////////////////////////////////////////////////////////

// (We don't need to export anything, webpack worker-loader will take care of
// correct import of this file when we import it in application. But we do this
// so TypeScript shuts up with its warnings)
export default null as any;
