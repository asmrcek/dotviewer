import {PointColorType} from "../../../types/enums";
import {
  DATA_TYPE_FLOAT,
  DATA_TYPE_INT8,
  DATA_TYPE_UINT16,
  DATA_TYPE_UINT32,
  DATA_TYPE_UINT8,
  DATA_TYPE_UINT8_BIT_0_TO_2,
  DATA_TYPE_UINT8_BIT_3_TO_5,
  DATA_TYPE_UINT8_BIT_6,
  DATA_TYPE_UINT8_BIT_7,
  DATA_TYPE_INT32,
  DataType
} from "./DataTypes";
import {
  ThreeJsBufferInfos,
  ThreeJsBufferInfo,
} from "./ThreeJsBufferInfo";

////////////////////////////////////////////////////////////////////////////////

/**
 * Represents a point attribute such as position, normal, color etc. There could
 * be multiple definition of similar attributes which differ in data definition (i.e.
 * normals expressed by 3 floats vs normals expressed by 2 uint8).
 *
 * Attribute can be stored in different data definition in the point cloud
 * specification file (i.e. file with node data that contains points)
 * and in the application! The point cloud specification file is usually very
 * efficient with storage, so for example, it will probably store RGB color
 * as 3 uint8, but in the application, we may choose to store RGB color
 * as 3 floats instead.
 */
export type PointAttributeDefinition =
  {
    /**
     * Property under whose name this object is stored (if object is stored
     * under POSITION_CARTESIAN property /key/, then it will
     * contain "POSITION_CARTESIAN").
     *
     * This property is necessary mainly because of Web Workers - when we import
     * this file (with point attribute definitions), same point attribute
     * definitions will NOT be equal to same point attribute definitions that
     * are passed into workers; they will be structurally same, but it will
     * be different objects and thus we cannot use them in ifs or switch to
     * match. Instead, we'll use this property.
     */
    attributeName: PointAttributeNames,

    /**
     * Definition buffer which will store data of the attribute
     * in three.js / WebGL.
     */
    bufferToUse: ThreeJsBufferInfo,

    /**
     * Data type used to represent the attribute (in the application).
     */
    type: DataType,

    /**
     * How many elements of data type are needed for the attribute (in the application).
     */
    itemSize: number,

    /**
     * If non-empty, it signalizes that the attribute is encoded in bits of one
     * byte. Case for LAZ attributes RETURN_NUMBER, NUMBER_OF_RETURNS,
     * SCAN_DIRECTION_FLAG and EDGE_OF_FLIGHT_LINE; these attributes must be
     * used carefully and their usage is accompanied by another attribute
     * (in case of LAZ, it is RETURNS_AND_SCAN_AND_FLIGHT;
     * .bufferToUse property of RETURNS_AND_SCAN_AND_FLIGHT and RETURN_NUMBER,
     * NUMBER_OF_RETURNS etc. must be the same!).
     *
     * The type is actually a string because we store bit "group name" in it,
     * which is important for correct parsing.
     */
    owningBitEncodedGroup: string,

    // TODO not sure about which values will be stored in the buffer though, probably the original non-normalized? I.e. the normalization will happen on WebGL-level, i.e. shaders will receive normalized value?
    // CAUTION:
    // Do not confuse this property ('normalize') with 'normalized'!
    // Although value of 'normalize' maps directly to the Three.js 'normalized'
    // flag, please do not mistake the names. Why? Because 'normalized' gives
    // the impression that the data is ALREADY normalized, but in reality it
    // is meant by that that they SHALL BE normalized. That's why we call
    // the property 'normalize' in our code, to make it more clear.
    /**
     * Indicates how the underlying data in the buffer maps to the values in
     * the GLSL code, e.g. if normalize is TRUE and values in the buffer are
     * in [0,65535], they will be automatically remapped by WebGL to
     * the [0,1] range; default is FALSE
     */
    normalize?: boolean,

    /**
     * Number of bytes needed for attribute of 1 point (in the application).
     * Should be equal to (itemSize * type.size).
     */
    byteSize: number,


    /**
     * Data type used to represent the attribute (in the point cloud
     * specification file)
     */
    typeInput: DataType,

    /**
     * How many elements of data type are needed for the attribute (in the
     * point cloud specification file)
     */
    itemSizeInput: number,

    /**
     * Number of bytes needed for attribute of 1 point (in the point cloud
     * specification file). Should be equal to (itemSizeInput * typeInput.size).
     *
     * Attributes that have owningBitEncodedGroup = true doesn't contain this field.
     */
    byteSizeInput: number,

    /**
     * Some attributes are not implemented (supported) yet - those have this
     * flag set to FALSE.
     * These are currently some LAS/LAZ attributes, namely NUMBER_OF_RETURNS,
     * SCAN_DIRECTION_FLAG, EDGE_OF_FLIGHT_LINE, USER_DATA - converter program
     * doesn't write their data into /converted/ node data files, it just writes
     * 0. We want to know about all LAS/LAZ attributes, but we also need to know
     * if attribute is implemented or not so we won't init buffers for them etc.
     */
    isImplemented: boolean,
  };

