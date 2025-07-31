import {NodeProcessing} from "./NodeProcessing";
import {
  convert3FloatsToInt8,
} from "../../utils/PointAttributesUtils";
import {
  CLASSIFICATION,
  COLOR_PACKED,
  INTENSITY,
  NORMAL,
  NORMAL_OCT16,
  NORMAL_SPHEREMAPPED,
  POINT_INDEX,
  POSITION_CARTESIAN,
} from "../../point/PointAttributesDefinitions";
import {
  MessageInputForProcessingDataFromNodeAll,
  ProcessedBuffersData
} from "../types";
import {SVector3} from "../../../../types/types";
import {PointAttributesInfo} from "../../point/PointAttributesInfo";

////////////////////////////////////////////////////////////////////////////////

/**
 * Handles processing data of point clouds that have its nodes in BIN (binary)
 * file format.
 */
class BinaryNodeProcessing extends NodeProcessing
{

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
   * Suppose we have position, intensity and color attributes stored
   * in a binary file, in this order. Then the data layout of file will look
   * like this:
   *
   * position offset
   * |        intensity offset
   * |        |  color offset
   * |        |  |
   * |        |  |           byteSizeInput          2*byteSizeInput        3*byteSizeInput
   * |        |  |           |                      |                      |
   * Byte: 0  4  8  12 14 15 16   17 21 25 29 31 32 33   34 38 42 44 45 46 47   49
   * Data: x0 y0 z0 i0 r0 g0 b0 # x1 y1 z1 i1 r1 g1 b1 # x2 y2 z2 i2 r2 g2 b2 # ...
   *     :        Point 0       #        Point 1       #        Point 2       # ...
   *
   * @see [documentation] binary_node_file_layout.md
   */
  _processNodeData (message: MessageInputForProcessingDataFromNodeAll)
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
    } = message;

    const scale = message.scale as number;

    const tightBoundingBox = this._createStructureForBoundingBoxDetection();

    /////////////////////////////
    // RAW PROCESSING
    /////////////////////////////

    // (we will be using .this a lot, so alias for shorter code)
    const t = this;
    
    const byteSizeInput = pointCloudAttributesInfo.byteSizeInput;

    // process each attribute
    for (const pointAttributeModelSpecificInfo of Object.values (pointCloudAttributesInfo.attributes))
    {
      const pointAttribute = pointAttributeModelSpecificInfo.attributeDefinition;

      ////////////////////////////////////////////////////////////////////////
      // ATTRIBUTE INIT
      ////////////////////////////////////////////////////////////////////////

      this._initBufferForAttribute (pointAttributeModelSpecificInfo, numPoints);
      this._activateBufferForAttribute (pointAttributeModelSpecificInfo);

      const offsetCurAttribute = pointAttributeModelSpecificInfo.offsetInPointRecordInsideNodeFiles;

      ////////////////////////////////////////////////////////////////////////

      // where data for the attribute start in the input buffer with raw data
      // (we increment this by byteSize input after each processed point in j for cycle)
      t._curByteAddressInput.ptr = offsetCurAttribute;

      // we have to remember the byte of _curByteAddressInput.ptr at the
      // start of the attribute for cycle, since _curByteAddressInput.ptr will be
      // modified by _readValue() but we need that byte for jumping to
      // correct byte in the next iteration of j-for cycle below
      const firstByteAddressOfCurrentPointAttribute = t._curByteAddressInput.ptr;

      // process current attribute's data for each point
      for 
      (
        let j = 0; j < numPoints;
        j++, t._curByteAddressInput.ptr = firstByteAddressOfCurrentPointAttribute + j*byteSizeInput
      )
      {
        // (it's important to switch on .attributeName, see the
        // documentation for .attributeName)
        switch (t._curActivatedAttribute.attributeName)
        {
          case POSITION_CARTESIAN.attributeName:
          {
            // so we can easily reference just saved values (used in
            // tightbox computation a while later)
            const positionOutputBufferIdx = t._curOutputBufferViewIdx;

            t._curOutputBufferView[t._curOutputBufferViewIdx++] = (t._readValue (t._byteView, t._curByteAddressInput) * scale) + offset[0];
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = (t._readValue (t._byteView, t._curByteAddressInput) * scale) + offset[1];
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = (t._readValue (t._byteView, t._curByteAddressInput) * scale) + offset[2];

            // We have to compute tight bounding box (bounding box of
            // points in the node), since that information is NOT stored in
            // the point cloud specification file (tight box is only stored in
            // the file for root).
            // (note: normal bounding box /for octree nodes/ doesn't have
            // to be computed here, since it can be computed without information
            // about points, just from the value of octree level of octree node)
            this._updateTightBoundingBox (tightBoundingBox, t._curOutputBufferView, positionOutputBufferIdx);
          }
            break;

          case COLOR_PACKED.attributeName:
          {
            // (note: no need to convert to UINT8, since the values are already
            // stored as UINT8, i.e. in [0,255])
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
          }
            break;

          case INTENSITY.attributeName:
          {
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
          }
            break;

          case CLASSIFICATION.attributeName:
          {
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
          }
            break;

          case NORMAL_SPHEREMAPPED.attributeName:
          {
            const bx = t._readValue (t._byteView, t._curByteAddressInput);
            const by = t._readValue (t._byteView, t._curByteAddressInput);

            const ex = bx / 255;
            const ey = by / 255;

            let nx = ex * 2 - 1;
            let ny = ey * 2 - 1;
            let nz = 1;
            const nw = -1;

            const l = (nx * (-nx)) + (ny * (-ny)) + (nz * (-nw));
            nz = l;
            nx = nx * Math.sqrt (l);
            ny = ny * Math.sqrt (l);

            nx = nx * 2;
            ny = ny * 2;
            nz = nz * 2 - 1;

            // Note: we are now using external method for converting
            // normals from float -> int8, so the code is more clear, but
            // of course speed may suffer. Profile someday.

            // // NORMAL CONVERSION FLOAT -> INT8
            //nx = nx * 128;
            //if (nx > 127)  nx = 127;
            //if (nx < -128) nx = -128;
            //
            //ny = ny * 128;
            //if (ny > 127)  ny = 127;
            //if (ny < -128) ny = -128;
            //
            //nz = nz * 128;
            //if (nz > 127)  nz = 127;
            //if (nz < -128) nz = -128;
            //
            //_curOutputBufferView[this._curOutputBufferViewIdx++] = nx;
            //_curOutputBufferView[this._curOutputBufferViewIdx++] = ny;
            //_curOutputBufferView[this._curOutputBufferViewIdx++] = nz;

            convert3FloatsToInt8 (nx, ny, nz, t._curOutputBufferView as Int8Array, t._curOutputBufferViewIdx);

            // don't forget to increment index!
            t._curOutputBufferViewIdx += 3;
          }
            break;

          // TODO was not tested, especially the conversion float -> int, beware; but OCT16 normals are probably not used during conversion, so no biggie?
          case NORMAL_OCT16.attributeName:
          {
            const bx = t._readValue (t._byteView, t._curByteAddressInput);
            const by = t._readValue (t._byteView, t._curByteAddressInput);

            const u = (bx / 255) * 2 - 1;
            const v = (by / 255) * 2 - 1;

            let x;
            let y;
            let z = 1 - Math.abs (u) - Math.abs (v);

            if (z >= 0)
            {
              x = u;
              y = v;
            }
            else
            {
              x = -(v / Math.sign (v) - 1) / Math.sign (u);
              y = -(u / Math.sign (u) - 1) / Math.sign (v);
            }

            const length = Math.sqrt (x * x + y * y + z * z);
            x = x / length;
            y = y / length;
            z = z / length;

            // TODO not tested!
            convert3FloatsToInt8 (x, y, z, t._curOutputBufferView as Int8Array, t._curOutputBufferViewIdx);

            t._curOutputBufferViewIdx += 3;
          }
            break;

          case NORMAL.attributeName:
          {
            const x = t._readValue (t._byteView, t._curByteAddressInput);
            const y = t._readValue (t._byteView, t._curByteAddressInput);
            const z = t._readValue (t._byteView, t._curByteAddressInput);

            // TODO not tested!
            convert3FloatsToInt8 (x, y, z, t._curOutputBufferView as Int8Array, t._curOutputBufferViewIdx);

            t._curOutputBufferViewIdx += 3;
          }
            break;

          case POINT_INDEX.attributeName:
          {
            // nothing, will be handled later
          }
            break;

          default:
          {
            console.error (`Unknown currently activated point attribute: `, t._curActivatedAttribute);
          }
        } // end switch

      } // end for (j), the cycle through all points

    } //end for (i), the cycle through all attributes

    // Note: We could have also make it so we process point by point, then
    // read all attributes for the current point, but the current way of
    // processing is faster (dunno if it matters in practice).

    ////////////////////////////////////////////
    // INDEX FOR PICKING
    ////////////////////////////////////////////

    // We mustn't forget an important attribute - that is, point index.
    // Since it doesn't depend on the actual data, just on number of
    // points etc., it's being done outside the previous for cycles.

    this._createAndFillBufferForPointIndex (startPointIndexingFrom, numPoints, maxPickingId);

    ////////////////////////////////////////////

    return {
      processedBuffersData: this._processedBuffersData as ProcessedBuffersData,
      tightBoundingBox,
    };
  }

  __processNodeDataForJoin (message: MessageInputForProcessingDataFromNodeAll)
  {
    /////////////////////////////
    // PREPARATION
    /////////////////////////////

    const {
      numPoints,
      //maxPickingId,
      //startPointIndexingFrom,
      offset,

      pointCloudAttributesInfo,
    } = message;

    const scale = message.scale as number;

    //const tightBoundingBox = this._createStructureForBoundingBoxDetection();

    /////////////////////////////
    // RAW PROCESSING
    /////////////////////////////

    // (we will be using .this a lot, so alias for shorter code)
    const t = this;

    const byteSizeInput = pointCloudAttributesInfo.byteSizeInput;

    // process each attribute
    for (const pointAttributeModelSpecificInfo of Object.values (pointCloudAttributesInfo.attributes))
    {
      const pointAttribute = pointAttributeModelSpecificInfo.attributeDefinition;

      ////////////////////////////////////////////////////////////////////////
      // ATTRIBUTE INIT
      ////////////////////////////////////////////////////////////////////////

      this._initBufferForAttribute (pointAttributeModelSpecificInfo, numPoints);
      this._activateBufferForAttribute (pointAttributeModelSpecificInfo);

      const offsetCurAttribute = pointAttributeModelSpecificInfo.offsetInPointRecordInsideNodeFiles;

      ////////////////////////////////////////////////////////////////////////

      // where data for the attribute start in the input buffer with raw data
      // (we increment this by byteSize input after each processed point in j for cycle)
      t._curByteAddressInput.ptr = offsetCurAttribute;

      // we have to remember the byte of _curByteAddressInput.ptr at the
      // start of the attribute for cycle, since _curByteAddressInput.ptr will be
      // modified by _readValue() but we need that byte for jumping to
      // correct byte in the next iteration of j-for cycle below
      const firstByteAddressOfCurrentPointAttribute = t._curByteAddressInput.ptr;

      // process current attribute's data for each point
      for
      (
        let j = 0; j < numPoints;
        j++, t._curByteAddressInput.ptr = firstByteAddressOfCurrentPointAttribute + j*byteSizeInput
      )
      {
        // (it's important to switch on .attributeName, see the
        // documentation for .attributeName)
        switch (t._curActivatedAttribute.attributeName)
        {
          case POSITION_CARTESIAN.attributeName:
          {
            // so we can easily reference just saved values (used in
            // tightbox computation a while later)
            const positionOutputBufferIdx = t._curOutputBufferViewIdx;

            t._curOutputBufferView[t._curOutputBufferViewIdx++] = (t._readValue (t._byteView, t._curByteAddressInput) * scale) + offset[0];
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = (t._readValue (t._byteView, t._curByteAddressInput) * scale) + offset[1];
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = (t._readValue (t._byteView, t._curByteAddressInput) * scale) + offset[2];

            // We have to compute tight bounding box (bounding box of
            // points in the node), since that information is NOT stored in
            // the point cloud specification file (tight box is only stored in
            // the file for root).
            // (note: normal bounding box /for octree nodes/ doesn't have
            // to be computed here, since it can be computed without information
            // about points, just from the value of octree level of octree node)
            //this._updateTightBoundingBox (tightBoundingBox, t._curOutputBufferView, positionOutputBufferIdx);
          }
            break;

          case COLOR_PACKED.attributeName:
          {
            // (note: no need to convert to UINT8, since the values are already
            // stored as UINT8, i.e. in [0,255])
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
          }
            break;

          case INTENSITY.attributeName:
          {
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
          }
            break;

          case CLASSIFICATION.attributeName:
          {
            t._curOutputBufferView[t._curOutputBufferViewIdx++] = t._readValue (t._byteView, t._curByteAddressInput);
          }
            break;

          case NORMAL_SPHEREMAPPED.attributeName:
          {
            const bx = t._readValue (t._byteView, t._curByteAddressInput);
            const by = t._readValue (t._byteView, t._curByteAddressInput);

            const ex = bx / 255;
            const ey = by / 255;

            let nx = ex * 2 - 1;
            let ny = ey * 2 - 1;
            let nz = 1;
            const nw = -1;

            const l = (nx * (-nx)) + (ny * (-ny)) + (nz * (-nw));
            nz = l;
            nx = nx * Math.sqrt (l);
            ny = ny * Math.sqrt (l);

            nx = nx * 2;
            ny = ny * 2;
            nz = nz * 2 - 1;

            // Note: we are now using external method for converting
            // normals from float -> int8, so the code is more clear, but
            // of course speed may suffer. Profile someday.

            // // NORMAL CONVERSION FLOAT -> INT8
            //nx = nx * 128;
            //if (nx > 127)  nx = 127;
            //if (nx < -128) nx = -128;
            //
            //ny = ny * 128;
            //if (ny > 127)  ny = 127;
            //if (ny < -128) ny = -128;
            //
            //nz = nz * 128;
            //if (nz > 127)  nz = 127;
            //if (nz < -128) nz = -128;
            //
            //_curOutputBufferView[this._curOutputBufferViewIdx++] = nx;
            //_curOutputBufferView[this._curOutputBufferViewIdx++] = ny;
            //_curOutputBufferView[this._curOutputBufferViewIdx++] = nz;

            convert3FloatsToInt8 (nx, ny, nz, t._curOutputBufferView as Int8Array, t._curOutputBufferViewIdx);

            // don't forget to increment index!
            t._curOutputBufferViewIdx += 3;
          }
            break;

          // TODO was not tested, especially the conversion float -> int, beware; but OCT16 normals are probably not used during conversion, so no biggie?
          case NORMAL_OCT16.attributeName:
          {
            const bx = t._readValue (t._byteView, t._curByteAddressInput);
            const by = t._readValue (t._byteView, t._curByteAddressInput);

            const u = (bx / 255) * 2 - 1;
            const v = (by / 255) * 2 - 1;

            let x;
            let y;
            let z = 1 - Math.abs (u) - Math.abs (v);

            if (z >= 0)
            {
              x = u;
              y = v;
            }
            else
            {
              x = -(v / Math.sign (v) - 1) / Math.sign (u);
              y = -(u / Math.sign (u) - 1) / Math.sign (v);
            }

            const length = Math.sqrt (x * x + y * y + z * z);
            x = x / length;
            y = y / length;
            z = z / length;

            // TODO not tested!
            convert3FloatsToInt8 (x, y, z, t._curOutputBufferView as Int8Array, t._curOutputBufferViewIdx);

            t._curOutputBufferViewIdx += 3;
          }
            break;

          case NORMAL.attributeName:
          {
            const x = t._readValue (t._byteView, t._curByteAddressInput);
            const y = t._readValue (t._byteView, t._curByteAddressInput);
            const z = t._readValue (t._byteView, t._curByteAddressInput);

            // TODO not tested!
            convert3FloatsToInt8 (x, y, z, t._curOutputBufferView as Int8Array, t._curOutputBufferViewIdx);

            t._curOutputBufferViewIdx += 3;
          }
            break;

          case POINT_INDEX.attributeName:
          {
            // nothing, will be handled later
          }
            break;

          default:
          {
            console.error (`Unknown currently activated point attribute: `, t._curActivatedAttribute);
          }
        } // end switch

      } // end for (j), the cycle through all points

    } //end for (i), the cycle through all attributes

    // Note: We could have also make it so we process point by point, then
    // read all attributes for the current point, but the current way of
    // processing is faster (dunno if it matters in practice).

    ////////////////////////////////////////////
    // INDEX FOR PICKING
    ////////////////////////////////////////////

    // We mustn't forget an important attribute - that is, point index.
    // Since it doesn't depend on the actual data, just on number of
    // points etc., it's being done outside the previous for cycles.

    //this._createAndFillBufferForPointIndex (startPointIndexingFrom, numPoints, maxPickingId);

    ////////////////////////////////////////////

    return {
      processedBuffersData: this._processedBuffersData as ProcessedBuffersData,
      //tightBoundingBox,
    };
  }
}

////////////////////////////////////////////////////////////////////////////////

export {BinaryNodeProcessing};
