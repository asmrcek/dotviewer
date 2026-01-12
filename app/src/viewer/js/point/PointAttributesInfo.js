import {PointAttributesDefinitions} from "./PointAttributesDefinitions.js";
import {Picking} from "../picking/Picking.js";
import {PointCloudFileFormats} from "./PointCloudFileFormats";

////////////////////////////////////////////////////////////////////////////////
// POINT ATTRIBUTES IN THE POINT CLOUD
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains information about attributes of a point in the point cloud, as well
 * as total number of those attributes and total bytes occupied by them.
 * This information is vital for rendering and processing the point cloud
 * (e.g. thanks to it, we know at which place are stored position coordinates
 * of the points etc.).
 *
 * Each point cloud can have different point attributes defined, so that's why
 * we need this class.
 */
class PointAttributesInfo
{
  /**
   * @param   {Object}  cloudInfo   cloud.js JSON with information about the point cloud
   */
  constructor (cloudInfo)
  {
    /**
     * Array with information objects about passed point attributes.
     * Created further in the constructor.
     *
     * @type {PointAttributesDefinition[]}
     */
    this.attributes = [];

    /**
     * Total number of bytes needed for data of 1 point. In other words, sum of
     * byte length of all point's attributes.
     *
     * Example:
     * Let's say we have three point attributes: POSITION_CARTESIAN, NORMAL, COLOR
     *
     * POSITION_CARTESIAN almost everytime comprises of 3 numbers in float
     * format (x y z), which makes its byte size 3 * 8 bytes = 24 bytes
     *
     * NORMAL often comprises of 3 numbers in float format as well (X Y Z),
     * which makes it 3 * 8 bytes = 24 bytes too
     *
     * COLOR comprises of 3 numbers, usually in uint8 format, which
     * makes it 3 * 1 byte = 3 bytes
     *
     * Thus byteSize is 24 + 24 + 3 = 51 bytes.
     *
     * @type {number}
     */
    this.byteSize = 0;

    /**
     * Similar to .byteSize, but related to the pointcloud data file - i.e. number
     * of bytes used for defining data of 1 point in the file.
     *
     * @type {number}
     */
    this.byteSizeInput = 0;

    /**
     * Does the point cloud contain color information for points?
     *
     * @type {boolean}
     */
    this.containsColors = false;

    /**
     * Does the point cloud contain normal vector information for points?
     *
     * @type {boolean}
     */
    this.containsNormals = false;

    /**
     * Helper variable that contains the name of bit group into which the last
     * added attribute belongs.
     *
     * @type {?string}
     * @private
     */
    this.__lastAddedAttributeBitGroupName = null;

    ///////////////////////////////////////////////////////////////
    // POINT ATTRIBUTES INFORMATION RETRIEVAL
    ///////////////////////////////////////////////////////////////

    let pointAttributes = cloudInfo.pointAttributes;

    if (pointAttributes)
    {
      // attributes defined non-explicitly, because the point cloud
      // is in some standard format
      if (pointAttributes.constructor !== Array)
      {
        // branch on known standard formats
        switch (pointAttributes)
        {
          case PointCloudFileFormats.LAS._enumName:
          case PointCloudFileFormats.LAZ._enumName:
          {
            let laszAttributes;

            // no LAS/LAZ point format specified
            if (typeof cloudInfo.laszPointFormatId === "undefined")
            {
              laszAttributes = PointCloudFileFormats.LAZ.attributesFormat.defaultAttributesFormat;
            }
            // format specified, grab its attributes
            else
            {
              laszAttributes = PointCloudFileFormats.LAZ.attributesFormat[cloudInfo.laszPointFormatId];
            }

            pointAttributes = laszAttributes;

          }
            break;

          // possible other formats
          default:
            throw new Error(`Unknown file format ${pointAttributes}, cannot init point attributes.`);
            break;
        }
      }
      // attributes explicitly defined, e.g. BIN file
      else
      {
        // no need to do anything
      }

      // read attribute name from the passed array and fetch it's enum (information object)
      for (let pointAttributeName of pointAttributes)
      {
        const pointAttribute = PointAttributesDefinitions[pointAttributeName];

        this.add (pointAttribute);

        // check if the current attribute has something to do with colors
        if (
          pointAttributeName === PointAttributesDefinitions.COLOR_PACKED      ._enumName ||
          pointAttributeName === PointAttributesDefinitions.COLOR_LASZ        ._enumName
        )
        {
          this.containsColors = true;
        }

        // check if the current attribute has something to do with normals
        if (
          pointAttributeName === PointAttributesDefinitions.NORMAL_SPHEREMAPPED ._enumName ||
          pointAttributeName === PointAttributesDefinitions.NORMAL_OCT16        ._enumName ||
          pointAttributeName === PointAttributesDefinitions.NORMAL              ._enumName
        )
        {
          this.containsNormals = true;
        }
      }

      // add point index attribute (it is not written in the point cloud
      // specification file, but we need that attribute for picking to work)
      this.add (PointAttributesDefinitions.POINT_INDEX);
    }
  }


////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Checks if some point attribute in the pointcloud has something to do
   * with color.
   *
   * @returns {boolean}   TRUE if pointcloud has colors
   */
  hasColors ()
  {
    return this.containsColors;
  }

  /**
   * Checks if some point attribute is of the normal type, i.e. if it
   * contains information about normal vectors of the points.
   *
   * @returns {boolean}   TRUE if the pointcloud contains normals
   */
  hasNormals ()
  {
    return this.containsNormals;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Adds a point attribute to the list of pointcloud attributes and updates
   * other related information (number of occupied bytes by all point
   * attributes, number of pointcloud attributes).
   *
   * @param {PointAttributesDefinition} pointAttribute    new point attribute to be added for the point cloud points
   */
  add (pointAttribute)
  {
    if (!pointAttribute.bufferName.activePointAttribute)
    {
      // store link to the point attribute inside the buffer referenced by
      // the current point attribute
      pointAttribute.bufferName.activePointAttribute = pointAttribute;

      // also save buffer reference to the "all information" return object
      // configuration (for picking; see Picking.js)
      Picking._allPointReturnInformationConfiguration.attributeBufferNames.push (pointAttribute.bufferName);
    }
    else
    {
      console.warn (`This is weird. Active point attribute for 
      buffer ${pointAttribute.bufferName._enumName} is already 
      set to ${pointAttribute.bufferName.activePointAttribute._enumName}, now 
      it will be overwritten to ${pointAttribute._enumName}. 
      THIS IS PROBABLY WRONG - most likely error in point cloud 
      specification file. Check it.`);
    }

    this.attributes.push (pointAttribute);

    pointAttribute.isPresent = true;

    // (the current value of byteSizeInput gives us offset of the attribute in
    // the point cloud file)
    pointAttribute.offsetInPointCloudFile = this.byteSizeInput;

    // IMPORTANT: We assume that bit-encoded fields from the same bit group
    //            occupy 1 byte, no more.
    const attributeBitGroupName = pointAttribute.encodedInBits;
    if (!attributeBitGroupName)
    {
      // not bit-encoded, proceed normally

      this.byteSize += pointAttribute.byteSize;
      this.byteSizeInput += pointAttribute.byteSizeInput;
    }
    else if (attributeBitGroupName !== this.__lastAddedAttributeBitGroupName)
    {
      // is bit-encoded and is first of bit-encoded attributes that are stored
      // in the same byte

      this.byteSize += pointAttribute.byteSize;
      this.byteSizeInput += 1;
    }

    this.__lastAddedAttributeBitGroupName = attributeBitGroupName;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointAttributesInfo};
