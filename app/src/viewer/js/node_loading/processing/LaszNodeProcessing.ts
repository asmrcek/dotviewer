import {NodeProcessing} from "./NodeProcessing";
import {SVector3} from "../../../../types/types";
import {
  CLASSIFICATION,
  COLOR_LASZ,
  EDGE_OF_FLIGHT_LINE,
  INTENSITY,
  NUMBER_OF_RETURNS,
  POINT_INDEX,
  POINT_SOURCE_ID,
  PointAttribute,
  POSITION_CARTESIAN_LASZ,
  RETURN_NUMBER,
  SCAN_ANGLE_RANK,
  SCAN_DIRECTION_FLAG,
  USER_DATA
} from "../../point/PointAttributesDefinitions";
import {
  MessageInputForProcessingDataFromLaszNode,
  ProcessedBuffersData
} from "../types";

////////////////////////////////////////////////////////////////////////////////

class LaszNodeProcessing extends NodeProcessing
{
  _processesLaszNodeFiles = true;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    super();
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @see [documentation] lasz_node_file_layout.md
   */
  _processNodeData (message: MessageInputForProcessingDataFromLaszNode)
  {
    /////////////////////////////
    // PREPARATION
    /////////////////////////////

    const {
      numPoints,
      maxPickingId,
      startPointIndexingFrom,
      offset,
      pointCloudAttributesInfo,

      pointsStructSize,
      pointFormatId, // FIXME? not used?
      boundingBoxOffset,
    } = message;

    const scale = message.scale as SVector3;
    const tightBoundingBox = this._createStructureForBoundingBoxDetection();

    // We want to process only attributes that are implemented, so throw out
    // those that aren't implemented yet (e.g. EDGE_OF_FLIGHT_LINE)
    const activeAttributes: PointAttribute[] = Object.values (pointCloudAttributesInfo.attributes)
                                   .filter (pointAttributeInfo => pointAttributeInfo.attributeDefinition.isImplemented);

    ////////////////////////////////////////////
    // RAW PROCESSING
    ////////////////////////////////////////////

    // we have to init buffer for each attribute beforehand
    activeAttributes.forEach (pointAttributeInfo => this._initBufferForAttribute (pointAttributeInfo, numPoints));

    // process each point
    for (let i = 0, firstByteAddressOfCurrentLazPoint = 0; i < numPoints; i++, firstByteAddressOfCurrentLazPoint += pointsStructSize)
    {
      // process each attribute for the current point
      for (const activeAttribute of activeAttributes)
      {
        this._activateBufferForAttribute (activeAttribute, firstByteAddressOfCurrentLazPoint);

        switch (activeAttribute.attributeDefinition.attributeName)
        {
          // position needs special processing, since we have to transform
          // it by scale, offset and bounding box
          case POSITION_CARTESIAN_LASZ.attributeName:
          {
            // Note: Position is actually not a LAS/LAZ attribute!
            //       There are 3 attributes - X, Y and Z
            // However, from implementation reasons, we will save X, Y, Z into
            // the single buffer. The same will apply for Color attribute later.

            // index in the output(!!!) buffer where already processed(!!!)
            // position data starts, we need it for the tight box update
            const positionOutputBufferIdx = this._curOutputBufferViewIdx;

            for (let itemId = 0; itemId < POSITION_CARTESIAN_LASZ.itemSizeInput; itemId++)
            {
              // we will also apply scale and offsets (coordinates in LAZ are
              // stored as integers to increase precision, so we have to convert
              // it back to floats by this magic)

              this._curOutputBufferView[this._curOutputBufferViewIdx++] = (this._readValue (this._byteView, this._curByteAddressInput) * scale[itemId]) + offset[itemId] + boundingBoxOffset[itemId];
            }

            this._updateTightBoundingBox (tightBoundingBox, this._curOutputBufferView, positionOutputBufferIdx);
          }
            break;

          // color needs special processing, we need to convert it to correct
          // range (important: we have to do that BEFORE we save the value
          // into ._curOutputBufferView, if we read value without conversion
          // and convert later, it will be fucked up - probably because
          // the raw read value /without conversion/ doesn't fit into the
          // output buffer data type and overflow occurs)
          case COLOR_LASZ.attributeName:
          {
            for (let itemId = 0; itemId < COLOR_LASZ.itemSizeInput; itemId++)
            {
              // convert from [0,65535] range to [0,255] range
              this._curOutputBufferView[this._curOutputBufferViewIdx++] = Math.round ((this._readValue (this._byteView, this._curByteAddressInput) / 65536) * 255);
            }
          }
            break;

          // the rest of attributes doesn't need special processing, we can use
          // a general processing method for them
          default:
          {
            for (let i = 0; i < activeAttribute.attributeDefinition.itemSizeInput; i++)
            {
              this._curOutputBufferView[this._curOutputBufferViewIdx++] = this._readValue (this._byteView, this._curByteAddressInput);
            }

            // Note: when reading bit-encoded attributes that are packed in
            // a single byte, the ._readValue() functions used for extracting
            // these values do not increment ._curByteAddressInput. This isn't
            // a problem because ._curByteAddressInput is always set
            // automatically by ._activateBufferForAttribute() to correct index,
            // but if you, by chance, would use NodeProcessing._activateBufferForAttribute()
            // without the second argument, it would mean that you would need
            // to manually increment the index by 1 when you are finished
            // extracting all values from the byte.
          }
            break;
        }

        this._deactivateBufferForAttribute ();
      }
    }

    ////////////////////////////////////////////
    // INDEX FOR PICKING
    ////////////////////////////////////////////

    this._createAndFillBufferForPointIndex (startPointIndexingFrom, numPoints, maxPickingId);

    ////////////////////////////////////////////

    return {
      processedBuffersData: this._processedBuffersData as ProcessedBuffersData,
      tightBoundingBox,
    }
  }

  // overloaded so we can make the second argument is required (it's necessary
  // for LAS/LAZ processing so it sets correct ._curOutputBufferView value)
  protected _activateBufferForAttribute (pointAttribute: PointAttribute, firstByteAddressOfCurrentLazPoint: number)
  {
    return super._activateBufferForAttribute (pointAttribute, firstByteAddressOfCurrentLazPoint);
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LaszNodeProcessing};
