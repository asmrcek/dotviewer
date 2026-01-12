import {Enums} from "../enums/Enums.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Type which indicates that variable's type is one of buffer views,
 * i.e. it is a TypedArray. Because it is painful to copy the long list
 * of Float64Array|Float32Array|... each time.
 *
 * @typedef {Float64Array|Float32Array|Int8Array|Uint8Array|Int16Array|Uint16Array|Int32Array|Uint32Array}  TypedArray
 */

////////////////////////////////////////////////////////////////////////////////
// POINT ATTRIBUTES - DATA TYPES
////////////////////////////////////////////////////////////////////////////////

// TODO extract to own file?

/**
 * Enum for the possible data types for the point data.
 *
 * @typedef   {Object}                      DataType
 * @property  {number}                      size              size in bytes
 * @property  {{min: number, max: number}}  range             which range of values does the data type holds in OUR APPLICATION(!); be aware this is not always the same as the "real" data type range, for example float isn't of course just between -1 and 1; used for visualization purposes (filtering settings)
 * @property  {function}                    byteViewGetter    function used to retrieve number of this data type from custom data view (CustomView.js)
 * @property  {string}                      _enumName         string name of the key under which the value is stored, created dynamically
 */

/**
 * Possible data types of point attributes. It actually mimics types available
 * for TypedArrays in JavaScript, see the table at:
 *
 * @link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypedArray.
 *
 * @enum {DataType}
 */
const DataTypes =
  {
    // IMPORTANT: Do not add references to any functions to these types, otherwise
    //            we cannot transfer the definitions into Web Workers.

    DATA_TYPE_DOUBLE:
      {
        size: 8,
        range:
          {
            min: -1,
            max: 1,
          },
      },

    DATA_TYPE_FLOAT:
      {
        size: 4,
        range:
          {
            min: -1,
            max: 1,
          },
      },

    DATA_TYPE_INT8:
      {
        size: 1,
        range:
          {
            min: -128,
            max: 127,
          },
      },

    DATA_TYPE_UINT8:
      {
        size: 1,
        range:
          {
            min: 0,
            max: 255,
          },
      },

    DATA_TYPE_UINT8_BIT_0_TO_2:
      {
        size: 1,
        range:
          {
            min: 0,
            max: 7,
          },
      },

    DATA_TYPE_UINT8_BIT_3_TO_5:
      {
        size: 1,
        range:
          {
            min: 0,
            max: 7,
          },
      },

    DATA_TYPE_UINT8_BIT_6:
      {
        size: 1,
        range:
          {
            min: 0,
            max: 1,
          },
      },

    DATA_TYPE_UINT8_BIT_7:
      {
        size: 1,
        range:
          {
            min: 0,
            max: 1,
          },
      },

    DATA_TYPE_INT16:
      {
        size: 2,
        range:
          {
            min: -32768,
            max: 32767,
          },
      },

    DATA_TYPE_UINT16:
      {
        size: 2,
        range:
          {
            min: 0,
            max: 65535,
          },
      },

    DATA_TYPE_INT32:
      {
        size: 4,
        range:
          {
            min: -2147483648,
            max: 2147483647,
          },
      },

    DATA_TYPE_UINT32:
      {
        size: 4,
        range:
          {
            min: 0,
            max: 4294967295,
          },
      },
  };

// assign ._enumName
Object.keys (DataTypes)
      .forEach (dataTypeName => DataTypes[dataTypeName]._enumName = dataTypeName);

////////////////////////////////////////////////////////////////////////////////
// POINT ATTRIBUTES - BUFFER NAMES
////////////////////////////////////////////////////////////////////////////////

/**
 * Defines WebGL buffer names (how they are stored in THREE.BufferGeometry and
 * references in shaders) and which point attribute they store.
 *
 * As for activePointAttribute: for example, we have only one WebGL buffer for
 * normals, but normals can come in different data types, so this tells us of
 * which data type are normals in the application.
 *
 * @typedef   {Object}                      BufferName
 * @property  {PointAttributesDefinition}   activePointAttribute    tells us which data type is point attribute stored in the buffer, added dynamically
 *
 * @property  {string}                      _enumName               property under whose name this object is stored (if object is stored under position property /key/, then it will contain "position")
 */

