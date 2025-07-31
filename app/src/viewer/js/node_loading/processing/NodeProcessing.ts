import {
  ByteViewGetterFunctionForDataType,
  CustomView
} from "../utils/CustomView";
import {
  computeMemoryRequirementsBytes, createApplicationBufferForPointsOfAttribute,
} from "../../utils/PointAttributesUtils";
import {
  POINT_INDEX, PointAttribute,
  PointAttributeDefinition,
} from "../../point/PointAttributesDefinitions";
import {NumberPointer} from "../utils/NumberPointer";
import {
  MessageInputForProcessingDataFromNodeAll,
  MessageProcessedDataFromNode,
  ProcessedBufferDataInfo,
  ProcessedBuffersData
} from "../types";
import {TypedArray} from "three";
import {Transferable} from "../../../../types/types";
import {LaszNodeProcessing} from "./LaszNodeProcessing";
import {getPickingIdInRange0to1} from "../../picking/pickingUtils";

////////////////////////////////////////////////////////////////////////////////

/**
 * Processes node data file (files that are outputted by Converter program
 * and downloaded from the server on-demand when they became visible) into
 * application data structures so they can be displayed and queried.
 *
 * Each point is processed, and its data related to present point attributes are
 * extracted (points are stored as "point records" in raw byte form, so it's
 * necessary to do the grunt work of "decoding" the data from bytes to correct
 * data definition and such).
 */
abstract class NodeProcessing
{
  /**
   * [DEV] Indicates whether the NodeProcessing instance is currently processing
   * a node file.
   */
  protected _isRunning = false;

  /**
   * TRUE if the NodeProcessing implementation processes LAS/LAZ node files.
   * It's only TRUE for LaszNodeProcessing implementation. This information
   * is used by some utility functions during processing,
   * e.g. by NodeProcessing._deactivateBufferForAttribute()
   *
   * @see LaszNodeProcessing
   * @see NodeProcessing#_deactivateBufferForAttribute
   */
  protected _processesLaszNodeFiles = false;

  ///////////////////////////////////////////////////////////
  // INTERNAL VARIABLES
  ///////////////////////////////////////////////////////////

  /**
   * View onto the buffer into which we save processed (parsed from file,
   * possibly somehow converted) values.
   */
  protected _curOutputBufferView: TypedArray;

  /**
   * The first free index in the _curOutputBufferView, e.g. if values of
   * index is 4, the buffer already contains values at positions 0, 1, 2, 3
   * (we have written them there).
   */
  protected _curOutputBufferViewIdx: number;

  /**
   * View onto file (buffer) from which we read and parse values.
   * We use this to actually read from the file.
   */
  protected _byteView: CustomView;

  ///////////////////////////////////////////////////////////
  // PROCESSING THE DATA
  ///////////////////////////////////////////////////////////

  /**
   * After the processing is finished, it contains points from node "converted"
   * into application data structures (WebGL buffers).
   */
  protected _processedBuffersData: ProcessedBuffersData = {} as any;

  /**
   * Byte counter that is automatically incremented by the correct amount when
   * we use ._readValue(). This is handy because we read different file definition
   * with ._readValue() - watching which type we currently read and incrementing
   * the counter manually by the correct amount of bytes would be a pain.
   */
  protected _curByteAddressInput = new NumberPointer (0);

  /**
   * Which point attribute is currently being processed (is being read from
   * the file /i.e. buffer/).
   *
   * Do not set this variable directly, always use ._activateBufferForAttribute().
   *
   * @see NodeProcessing#_activateBufferForAttribute
   */
  protected _curActivatedAttribute: PointAttributeDefinition;

