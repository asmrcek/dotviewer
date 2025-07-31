import {
  COLOR_LASZ,
  COLOR_PACKED, getDefinitionForPointAttributeName,
  NORMAL,
  NORMAL_OCT16,
  NORMAL_SPHEREMAPPED,
  POINT_INDEX, PointAttribute,
  PointAttributeDefinition, PointAttributeNames,
} from "./PointAttributesDefinitions";
import {
  PointCloudFileFormats, SupportedFileFormatNames
} from "./PointCloudFileFormats";
import {PointCloudManifestFile} from "./PointCloudManifestFile";
import {
  classificationColoringWeightSelector,
  classificationFilteringActiveSelector,
  classificationFilterValuesDefSelector,
  colorColoringWeightSelector,
  colorFilteringActiveSelector,
  colorFilterRangeDefSelector,
  ColoringWeightSelector,
  edgeOfFlightLineColoringWeightSelector,
  edgeOfFlightLineFilteringActiveSelector,
  edgeOfFlightLineFilterValuesDefSelector,
  FilteringActiveSelector,
  FilterRangeDefSelector,
  FilterValuesDefSelector,
  heightColoringWeightSelector,
  heightFilteringActiveSelector, heightFilterRangeDefSelector,
  intensityColoringWeightSelector,
  intensityFilteringActiveSelector,
  intensityFilterRangeDefSelector,
  normalColoringWeightSelector,
  normalFilteringActiveSelector,
  normalFilterRangeDefSelector,
  numberOfReturnsColoringWeightSelector,
  numberOfReturnsFilteringActiveSelector,
  numberOfReturnsFilterValuesDefSelector,
  pointIndexColoringWeightSelector,
  pointIndexFilteringActiveSelector,
  pointIndexFilterRangeDefSelector,
  pointSourceIdColoringWeightSelector,
  pointSourceIdFilteringActiveSelector,
  pointSourceIdFilterRangeDefSelector,
  positionColoringWeightSelector,
  positionFilteringActiveSelector,
  positionFilterRangeDefSelector,
  returnNumberColoringWeightSelector,
  returnNumberFilteringActiveSelector,
  returnNumberFilterValuesDefSelector,
  scanAngleRankColoringWeightSelector,
  scanAngleRankFilteringActiveSelector,
  scanAngleRankFilterValuesDefSelector,
  scanDirectionFlagColoringWeightSelector,
  scanDirectionFlagFilteringActiveSelector,
  scanDirectionFlagFilterValuesDefSelector,
  userDataColoringWeightSelector,
  userDataFilteringActiveSelector,
  userDataFilterRangeDefSelector
} from "../../../store/selectors";
import {ThreeJsBufferInfos, ThreeJsBufferNames} from "./ThreeJsBufferInfo";
import {ThreeJsBufferNamesAndHeight} from "../../../store/state/types/visualization/visualizationTypes";

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains information about attributes of a point in the point cloud, as well
 * as total number of those attributes and total bytes occupied by them.
 * This information is vital for rendering and processing the point cloud
 * (e.g. thanks to it, we know at which place in node files are stored position
 * coordinates of the points etc.).
 *
 * Each point cloud can have different point attributes defined, so that's why
 * we need this class.
 *
 * IMPORTANT: Instance of this object is passed into web workers when a node
 * data files are processed. Due to the structure cloning algorithm that
 * workers use when transferring data from main thread to workers, functions
 * cannot be transferred. So you won't be able to use any functions in
 * code that runs in web worker. That's the reason why we didn't define any
 * getters and instead made all properties public.
 */
class PointAttributesInfo
{
  /**
   * Dictionary with information objects point attributes present in the
   * point cloud.
   */
  attributes: {[attributeName in PointAttributeNames]: PointAttribute} = {} as any;

  /**
   * Total number of bytes needed for data of 1 point. In other words, sum of
   * byte length of all point's attributes.
   *
   * Example:
   * Let's say we have three point attributes: POSITION_CARTESIAN, NORMAL, COLOR
   *
   * POSITION_CARTESIAN almost every time comprises of 3 numbers in float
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
   * Note that we were computing with bytes that attributes occupy in application,
   * not with "input" bytes that attribute occupy in node files!
   */
  byteSize = 0;

  /**
   * Similar to .byteSize, but related to the point cloud data (node) file -
   * i.e. number of bytes used for defining data of 1 point in the file.
   */
  byteSizeInput = 0;

  /**
   * Does the point cloud contain color information for points?
   */
  containsColors = false;

  /**
   * Does the point cloud contain normal vector information for points?
   */
  containsNormals = false;