/**
 * @enum {BufferName}
 */
const PointAttributesBufferNames =
  {
    ///////////////////////////
    // ALL FORMATS
    ///////////////////////////

    position:
      {

      },

    color:
      {

      },

    pointIndex:
      {

      },

    ///////////////////////////
    // BIN FORMAT
    ///////////////////////////

    normal:
      {

      },

    ///////////////////////////
    // LAS / LAZ FORMAT
    ///////////////////////////

    // also BIN
    intensity:
      {

      },

    filler_1b:
      {

      },

    // TODO deprecated, it was used to group bit encoded fields
    // returnsAndScanAndFlight:
    //   {
    //
    //   },

    // (bit encoded)
    returnNumber:
      {

      },

    // (bit encoded)
    numberOfReturns:
      {

      },

    // (bit encoded)
    scanDirectionFlag:
      {

      },

    // (bit encoded)
    edgeOfFlightLine:
      {

      },


    classification:
      {

      },

    scanAngleRank:
      {

      },

    userData:
      {

      },

    pointSourceId:
      {

      }
  };

Object.keys (PointAttributesBufferNames)
      .forEach (bufferName => PointAttributesBufferNames[bufferName]._enumName = bufferName);

////////////////////////////////////////////////////////////////////////////////
// POINT ATTRIBUTES - DEFINITIONS
////////////////////////////////////////////////////////////////////////////////

/**
 * Defines one point attribute such as position, normal, color etc. There could
 * be multiple types of similar attributes which differ in data types (i.e.
 * normals expressed by 3 floats vs normals expressed by 2 uint8).
 *
 * Attribute can be stored in different data types in the point cloud
 * specification file (i.e. file with node data that contains points)
 * and in the application! The pointcloud specification file is usually very
 * efficient with storage, so for example, it will probably store RGB color
 * as 3 uint8, but in the application, we may choose to store RGB color
 * as 3 floats instead.
 *
 * Properties such as byteSize, byteSizeInput, etc. are not specified manually,
 * they are computed automatically from the previous information (from type, itemSize).
 *
 *
 * @typedef   {Object}            PointAttributesDefinition
 * @property  {BufferName}        bufferName                  name of the attribute in WebGL shaders etc.
 * @property  {SettingsEnumValue} colorEnum                   point color type material settings by which this attribute shall be visualized
 *
 * @property  {DataType}          type                        data type used to represent the attribute (in the application) / TODO seems that using INT32 does not work, but that's no big deal
 * @property  {number}            itemSize                    how many elements of data type are needed for the attribute (in the application)
 *
 * @property  {boolean}           [encodedInBits=false]       is this attribute encoded in bits of one byte? Case for LAZ attributes RETURN_NUMBER, NUMBER_OF_RETURNS, SCAN_DIRECTION_FLAGand EDGE_OF_FLIGHT_LINE; these attributes must be used carefully and their usage is accompanied by another attribute (in case of LAZ, it is RETURNS_AND_SCAN_AND_FLIGHT; .bufferName property of RETURNS_AND_SCAN_AND_FLIGHT and RETURN_NUMBER, NUMBER_OF_RETURNS etc. must be the same!)
 * @property  {boolean}           [normalize=false]           indicates how the underlying data in the buffer maps to the values in the GLSL code, e.g. if normalize is TRUE and values in the buffer are in [0,65535], they will be automatically remapped by WebGL to the [0,1] range; default is FALSE /TODO not sure about which values will be stored in the buffer, probably the original non-normalized?/
 *
 * @property  {DataType}          typeInput                   data type used to represent the attribute (in the point cloud specification file)
 * @property  {number}            itemSizeInput               how many elements of data type are needed for the attribute (in the point cloud specification file)
 *
 * @property  {number}            byteSize                    number of bytes needed for attribute of 1 point (in the application)
 * @property  {number}            byteSizeInput               number of bytes needed for attribute of 1 point (in the point cloud specification file)
 *
 * @property  {number}            [offsetInPointCloudFile]    gives us index of the first byte which belongs to the attribute in the point cloud specification file, e.g. for file with (POSITION_CARTESIAN, COLOR_PACKED, NORMAL_SPHEREMAPPED), file would have byte structure like PPPPPPPPPPPPCCCCNN; position offset is then 0, color offset is 12 (starts after 3 position floats, each has 4B = 12), normal offset is 16; et dynamically after the startup depending on the defined attributes in point cloud info file (so it won't be available in workers when we just include this file!)
 * @property  {boolean}           [isPresent=false]           TRUE if the point cloud (file) has this point attribute; set dynamically after the startup depending on the defined attributes in point cloud info file (so it won't be available in workers when we just include this file!)
 *
 * @property  {string}            _enumName                   property under whose name this object is stored (if object is stored under POSITION_CARTESIAN property /key/, then it will contain "POSITION_CARTESIAN")
 */

