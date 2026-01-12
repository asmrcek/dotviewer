// Web worker that processes (octree) node file binary data and returns
// WebGL buffers filled with points from that node. These buffers can be used
// in the viewer for rendering and such.
// The node file binary data is assumed to be decompressed (e.g. if the node
// file is a LAZ file, the data this worker receives has been already
// decompressed, which is - incidentally - done also in a web worker).

////////////////////////////////////////////////////////////////////////////////

import {NodeProcessing} from "../loader/NodeProcessing";

////////////////////////////////////////////////////////////////////////////////

onmessage = NodeProcessing.processNodeData;

// (just testing)
// onmessage = function()
// {
//   console.log("worker");
//   NodeProcessing.processNodeData(...arguments);
// };

////////////////////////////////////////////////////////////////////////////////

// (no export)
