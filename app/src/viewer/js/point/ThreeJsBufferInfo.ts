import {
  PointAttribute,
  PointAttributeDefinition
} from "./PointAttributesDefinitions";

////////////////////////////////////////////////////////////////////////////////

/**
 * Defines WebGL buffer names (how they are stored in THREE.BufferGeometry and
 * references in shaders) and which point attribute they store.
 */
export type ThreeJsBufferInfo =
  {
    /**
     * Property under whose name this buffer info object is stored (if stored
     * under position property, then it will contain "position").
     */
    threeJsBufferName: ThreeJsBufferNames,

    /**
     * Tells us which point attribute is stored in the buffer.
     * Added dynamically (in PointAttributesInfo.ts). The thing is that we may
     * have multiple point attributes expressing the same thing (e.g.
     * COLOR_PACKED and COLOR_LASZ are both used for expressing colors; but
     * always only one of them /or neither/ is present in the point cloud) - all
     * those will use a same buffer (color in this example).
     */
    activePointAttribute?: PointAttribute,
  };

/**
 * List of names of three.js buffer attributes.
 *
 * @see ThreeJsBufferInfos
 * @see ThreeJsBufferInfo
 */
export type ThreeJsBufferNames =
  "position" |
  "color" |
  "pointIndex" |
  "normal" |
  "intensity" |
  "filler_1b" |
  "returnNumber" |
  "numberOfReturns" |
  "scanDirectionFlag" |
  "edgeOfFlightLine" |
  "classification" |
  "scanAngleRank" |
  "userData" |
  "pointSourceId";

/**
 * Mapping between (names of three.js WebGL buffer attributes) and (point
 * attributes in the point cloud).
 *
 * three.js WebGL buffer attribute = a value stored in
 * THREE.BufferGeometry.attributes object. Such value (it's BufferAttribute or
 * InterleavedBufferAttribute type) is keyed within THREE.BufferGeometry.attributes
 * by a string name (bufferToUse).
 *
 * This dictionary is used for initializing the THREE.BufferGeometry.attributes -
 * for example, POSITION_CARTESIAN has attached (in its definition)
 * the ThreeJsBufferInfos.position, which means that data of
 * POSITION_CARTESIAN point attribute will be stored in three.js attribute
 * buffer keyed "position".
 *
 * @see BufferGeometry.attributes
 */
export const ThreeJsBufferInfos: { [threeJsBufferName in ThreeJsBufferNames]: ThreeJsBufferInfo } =
  {
    ///////////////////////////
    // ALL FORMATS
    ///////////////////////////

    position:
      {
        threeJsBufferName: "position",
      },

    color:
      {
        threeJsBufferName: "color",
      },

    pointIndex:
      {
        threeJsBufferName: "pointIndex",
      },

    ///////////////////////////
    // BIN FORMAT
    ///////////////////////////

    normal:
      {
        threeJsBufferName: "normal",
      },

    ///////////////////////////
    // LAS / LAZ FORMAT
    ///////////////////////////

    // also BIN
    intensity:
      {
        threeJsBufferName: "intensity",
      },

    filler_1b:
      {
        threeJsBufferName: "filler_1b",
      },

    // (bit encoded)
    returnNumber:
      {
        threeJsBufferName: "returnNumber",
      },

    // (bit encoded)
    numberOfReturns:
      {
        threeJsBufferName: "numberOfReturns",
      },

    // (bit encoded)
    scanDirectionFlag:
      {
        threeJsBufferName: "scanDirectionFlag",
      },

    // (bit encoded)
    edgeOfFlightLine:
      {
        threeJsBufferName: "edgeOfFlightLine",
      },


    classification:
      {
        threeJsBufferName: "classification",
      },

    scanAngleRank:
      {
        threeJsBufferName: "scanAngleRank",
      },

    userData:
      {
        threeJsBufferName: "userData",
      },

    pointSourceId:
      {
        threeJsBufferName: "pointSourceId",
      }
  };