  /**
   * Helper variable that contains the name of bit group into which the last
   * added attribute belongs. Used only by .add() method. Necessary for correct
   * parsing of bit encoded attributes.
   */
  private __lastAddedAttributeBitGroupName: string | null;

  /**
   * Actually, we can also call this "point cloud file format".
   */
  attributesFileFormat: SupportedFileFormatNames;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (pointCloudManifestFile: PointCloudManifestFile)
  {
    ///////////////////////////////////////////////////////////////
    // POINT ATTRIBUTES INFORMATION RETRIEVAL
    ///////////////////////////////////////////////////////////////

    let presentPointAttributesNames = pointCloudManifestFile.pointAttributes;

    let pointAttributesNamesToUse: PointAttributeNames[];

    if (presentPointAttributesNames)
    {
      // attributes explicitly defined, i.e. BIN file
      if (Array.isArray (presentPointAttributesNames))
      {
        // no need to do anything, just re-assign
        pointAttributesNamesToUse = presentPointAttributesNames;

        this.attributesFileFormat = "BIN";
      }
      // if it's not an array, then attributes are defined non-explicitly,
      // because the point cloud is in some standard format
      else
      {
        const standardFileFormatName = presentPointAttributesNames;

        switch (standardFileFormatName)
        {
          case PointCloudFileFormats.LAS.formatName:
          {
            this.attributesFileFormat = "LAS";
          }
            break;

          case PointCloudFileFormats.LAZ.formatName:
          {
            this.attributesFileFormat = "LAZ";
          }
            break;

          // no other standard file formats supported yet
          default:
          {
            throw new Error(`Unknown file format ${standardFileFormatName}, cannot init point attributes.`);
          }
        }

        switch (standardFileFormatName)
        {
          // ok, this may be a little bit misleading, but since LAS and LAZ are
          // same, we assign e.g. LAS object
          case PointCloudFileFormats.LAS.formatName:
          case PointCloudFileFormats.LAZ.formatName:
          {
            let laszAttributes: PointAttributeNames[];

            // no LAS/LAZ point format specified
            if (typeof pointCloudManifestFile.laszPointFormatId === "undefined")
            {
              const defaultAttributesFormatId = PointCloudFileFormats.LAS.attributesFormat.defaultAttributesFormat;

              laszAttributes = PointCloudFileFormats.LAS.attributesFormat[defaultAttributesFormatId];
            }
            // format specified, grab its attributes
            else
            {
              laszAttributes = PointCloudFileFormats.LAS.attributesFormat[pointCloudManifestFile.laszPointFormatId];
            }

            if (!laszAttributes)
            {
              throw new Error(`Unsupported point file format of LAS/LAZ. Point format id: ${pointCloudManifestFile.laszPointFormatId}`);
            }

            pointAttributesNamesToUse = laszAttributes;
          }
            break;
        }
      }

      // read attribute name from the passed array and fetch it's enum (information object)
      for (let pointAttributeName of pointAttributesNamesToUse)
      {
        const pointAttribute = getDefinitionForPointAttributeName (pointAttributeName);

        this._add (pointAttribute);

        // check if the current attribute has something to do with colors
        if (
          pointAttribute.attributeName === COLOR_PACKED.attributeName ||
          pointAttribute.attributeName === COLOR_LASZ.attributeName
        )
        {
          this.containsColors = true;
        }

        // check if the current attribute has something to do with normals
        if (
          pointAttribute.attributeName === NORMAL_SPHEREMAPPED.attributeName ||
          pointAttribute.attributeName === NORMAL_OCT16.attributeName ||
          pointAttribute.attributeName === NORMAL.attributeName
        )
        {
          this.containsNormals = true;
        }
      }

      // add point index attribute (it is not written in the point cloud
      // specification file, but we need that attribute for picking to work)
      this._add (POINT_INDEX);

      // Note: The addition of POINT_INDEX isn't important just for its obvious
      // purpose, but it's also necessary for ._add() to function correctly.
      // If the last added attribute would be a a member of a bit-encoded group,
      // and ._add() isn't called with a non-bit encoded attribute, then
      // the .byteSizeInput will not get incremented (++) by that one byte in
      // which bit-encoded attributes are encoded.
    }
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Checks if some point attribute in the point cloud has something to do
   * with color.
   *
   * @returns TRUE if point cloud has colors
   */
  hasColors ()
  {
    return this.containsColors;
  }

  /**
   * Checks if some point attribute is of the normal type, i.e. if it
   * contains information about normal vectors of the points.
   *
   * @returns TRUE if the point cloud contains normals
   */
  hasNormals ()
  {
    return this.containsNormals;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Adds a point attribute to the list of point cloud attributes and updates
   * other related information (number of occupied bytes by all point
   * attributes, number of point cloud attributes).
   *
   * @param pointAttributeDefinition    definition of a point attribute that should be "registered" as present in the point cloud
   */
  private _add (pointAttributeDefinition: PointAttributeDefinition)
  {
    // IMPORTANT: We assume that bit-encoded fields from the same bit group
    //            occupy 1 byte, no more.
    const attributeBitGroupName = pointAttributeDefinition.owningBitEncodedGroup;

    if (!attributeBitGroupName && this.__lastAddedAttributeBitGroupName)
    {
      // the current attribute is not bit-encoded, but the previous attribute
      // was and it was also last in its group -> add one byte to the total
      // size of byte input
      this.byteSizeInput++;
    }

    const pointAttribute: PointAttribute =
      {
        attributeDefinition: pointAttributeDefinition,

        // (the current value of byteSizeInput gives us offset of the attribute in
        // the point cloud file)
        offsetInPointRecordInsideNodeFiles: this.byteSizeInput,
      };

    // "register" point attribute
    this.attributes[pointAttributeDefinition.attributeName] = pointAttribute;

    // current attribute is not bit-encoded
    if (!attributeBitGroupName)
    {
      // increase byte input by its type size
      this.byteSizeInput += pointAttributeDefinition.byteSizeInput;
    }

    // Be aware that we increase this even for bit-encoded attributes, because
    // in application, we give each bit-encoded attribute its own byte
    // (so the pointAttributeDefinition.byteSize for bit-encoded will be usually 1)
    this.byteSize += pointAttributeDefinition.byteSize;

    this.__lastAddedAttributeBitGroupName = attributeBitGroupName;

    ////////////////////////////

    const bufferAssignedToPointAttribute = pointAttribute.attributeDefinition.bufferToUse;

    if (!bufferAssignedToPointAttribute.activePointAttribute)
    {
      // store link to the point attribute inside the buffer referenced by
      // the current point attribute
      bufferAssignedToPointAttribute.activePointAttribute = pointAttribute;
    }
    else
    {
      console.warn (`This is weird. Active point attribute for 
      buffer ${pointAttributeDefinition.bufferToUse.threeJsBufferName} is already 
      set to ${pointAttributeDefinition.bufferToUse.activePointAttribute.attributeDefinition.attributeName}, now 
      it will be overwritten to ${pointAttributeDefinition.attributeName}. 
      THIS IS PROBABLY WRONG - most likely error in point cloud 
      specification file. Check it.`);
    }
  }

  // TODO maybe kill .containsColor etc. and replace with calls to this method???
  isAttributePresent (pointAttributeDefinitionOrBufferName: PointAttributeDefinition | ThreeJsBufferNames)
  {
    ///////////////////////////////////////////////
    // SAFETY CHECKS AND TYPE NARROWING
    ///////////////////////////////////////////////

    if (!pointAttributeDefinitionOrBufferName)
    {
      return false;
    }

    if (typeof pointAttributeDefinitionOrBufferName === "string")
    {
      const bufferNameOfAttribute = pointAttributeDefinitionOrBufferName as ThreeJsBufferNames;

      Object.values (this.attributes).find ((pointAttribute: PointAttribute) =>
      {
        return (pointAttribute.attributeDefinition.bufferToUse.threeJsBufferName === bufferNameOfAttribute);
      });
    }
    else
    {
      const pointAttributeDefinition = (pointAttributeDefinitionOrBufferName as PointAttributeDefinition);

      return Boolean (this.attributes[pointAttributeDefinition.attributeName]);
    }

    // TODO delete? probably after we test the method
    //return Boolean (this.attributes[pointAttributeDefinition.attributeName]);
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Mapping between point attribute's three.js buffer names and their coloring
 * weight selectors.
 */
export const threeJsBufferNamesToColoringWeightSelectorMap = new Map<ThreeJsBufferNamesAndHeight, ColoringWeightSelector> (
  [

    // not used
    [ThreeJsBufferInfos.position.threeJsBufferName,
      positionColoringWeightSelector
    ],

    [ThreeJsBufferInfos.color.threeJsBufferName,
      colorColoringWeightSelector
    ],

    // not used
    [ThreeJsBufferInfos.pointIndex.threeJsBufferName,
      pointIndexColoringWeightSelector
    ],

    [ThreeJsBufferInfos.normal.threeJsBufferName,
      normalColoringWeightSelector
    ],

    [ThreeJsBufferInfos.intensity.threeJsBufferName,
      intensityColoringWeightSelector
    ],

    [ThreeJsBufferInfos.returnNumber.threeJsBufferName,
      returnNumberColoringWeightSelector
    ],

    [ThreeJsBufferInfos.numberOfReturns.threeJsBufferName,
      numberOfReturnsColoringWeightSelector
    ],

    [ThreeJsBufferInfos.scanDirectionFlag.threeJsBufferName,
      scanDirectionFlagColoringWeightSelector
    ],

    [ThreeJsBufferInfos.edgeOfFlightLine.threeJsBufferName,
      edgeOfFlightLineColoringWeightSelector
    ],

    [ThreeJsBufferInfos.classification.threeJsBufferName,
      classificationColoringWeightSelector
    ],

    [ThreeJsBufferInfos.scanAngleRank.threeJsBufferName,
      scanAngleRankColoringWeightSelector
    ],

    [ThreeJsBufferInfos.userData.threeJsBufferName,
      userDataColoringWeightSelector
    ],

    [ThreeJsBufferInfos.pointSourceId.threeJsBufferName,
      pointSourceIdColoringWeightSelector
    ],

    // special case
    ["height",
      heightColoringWeightSelector
    ],
  ],
);

export const threeJsBufferNamesToFilteringActiveSelectorMap = new Map<ThreeJsBufferNamesAndHeight, FilteringActiveSelector> (
  [

    // not used
    [ThreeJsBufferInfos.position.threeJsBufferName,
      positionFilteringActiveSelector
    ],

    // not used
    [ThreeJsBufferInfos.color.threeJsBufferName,
      colorFilteringActiveSelector
    ],

    // not used
    [ThreeJsBufferInfos.pointIndex.threeJsBufferName,
      pointIndexFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.normal.threeJsBufferName,
      normalFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.intensity.threeJsBufferName,
      intensityFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.returnNumber.threeJsBufferName,
      returnNumberFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.numberOfReturns.threeJsBufferName,
      numberOfReturnsFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.scanDirectionFlag.threeJsBufferName,
      scanDirectionFlagFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.edgeOfFlightLine.threeJsBufferName,
      edgeOfFlightLineFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.classification.threeJsBufferName,
      classificationFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.scanAngleRank.threeJsBufferName,
      scanAngleRankFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.userData.threeJsBufferName,
      userDataFilteringActiveSelector
    ],

    [ThreeJsBufferInfos.pointSourceId.threeJsBufferName,
      pointSourceIdFilteringActiveSelector
    ],

    ["height",
      heightFilteringActiveSelector,
    ],
  ],
);

export const threeJsBufferNamesToFilterRangeOrValuesDefSelectorMap = new Map<ThreeJsBufferNamesAndHeight, FilterRangeDefSelector | FilterValuesDefSelector> (
  [

    [ThreeJsBufferInfos.position.threeJsBufferName,
      positionFilterRangeDefSelector
    ],

    [ThreeJsBufferInfos.color.threeJsBufferName,
      colorFilterRangeDefSelector
    ],

    [ThreeJsBufferInfos.pointIndex.threeJsBufferName,
      pointIndexFilterRangeDefSelector
    ],

    [ThreeJsBufferInfos.normal.threeJsBufferName,
      normalFilterRangeDefSelector
    ],

    [ThreeJsBufferInfos.intensity.threeJsBufferName,
      intensityFilterRangeDefSelector
    ],

    [ThreeJsBufferInfos.returnNumber.threeJsBufferName,
      returnNumberFilterValuesDefSelector
    ],

    [ThreeJsBufferInfos.numberOfReturns.threeJsBufferName,
      numberOfReturnsFilterValuesDefSelector
    ],

    [ThreeJsBufferInfos.scanDirectionFlag.threeJsBufferName,
      scanDirectionFlagFilterValuesDefSelector
    ],

    [ThreeJsBufferInfos.edgeOfFlightLine.threeJsBufferName,
      edgeOfFlightLineFilterValuesDefSelector
    ],

    [ThreeJsBufferInfos.classification.threeJsBufferName,
      classificationFilterValuesDefSelector
    ],

    [ThreeJsBufferInfos.scanAngleRank.threeJsBufferName,
      scanAngleRankFilterValuesDefSelector
    ],

    [ThreeJsBufferInfos.userData.threeJsBufferName,
      userDataFilterRangeDefSelector
    ],

    [ThreeJsBufferInfos.pointSourceId.threeJsBufferName,
      pointSourceIdFilterRangeDefSelector
    ],

    ["height",
      heightFilterRangeDefSelector
    ],
  ],
);

////////////////////////////////////////////////////////////////////////////////

export {PointAttributesInfo};
