import {CustomView} from "../other/CustomView.js";
import {PointAttributesUtils} from "../utils/PointAttributesUtils.js";
import {PointAttributesDefinitions} from "../point/PointAttributesDefinitions.js";
import {PointCloudFileFormats} from "../point/PointCloudFileFormats";
import {JsPointer} from "../other/JsPointer.js";

////////////////////////////////////////////////////////////////////////////////
// TYPEDEFS
////////////////////////////////////////////////////////////////////////////////

/**
 * 3D vector stored as array of numbers (size is obviously 3).
 * Used for representation of bounding box corners that must be passed into
 * workerInstances.
 *
 * @typedef {number[]}    Vector3AsArray
 */

////////////////////////////////////////////////////////////////////////////////
// PARSING ARRAY BUFER AND INFO AND CREATING OCTREE NODES FROM IT
////////////////////////////////////////////////////////////////////////////////

const NodeProcessing =
  {
    // IMPORTANT:
    // In order for web worker to function, this function must be in the web
    // worker script as well, along with definitions of all references objects
    // (such as CustomView,  DataTypes, PointAttribute etc. - all must be copied
    // to the worker script file).
    // Due to this, you have to make sure that instances PASSED into the worker
    // scripts contain no (member) functions, since functions cannot be passed
    // into the workers.
    // This was solved by making some functions static, rather than member.
    // For example, DataTypes.byteViewGetter has to be
    // static (keys: concrete DataType, values: getter functions),
    // having byteViewGetter function attached to concrete DataType does not
    // work (it is member function then), because we pass instances
    // of DataType to the workers.

    /**
     * Receives buffer data (obtained from downloading the point cloud 
     * specification file for the node) and processes it into the WebGL buffers.
     * The result is returned back as a message (this way, it can work either in
     * web worker mode on/off).
     *
     * @param   {MessageEvent|MessageInputForProcessingDataFromNode}  eventOrMessage  either web worker object with message containing information about loaded node stored in .data property + info about to which buffers processed data should be saved, or message itself in case of no workers
     * @returns {MessageProcessedDataFromNode}                                        WebGL buffers filled with point data (attributes) in format used by the application
     */
    processNodeData (eventOrMessage)
    {
      ///////////////////////////////////////////////////////////
      // ARE WE IN WEB WORKER MODE?
      ///////////////////////////////////////////////////////////

      // if web workers are active, then eventOrMessage will likely
      // contain .data property
      // however, it is possible that workers are
      // not active and normal message container contains .data property
      // (we may be careless and add such property in the future),
      // so check for existence of data.WORKERS_ACTIVE (the flag WORKERS_ACTIVE
      // will almost surely exist under the data only in case of workers)
      /**
       * @type {boolean}
       */
      const WORKERS_ACTIVE = Boolean (eventOrMessage.data) &&
                             Boolean (eventOrMessage.data.WORKERS_ACTIVE);

      ///////////////////////////////////////////////////////////
      // INFORMATION ABOUT THE DATA
      ///////////////////////////////////////////////////////////

      /**
       * @type {MessageInputForProcessingDataFromNode}
       */
      const inputData = WORKERS_ACTIVE ? eventOrMessage.data : eventOrMessage;

      /**
       * View onto the buffer into which we save processed (parsed from file,
       * possibly somehow converted) values.
       *
       * @type {TypedArray}
       */
      let curOutputBufferView = null;

      /**
       * The first free index in the curOutputBufferView, e.g. if values of
       * index is 4, the buffer already contains values at positions 0, 1, 2, 3
       * (we have written them there).
       */
      let curOutputBufferViewIdx = null;

      /**
       * Buffer from which we read and parse values (i.e. contents of files
       * with *.bin, *.laz extension etc.)
       *
       * @type {ArrayBuffer}
       */
      const bufferWithNodeData = inputData.bufferWithNodeData;

      /**
       * View onto file (buffer) from which we read and parse values.
       * We use this to actually read from the file.
       *
       * @type {CustomView}
       */
      const byteView = new CustomView (bufferWithNodeData);

      /**
       * TRUE if data are in LAZ/LAS format.
       *
       * @type {boolean}
       */
      const dataInLasz = inputData.dataInLasz;

      /**
       * @type {PointAttributesInfo}
       */
      const pointAttributes = inputData.pointCloudAttributesInfo;

      /**
       * Total number of points in the batch processed by this method.
       *
       * @type {number}
       */
      const numPoints = inputData.numPoints;

      /**
       * @type {number}
       */
      const scale = inputData.scale;

      /**
       * @type {Vector3AsArray}
       */
      const offset = inputData.offset;

      /**
       * @type {Vector3AsArray}
       */
      const tightBoxMin =
        [
          Number.POSITIVE_INFINITY,
          Number.POSITIVE_INFINITY,
          Number.POSITIVE_INFINITY,
        ];

      /**
       * @type {Vector3AsArray}
       */
      const tightBoxMax =
        [
          Number.NEGATIVE_INFINITY,
          Number.NEGATIVE_INFINITY,
          Number.NEGATIVE_INFINITY
        ];

      /**
       * The first number index that will be assigned to a point in the batch
       * that is processed by this method.
       *
       * @type {number}
       */
      const startPointIndexingFrom = inputData.startPointIndexingFrom;

      /**
       * Maximum allowed number index that could be assigned to any point.
       * Usually something around 2^32.
       *
       * @type {number}
       */
      const maxPickingId = inputData.maxPickingId;

      ///////////////////////////////////////////////////////////
      // [DEV]
      ///////////////////////////////////////////////////////////

      function dbg_printCurrentlyParsedAttributeValue ()
      {
        if (dbg_printCurrentlyParsedAttributeValue.cntReads > 200)
        {
          return;
        }
        dbg_printCurrentlyParsedAttributeValue.cntReads++;

        console.log (`${curActivatedAttribute._enumName}: ${curOutputBufferView[curOutputBufferViewIdx - 1]}`);
      }

      dbg_printCurrentlyParsedAttributeValue.cntReads = 0;

      ///////////////////////////////////////////////////////////
      // BUFFER INIT/ACTIVATION/DEACTIVATION
      ///////////////////////////////////////////////////////////

      // Note: These functions work in a similar fashion like WebGL/OpenGL,
      //       i.e. in state-machine style, assigning/de-assigning values to
      //       global variables (global variables of this processing function)
      //       For example in WebGL, you bind and unbind buffers,
      //       so imagine it like this:
      //       initBuffer = glCreateBuffer(),
      //       activateBufferForAttribute() = glBindBuffer,
      //       deactivate = glBindBuffer (null)
      //       ... they are not exact counterparts, but the principle is similar

      // TODO maybe we should make a class from NodeProcessing and put all those methods on prototype
      /**
       * Initializes buffer and correct buffer view on it for the given point
       * attribute. It will contain enough space for a given number of points.
       * See ProcessedBufferDataInfo.
       *
       * @param {PointAttributesDefinition}  pointAttribute
       * @param {number}                    forHowManyPoints
       */
      function initBufferForAttribute (pointAttribute, forHowManyPoints)
      {
        const bufferViewForAttribute = PointAttributesUtils.createApplicationBufferForPointsOfAttribute (pointAttribute, forHowManyPoints);
        const bufferForAttribute = bufferViewForAttribute.buffer;

        // (note: processedBufferData and inputData are global variables of
        //        processing function)
        processedBufferData[pointAttribute.bufferName._enumName] =
          {
            buffer: bufferForAttribute,

            outputBufferView: bufferViewForAttribute,

            outputBufferViewFirstFreeIdx: 0,

            // (if we ever re-implement big buffer mode, this line will be useful)
            //outputBufferViewFirstFreeIdx: dataInLasz ? 0 : inputData.processingOutputBufferFloatIdxStart,

            attribute: pointAttribute,
          };
      }

      /**
       * Kind of shortcut function which assigns buffer view of given point
       * attribute to the global variable which holds buffer view of
       * "current" point attribute.
       *
       * @param {PointAttributesDefinition}  pointAttributeToActivate    whose point attribute's buffer view shall be assigned to the "current" buffer view
       */
      function activateBufferForAttribute (pointAttributeToActivate)
      {
        // deactivate previously activated attribute, if any
        if (curActivatedAttribute)
        {
          deactivateBufferForAttribute (curActivatedAttribute);
        }

        curActivatedAttribute = pointAttributeToActivate;

        curOutputBufferView = processedBufferData[pointAttributeToActivate.bufferName._enumName].outputBufferView;
        curOutputBufferViewIdx = processedBufferData[pointAttributeToActivate.bufferName._enumName].outputBufferViewFirstFreeIdx;

        readValue = CustomView.byteViewGetter[pointAttributeToActivate.typeInput._enumName];
      }

      /**
       * "Deactivation" = Updates current index to the buffer (i.e. the first free
       * place in the buffer where we can write). The index is grabbed from
       * global processing function variable "curOutputBufferViewIdx".
       *
       * @param {PointAttributesDefinition} [pointAttributeToDeactivate]   if not provided, buffer stored in global variable (of the processing function) will be "deactivated"
       */
      function deactivateBufferForAttribute (pointAttributeToDeactivate)
      {
        if (dataInLasz)
        {
          processedBufferData[pointAttributeToDeactivate ? pointAttributeToDeactivate.bufferName._enumName
                                                         : curActivatedAttribute.bufferName._enumName].outputBufferViewFirstFreeIdx = curOutputBufferViewIdx;
        }
        // else nothing, the value of outputBufferViewFirstFreeIdx is changed only when working with LAZ/LAS

        curActivatedAttribute = null;
      }

      ////////////////////////////////////////////
      // INDEX FOR PICKING
      ////////////////////////////////////////////

      /**
       * Creates and fills buffer attribute for point indices (for picking).
       */
      function initAndFillBufferForPointIndex ()
      {
        const indices = new ArrayBuffer (PointAttributesUtils.computeMemoryRequirementsBytes (PointAttributesDefinitions.POINT_INDEX, numPoints));
        const indexBufferView = new Float32Array (indices);

        NodeProcessing.fillIndexBuffer (startPointIndexingFrom, numPoints, indexBufferView, maxPickingId);

        // now we can add the point index attribute to processed array of buffers (necessary, otherwise point index wouldn't be
        // transferred to the node geometry which will be created in the next phase)
        processedBufferData[PointAttributesDefinitions.POINT_INDEX.bufferName._enumName] =
          {
            buffer: indices,
            attribute: PointAttributesDefinitions.POINT_INDEX,
          };
      }

      ///////////////////////////////////////////////////////////
      // PROCESSING THE DATA - PREPARATION
      ///////////////////////////////////////////////////////////

      /**
       * Information container about buffer with processed data (data are
       * WebGL ready). Contains the buffer and concrete attribute to which the
       * buffer is related to.
       *
       * @typedef   {Object}                    ProcessedBufferDataInfo
       * @property  {ArrayBuffer}               buffer                        buffer with processed data (converted from binary to application format and stored in the WebGL buffer how it should be)
       * @property  {TypedArray}                outputBufferView              view on buffer, used only for writing (during data processing) into the buffer; not transferred back to the application
       * @property  {number}                    outputBufferViewFirstFreeIdx  first free index in the output buffer, modified when working with LAZ/LAS; when working with BIN, it is initialized at start and then never changed
       * @property  {PointAttributesDefinition}  pointAttribute                to which attribute does the data in the buffer refer to (e.g. POSITION_CARTESIAN for positions etc.)
       */

      /**
       *
       * @type {ProcessedBufferDataInfo}
       */
      const processedBufferData = {};

      /**
       * @type {ArrayBuffer}
       */
      //var indices;

      /**
       * Byte counter that is automatically incremented by the correct amount when
       * we use .readValue(). This is handy because we read different file types
       * with .readValue() - watching which type we currently read and incrementing
       * the counter manually by the correct amount of bytes would be a pain.
       *
       * @type {JsPointer}
       */
      const curByteAddressInput = new JsPointer (0);

      /**
       * Which point attribute is currently being processed (is being read from
       * the file /i.e. buffer/).
       *
       * Do not set this variable directly, always use activateBufferForAttribute().
       *
       * @type {?PointAttributesDefinition}
       */
      let curActivatedAttribute = null;

      /**
       * (pointer to the current) Function which will handle correct retrieval and
       * conversion of bytes from the file (buffer). This way, we can ALWAYS use
       * the same function readValue (byteView, curByteAddressInput) to retrieve
       * current number in correct format!
       *
       * @type {function}
       */
      let readValue = null;

      //////////////////////////////////////////////////////////////////////////////
      // PROCESSING THE DATA
      //////////////////////////////////////////////////////////////////////////////

      switch (inputData.dataType._enumName)
      {
        ////////////////////////////////////////////////////////////////////////////
        // BINARY FORMAT
        ////////////////////////////////////////////////////////////////////////////

        // (note: we cannot switch just on e.g. PointCloudInfo.FileFormats.BIN,
        // since we are inside a WebWorker -> object passed into worker is
        // actually not THE PointCloudInfo.FileFormats.BIN, but
        // its copy -> neither === or == comparison would work, so we have to
        // compare by name
        case PointCloudFileFormats.BIN._enumName:
        {
          /////////////////////////////
          // RAW PROCESSING
          /////////////////////////////

          // normal rendering with separate buffers

          for (let i = 0; i < pointAttributes.attributes.length; i++)
          {
            ////////////////////////////////////////////////////////////////////////
            // ATTRIBUTE INIT
            ////////////////////////////////////////////////////////////////////////

            initBufferForAttribute (pointAttributes.attributes[i], numPoints);
            activateBufferForAttribute (pointAttributes.attributes[i]);

            const offsetCurAttribute = curActivatedAttribute.offsetInPointCloudFile;

            ////////////////////////////////////////////////////////////////////////

            // where data for the attribute start in the input buffer with raw data
            // (watch out, different than in BIG BUFFER branch - we increment this
            //  by byteSize input after each processed point in j for cycle)
            curByteAddressInput.ptr = offsetCurAttribute;

            ////////////////////////////////////////////////////////////////////////

            for (let j = 0; j < numPoints; j++)
              //for (var j = 0; j < 1; j++) // TODO debug
            {
              // we have to remember the byte of curByteAddressInput.ptr at the
              // start of the for cycle, since curByteAddressInput.ptr will be
              // modified by readValue() but we need that byte for jumping to
              // correct byte in the next cycle (see end of the cycle)
              const firstByteAddressOfCurrentPointAttribute = curByteAddressInput.ptr;

              // TODO it would be better to have the for cycle enveloping each case (not the entire switch)

              ////////////////////////////////////////////////////////////////////
              // SWITCH START
              ////////////////////////////////////////////////////////////////////

              switch (curActivatedAttribute._enumName)
              {
                case PointAttributesDefinitions.POSITION_CARTESIAN._enumName:
                {
                  // so we can easily reference just saved values (used in
                  // tightbox computation a while later)
                  const positionOutputBufferIdx = curOutputBufferViewIdx;

                  // in root min is [0,0,0], but in child nodes,
                  // the bounding box.min is actually something (probably computed
                  // by NodeLoader.computeChildAABB() )
                  curOutputBufferView[curOutputBufferViewIdx++] = (readValue (byteView, curByteAddressInput) * scale) + offset[0];
                  curOutputBufferView[curOutputBufferViewIdx++] = (readValue (byteView, curByteAddressInput) * scale) + offset[1];
                  curOutputBufferView[curOutputBufferViewIdx++] = (readValue (byteView, curByteAddressInput) * scale) + offset[2];

                  // we have to compute tight bounding box (bounding box of
                  // points in the node),
                  // since that information is NOT stored in the point cloud
                  // specification file (tight box is only stored in the file
                  // for root)
                  // (note: normal bounding box /for octree nodes/ does not have
                  // to be computed here, since it can be computed without
                  // information about points, just from the value of octree
                  // level)
                  NodeProcessing.updateTightBoundingBox (tightBoxMin, tightBoxMax, curOutputBufferView, positionOutputBufferIdx);
                }
                  break;

                case PointAttributesDefinitions.COLOR_PACKED._enumName:
                {
                  // (note: no need to convert to UINT8, since the values are already stored as UINT8, i.e. in [0,255])
                  curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);
                  curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);
                  curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);
                }
                  break;

                case PointAttributesDefinitions.INTENSITY._enumName:
                {
                  curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);
                }
                  break;

                case PointAttributesDefinitions.CLASSIFICATION._enumName:
                {
                  curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);
                }
                  break;

                case PointAttributesDefinitions.NORMAL_SPHEREMAPPED._enumName:
                {
                  const bx = readValue (byteView, curByteAddressInput);
                  const by = readValue (byteView, curByteAddressInput);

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
                  //curOutputBufferView[curOutputBufferViewIdx++] = nx;
                  //curOutputBufferView[curOutputBufferViewIdx++] = ny;
                  //curOutputBufferView[curOutputBufferViewIdx++] = nz;

                  PointAttributesUtils.convert3FloatsToInt8 (nx, ny, nz, curOutputBufferView, curOutputBufferViewIdx);
                  // don't forget to increment index!
                  curOutputBufferViewIdx += 3;
                }
                  break;

                // TODO was not tested, especially the conversion float -> int, beware; but OCT16 normals are probably not used during conversion, so no biggie?
                case PointAttributesDefinitions.NORMAL_OCT16._enumName:
                {
                  const bx = readValue (byteView, curByteAddressInput);
                  const by = readValue (byteView, curByteAddressInput);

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
                  PointAttributesUtils.convert3FloatsToInt8 (x, y, z, curOutputBufferView, curOutputBufferViewIdx);
                  curOutputBufferViewIdx += 3;
                }
                  break;

                case PointAttributesDefinitions.NORMAL._enumName:
                {
                  const x = readValue (byteView, curByteAddressInput);
                  const y = readValue (byteView, curByteAddressInput);
                  const z = readValue (byteView, curByteAddressInput);

                  // TODO not tested!
                  PointAttributesUtils.convert3FloatsToInt8 (x, y, z, curOutputBufferView, curOutputBufferViewIdx);
                  curOutputBufferViewIdx += 3;
                }
                  break;
              }// end switch

              //////////////////////////////////////////////////////////////////////
              // SWITCH END
              //////////////////////////////////////////////////////////////////////

              // jump to next part of the file where is attribute for the
              // next point written
              curByteAddressInput.ptr = firstByteAddressOfCurrentPointAttribute + pointAttributes.byteSizeInput;
            }// end for (j), the cycle through all points
          }//end for (i), the cycle through all attributes

          ////////////////////////////////////////////
          // INDEX FOR PICKING
          ////////////////////////////////////////////

          // We mustn't forget an important attribute - that is, point index.
          // Since it doesn't depend on the actual data, just on number of
          // points etc., it's being done outside the previous for cycles.

          initAndFillBufferForPointIndex ();
        }
          break;

        ////////////////////////////////////////////////////////////////////////////
        // LAS/LAZ FORMAT
        ////////////////////////////////////////////////////////////////////////////

        // Note: For information about LAS/LAZ format (which byte means what),
        //       refer to Making_LAS_an_Open_Standard_with_Compression.pdf
        //       (in docs/ folder or search internet for this file)

        // Usable docs:
        //       http://desktop.arcgis.com/en/arcmap/10.3/manage-data/las-dataset/lidar-point-classification.htm
        //       http://www.asprs.org/wp-content/uploads/2010/12/LAS_Specification.pdf
        //       http://www.asprs.org/wp-content/uploads/2010/12/LAS_1_4_r13.pdf
        case PointCloudFileFormats.LAS._enumName:
        case PointCloudFileFormats.LAZ._enumName:
        {
          const pointsStructSize = inputData.pointsStructSize;
          const pointFormatID = inputData.pointFormatID;

          const boundingBoxOffset = inputData.boundingBoxOffset;

          initBufferForAttribute (PointAttributesDefinitions.POSITION_CARTESIAN, numPoints);
          initBufferForAttribute (PointAttributesDefinitions.INTENSITY, numPoints);

          //initBufferForAttribute (PointAttributesDefinitions.RETURNS_AND_SCAN_AND_FLIGHT, numPoints);
          initBufferForAttribute (PointAttributesDefinitions.RETURN_NUMBER, numPoints);
          initBufferForAttribute (PointAttributesDefinitions.NUMBER_OF_RETURNS, numPoints);
          // FIXME SCAN_DIRECTION_FLAG not written by Converter program to output files
          initBufferForAttribute (PointAttributesDefinitions.SCAN_DIRECTION_FLAG, numPoints);
          // FIXME EDGE_OF_FLIGHT_LINE not written by Converter program to output files
          initBufferForAttribute (PointAttributesDefinitions.EDGE_OF_FLIGHT_LINE, numPoints);

          initBufferForAttribute (PointAttributesDefinitions.CLASSIFICATION, numPoints);
          // FIXME SCAN_ANGLE_RANK not written by Converter program to output files
          initBufferForAttribute (PointAttributesDefinitions.SCAN_ANGLE_RANK, numPoints);
          // FIXME USER_DATA not written by Converter program to output files
          initBufferForAttribute (PointAttributesDefinitions.USER_DATA, numPoints);
          initBufferForAttribute (PointAttributesDefinitions.POINT_SOURCE_ID, numPoints);
          initBufferForAttribute (PointAttributesDefinitions.COLOR_LASZ, numPoints);

          for (let i = 0, firstByteAddressOfCurrentLazPoint = 0; i < numPoints; i++)
          {
            // Note: Beware that now we process point by point,
            //       and the attributes are always in the same order.

            curByteAddressInput.ptr = firstByteAddressOfCurrentLazPoint; // i * pointSize

            ////////////////////////////////////////////////
            // (POSITION)
            ////////////////////////////////////////////////

            // Note: Position is actually not a LAS attribute!
            //       There are 3 attributes - X, Y and Z
            // However, from implementation reasons, we will save X, Y, Z into
            // the single buffer. The same will apply for Color attribute later.

            activateBufferForAttribute (PointAttributesDefinitions.POSITION_CARTESIAN);

            // index in the output(!!!) buffer where already processed(!!!)
            // position data starts, we need it for the tight box update
            const positionOutputBufferIdx = curOutputBufferViewIdx;

            // we will also apply scale and offsets (coordinates in LAZ are
            // stored as integers to increase precision, so we have to convert
            // it back to floats by this magic)

            ///////////////////////
            // X
            ///////////////////////

            curOutputBufferView[curOutputBufferViewIdx++] = (readValue (byteView, curByteAddressInput) * scale[0]) + offset[0] + boundingBoxOffset[0];

            ///////////////////////
            // Y
            ///////////////////////

            curOutputBufferView[curOutputBufferViewIdx++] = (readValue (byteView, curByteAddressInput) * scale[1]) + offset[1] + boundingBoxOffset[1];

            ///////////////////////
            // Z
            ///////////////////////

            curOutputBufferView[curOutputBufferViewIdx++] = (readValue (byteView, curByteAddressInput) * scale[2]) + offset[2] + boundingBoxOffset[2];

            ///////////////////////

            NodeProcessing.updateTightBoundingBox (tightBoxMin, tightBoxMax, curOutputBufferView, positionOutputBufferIdx);

            ////////////////////////////////////////////////
            // INTENSITY
            ////////////////////////////////////////////////

            activateBufferForAttribute (PointAttributesDefinitions.INTENSITY);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            // Note: We can easily print the correct value of the just-parsed
            // intensity just by console.log (curOutputBufferView[curOutputBufferViewIdx-1])
            // It's because the curOutputBufferView is initialized to something
            // like Uint16Array (intensity is Uint16), so by reading the last
            // value, we get the parsed value. Alternatively, we can print the
            // returned value from readValue() right away.

            ////////////////////////////////////////////////
            // RETURN NUMBER, NUMBER OF RETURNS,
            // SCAN DIRECTION FLAG, EDGE OF FLIGHT LINE
            ////////////////////////////////////////////////

            // These attribute are all packed in a single byte.
            // The .readValue() functions used for extracting values do not
            // increment curByteAddressInput, so we have to increment it
            // manually by 1 byte when we extract all values from the byte.

            // activateBufferForAttribute (PointAttributesDefinitions.RETURNS_AND_SCAN_AND_FLIGHT);
            // curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            activateBufferForAttribute (PointAttributesDefinitions.RETURN_NUMBER);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            // if (ptsRead++ < 100)
            // {
            //   console.log ("returnNumber: ", returnNumber, ", new: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            // }

            activateBufferForAttribute (PointAttributesDefinitions.NUMBER_OF_RETURNS);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            // if (ptsRead++ < 100)
            // {
            //   console.log ("numberOfReturns: ", numberOfReturns, ", new: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            // }

            activateBufferForAttribute (PointAttributesDefinitions.SCAN_DIRECTION_FLAG);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            // if (ptsRead++ < 100)
            // {
            //   console.log ("scanDirectionFlag: ", scanDirectionFlag, ", new: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            // }


            activateBufferForAttribute (PointAttributesDefinitions.EDGE_OF_FLIGHT_LINE);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            // if (ptsRead++ < 100)
            // {
            //   console.log ("edgeOfFlightLine: ", edgeOfFlightLine, ", new: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            // }

            // we have finished extracting values from the byte, increment the pointer
            curByteAddressInput.ptr += 1;

            ////////////////////////////////////////////////
            // CLASSIFICATION
            ////////////////////////////////////////////////

            activateBufferForAttribute (PointAttributesDefinitions.CLASSIFICATION);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            // if (ptsRead++ < 10000)
            // {
            //   console.log("classification: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            //
            //   // works on autzen, mostly values 1 or 2
            // }

            //dbg_printCurrentlyParsedAttributeValue();

            ////////////////////////////////////////////////
            // SCAN ANGLE RANK
            ////////////////////////////////////////////////

            activateBufferForAttribute (PointAttributesDefinitions.SCAN_ANGLE_RANK);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            // smallest = Math.min (smallest, curOutputBufferView[curOutputBufferViewIdx-1]);
            // largest = Math.max (largest, curOutputBufferView[curOutputBufferViewIdx-1]);

            // if (ptsRead++ < 10000)
            // {
            //   console.log("scan angle rank: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            // }


//console.log("color: ", curOutputBufferView[curOutputBufferViewIdx-1], curOutputBufferView[curOutputBufferViewIdx-2], curOutputBufferView[curOutputBufferViewIdx-3]);

            ////////////////////////////////////////////////
            // USER DATA
            ////////////////////////////////////////////////

            activateBufferForAttribute (PointAttributesDefinitions.USER_DATA);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            // console.log("User data: ", curOutputBufferView[curOutputBufferViewIdx-2]);

            // if (curOutputBufferView[curOutputBufferViewIdx-1] !== 0)
            // {
            //   console.log("User data: ", curOutputBufferView[curOutputBufferViewIdx-1]);
            // }


            // smallest = Math.min (smallest, curOutputBufferView[curOutputBufferViewIdx-1]);
            // largest = Math.max (largest, curOutputBufferView[curOutputBufferViewIdx-1]);
            //

            //dbg_printCurrentlyParsedAttributeValue();

            ////////////////////////////////////////////////
            // POINT SOURCE ID
            ////////////////////////////////////////////////

            activateBufferForAttribute (PointAttributesDefinitions.POINT_SOURCE_ID);
            curOutputBufferView[curOutputBufferViewIdx++] = readValue (byteView, curByteAddressInput);

            //dbg_printCurrentlyParsedAttributeValue();

            ////////////////////////////////////////////////
            // (COLOR)
            ////////////////////////////////////////////////

            // Note: Color is actually not a LAS attribute!
            //       There are 3 attributes - RED, GREEN and BLUE

            // is color available?
            if (pointFormatID === 2)
            {
              activateBufferForAttribute (PointAttributesDefinitions.COLOR_LASZ);

              // (we skipped some attributes)
              //curByteAddressInput.ptr = firstByteAddressOfCurrentLazPoint + 20;

              // R, G, B; also convert from [0,65535] range to [0,255] range
              // TODO shouldnt we divide by 65535?

              ////////////////////////////////////////////////
              // RED
              ////////////////////////////////////////////////

              curOutputBufferView[curOutputBufferViewIdx++] = Math.round ((readValue (byteView, curByteAddressInput) / 65536) * 255);

              ////////////////////////////////////////////////
              // GREEN
              ////////////////////////////////////////////////
              curOutputBufferView[curOutputBufferViewIdx++] = Math.round ((readValue (byteView, curByteAddressInput) / 65536) * 255);

              ////////////////////////////////////////////////
              // BLUE
              ////////////////////////////////////////////////
              curOutputBufferView[curOutputBufferViewIdx++] = Math.round ((readValue (byteView, curByteAddressInput) / 65536) * 255);

              //printJustReadAttributeData ()
            }

            // note: deactivate to be sure
            deactivateBufferForAttribute ();

            firstByteAddressOfCurrentLazPoint += pointsStructSize;
          }

          ////////////////////////////////////////////
          // INDEX FOR PICKING
          ////////////////////////////////////////////

          initAndFillBufferForPointIndex ();
        }
          break;

        ////////////////////////////////////////////////////////////////////////
        // (SAFETY CHECKS)
        ////////////////////////////////////////////////////////////////////////

        default:
        {
          throw new Error ("Unknown file format - cannot process the file.");
        }
      }

      ///////////////////////////////////////////////////////////
      // SENDING PROCESSED DATA BACK
      ///////////////////////////////////////////////////////////

      /**
       * Container with results of the node's binary data processing - contains
       * processed data.
       *
       * @typedef   {Object}                                      MessageProcessedDataFromNode
       * @property  {ProcessedBufferDataInfo|ArrayBuffer}         processedBufferData                 either several ArrayBuffers keyed by their WebGL names ("position", "normal", etc.) or when BIG BUFFER mode is active, single ArrayBuffer
       * @property  {{min: Vector3AsArray, max: Vector3AsArray}}  tightBoundingBox                    definition of bounding box
       */

      /**
       * @type {MessageProcessedDataFromNode}
       */
      const messageProcessedData =
        {
          processedBufferData: processedBufferData,
          tightBoundingBox:
            {
              min: tightBoxMin,
              max: tightBoxMax,
            },
        };

      if (WORKERS_ACTIVE)
      {
        // build array with objects (well, ArrayBuffers in our case) which we
        // want to pass back to the main thread (ownership will be transferred
        // from worker thread to the main script)
        const transferables = [];

        for (let processedBufferRecord of Object.values (messageProcessedData.processedBufferData))
        {
          if (processedBufferRecord.buffer)
          {
            transferables.push (processedBufferRecord.buffer);
          }
        }

        // post results back to the main script which initiated this worker
        postMessage (messageProcessedData, transferables);
      }
      else
      {
        return messageProcessedData;
      }
    },

    /**
     * Tries to update the current tight bounding box with just
     * processed X, Y, Z position coordinates.
     *
     * @param {Vector3AsArray}  tightBoxMin           object with info about min corner of tight bounding box
     * @param {Vector3AsArray}  tightBoxMax           object with info about max corner of tight bounding box
     * @param {TypedArray}      bufferView            view for reading X, Y, Z coordinates with which we will try to update bounding box
     * @param {number}          positionIdxInBuffer   where X, Y, Z coordinates are stored in the provided buffer view
     */
    updateTightBoundingBox (tightBoxMin, tightBoxMax, bufferView, positionIdxInBuffer)
    {
      // we have to compute tight bounding box (bounding box of points in the node),
      // since that information is NOT stored in the pointcloud specification file
      // (tight box is only stored in the file for root)
      // (note: normal bounding box /for octree nodes/ does not have to be computed
      // here, since it can be computed without information about points, just
      // from the value of octree level)
      tightBoxMin[0] = Math.min (tightBoxMin[0], bufferView[positionIdxInBuffer + 0]);
      tightBoxMax[0] = Math.max (tightBoxMax[0], bufferView[positionIdxInBuffer + 0]);

      tightBoxMin[1] = Math.min (tightBoxMin[1], bufferView[positionIdxInBuffer + 1]);
      tightBoxMax[1] = Math.max (tightBoxMax[1], bufferView[positionIdxInBuffer + 1]);

      tightBoxMin[2] = Math.min (tightBoxMin[2], bufferView[positionIdxInBuffer + 2]);
      tightBoxMax[2] = Math.max (tightBoxMax[2], bufferView[positionIdxInBuffer + 2]);
    },

    //////////////////////////////////////////////////////////////////////////////
    // MAPPING POINT INDEX -> OCTREE NODE
    //////////////////////////////////////////////////////////////////////////////

    /**
     * Fills given index buffer with numbers ranging ->
     *
     * from: startPointIndexingFrom           (including)
     * to:   startPointIndexingFrom+numPoints (excluding)
     *
     * This actually assigns number indices to points. We write the indices
     * to a buffer, so it will be accessible in shaders as an attribute, so
     * we can draw each point in different color (computed from their index) for
     * the purposes of picking. The numbers written are actually not integers
     * (the indices themselves), but floats - the whole integer range of possible
     * picking ids is mapped to [0,1].
     *
     * Example:
     * maxPickingId = 16, startPointIndexingFrom = 4, numPoints = 3
     * -> indexBuffer will be [4/16, 5/16, 6/16] = [0.25, 0.3125, 0.375]
     *
     * The function is actually used only in workers used for loading files.
     *
     * @param {number}        startPointIndexingFrom    first number written in the indexBuffer (i.e. first index used in this whole buffer), (before converting to float)
     * @param {number}        numPoints                 how many points are in the index buffer, the last index in the buffer will be number startPointIndexingFrom+numPoints-1 (before converting to float)
     * @param {Float32Array}  indexBuffer               unsigned 32-bit array used as a buffer (could be a view)
     * @param {number}        maxPickingId              maximum picking ID which can be assigned, used for converting integers picking ids into float range [0,1] that is used by shaders
     */
    fillIndexBuffer (startPointIndexingFrom, numPoints, indexBuffer, maxPickingId)
    {
      for (let i = 0; i < numPoints; i++)
      {
        // we have to divide by maximum picking id so we can
        // map the point index to the float range [0,1] (range needed for shaders)
        indexBuffer[i] = (startPointIndexingFrom + i) / maxPickingId;
      }
    }
  };

////////////////////////////////////////////////////////////////////////////////
// [DEV]
////////////////////////////////////////////////////////////////////////////////

//var ptsRead = 0;

//var largest = Number.NEGATIVE_INFINITY;
//var smallest = Number.POSITIVE_INFINITY;

// function printJustReadAttributeData (attribute)
// {
//   //console.log("color: ", curOutputBufferView[curOutputBufferViewIdx-1], curOutputBufferView[curOutputBufferViewIdx-2], curOutputBufferView[curOutputBufferViewIdx-3]);
// }

//var canPrint = false;

////////////////////////////////////////////////////////////////////////////////

export {NodeProcessing};