/**
 * Definitions for possible point attributes in the pointcloud.
 *
 * @enum {PointAttributesDefinition}
 */
const PointAttributesDefinitions =
  {
    ////////////////////////////////////////////////////////////
    // POINT ATTRIBUTES WHICH ARE SAME FOR ALL FORMATS
    ////////////////////////////////////////////////////////////

    POSITION_CARTESIAN:
      {
        // TODO danger with this property identificator; update: why???
        bufferName: PointAttributesBufferNames.position,

        type: DataTypes.DATA_TYPE_FLOAT,
        itemSize: 3,

        // TODO what about negative numbers?! Maybe it should be INT32...
        // originally FLOAT, but it is being decoded as UINT32,
        // so I had to change to that
        typeInput: DataTypes.DATA_TYPE_UINT32,
        itemSizeInput: 3,
      },

    // this attribute actually never appears in the point cloud specification
    // file, but we need its definition anyway for the picking as we will
    // add it automatically to the point cloud
    POINT_INDEX:
      {
        bufferName: PointAttributesBufferNames.pointIndex,

        colorEnum: Enums.MaterialSettings.pointColorType.POINT_INDEX,

        type:       DataTypes.DATA_TYPE_FLOAT,
        itemSize:   1,

        // just so the postInitPointAttributes() wont get broken
        typeInput:       DataTypes.DATA_TYPE_FLOAT,

        //  this makes sure that this attribute will not count into size of
        // the input in point cloud specification file
        itemSizeInput:   0,

        // point indices not stored in file, so no typeInput and
        // itemSizeInput attributes here
      },

    ////////////////////////////////////////////////////////////
    // BIN FORMAT - POINT ATTRIBUTES
    ////////////////////////////////////////////////////////////

    // TODO temporary, I'm afraid of UINT32 vs INT32, can we use same for both BIN and LAZ?
    //POSITION_CARTESIAN_LAZ:
    //{
    //  bufferName: PointAttributesBufferNames.position,
    //
    //  type: DataTypes.DATA_TYPE_FLOAT,
    //  itemSize: 3,
    //
    //  typeInput: DataTypes.DATA_TYPE_INT32,
    //  itemSizeInput: 3,
    //},

    // The converter program detects range of the colors (and maybe there's
    // a command line argument for that as well), and if needed, it converts
    // to byte range 0-255;
    // the output is always in 0-255, in COLOR_PACKED style
    COLOR_PACKED:
      {
        bufferName: PointAttributesBufferNames.color,
        colorEnum: Enums.MaterialSettings.pointColorType.RGB,

        type: DataTypes.DATA_TYPE_UINT8,

        // note:
        // the size is 3, although we have 4 fields in the converted files;
        // but the last field (A) is always 255 (Converter program does that);
        // in the future, we may write something there,
        // i.e. correct alpha if provided
        itemSize: 3,
        normalize: true,

        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 4,
      },

    // TODO don't delete yet, maybe it's used in some files produced by Converter program
    FILLER_1B:
      {
        // dunno what to write there
        bufferName: PointAttributesBufferNames.filler_1b,

        type: DataTypes.DATA_TYPE_FLOAT,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 1,
      },

    NORMAL_SPHEREMAPPED:
      {
        bufferName: PointAttributesBufferNames.normal,
        colorEnum: Enums.MaterialSettings.pointColorType.NORMAL,

        // quite sufficient
        type: DataTypes.DATA_TYPE_INT8,
        itemSize: 3,
        // we want WebGL to normalize values, because numbers are stored
        // as integers but we want to treat them as floats
        // (update: I don't remember clearly, but I think that this normalization
        // applies only for shaders; the values will be still stored as INT8
        // in buffers, so if we access the buffer from within app, we get INT8
        // values)
        normalize: true,

        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 2,
      },

    NORMAL_OCT16:
      {
        bufferName: PointAttributesBufferNames.normal,
        colorEnum: Enums.MaterialSettings.pointColorType.NORMAL,

        type: DataTypes.DATA_TYPE_INT8,
        itemSize: 3,
        normalize: true,

        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 2,
      },

    NORMAL:
      {
        bufferName: PointAttributesBufferNames.normal,
        colorEnum: Enums.MaterialSettings.pointColorType.NORMAL,

        type: DataTypes.DATA_TYPE_INT8,
        itemSize: 3,
        normalize: true,

        typeInput: DataTypes.DATA_TYPE_FLOAT,
        itemSizeInput: 3,
      },

    ////////////////////////////////////////////////////////////////////////////
    // LAS / LAZ FORMAT - POINT ATTRIBUTES
    ////////////////////////////////////////////////////////////////////////////

    // !!! CAUTION !!!
    // Please note that converter program only writes following attributes
    // into output LAS/LAZ files:
    // position, color, intensity, classification, returnNumber,
    // number of returns, point source id
    // It means that attribute like scan angle rank WILL NOT be present in
    // files we load in the application!
    // (see LASPointWriter.cpp, ::write() method, in the source code for
    // the potree converter)

    INTENSITY:
      {
        bufferName: PointAttributesBufferNames.intensity,
        colorEnum: Enums.MaterialSettings.pointColorType.INTENSITY,

        type: DataTypes.DATA_TYPE_UINT16,
        itemSize: 1,

        // TODO revise this
        // do not normalize, we have to convert to float in shader manually,
        // since we have to use minimum and maximum intensity value for that
        // (maximum intensity does not have
        //  to be UINT16 max value, which is 65535!)
        normalize: false,

        typeInput: DataTypes.DATA_TYPE_UINT16,
        itemSizeInput: 1,
    },

    ///////////////////////////
    // BIT ENCODED FIELDS
    ///////////////////////////

    // TODO (deprecated, but don't delete yet)
    // RETURNS_AND_SCAN_AND_FLIGHT:
    // {
    //   _enumName: "RETURNS_AND_SCAN_AND_FLIGHT",
    //
    //   bufferName: PointAttributesBufferNames.returnsAndScanAndFlight,
    //
    //   type:     DataTypes.DATA_TYPE_UINT8,
    //   itemSize: 1,
    //
    //   typeInput:     DataTypes.DATA_TYPE_UINT8,
    //   itemSizeInput: 1,
    // },

    RETURN_NUMBER:
      {
        bufferName: PointAttributesBufferNames.returnNumber,
        colorEnum: Enums.MaterialSettings.pointColorType.RETURN_NUMBER,

        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8_BIT_0_TO_2,
        itemSizeInput: 1,

        // number of bits from byte that this attribute takes
        encodedInBits: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",
      },

    NUMBER_OF_RETURNS:
      {
        bufferName: PointAttributesBufferNames.numberOfReturns,

        // (doesn't exist yet)
        //colorEnum: Enums.MaterialSettings.pointColorType.NUMBER_OF_RETURNS,

        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8_BIT_3_TO_5,
        itemSizeInput: 1,

        encodedInBits: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",
      },

    SCAN_DIRECTION_FLAG:
      {
        bufferName: PointAttributesBufferNames.scanDirectionFlag,

        // (doesn't exist yet)
        //colorEnum: Enums.MaterialSettings.pointColorType.SCAN_DIRECTION_FLAG,

        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8_BIT_6,
        itemSizeInput: 1,

        encodedInBits: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",
      },

    EDGE_OF_FLIGHT_LINE:
      {
        bufferName: PointAttributesBufferNames.edgeOfFlightLine,

        // (doesn't exist yet)
        //colorEnum: Enums.MaterialSettings.pointColorType.EDGE_OF_FLIGHT_LINE,

        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8_BIT_7,
        itemSizeInput: 1,

        encodedInBits: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",
      },

    ///////////////////////////

    CLASSIFICATION:
      {
        bufferName: PointAttributesBufferNames.classification,
        colorEnum: Enums.MaterialSettings.pointColorType.CLASSIFICATION,

        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        // unsigned char in LAZ specification, but UINT8 is the same
        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 1,
      },

    SCAN_ANGLE_RANK:
      {
        bufferName: PointAttributesBufferNames.scanAngleRank,
        // (doesn't exist yet)
        //colorEnum: Enums.MaterialSettings.pointColorType.SCAN_ANGLE_RANK,

        // FIXME should be INT8, now just testing
        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 1,
      },

    USER_DATA:
      {
        bufferName: PointAttributesBufferNames.userData,
        // (doesn't exist yet)
        //colorEnum: Enums.MaterialSettings.pointColorType.USER_DATA,

        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT8,
        itemSizeInput: 1,
      },

    POINT_SOURCE_ID:
      {
        bufferName: PointAttributesBufferNames.pointSourceId,
        colorEnum: Enums.MaterialSettings.pointColorType.SOURCE,

        type: DataTypes.DATA_TYPE_UINT16,
        itemSize: 1,

        typeInput: DataTypes.DATA_TYPE_UINT16,
        itemSizeInput: 1,
      },

    COLOR_LASZ:
      {
        bufferName: PointAttributesBufferNames.color,
        colorEnum: Enums.MaterialSettings.pointColorType.RGB,

        //type: DataTypes.DATA_TYPE_FLOAT,
        type: DataTypes.DATA_TYPE_UINT8,
        itemSize: 3,
        normalize: true,

        // colors in LAZ are stored as unsigned short, but in the application,
        // we can safely represent them normally as UINT8
        //   (why they are stored as short - explanation from LAS/LAZ specs:
        //    R, G, B  values should be normalized to 16 bit values,
        //    which allows color values from different camera bit depths to
        //    be accurately merged.)
        typeInput: DataTypes.DATA_TYPE_UINT16,
        itemSizeInput: 3,
      },

  };