export type BinaryFormatPointAttributeNames =
  "POSITION_CARTESIAN" |
  "INTENSITY" |
  "COLOR_PACKED" |
  "FILLER_1B" |
  "NORMAL_SPHEREMAPPED" |
  "NORMAL_OCT16" |
  "NORMAL";

export type LaszFormatPointAttributeNames =
  "POSITION_CARTESIAN_LASZ" |
  "INTENSITY_LASZ" |

  "RETURN_NUMBER" |
  "NUMBER_OF_RETURNS" |
  "SCAN_DIRECTION_FLAG" |
  "EDGE_OF_FLIGHT_LINE" |

  "CLASSIFICATION" |
  "SCAN_ANGLE_RANK" |
  "USER_DATA" |
  "POINT_SOURCE_ID" |
  "COLOR_LASZ";

export type OmnipresentPointAttributeNames = "POINT_INDEX";

/**
 * Lists names of all possible point attributes in our application.
 */
export type PointAttributeNames = BinaryFormatPointAttributeNames | LaszFormatPointAttributeNames | OmnipresentPointAttributeNames;

/**
 * Represents "instance" of PointAttributeDefinition in context of the current point cloud
 * model. This is necessary because although the structure (definition) of
 * a PointAttributeDefinition will be same for all point clouds models, some "additional"
 * traits will differ from model to model! For example, .offsetInPointRecordInsideNodeFiles
 * that tells us where the attribute data starts in a node may be different.
 *
 * Example for further explanation:
 * 1) point cloud model stored in binary format, attributes: POSITION_CARTESIAN, INTENSITY, COLOR_PACKED
 * 2) point cloud model stored in binary format, attributes: POSITION_CARTESIAN, COLOR_PACKED, INTENSITY
 *
 * The COLOR_PACKED attribute of model 1) will have .offsetInPointRecordInsideNodeFiles set
 * to something like 14 (since POSITION_CARTESIAN will occupy the first 3*4 Bytes,
 * then comes INTENSITY that will occupy next 1x2 Bytes). But in model 2),
 * it will have .offsetInPointRecordInsideNodeFiles set to something like 12 (because
 * it comes right after the POSITION_CARTESIAN).
 */
export type PointAttribute =
  {
    /**
     * Type definition of the attribute.
     *
     * (It's a convenience property, we often process PointAttribute in
     * for loops and it's more pleasant just to grab the definition from here
     * than to look into PointAttributesDefinitions with attribute name.)
     */
    attributeDefinition: PointAttributeDefinition,

    /**
     * Gives us index of the first byte which belongs to the attribute in a
     * point record inside node data file, e.g. for binary node data file
     * with (POSITION_CARTESIAN, COLOR_PACKED, NORMAL_SPHEREMAPPED), a point
     * record will have byte structure like PPPPPPPPPPPPCCCCNN (i.e. as for
     * position, that's 4 bytes for x, 4 bytes for y, 4 bytes for z; for color
     * it's 1 byte for r, 1 byte for g, 1 byte for b, 1 byte for a; for sphere-mapped
     * normal it's 1 byte for n1 and 1 byte for n2).
     * Position offset is then 0, color offset is 12, normal offset is 16.
     * This value is computed dynamically after the startup depending on
     * the defined attributes in point cloud info file. It's not used only for
     * binary node data files, but also for LAS/LAZ!
     */
    offsetInPointRecordInsideNodeFiles?: number,
  };