  /**
   * (pointer to the current) Function which will handle correct retrieval
   * and conversion of bytes from the file (buffer). This way, we can ALWAYS
   * use the same function _readValue (_byteView, _curByteAddressInput) to
   * retrieve current number in correct format!
   */
  protected _readValue: ByteViewGetterFunctionForDataType;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  protected constructor ()
  {
    // (empty)
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  ///////////////////////////////////////////////////////////
  // NODE DATA PROCESSING
  ///////////////////////////////////////////////////////////

  /**
   * Processes the node data "synchronously", called when processing happens in
   * the main application thread. Used when web workers mode is turned off (which
   * may practically happen only during the development - during production, we
   * always use web workers mode).
   */
  processNodeDataSync (message: MessageInputForProcessingDataFromNodeAll): MessageProcessedDataFromNode
  {
    const messageProcessedData = this._processNodeDataInMessage (message);

    return messageProcessedData;
  }

  /**
   * Processes the node data "asynchronously", called when processing happens
   * inside a web worker. Used when web workers mode is turned on, which is
   * almost always the case.
   */
  processNodeDataInWorker (message: MessageInputForProcessingDataFromNodeAll): void
  {
    const messageProcessedData = this._processNodeDataInMessage (message);

    // build array with objects (well, ArrayBuffers in our case) which we
    // want to pass back to the main thread (ownership will be transferred
    // from worker thread to the main script)
    const transferables: Transferable[] = Object.values (messageProcessedData.processedBuffersData)
                                                .filter (processedBufferDataInfo => processedBufferDataInfo.buffer)
                                                .reduce ((tmpTransferables, processedBufferDataInfo) =>
                                                {
                                                  tmpTransferables.push (processedBufferDataInfo.buffer);

                                                  return tmpTransferables;
                                                }, []);

    // post results back to the main script which initiated this worker
    postMessage (messageProcessedData, transferables);
  }

  /**
   * Resets/initializes NodeProcessing for processing node data and launches
   * the processing.
   *
   * @see NodeProcessing#_processNodeData
   */
  protected _processNodeDataInMessage (message: MessageInputForProcessingDataFromNodeAll): MessageProcessedDataFromNode
  {
    // [DEV] safety check, if this happens, we must make sure that each node
    // receives its own node processing instance
    if (this._isRunning)
    {
      console.error("The processing instance hasn't finished its last processing, yet another processing call is happening. This will likely cause incorrect processing !!!");
    }
    else
    {
      this._isRunning = true;
    }

    // reset/init
    this._reset (message);

    // process the data
    const messageProcessedData = this._processNodeData (message);

    this._isRunning = false;

    return messageProcessedData;
  }

  /**
   * Processes the node file data into WebGL buffers + finds out some additional
   * info.
   *
   * @returns   WebGL buffers filled with point data (attributes) in "application format" + some additional data
   */
  protected abstract _processNodeData (message: MessageInputForProcessingDataFromNodeAll): MessageProcessedDataFromNode;

  ///////////////////////////////////////////////////////////
  // BUFFER INIT / ACTIVATION / DEACTIVATION
  ///////////////////////////////////////////////////////////

  // Note: These functions work in a similar fashion like WebGL/OpenGL,
  //       i.e. in definition-machine style, assigning/de-assigning values to
  //       global variables (global variables of this processing function)
  //       For example in WebGL, you bind and unbind buffers,
  //       so imagine it like this:
  //
  //       _initBufferForAttribute() = like glCreateBuffer(),
  //       _activateBufferForAttribute() = like glBindBuffer(),
  //       _deactivateBufferForAttribute() = like glBindBuffer(null)
  //
  //       ... they are not exact counterparts, but the principle is similar

  /**
   * Initializes buffer and correct buffer view on it for the given point
   * attribute. It will contain enough space for a given number of points.
   *
   * @see ProcessedBufferDataInfo
   */
  protected _initBufferForAttribute (pointAttributeToActivate: PointAttribute, forHowManyPoints: number)
  {
    const pointAttributeDefinition = pointAttributeToActivate.attributeDefinition;

    const bufferViewForAttribute = createApplicationBufferForPointsOfAttribute (pointAttributeDefinition, forHowManyPoints);
    const bufferForAttribute = bufferViewForAttribute.buffer;

    this._processedBuffersData[pointAttributeDefinition.bufferToUse.threeJsBufferName] =
      {
        buffer: bufferForAttribute,

        outputBufferView: bufferViewForAttribute,

        outputBufferViewFirstFreeIdx: 0,

        pointAttributeDefinition: pointAttributeDefinition,
      } as ProcessedBufferDataInfo;
  }

  /**
   * Assigns buffer view of the given point attribute to the instance variable
   * which holds buffer view of "current" point attribute.
   *
   * @param pointAttributeToActivate  whose point attribute's buffer view shall be assigned to the "current" buffer view
   * @param curByteAddressInputToSet  sets ._curByteAddressInput pointer to the provided value (optional)
   */
  protected _activateBufferForAttribute (pointAttributeToActivate: PointAttribute, curByteAddressInputToSet?: number)
  {
    const definitionPointAttributeToActivate = pointAttributeToActivate.attributeDefinition;

    // deactivate previously activated attribute, if any
    if (this._curActivatedAttribute)
    {
      this._deactivateBufferForAttribute (this._curActivatedAttribute);
    }

    this._curActivatedAttribute = definitionPointAttributeToActivate;

    const threeJsBufferName = this._curActivatedAttribute.bufferToUse.threeJsBufferName;

    this._curOutputBufferView = this._processedBuffersData[threeJsBufferName].outputBufferView;
    this._curOutputBufferViewIdx = this._processedBuffersData[threeJsBufferName].outputBufferViewFirstFreeIdx;

    // grab a function for interpreting numbers (from file) to data type
    // of the activated attribute
    this._readValue = CustomView.byteViewGetter[this._curActivatedAttribute.typeInput.typeName];

    if (typeof curByteAddressInputToSet !== "undefined")
    {
      this._curByteAddressInput.ptr = pointAttributeToActivate.offsetInPointRecordInsideNodeFiles + curByteAddressInputToSet;
    }
  }

  /**
   * "Deactivation" = updates current index to the buffer (i.e. the first
   * free place in the buffer where we can write).
   *
   * @param pointAttributeToDeactivate   if not provided, buffer stored in instance variable that holds currently activated attribute will be "deactivated"
   */
  protected _deactivateBufferForAttribute (pointAttributeToDeactivate?: PointAttributeDefinition)
  {
    if (this._processesLaszNodeFiles)
    {
      const attributeToDeactivate = pointAttributeToDeactivate || this._curActivatedAttribute;

      this._processedBuffersData[attributeToDeactivate.bufferToUse.threeJsBufferName].outputBufferViewFirstFreeIdx = this._curOutputBufferViewIdx;
    }
    // else nothing, the value of outputBufferViewFirstFreeIdx is
    // changed only when working with LAZ/LAS because it processes point-by-point.
    // IMPORTANT: If you ever decide to change binary node processing
    // implementation so it also processes point-by-point, uncomment the
    // if condition above.

    this._curActivatedAttribute = null;
  }

  ///////////////////////////////////////////////////////////
  // MISC
  ///////////////////////////////////////////////////////////

  /**
   * Resets instance variables of NodeProcessing (that were used by previous
   * processing of some message) and initializes it for the processing of the
   * given (next) message. This enables us to reuse NodeProcessing instances 
   * for processing multiple messages. Called before each processing.
   * 
   * @param message   message that is about to be processed
   */
  protected _reset (message: MessageInputForProcessingDataFromNodeAll)
  {
    this._curOutputBufferView = null;
    this._curOutputBufferViewIdx = 0;
    this._byteView = new CustomView (message.bufferWithNodeData);
    this._processedBuffersData = {} as any;
    this._curByteAddressInput.resetPointer();
    this._curActivatedAttribute = null;
    this._readValue = null;
  }

  /**
   * Creates an "empty" structure that can be used for detection of the
   * bounding box.
   */
  protected _createStructureForBoundingBoxDetection()
  {
    return {
        min: [
          Number.POSITIVE_INFINITY,
          Number.POSITIVE_INFINITY,
          Number.POSITIVE_INFINITY,
        ],
        max: [
          Number.NEGATIVE_INFINITY,
          Number.NEGATIVE_INFINITY,
          Number.NEGATIVE_INFINITY,
        ],
      } as MessageProcessedDataFromNode["tightBoundingBox"];
  }

  ///////////////////////////////////////////////////////////
  // PICKING
  ///////////////////////////////////////////////////////////

  /**
   * Creates and fills buffer attribute for point indices (for picking).
   *
   * The created index buffer will be filled with numbers ranging ->
   *
   * from: startPointIndexingFrom           (including)
   * to:   startPointIndexingFrom+numPoints (excluding)
   *
   * This method actually assigns number indices to points. We write indices
   * to a buffer, so they will be accessible in shaders as an attribute, which
   * enables us to draw each point in a different color (computed from their
   * index) for the purposes of picking. The numbers written are actually not
   * integers (the indices themselves), but floats - the whole integer range of
   * possible picking ids is mapped to [0,1].
   *
   * Example:
   * maxPickingId = 16, startPointIndexingFrom = 4, numPoints = 3
   * -> indexBuffer will be [4/16, 5/16, 6/16] = [0.25, 0.3125, 0.375]
   *
   * @param startPointIndexingFrom    first number written in the indexBuffer (i.e. first index used in this whole buffer), (before converting to float)
   * @param numPoints                 how many points are in the index buffer, the last index in the buffer will be number startPointIndexingFrom+numPoints-1 (before converting to float)
   * @param maxPickingId              maximum picking ID which can be assigned, used for converting integers picking ids into float range [0,1] that is used by shaders
   */
  protected _createAndFillBufferForPointIndex (startPointIndexingFrom: number, numPoints: number, maxPickingId: number)
  {
    // create point index buffer
    const pointIndexBuffer = new ArrayBuffer (computeMemoryRequirementsBytes (POINT_INDEX, numPoints));
    const pointIndexBufferViewFloat = new Float32Array (pointIndexBuffer);

    // fill with indices
    for (let i = 0; i < numPoints; i++)
    {
      pointIndexBufferViewFloat[i] = getPickingIdInRange0to1 (startPointIndexingFrom + i, maxPickingId);
    }

    // now we can add the point index attribute to the processed array of
    // buffers (necessary, otherwise point index wouldn't be transferred to
    // the node geometry which will be created in the next phase)
    this._processedBuffersData[POINT_INDEX.bufferToUse.threeJsBufferName] =
      {
        buffer                      : pointIndexBuffer,
        pointAttributeDefinition    : POINT_INDEX,

        // in case of point index, since we write to the point index buffer
        // everything at once, we don't need the info about buffer view and
        // first free index, so just assign some reasonable values for type
        // checker
        outputBufferView            : pointIndexBufferViewFloat,
        outputBufferViewFirstFreeIdx: null,
      };
  }

  ///////////////////////////////////////////////////////////
  // MISC
  ///////////////////////////////////////////////////////////

  /**
   * Tries to update the given tight bounding box (of node) with just-now
   * processed X, Y, Z position coordinates.
   *
   * @param tightBoundingBox      (current) tight bounding box (of node)
   * @param bufferView            view for reading X, Y, Z coordinates with which we will try to update bounding box
   * @param positionIdxInBuffer   where X, Y, Z coordinates are stored in the provided buffer view
   */
  protected _updateTightBoundingBox (tightBoundingBox: MessageProcessedDataFromNode["tightBoundingBox"], bufferView: TypedArray, positionIdxInBuffer: number)
  {
    // We have to compute tight bounding box (bounding box of points in the node),
    // since that information is NOT stored in the point cloud info file
    // (tight box in the info file is valid only for root node)
    // (note: normal, i.e. cubic bounding box /for octree nodes/ does not have
    // to be computed here, since it can be computed without information
    // about points, just from the value of octree level)
    tightBoundingBox.min[0] = Math.min (tightBoundingBox.min[0], bufferView[positionIdxInBuffer + 0]);
    tightBoundingBox.max[0] = Math.max (tightBoundingBox.max[0], bufferView[positionIdxInBuffer + 0]);

    tightBoundingBox.min[1] = Math.min (tightBoundingBox.min[1], bufferView[positionIdxInBuffer + 1]);
    tightBoundingBox.max[1] = Math.max (tightBoundingBox.max[1], bufferView[positionIdxInBuffer + 1]);

    tightBoundingBox.min[2] = Math.min (tightBoundingBox.min[2], bufferView[positionIdxInBuffer + 2]);
    tightBoundingBox.max[2] = Math.max (tightBoundingBox.max[2], bufferView[positionIdxInBuffer + 2]);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {NodeProcessing};