// TODO delete later when we are sure Converter program doesn't output RGBA_PACKED
//PointAttributeDefinition.RGBA_PACKED = PointAttributeDefinition.COLOR_PACKED; // don't do this, just copy it in the object definition

// for each defined point attribute, compute how many bytes it requires and
// also store the name of the property
// (e.g. NORMAL: {...} will have property ._enumName = "NORMAL")
(function postInitPointAttributes (PointAttributesDefinitions)
{
  // assign ._enumName
  Object.keys (PointAttributesDefinitions)
        .forEach (pointAttributeName => PointAttributesDefinitions[pointAttributeName]._enumName = pointAttributeName);

  // compute .byteSize, .byteSizeInput etc.
  for (let pointAttribute of Object.values (PointAttributesDefinitions))
  {
    pointAttribute.byteSize = pointAttribute.itemSize * pointAttribute.type.size;

    // only for standard attributes that aren't encoded in bits
    if (!pointAttribute.encodedInBits)
    {
      pointAttribute.byteSizeInput = pointAttribute.itemSizeInput * pointAttribute.typeInput.size;
    }

    //////////////////////////////////////////
    // DEVELOPMENT SAFETY CHECKS
    //////////////////////////////////////////

    if (typeof pointAttribute.normalized !== "undefined")
    {
      throw new Error("Point attribute definition contains property named 'normalized', which is wrong - the correct name of the property is 'normalize'. " +
        "Although value of 'normalize' maps directly to the Three.js 'normalized' flag, please do not mistake the names. " +
        "Why? Because 'normalized' gives the impression that the data is ALREADY normalized, but in reality it is meant by that that they SHALL BE normalized. " +
        "That's why we call the property 'normalize' in our code, to make it more clear. Please rename the 'normalized' property in PointAttributesDefinitions." + name + "  to 'normalize'.");
    }
  }
})(PointAttributesDefinitions);

// watch out, named export!
export {PointAttributesBufferNames};
export {DataTypes};
export {PointAttributesDefinitions};