////////////////////////////////////////////////////////////
// POINT ATTRIBUTES WHICH ARE SAME FOR ALL FORMATS
////////////////////////////////////////////////////////////

// (Notice we don't export this object! It's because we want to convey that
// these are really just definitions and that this object shouldn't be processed
// in the application. Use .getDefinitionForPointAttributeName() to retrieve
// definition of a point attribute when needed.)
const PointAttributesDefinitions: {[pointAttributeName in PointAttributeNames]: PointAttributeDefinition} =
  {
    POSITION_CARTESIAN:
      {
        attributeName: "POSITION_CARTESIAN",
        bufferToUse: ThreeJsBufferInfos.position,

        type    : DATA_TYPE_FLOAT,
        itemSize: 3,
        byteSize: 3 * DATA_TYPE_FLOAT.size,

        // TODO What about negative numbers?! Maybe it should be INT32...

        // originally FLOAT, but it is being decoded as UINT32,
        // so I had to change to that
        typeInput    : DATA_TYPE_UINT32,
        itemSizeInput: 3,
        byteSizeInput: 3 * DATA_TYPE_UINT32.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    ////////////////////////////////////////////////////////////
    // BIN FORMAT - POINT ATTRIBUTES
    ////////////////////////////////////////////////////////////

    // I think that position for LAS/LAZ should be INT32 in input, but not sure..
    POSITION_CARTESIAN_LASZ:
    {
     attributeName: "POSITION_CARTESIAN_LASZ",
     bufferToUse: ThreeJsBufferInfos.position,

     type: DATA_TYPE_FLOAT,
     itemSize: 3,
     byteSize: 3 * DATA_TYPE_FLOAT.size,

     typeInput: DATA_TYPE_INT32,
     itemSizeInput: 3,
     byteSizeInput: 3 * DATA_TYPE_INT32.size,
     owningBitEncodedGroup: null,

     isImplemented: true,
    },

    // The converter program detects range of the colors (and maybe there's
    // a command line argument for that as well), and if needed, it converts
    // to byte range 0-255;
    // the output is always in 0-255, in COLOR_PACKED style
    COLOR_PACKED:
      {
        attributeName: "COLOR_PACKED",

        bufferToUse: ThreeJsBufferInfos.color,

        type     : DATA_TYPE_UINT8,
        // note:
        // the size is 3, although we have 4 fields in the converted files;
        // but the last field (A) is always 255 (Converter program does that);
        // in the future, we may write something there, i.e. correct alpha if provided
        // (but we would need to increase itemSize and also change shaders, so
        // watch out)
        itemSize : 3,
        normalize: true,
        byteSize : 3 * DATA_TYPE_UINT8.size,

        typeInput    : DATA_TYPE_UINT8,
        itemSizeInput: 4,
        byteSizeInput: 4 * DATA_TYPE_UINT8.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    INTENSITY:
      {
        attributeName: "INTENSITY",

        bufferToUse: ThreeJsBufferInfos.intensity,

        type     : DATA_TYPE_UINT16,
        itemSize : 1,
        // TODO revise this
        // do not normalize, we have to convert to float in shader manually,
        // since we have to use minimum and maximum intensity value for that
        // (maximum intensity does not have
        //  to be UINT16 max value, which is 65535!)
        normalize: false,
        byteSize : 1 * DATA_TYPE_UINT16.size,

        typeInput    : DATA_TYPE_UINT16,
        itemSizeInput: 1,
        byteSizeInput: 1 * DATA_TYPE_UINT16.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    // Don't know what is this for. Maybe it's used for some kind of padding, but
    // why would we do that? We can simply choose not to write stuff in converted
    // nodes. Don't delete yet though, maybe it's used sometimes by Converter
    // program. TODO investigate.
    FILLER_1B:
      {
        attributeName: "FILLER_1B",

        // dunno what to write there
        bufferToUse: ThreeJsBufferInfos.filler_1b,

        type    : DATA_TYPE_FLOAT,
        itemSize: 1,
        byteSize: 1 * DATA_TYPE_FLOAT.size,

        typeInput    : DATA_TYPE_UINT8,
        itemSizeInput: 1,
        byteSizeInput: 1 * DATA_TYPE_UINT8.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    NORMAL_SPHEREMAPPED:
      {
        attributeName: "NORMAL_SPHEREMAPPED",

        bufferToUse: ThreeJsBufferInfos.normal,

        // quite sufficient
        type     : DATA_TYPE_INT8,
        itemSize : 3,
        // we want WebGL to normalize values, because numbers are stored
        // as integers but we want to treat them as floats
        // (update: I don't remember clearly, but I think that this normalization
        // applies only for shaders; the values will be still stored as INT8
        // in buffers, so if we access the buffer from within app, we get INT8
        // values)
        normalize: true,
        byteSize : 3 * DATA_TYPE_INT8.size,

        typeInput    : DATA_TYPE_UINT8,
        itemSizeInput: 2,
        byteSizeInput: 2 * DATA_TYPE_UINT8.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    NORMAL_OCT16:
      {
        attributeName: "NORMAL_OCT16",

        bufferToUse: ThreeJsBufferInfos.normal,

        type     : DATA_TYPE_INT8,
        itemSize : 3,
        normalize: true,
        byteSize : 3 * DATA_TYPE_INT8.size,

        typeInput    : DATA_TYPE_UINT8,
        itemSizeInput: 2,
        byteSizeInput: 2 * DATA_TYPE_UINT8.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    NORMAL:
      {
        attributeName: "NORMAL",

        bufferToUse: ThreeJsBufferInfos.normal,

        type     : DATA_TYPE_INT8,
        itemSize : 3,
        normalize: true,
        byteSize : 3 * DATA_TYPE_INT8.size,

        typeInput    : DATA_TYPE_FLOAT,
        itemSizeInput: 3,
        byteSizeInput: 3 * DATA_TYPE_FLOAT.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    ////////////////////////////////////////////////////////////////////////////
    // LAS / LAZ
    ////////////////////////////////////////////////////////////////////////////

    // !!! CAUTION !!!
    // Please note that converter program only writes following attributes
    // into output LAS/LAZ files:
    // position, color, intensity, classification, returnNumber,
    // number of returns, point source id

    // It means that attribute like scan angle rank WILL NOT be present in
    // files we load in the application!
    // (see LASPointWriter.cpp, ::write() method, in the source code for
    // the dotconverter/potree converter)

    INTENSITY_LASZ:
      {
        attributeName: "INTENSITY_LASZ",

        bufferToUse: ThreeJsBufferInfos.intensity,

        type     : DATA_TYPE_UINT16,
        itemSize : 1,
        // TODO revise this
        // do not normalize, we have to convert to float in shader manually,
        // since we have to use minimum and maximum intensity value for that
        // (maximum intensity does not have
        //  to be UINT16 max value, which is 65535!)
        normalize: false,
        byteSize : 1 * DATA_TYPE_UINT16.size,

        typeInput    : DATA_TYPE_UINT16,
        itemSizeInput: 1,
        byteSizeInput: 1 * DATA_TYPE_UINT16.size,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },

    ///////////////////////////
    // BIT ENCODED FIELDS
    // /////////////////////////

    RETURN_NUMBER:
      {
      attributeName: "RETURN_NUMBER",

      bufferToUse: ThreeJsBufferInfos.returnNumber,

      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      typeInput    : DATA_TYPE_UINT8_BIT_0_TO_2,
      itemSizeInput: 1,
      // no .byteSizeInput for bit encoded
      byteSizeInput: 0,
      owningBitEncodedGroup: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",

      isImplemented: true,
    },

  NUMBER_OF_RETURNS:
    {
      attributeName: "NUMBER_OF_RETURNS",

      bufferToUse: ThreeJsBufferInfos.numberOfReturns,

      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      typeInput    : DATA_TYPE_UINT8_BIT_3_TO_5,
      itemSizeInput: 1,
      // no .byteSizeInput for bit encoded
      byteSizeInput: 0,
      owningBitEncodedGroup: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",

      isImplemented: false,
    },

  SCAN_DIRECTION_FLAG:
    {
      attributeName: "SCAN_DIRECTION_FLAG",

      bufferToUse: ThreeJsBufferInfos.scanDirectionFlag,

      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      typeInput    : DATA_TYPE_UINT8_BIT_6,
      itemSizeInput: 1,
      // no .byteSizeInput for bit encoded
      byteSizeInput: 0,
      owningBitEncodedGroup: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",

      isImplemented: false,
    },

  EDGE_OF_FLIGHT_LINE:
    {
      attributeName: "EDGE_OF_FLIGHT_LINE",

      bufferToUse: ThreeJsBufferInfos.edgeOfFlightLine,

      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      typeInput    : DATA_TYPE_UINT8_BIT_7,
      itemSizeInput: 1,
      // no .byteSizeInput for bit encoded, assign dummy
      byteSizeInput: 0,
      owningBitEncodedGroup: "returnNumber_numberOfReturns_scanDirectionFlag_edgeOfFlightLine",

      isImplemented: false,
    },

  ///////////////////////////

  CLASSIFICATION:
    {
      attributeName: "CLASSIFICATION",

      bufferToUse: ThreeJsBufferInfos.classification,

      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      // unsigned char in LAZ specification, but UINT8 is the same
      typeInput    : DATA_TYPE_UINT8,
      itemSizeInput: 1,
      byteSizeInput: 1 * DATA_TYPE_UINT8.size,
      owningBitEncodedGroup: null,

      isImplemented: true,
    },

  SCAN_ANGLE_RANK:
    {
      attributeName: "SCAN_ANGLE_RANK",

      bufferToUse: ThreeJsBufferInfos.scanAngleRank,

      // FIXME should be INT8, now just testing
      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      typeInput    : DATA_TYPE_UINT8,
      itemSizeInput: 1,
      byteSizeInput: 1 * DATA_TYPE_UINT8.size,
      owningBitEncodedGroup: null,

      isImplemented: false,
    },

  USER_DATA:
    {
      attributeName: "USER_DATA",

      bufferToUse: ThreeJsBufferInfos.userData,

      type    : DATA_TYPE_UINT8,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT8.size,

      typeInput    : DATA_TYPE_UINT8,
      itemSizeInput: 1,
      byteSizeInput: 1 * DATA_TYPE_UINT8.size,
      owningBitEncodedGroup: null,

      isImplemented: false,
    },

  POINT_SOURCE_ID:
    {
      attributeName: "POINT_SOURCE_ID",

      bufferToUse: ThreeJsBufferInfos.pointSourceId,

      type    : DATA_TYPE_UINT16,
      itemSize: 1,
      byteSize: 1 * DATA_TYPE_UINT16.size,

      typeInput    : DATA_TYPE_UINT16,
      itemSizeInput: 1,
      byteSizeInput: 1 * DATA_TYPE_UINT16.size,
      owningBitEncodedGroup: null,

      isImplemented: true,
    },

  COLOR_LASZ:
    {
      attributeName: "COLOR_LASZ",

      bufferToUse: ThreeJsBufferInfos.color,

      //type: DATA_TYPE_FLOAT,
      type     : DATA_TYPE_UINT8,
      itemSize : 3,
      normalize: true,
      byteSize : 3 * DATA_TYPE_UINT8.size,

      // colors in LAZ are stored as unsigned short, but in the application,
      // we can safely represent them normally as UINT8
      //   (why they are stored as short - explanation from LAS/LAZ specs:
      //    R, G, B  values should be normalized to 16 bit values,
      //    which allows color values from different camera bit depths to
      //    be accurately merged.)
      typeInput    : DATA_TYPE_UINT16,
      itemSizeInput: 3,
      byteSizeInput: 3 * DATA_TYPE_UINT16.size,
      owningBitEncodedGroup: null,

      isImplemented: true,
    },

    ////////////////////////////////////////////////////////////////////////////
    // OMNIPRESENT POINT ATTRIBUTES
    ////////////////////////////////////////////////////////////////////////////

    // This attribute actually never appears in the point cloud specification
    // file, but we need its definition anyway for the picking as we will
    // add it automatically to the point cloud, regardless of its format.
    POINT_INDEX:
      {
        attributeName: "POINT_INDEX",

        bufferToUse: ThreeJsBufferInfos.pointIndex,

        type    : DATA_TYPE_FLOAT,
        itemSize: 1,
        byteSize: 1 * DATA_TYPE_FLOAT.size,

        // just so the postInitPointAttributes() wont get broken
        typeInput    : DATA_TYPE_FLOAT,
        //  this makes sure that this attribute will not count into size of
        // the input in point cloud specification file
        itemSizeInput: 0,
        // point indices not stored in file, so no typeInput and
        // itemSizeInput attributes here, only dummy values
        byteSizeInput: 0,
        owningBitEncodedGroup: null,

        isImplemented: true,
      },
};

// TODO delete later when we are sure Converter program doesn't output RGBA_PACKED
//export const RGBA_PACKED = {...COLOR_PACKED};

/**
 * @param pointAttributeName  name of the point attribute for which we want to retrieve definition
 */
export function getDefinitionForPointAttributeName (pointAttributeName: PointAttributeNames): PointAttributeDefinition
{
  return PointAttributesDefinitions[pointAttributeName];
}

export const {
  POSITION_CARTESIAN,
  POSITION_CARTESIAN_LASZ,
  POINT_INDEX,
  COLOR_PACKED,
  FILLER_1B,
  NORMAL_SPHEREMAPPED,
  NORMAL_OCT16,
  NORMAL,
  INTENSITY,
  INTENSITY_LASZ,
  RETURN_NUMBER,
  NUMBER_OF_RETURNS,
  SCAN_DIRECTION_FLAG,
  EDGE_OF_FLIGHT_LINE,
  CLASSIFICATION,
  SCAN_ANGLE_RANK,
  USER_DATA,
  POINT_SOURCE_ID,
  COLOR_LASZ,
} = PointAttributesDefinitions;

///////////////////////////////////////////////////////////////////////////////
// [DEV] SAFETY CHECKS
///////////////////////////////////////////////////////////////////////////////

// (will run only in development mode)
if ((typeof process !== "undefined") && process.env && (process.env.NODE_ENV === "development"))
{
  for (let pointAttribute of Object.values(PointAttributesDefinitions))
  {
    pointAttribute = pointAttribute as  PointAttributeDefinition;

    // verify that .byteSize was given correctly
    const computedByteSize = pointAttribute.itemSize * pointAttribute.type.size;
    if (pointAttribute.byteSize !== computedByteSize)
    {
      console.error(`Mismatch between computed byteSize (${computedByteSize}) and defined byteSize (${pointAttribute.byteSize}) for point attribute ${pointAttribute.attributeName}. This is most likely an error, the defined byteSize should match computed. Please correct defined byteSize.`);
    }

    if (pointAttribute.owningBitEncodedGroup)
    {
      if (pointAttribute.byteSizeInput !== 0)
      {
        console.error(`Bit encoded fields shouldn't have non-zero .byteSizeInput defined, but bit encoded field '${pointAttribute.attributeName}' have it defined (it's ${pointAttribute.byteSizeInput}). This is most likely an error.`);
      }
    }
    else
    {
      const computedByteSizeInput = pointAttribute.itemSizeInput * pointAttribute.typeInput.size;

      if (pointAttribute.byteSizeInput !== computedByteSizeInput)
      {
        console.error(`Mismatch between computed byteSizeInput (${computedByteSizeInput}) and defined byteSize (${pointAttribute.byteSizeInput}) for point attribute ${pointAttribute.attributeName}. This is most likely an error, the defined byteSizeInput should match computed. Please correct defined byteSizeInput.`);
      }
    }
  }
}

///////////////////////////////////////////////////////////////////////////////
