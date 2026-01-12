
// (hardcoded defines for [DEV] follow)
//#define filter_intensity_weight 0.5
//#define filter_intensity_inverted false
//#define filter_intensity_rangeMin 0
//#define filter_intensity_rangeMax 255
//#define filter_returnNumber_weight 0
//#define filter_returnNumber_inverted false
//#define filter_returnNumber_rangeValue0 0
//#define filter_returnNumber_rangeValue1 1
//#define filter_returnNumber_rangeValue2 2
//#define filter_returnNumber_rangeValue3 3
//#define filter_returnNumber_rangeValue4 4
//#define filter_returnNumber_rangeValue5 5
//#define filter_returnNumber_rangeValue6 6
//#define filter_returnNumber_rangeValue7 7
//#define filter_classification_weight 0
//#define filter_classification_inverted false
//#define filter_classification_rangeValue0 0
//#define filter_classification_rangeValue1 1
//#define filter_classification_rangeValue2 2
//#define filter_classification_rangeValue3 3
//#define filter_classification_rangeValue4 4
//#define filter_classification_rangeValue5 5
//#define filter_classification_rangeValue6 6
//#define filter_classification_rangeValue7 7
//#define filter_classification_rangeValue8 8
//#define filter_classification_rangeValue9 9
//#define filter_classification_rangeValue10 10
//#define filter_classification_rangeValue11 11
//#define filter_classification_rangeValue12 12
//#define filter_classification_rangeValue13 13
//#define filter_classification_rangeValue14 14
//#define filter_classification_rangeValue15 15
//#define filter_pointSourceId_weight 0
//#define filter_pointSourceId_inverted false
//#define filter_pointSourceId_rangeMin 0
//#define filter_pointSourceId_rangeMax 65535
//#define filter_color_weight 1
//#define filter_intensity

////////////////////////////////////////////////////////////////////////////////

// Vertex shader for rendering the point cloud.

////////////////////////////////////////////////////////////////////////////////
// PRECISION DEFINITION
////////////////////////////////////////////////////////////////////////////////

// We have to define these if we're using RawShaderMaterial
precision highp float;
precision highp int;

//precision mediump float;
//precision mediump int;

////////////////////////////////////////////////////////////////////////////////
// HARD-CODED DEFINES
////////////////////////////////////////////////////////////////////////////////

#define MAX_CLIP_BOX_COUNT 10

////////////////////////////////////////////////////////////////////////////////
// --- ATTRIBUTES ---
////////////////////////////////////////////////////////////////////////////////

/////////////////////////
// ALL FORMATS
/////////////////////////

// Watch out for GLSL limits.
// Max safe number of vertex attributes is only 16!

// Note: position, color, normal don't need to be listed if we
//       use ShaderMaterial (they're added automatically)
//       However, we have switched to RawShaderMaterial, thus we need to list them here.
attribute vec3 position;
attribute vec3 color;
attribute vec3 normal;

// TODO verify that normals not passed when not present
// TODO make it so that we don't pass normal when in LAZ?

attribute vec4 indices;      // TODO [OLD, depr?]
attribute float  pointIndex; // (unique) index of the point [copied into varying float vPointIndex]

/////////////////////////
// LAS / LAZ FORMAT
/////////////////////////

attribute float  intensity;

// bit encoded fields
attribute float  returnNumber;
attribute float  numberOfReturns;
// TODO scan direction
// TODO edge of flight

attribute float  classification;
// TODO scan angle rank
// TODO user data
attribute float  pointSourceId;

////////////////////////////////////////////////////////////////////////////////
// --- UNIFORMS ---
////////////////////////////////////////////////////////////////////////////////

// GLSL limits on uniforms are pretty ok for us, somewhere around 200 uniforms.

// Since we are using RawShader material, we need to define following uniforms
// ourselves.
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
//uniform mat3 normalMatrix;

// Note: The following uniforms shall correspond to the .uniforms property
// of material which is using this shader

uniform float  screenWidth;          // rendering window width
uniform float  screenHeight;         // rendering window height
uniform float  spacing;              // octree spacing
uniform float  fov;                  // camera's field of view (in radians)
uniform float  near;                 // near plane of the camera
uniform float  far;                  // far plane of the camera
uniform float  opacity;              // [copies itself into varying float vOpacity]
uniform float  uHoveredPointIndex;   // (unique) index of the point currently under the mouse pointer
uniform int    uPickingPass;         // boolean flag indicating whether we shall make "picking pass" and render the point cloud in colors derived from point indices
uniform int    uUseSinglePointColor; // whether we shall use custom color for points
uniform vec3   uSinglePointColor;    // color used for coloring point cloud in a single color
uniform int    uDummyColorPass;

// (we do not use this define anymore, causes screen to flicker when
//  turning limitbox on/off)
//#if defined use_clip_box
    uniform mat4 clipBoxes[MAX_CLIP_BOX_COUNT]; // geometric definition of limit boxes
//#endif

uniform float  heightMin;       // minimum height appearing in the point cloud (for color type mode that visualizes height)
uniform float  heightMax;       // maximum height appearing in the point cloud (for color type mode that visualizes height)

//uniform float  minIntensity;    // minimum intensity appearing in the point cloud (for color type modes involving intensity)
//uniform float  maxIntensity;    // maximum intensity appearing in the point cloud (for color type modes involving intensity)

uniform float  pointSize;       // basis for point pixel size (fixed size points used this value, other modes take it into the account)
uniform float  minSize;         // minimum allowed point pixel size
uniform float  maxSize;         // maximum allowed point pixel size

// TODO it doesn't change, so it doesn't need to be uniform, can be baked
uniform float  octreeSize;
uniform float  clipBoxCount;    // number of active limit boxes

//uniform float level;  // currently off, weird results
//uniform float vnStart;// currently off, weird results

uniform sampler2D visibleNodes;       // data texture representing currently visible octree nodes
uniform sampler2D gradient;
// TODO rename?
uniform sampler2D classificationLUT;  // 256x1 data texture that maps classification values to colors
uniform sampler2D depthMap;           // texture representing scene rendered in colors depending on point distance from the camera

//uniform vec2 intensityRange;

uniform float intensityGamma;
uniform float intensityContrast;
uniform float intensityBrightness;

uniform float rgbGamma;
uniform float rgbContrast;
uniform float rgbBrightness;

uniform float transition;

uniform float wRGB;
uniform float wIntensity;
uniform float wElevation;
uniform float wClassification;
uniform float wReturnNumber;
uniform float wSourceId;

// [shadowmap]
//uniform mat4 uDepthMVP;            // texture with shadow map (depth rendered using RGBA packing)

////////////////////////////////////////////////////////////////////////////////
// --- VARYINGS ---
////////////////////////////////////////////////////////////////////////////////

// Watch out for GLSL limits. Max safe number of varyings is 30.

varying float  vOpacity;         // opacity of the point (doesn't apply for EDL and weighted splats) [from uniform float opacity]
varying vec3   vColor;           // color of the point (fragment)
varying float  vLinearDepth;     // for weighted splats; value of .z in camera space?
varying float  vLogDepth;        // for EDL
varying vec3   vViewPosition;    // to determine correct point size and for interpolation
varying float  vRadius;          // for weighted splats and interpolation

varying float  vPointIndex;      // (unique) index of the point
varying vec4   vPointIndexColor; // (unique) color based on the point index

// [shadowmap]
//varying vec4 ShadowCoord;      // coordinates of the current vertex transformed into the coordinate space of the light (from which we took shadow map)

////////////////////////////////////////////////////////////////////////////////
// UTILITY FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

//////////////////////////////////////////////////////
// FLOAT PACKING UTILITY FUNCTIONS
//////////////////////////////////////////////////////

/**
 * Packs float value into RGBA color.
 * In other words, it's storing a value in a vec4 which, when written to
 * an RGBA8 framebuffer (32-bit value) can be read as a vec4 and then
 * reconstituted into the same float that was given previously.
 *
 * @see https://stackoverflow.com/questions/9882716/packing-float-into-vec4-how-does-this-code-work
 */
vec4 pack_depth (const in float depth)
{
    const vec4 bit_shift = vec4( 256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0 );
    const vec4 bit_mask = vec4( 0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0 );
    vec4 res = mod( depth * bit_shift * vec4( 255 ), vec4( 256 ) ) / vec4( 255 );
    res -= res.xxyz * bit_mask;
    return res;
}

// (for debug)
//vec4 pack_depth24 (in float depth)
//{
//    // Constants
//    const vec3 scale  = vec3(1.0, 256.0, 65536.0);
//    const vec2 ogb    = vec2(65536.0, 256.0) / 16777215.0;
//    const float normal  = 256.0 / 255.0;
//
//    // Avoid Precision Errors
//    vec3 unit         = vec3(depth, depth, depth);
//    unit.gb             -= floor(unit.gb / ogb) * ogb;
//
//    // Scale Up
//    vec3 color        = unit * scale;
//
//    // Use Fraction to emulate Modulo
//    color               = fract(color);
//
//    // Normalize Range
//    color               *= normal;
//
//    // Mask Noise
//    color.rg            -= color.gb / 256.0;
//
//    return vec4(color.xyz, 0.0);
//}

//////////////////////////////////////////////////////
// ADAPTIVE POINT SIZE UTILITY FUNCTIONS
//////////////////////////////////////////////////////

#if (defined(adaptive_point_size) || defined(color_type_tree_depth))

    /**
     * Number of 1-bits up to inclusive index position.
     * Number is treated as if it were an integer in the range 0-255.
     * For Octree.
     */
    float numberOfOnes(float number, float index)
    {
        float tmp = mod (number, pow(2.0, index + 1.0));
        float numOnes = 0.0;

        for (float i = 0.0; i < 8.0; i++)
        {
            if (mod(tmp, 2.0) != 0.0)
            {
                numOnes++;
            }

            tmp = floor(tmp / 2.0);
        }

        return numOnes;
    }

    /**
     * Checks whether the bit at index is 1.
     * Number is treated as if it were an integer in the range 0-255.
     * For Octree.
     * (unfotunately, GLSL doesn't have bitshift operators, so we have to do
     * it like this)
     */
    bool isBitSet(float number, float index)
    {
        return mod(floor(number / pow(2.0, index)), 2.0) != 0.0;
    }

    // TODO I still don't fully understand this...
    /**
     * Finds the tree depth at the point position. For Octree.
     */
    float getLocalTreeDepth()
    {
        vec3 offset = vec3(0.0, 0.0, 0.0);

        float iOffset = 0.0;
        //float iOffset = vnStart; // gives weird results

        // (note: the new version of shaders assign uniform variable "level" here, but
        //  it's always 0, so no need to incorporate)
        float depth = 0.0;
        //float depth = level; // weird results

        //
        for (float i = 0.0; i <= 1000.0; i++) // no idea why 1000.0, probably if there was 1000 octree levels?
        {
            //float nodeSizeAtLevel = octreeSize  / pow(2.0, i + level + 0.0); // weird results
            float nodeSizeAtLevel = octreeSize  / pow(2.0, i);

            vec3 index3d = (position - offset) / nodeSizeAtLevel;
            index3d = floor(index3d + 0.5); // + 0.5 and floor because of rounding issues??? I think it's a common trick
            float index = 4.0*index3d.x + 2.0*index3d.y + index3d.z;

            // 2048.0 because visibility texture has width of 2048
            // 0.0 because visibility texture has height of 1 (so our y-coordinate is 0, i.e. the first and only row of the texture pixels)
            // TODO what if there are more than 2048 visible nodes... ? Can we handle it with 2048x1 texture? I'm not sure.
            vec4 value = texture2D(visibleNodes, vec2(iOffset / 2048.0, 0.0));

            // RED chanel has bitmask that stores visible children of the node
            // (which is probably iOffset-th in the .visibleNodes array in the main app)
            // * 255.0 converts from [0,1] in texture to [0,255] range
            float mask = value.r * 255.0;

            // now we check if index-th bit in mask number is flipped
            if (isBitSet(mask, index))
            {
                // if it is, it means that current node has i-th child that is visible
                // ... which means there are more visible child nodes at this position

                // old version, probably could cause problems if stored number
                // is bigger than 256 (see comments in JavaScript)
                //iOffset += (value.g * 255.0) + numberOfOnes(mask, index - 1.0);

                iOffset += (value.g * 255.0) * 256.0 + (value.b * 255.0) + numberOfOnes(mask, index - 1.0);

                //iOffset = iOffset + value.g * 255.0 + numberOfOnes(mask, index - 1.0);

                depth++;
            }
            else
            {
                // no more visible child nodes at this position

                // IMPORTANT:

                // I have no idea why, but when we do this, the application
                // crashes in Chrome. Maybe it's just my PC.
                //return depth;

                // TODO finally fixed chrome bug, so continue normally...

                // ... but if we do this, everything works :o)
                // (How did we found out? By experimenting a lot of hours..)
                if (depth == 0.0) return depth;
                if (depth != 0.0) return depth;
            }

            offset += (vec3(1.0, 1.0, 1.0) * nodeSizeAtLevel * 0.5) * index3d;
        }

        return depth;
    }

    float getPointSizeAttenuation()
    {
        return pow(1.9, getLocalTreeDepth());
    }

#endif

//////////////////////////////////////////////////////
// COLOR UTILITY FUNCTIONS
//////////////////////////////////////////////////////

/**
 * Computes contrast factor for the given contrast.
 *
 * @param   {float} contrast    value of the contrast
 * @returns {float}             computed contrast factor appropriate for the given contrast
 */
float getContrastFactor (float contrast)
{
    return (1.0158730158730156 * (contrast + 1.0)) / (1.0158730158730156 - contrast);
}

/**
 * Corrects (adjusts) the color depending on the configuration of gamma,
 * brightness and contrast.
 *
 * Note: Since color is modified by this operation, make sure you don't
 * inadvertently use it when color bears some information, e.g. during picking
 * pass.
 *
 * @param   {vec3}  inputColor      color that will be adjusted
 * @param   {float} gamma           gamma to be applied (value for default, i.e. no color adjustment, is 1)
 * @param   {float} brightness      brightness to be applied (0 for no color adjustment)
 * @param   {float} contrast        contrast to be applied (0 for no color adjustment)
 * @returns {vec3}                  adjusted color
 */
vec3 applyColorCorrection (vec3 inputColor, float gamma, float brightness, float contrast)
{
  vec3 rgb = inputColor;

      rgb = pow (rgb, vec3(gamma));
      rgb = rgb + brightness;
      rgb = (rgb - 0.5) * getContrastFactor(contrast) + 0.5;
      rgb = clamp(rgb, 0.0, 1.0);

      return rgb;
}

// List of attributes:
/*

X = ok
L = later
D = later, needs decoding
I = inherently, it's buffer attribute

I position
I color
L pointIndex
L normal
X intensity
X returnNumber
D numberOfReturns
D scanDirectionFlag
D edgeOfFlightLine
X classification
D scanAngleRank
D userData
X pointSourceId
*/

////////////////////////////////////////////////////////////////////////////////
// FILTERING
////////////////////////////////////////////////////////////////////////////////

// Filtering by attributes is controlled via several macros that are injected
// to the shader source by the application (the application injects the
// appropriate macros and their values depending on the filtering settings).
// We chose this approach rather than uniforms, since the number of uniforms
// could get pretty high. It has some drawbacks, mainly the coding is less
// comfortable (and of course shaders need to be recompiled whenever filtering
// settings are changed), but whatever.

// There are 2 ways how to filter an attribute. Either we can filter by range,
// that carried out by filterVertexRange() (e.g. is value in range [10,90]?), or
// we can filter by concrete, specified list of values (e.g. is value 12, 18,
// 26, or 90?)

// used by .filterVertexRange() and .filterVertexRangeValues(),
// it's a workaround around the fact that WebGL 1.0 shaders are required to
// use array with constant sizes. Increase if you want to support more values.
#define MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH 16

/**
 * Method used to filter vertex against specific values.
 *
 * @param   {float[]} rangeValues         array with values where we will search for the vertexValue
 * @param   {int}     rangeValuesLength   actual length of the rangeValues array (!!! must be always <= MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH)
 * @param   {bool}    inverted            whether the filtering runs in inverted mode or not
 * @param   {float}   vertexValue         vertex attribute value (i.e. value of returnNumber attribute for that vertex, value of classificatin attribute, ...)
 * @returns {bool}                        TRUE if vertex shall be kept (it passed the filtering), FALSE if it shall be thrown away (didn't pass the filtering)
 */
bool filterVertexRangeValues (float[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH] rangeValues, int rangeValuesLength, bool inverted, float vertexValue)
{
    // what boolean we should return when we find the value in the passed array
    // if filtering isn't inverted, we return TRUE when value is in the array
    // if filtering is inverted, we return FALSE when value is in the array
    bool filterPassBool = !inverted;

    for (int i = 0; i < MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH; i++)
    {
        if (i == rangeValuesLength) break;

        // vertex value is in the passed array
        if (vertexValue == rangeValues[i])
        {
            // if not inverted: vertex has passed, should be kept
            // if inverted: vertex hasn't passed, should be thrown away
            return filterPassBool;
        }
    }

  // if not inverted: vertex hasn't passed, should be thrown away
  // if inverted: vertex has passed, should be kept
  return !filterPassBool;
}

/**
 * Method used to filter vertex against a specified value range.
 *
 * Examples:
 *
 * rangeMin = 2.0
 * rangeMax = 7.0
 * inverted = false
 * vertexValue = 4.6
 * -> returns TRUE, because 4.6 is in the interval <2.0, 7.0>
 *
 * rangeMin = 64.0
 * rangeMax = 128.0
 * inverted = true
 * vertexValue = 100.0
 * -> returns FALSE, because 100.0 is in the interval <64.0, 128.0>
 * It would return TRUE only for a value that is in the
 * <-INFINITY, 64.0) or (128.0, INFINITY> intervals
 *
 * @param   {float} rangeMin        starting value of the interval (inclusive)
 * @param   {float} rangeMax        ending value of the interval (inclusive)
 * @param   {bool}  inverted        whether the filtering runs in inverted mode or not
 * @param   {float} vertexValue     vertex attribute value (i.e. value of returnNumber attribute for that vertex, value of classificatin attribute, ...)
 * @returns {bool}                  TRUE if vertex shall be kept (it passed the filtering), FALSE if it shall be thrown away (didn't pass the filtering)
 */
bool filterVertexRange (float rangeMin, float rangeMax, bool inverted, float vertexValue)
{
    bool filterPassBool = !inverted;

    if ((vertexValue >= rangeMin) && (vertexValue <= rangeMax))
    {
        // if not inverted: vertex has passed, should be kept
        // if inverted: vertex hasn't passed, should be thrown away
        return filterPassBool;
    }

    // if not inverted: vertex hasn't passed, should be thrown away
    // if inverted: vertex has passed, should be kept
    return !filterPassBool;
}

//////////////////////////////////////////////////////
// FILTERING BY: INTENSITY (range)
//////////////////////////////////////////////////////

// Intensity is of unsigned short type (2B), so it can have values
// from 0 to 65535. We use range filtering for attribute like this that have
// very large span of values.

// In order for attribute to be filtered (and take part in composite coloring),
// the following macro must be defined (here we show it on intensity - for other
// attributes, the macro will be obviously named differently).
// The macro is defined if and only if weight of the attribute isn't 0.
// Note: We don't define this macro (and others) ourselves in the shader!
//       The application takes care of that (since it depends on UI).
//       We leave it here for demonstration/documentation purposes.
//#define filter_intensity

// These macros directly map to the filtering settings of the particular
// attribute. It tells us whether the filtering should be inverted and what
// the range for filtering is.
//#define filter_intensity_inverted false
//#define filter_intensity_rangeMin 0
//#define filter_intensity_rangeMax 255

// This macro is not needed for filtering, it's for coloring vertices that
// successfully pass filtering. However, since filtering and coloring are
// tightly coupled together, we mention it here.
// It has value between 0 and 1 and determines
// how much the color of the attribute will influence the final color of
// the vertex in composite coloring, e.g. 0.6 means that 60% of the final
// vertex color depends on color of this attribute.
// (if the weight != 0, then filter_intensity macro is defined, otherwise not)
//#define filter_intensity_weight 0.6

// This is the function that will filter vertices by intensity attribute,
// using filtering by range. Note that all that needs to be done in this
// function is to pass correct macros as arguments into our generic function
// for range filtering.

#ifdef filter_intensity
/**
* Filters the vertex based on its intensity value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_intensity (float intensity)
{
    // TODO dont forget to modify intensity min and max so it match rangeMin and rangeMax, otherwise the vertices that are filtered positively may not be colored enough to be distinguishable
    return filterVertexRange
    (
      float(filter_intensity_rangeMin),
      float(filter_intensity_rangeMax),
      bool (filter_intensity_inverted),
      intensity
    );
}
#endif

//////////////////////////////////////////////////////
// FILTERING BY: RETURN NUMBER (values)
//////////////////////////////////////////////////////

// Return number attribute is 3b, so it can only have 8 values,
// i.e. 0 to 7. We don't use range filtering for attribute like this that have
// small range of possible values, since it's likely that range filtering would
// not be sufficient for the user (because range filtering can only filter
// continuous value intervals like [2,5]). It's possible to set which concrete
// values of the attribute will pass the filtering.
// We must do it in a round-about way though, because WebGL 1
// shaders (to be more precise, GLSL ES 2.0 or whatever it is) have some
// limitations about arrays - the size must be compile-time constant, and we
// cannot use array initializer. In other words, this isn't possible:
// float[] arr = float[](0.0, 1.0, 2.0);

// TODO cast to float not in function bodies, but in macros
// we'll define 8 macros - each for one possible value of the attribute, i.e.
// 0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0
// However, note that even though the macro names contain numbers 0 to 7,
// the actual macro values needn't be from 0.0 to 7.0, they can be
// anything other! For example: 14.0, 18.0, -26.0, 125.0, 26.0, 29.0, 30.0, 2.0
// The values of macros are then used to fill an array in which we will search
// for the equality with given value.
//#define filter_returnNumber_rangeValue0 0.0
//#define filter_returnNumber_rangeValue1 1.0
//#define filter_returnNumber_rangeValue2 2.0
//#define filter_returnNumber_rangeValue3 3.0
//#define filter_returnNumber_rangeValue4 4.0
//#define filter_returnNumber_rangeValue5 5.0
//#define filter_returnNumber_rangeValue6 6.0
//#define filter_returnNumber_rangeValue7 7.0

// This is the function that will filter vertices by intensity attribute,
// using filtering by specific values. We need to create an array that holds
// the specific values and pass that, along with correct macros and stuff,
// as arguments into our generic function for values filtering.

#ifdef filter_returnNumber
/**
* Filters the vertex based on its return number value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_returnNumber (float returnNumber)
{
    // create a "big" array, it doesn't matter that not all slots will be used
    float rangeValues[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH];

    // fill the "big" array with macro values - it's ugly, cumbersome, but what
    // can we do!
    // Note that, at least, we use a helper function to generate the code and
    // don't write it ourselves.

    #ifdef filter_returnNumber_rangeValue0
        rangeValues[0] = float(filter_returnNumber_rangeValue0);
    #endif


    #ifdef filter_returnNumber_rangeValue1
        rangeValues[1] = float(filter_returnNumber_rangeValue1);
    #endif


    #ifdef filter_returnNumber_rangeValue2
        rangeValues[2] = float(filter_returnNumber_rangeValue2);
    #endif


    #ifdef filter_returnNumber_rangeValue3
        rangeValues[3] = float(filter_returnNumber_rangeValue3);
    #endif


    #ifdef filter_returnNumber_rangeValue4
        rangeValues[4] = float(filter_returnNumber_rangeValue4);
    #endif


    #ifdef filter_returnNumber_rangeValue5
        rangeValues[5] = float(filter_returnNumber_rangeValue5);
    #endif


    #ifdef filter_returnNumber_rangeValue6
        rangeValues[6] = float(filter_returnNumber_rangeValue6);
    #endif


    #ifdef filter_returnNumber_rangeValue7
        rangeValues[7] = float(filter_returnNumber_rangeValue7);
    #endif

    int rangeValuesLength = 8;

    // now we pass the array that we filled with values to the generic
    // function for filtering by specified values;
    // also don't forget to pass correct macro value for inversion flag
    return filterVertexRangeValues (rangeValues, rangeValuesLength, bool (filter_returnNumber_inverted), returnNumber);
}
#endif

//////////////////////////////////////////////////////
// FILTERING BY: NUMBER OF RETURNS (values)
//////////////////////////////////////////////////////

///**
//* Filters the vertex based on its number of returns value.
//*
//* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
//*/
//bool filterVertex_numberOfReturns (float numberOfReturns)
//{
//// TODO [untested]
//    float rangeValues[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH];
//
//    #ifdef filter_numberOfReturns_rangeValue0
//        rangeValues[0] = float(filter_numberOfReturns_rangeValue0);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue1
//        rangeValues[1] = float(filter_numberOfReturns_rangeValue1);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue2
//        rangeValues[2] = float(filter_numberOfReturns_rangeValue2);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue3
//        rangeValues[3] = float(filter_numberOfReturns_rangeValue3);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue4
//        rangeValues[4] = float(filter_numberOfReturns_rangeValue4);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue5
//        rangeValues[5] = float(filter_numberOfReturns_rangeValue5);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue6
//        rangeValues[6] = float(filter_numberOfReturns_rangeValue6);
//    #endif
//
//
//    #ifdef filter_numberOfReturns_rangeValue7
//        rangeValues[7] = float(filter_numberOfReturns_rangeValue7);
//    #endif
//
//    int rangeValuesLength = 8;
//
//    // now we pass the array that we filled with values to the generic
//    // function for filtering by specified values;
//    // also don't forget to pass correct macro value for inversion flag
//    return filterVertexRangeValues (rangeValues, rangeValuesLength, bool(filter_numberOfReturns_inverted), numberOfReturns);
//}
//#endif

//////////////////////////////////////////////////////
// FILTERING BY: SCAN DIRECTION FLAG (values)
//////////////////////////////////////////////////////

#ifdef filter_scanDirectionFlag
/**
* Filters the vertex based on its scan direction flag value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_scanDirectionFlag (float scanDirectionFlag)
{
// TODO [untested]
    float rangeValues[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH];


    #ifdef filter_scanDirectionFlag_rangeValue0
        rangeValues[0] = float(filter_scanDirectionFlag_rangeValue0);
    #endif


    #ifdef filter_scanDirectionFlag_rangeValue1
        rangeValues[1] = float(filter_scanDirectionFlag_rangeValue1);
    #endif


    int rangeValuesLength = 2;

    return filterVertexRangeValues (rangeValues, rangeValuesLength, bool(filter_scanDirectionFlag_inverted), scanDirectionFlag);
}
#endif

//////////////////////////////////////////////////////
// FILTERING BY: EDGE OF FLIGHT LINE (values)
//////////////////////////////////////////////////////

#ifdef filter_edgeOfFlightLine
/**
* Filters the vertex based on its edge of flight line value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_edgeOfFlightLine (float edgeOfFlightLine)
{
// TODO [untested]
    float rangeValues[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH];


    #ifdef filter_edgeOfFlightLine_rangeValue0
        rangeValues[0] = float(filter_edgeOfFlightLine_rangeValue0);
    #endif


    #ifdef filter_edgeOfFlightLine_rangeValue1
        rangeValues[1] = float(filter_edgeOfFlightLine_rangeValue1);
    #endif


    int rangeValuesLength = 2;

    return filterVertexRangeValues (rangeValues, rangeValuesLength, bool(filter_edgeOfFlightLine_inverted), edgeOfFlightLine);
}
#endif

// TODO generate other filter-by methods: number of returns, scan direction, edge of flight

//////////////////////////////////////////////////////
// FILTERING BY: CLASSIFICATION (values)
//////////////////////////////////////////////////////

#ifdef filter_classification
bool filterVertex_classification (float classification)
{
    float rangeValues[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH];


    #ifdef filter_classification_rangeValue0
        rangeValues[0] = float(filter_classification_rangeValue0);
    #endif


    #ifdef filter_classification_rangeValue1
        rangeValues[1] = float(filter_classification_rangeValue1);
    #endif


    #ifdef filter_classification_rangeValue2
        rangeValues[2] = float(filter_classification_rangeValue2);
    #endif


    #ifdef filter_classification_rangeValue3
        rangeValues[3] = float(filter_classification_rangeValue3);
    #endif


    #ifdef filter_classification_rangeValue4
        rangeValues[4] = float(filter_classification_rangeValue4);
    #endif


    #ifdef filter_classification_rangeValue5
        rangeValues[5] = float(filter_classification_rangeValue5);
    #endif


    #ifdef filter_classification_rangeValue6
        rangeValues[6] = float(filter_classification_rangeValue6);
    #endif


    #ifdef filter_classification_rangeValue7
        rangeValues[7] = float(filter_classification_rangeValue7);
    #endif


    #ifdef filter_classification_rangeValue8
        rangeValues[8] = float(filter_classification_rangeValue8);
    #endif


    #ifdef filter_classification_rangeValue9
        rangeValues[9] = float(filter_classification_rangeValue9);
    #endif


    #ifdef filter_classification_rangeValue10
        rangeValues[10] = float(filter_classification_rangeValue10);
    #endif


    #ifdef filter_classification_rangeValue11
        rangeValues[11] = float(filter_classification_rangeValue11);
    #endif


    #ifdef filter_classification_rangeValue12
        rangeValues[12] = float(filter_classification_rangeValue12);
    #endif


    #ifdef filter_classification_rangeValue13
        rangeValues[13] = float(filter_classification_rangeValue13);
    #endif


    #ifdef filter_classification_rangeValue14
        rangeValues[14] = float(filter_classification_rangeValue14);
    #endif


    #ifdef filter_classification_rangeValue15
        rangeValues[15] = float(filter_classification_rangeValue15);
    #endif


    int rangeValuesLength = 16;

    return filterVertexRangeValues (rangeValues, rangeValuesLength, bool(filter_classification_inverted), classification);
}
#endif

//////////////////////////////////////////////////////
// FILTERING BY: SCAN ANGLE RANK (range)
//////////////////////////////////////////////////////

#ifdef filter_scanAngleRank
/**
* Filters the vertex based on its scan angle rank value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_scanAngleRank (float scanAngleRank)
{
  // TODO [untested]

    return filterVertexRange
    (
      float(filter_scanAngleRank_rangeMin),
      float(filter_scanAngleRank_rangeMax),
      bool (filter_scanAngleRank_inverted),
      scanAngleRank
    );
}
#endif

//////////////////////////////////////////////////////
// FILTERING BY: USER DATA (range)
//////////////////////////////////////////////////////

#ifdef filter_userData
/**
* Filters the vertex based on its scan angle rank value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_userData (float userData)
{
  // TODO [untested]

    return filterVertexRange
    (
      float(filter_userData_rangeMin),
      float(filter_userData_rangeMax),
      bool (filter_userData_inverted),
      userData
    );
}
#endif

//////////////////////////////////////////////////////
// FILTERING BY: POINT SOURCE ID (range)
//////////////////////////////////////////////////////

#ifdef filter_pointSourceId
/**
* Filters the vertex based on its scan angle rank value.
*
* @returns {bool} TRUE if the vertex passed the filtering, FALSE if it didn't pass
*/
bool filterVertex_pointSourceId (float pointSourceId)
{
  // TODO [untested]

    return filterVertexRange
    (
      float(filter_pointSourceId_rangeMin),
      float(filter_pointSourceId_rangeMax),
      bool (filter_pointSourceId_inverted),
      pointSourceId
    );
}
#endif

////////////////////////////////////////////////////////////////////////////////
// VISUALIZATION
////////////////////////////////////////////////////////////////////////////////

// Notice that we wrap some computeColor_ function by
// something like #ifdef filter_intensity_weight, that's because when a
// weight define is defined for an attribute, then that attribute exists
// in the point cloud. It would be more "clearer" to do #ifdef filter_intensity,
// but then those functions wouldn't be available if filtering for that
// attribute isn't turned on; we would always need to use composite color mode.
// We actually always use composite color mode in production version, but
// we want to retain the ability to set color mode explicitly, for [DEV].
// That's why we need to use #ifdef filter_intensity_weight, so that functions
// are defined even if filtering is off for that attribute.

/////////////////////////////////////////
// COLOR BY ATTRIBUTES
/////////////////////////////////////////

vec3 computeColor_color()
{
    if (uUseSinglePointColor == 1)
    {
      return uSinglePointColor;
    }
    else
    {
      return color;
    }

    //return vec3(0.0,1.0,0.0);
}

vec3 computeColor_normal()
{
    return (modelMatrix * vec4(normal, 0.0)).xyz;
}

#ifdef filter_intensity_weight
vec3 computeColor_intensity()
{
    // initialize min and max value for intensity color according
    // to the option
    #if (filter_intensity_interpolateVisualizationToFilterRange == 1)
        float minValue = float(filter_intensity_rangeMin);
        float maxValue = float(filter_intensity_rangeMax);
    #else
        float minValue = float(filter_intensity_rangeMinDataType);
        float maxValue = float(filter_intensity_rangeMaxDataType);
    #endif

    float w = (intensity - minValue) / (maxValue - minValue);

    vec3 irgb = vec3 (w,w,w);

    return irgb;

    // old code:
    // TODO turned off for debug
          //float w = (intensity - minIntensity) / (maxIntensity - minIntensity);
          // TODO intensity is not displaying correctly, maybe normalization when passing into the GLSL is the culprit?
          // TODO yeah thats probably it, we did not set normalize flag, see PointCloudAttributesInfo.js
          //float w = intensity / maxIntensity;

          //vColor = vec3 (w, w, w);

}
#endif

#ifdef filter_returnNumber_weight
vec3 computeColor_returnNumber()
{
    // TODO revise

    // if only one return, then there couldn't be multiple return numbers
    if (numberOfReturns == 1.0)
    {
        // yellow
        return vec3(1.0, 1.0, 0.0);
    }
    // more returns -> multiple return numbers
    else
    {
        if (returnNumber == 1.0)
        {
            return vec3(1.0, 0.0, 0.0);
        }
        else if (returnNumber == numberOfReturns)
        {
            return vec3(0.0, 0.0, 1.0);
        }
        else
        {
            return vec3(0.0, 1.0, 0.0);
        }
    }
}
#endif

// TODO computeColor_numberOfReturns()
// TODO computeColor_scanDirectionFlag()
// TODO computeColor_edgeOfFlightLine()

#ifdef filter_classification_weight
/**
 * Retrieves color corresponding to the classification of the point.
 */
vec3 computeColor_classification()
{
    // compute coordinates into the classification lookup table (texture)
    // classification is an integer (well it's a float but it represents int),
    // we have 255 possible classification values, so by dividing we get
    // the x-coordinate of pixel where the color for the classification is stored
    // y-coordinate is always 0, since the texture is 256x1
    vec2 uv = vec2(classification / 255.0, 0);

    // lookup color for the classification of the point (fragment)
    vec4 classificationColor = texture2D(classificationLUT, uv);

    // don't know why, but it was in the original shader... it's probably
    // just application of alpha, since we retrieved the color from RGBA image?
    vec3 classificationFinalColor = classificationColor.a * classificationColor.rgb;

    return classificationFinalColor;

    // old code:
    //        float c = mod(classification, 16.0);
    //        vec2 uv = vec2(c / 255.0, 0.5);
    //        vColor = texture2D(classificationLUT, uv).rgb;
}
#endif

// TODO computeColor_scanAngleRank()
// TODO computeColor_userData()

#ifdef filter_pointSourceId_weight
vec3 computeColor_pointSourceId()
{
    // TODO incorporate interpolateVisualizationToFilterRange

    float w = mod(pointSourceId, 10.0) / 10.0;

    return texture2D(gradient, vec2(w,1.0 - w)).rgb;
}
#endif

/////////////////////////////////////////
// COLOR BY NON-ATTRIBUTES
/////////////////////////////////////////

#ifdef filter_height_weight
vec3 computeColor_height()
{
// TODO incorporate interpolateVisualizationToFilterRange

    vec4 world = modelMatrix * vec4( position, 1.0 );
    // TODO new version has world.z here, but it doesn't work (they have probably flipped y/z in main JS files)
    float w = (world.y - heightMin) / (heightMax-heightMin);
    vec3 cElevation = texture2D(gradient, vec2(w,1.0-w)).rgb;

    return cElevation;
}
#endif

#ifdef filter_colorHeight_weight
vec3 computeColor_colorHeight()
{
// TODO incorporate interpolateVisualizationToFilterRange

// TODO wtf is transition?
            vec3 cHeight = computeColor_height();
            return (1.0 - transition) * computeColor_color() + transition * cHeight;
}
#endif

#ifdef filter_intensityGradient_weight
vec3 computeColor_intensityGradient()
{
//  float w = (intensity - minIntensity) / maxIntensity;
//          return texture2D(gradient, vec2(w,1.0-w)).rgb;

    #if (filter_intensityGradient_interpolateVisualizationToFilterRange == 1)
        float minValue = float(filter_intensity_rangeMin);
        float maxValue = float(filter_intensity_rangeMax);
    #else
        float minValue = float(filter_intensity_rangeMinDataType);
        float maxValue = float(filter_intensity_rangeMaxDataType);
    #endif

  float w = (intensity - minValue) / maxValue;

  return texture2D(gradient, vec2(w,1.0-w)).rgb;
}
#endif


// TODO watch out, its vec4
vec4 computeColor_pointIndex()
{
  // TODO incorporate interpolateVisualizationToFilterRange
  return pack_depth(pointIndex);
}

vec3 computeColor_depth (float linearDepth)
{
// TODO just assign vLinearDepth?
        //float linearDepth = -mvPosition.z;
        float expDepth = (gl_Position.z / gl_Position.w) * 0.5 + 0.5;

        // saves linear depth into RED, exponential into GREEN
        return vec3(linearDepth, expDepth, 0.0);
}

#if (defined(adaptive_point_size) || defined(color_type_tree_depth))
    vec3 computeColor_treeDepth()
    {
      float depth = getLocalTreeDepth();
            //float w = depth / 10.0;
            float w = depth / 5.0;
            return texture2D(gradient, vec2(w,1.0-w)).rgb;
    }
#endif

///////////////////////////////////////////////////////
// COMPOSITE COLOR FUNCTION
///////////////////////////////////////////////////////

// When using composite coloring, color of the vertex doesn't depend on a color
// of a single attribute; instead, it depends on colors of multiple attributes.
// How much each attribute contributes to the vertex color is expressed by
// its weight, which is a number between 0 and 1. Moreover, weights across all
// filtered attributes (i.e. those which should be visualized) must sum to 1.
// The fact that an attribute is visualized is expressed by defining a macro
// like "filter_color". As you can see, the macro has a filter word in its name,
// not visualization - that's because filtering and (composite coloring)
// visualization are tightly coupled; it holds that we're filtering if and only
// if we're using composite coloring (in other words, when we're filtering, we're
// using composite coloring, and vice versa, i.e. when we're using composite
// coloring, we're filtering).
// Additionally, it holds that filter_color and similar macros are defined if
// and only if weight of the attribute (e.g. filter_color_weight) isn't 0.
// It's a responsibility of the application to detect that weight isn't 0 and
// define the filter_color and similar macros.
// Ideally we would just check if the value of a weight macro isn't 0, but
// unfortunately, preprocessor doesn't allow for float expressions, so we must
// have the filter_color macro defined (or undefined) to know whether the weight
// isn't 0 (and we should filter and visualize), or whether it is 0 (and we
// shouldn't filter and visualize).

//#define filter_color
//#define filter_color_weight 0.7
//
//#define filter_height
//#define filter_height_weight 0.3
//
//#define filter_returnNumber_weight 0.0
//#define filter_pointSourceId_weight 0.0
//#define filter_classification_weight 0.0

vec3 computeColor_composite()
{
    vec3 finalColor;

    // TODO what if no attr is filtered, i.e. no attr displayed? maybe forbid from UI so it cannot happen

    //////////////////////////////////////
    // COLOR BY ATTRIBUTES
    //////////////////////////////////////

    #ifdef filter_color
        finalColor += float(filter_color_weight) * computeColor_color();
    #endif

    // TODO normal
    #ifdef filter_normal
        finalColor += float(filter_normal_weight) * computeColor_normal();
    #endif

    #ifdef filter_intensity
        finalColor += float(filter_intensity_weight) * computeColor_intensity();
    #endif

    #ifdef filter_returnNumber
        finalColor += float(filter_returnNumber_weight) * computeColor_returnNumber();
    #endif

    // TODO number of returns
    // TODO scan direction flag
    // TODO edge of flight line

    #ifdef filter_classification
        finalColor += float(filter_classification_weight) * computeColor_classification();
    #endif

    // TODO scan angle rank
    // TODO user data

    // TODO watch out for correct attr name
    #ifdef filter_pointSourceId
        finalColor += float(filter_pointSourceId_weight) * computeColor_pointSourceId();
    #endif

    //////////////////////////////////////
    // COLOR BY NON-ATTRIBUTES
    //////////////////////////////////////

    #ifdef filter_height
        finalColor += float(filter_height_weight) * computeColor_height();
    #endif

    #ifdef filter_color_height
        finalColor += float(filter_color_height_weight) * computeColor_colorHeight();
    #endif

    #ifdef filter_intensityGradient
         finalColor += float(filter_intensityGradient_weight) * computeColor_intensityGradient();
    #endif

    // Note: other color types, like point index etc., never part in
    // composite coloring, because their color information encode data.

    return finalColor;
}

//// (this mixes color from all attributes)
//vec3 getCompositeColorOld()
//{
//    vec3 c;
//    float w = 0.0;
//
//// ok
//    c += wRGB * computeColor_color();
//    w += wRGB;
//
//// ok
//    //c += wIntensity * getIntensity() * vec3(1.0, 1.0, 1.0);
//    c += wIntensity * computeColor_intensity();
//    w += wIntensity;
//
//    c += wElevation * computeColor_height();
//    w += wElevation;
//
//// ok
//    c += wReturnNumber * computeColor_returnNumber();
//    w += wReturnNumber;
//
//// ok
//    c += wSourceId * computeColor_pointSourceId();
//    w += wSourceId;
//
//// ok
//    vec4 cl = wClassification * computeColor_classification();
//    c += cl.a * cl.rgb;
//    w += wClassification * cl.a;
//
//    c = c / w;
//
//    // discard the point if weights sum to zero
//    if (w == 0.0)
//    {
//        gl_Position = vec4(100.0, 100.0, 100.0, 0.0);
//    }
//
//    return c;
//}

////////////////////////////////////////////////////////////////////////////////
// CLIPPING
////////////////////////////////////////////////////////////////////////////////

#define CLIP_CURRENT_VERTEX_OUT 0
#define KEEP_CURRENT_VERTEX 1
#define HIGHLIGHT_CURRENT_VERTEX 2

/**
 * Resolves clipping of the current vertex depending on the clipping mode.
 * It either discard the vertex, keeps it or keeps it and highlights it.
 *
 * @param   {bool} insideSomeClipBox    whether the current vertex is inside any limitbox
 * @returns {int}                       CLIP_CURRENT_VERTEX_OUT, KEEP_CURRENT_VERTEX or HIGHLIGHT_CURRENT_VERTEX
 */
int resolveClipping (bool insideSomeClipBox)
{
    // vertex is inside of some clipbox
    if (insideSomeClipBox)
    {
        // shall we highlight vertices that are inside some clipbox?
        #if defined (clip_highlight_inside)
            // green-highlight
            //vColor.g += 0.5;
            return HIGHLIGHT_CURRENT_VERTEX;
        // shall we clip (kill) vertices that are inside some clipbox?
        #elif defined (clip_inside)
            //gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
            return CLIP_CURRENT_VERTEX_OUT;
        #endif
    }
    // vertex is outside of all clipboxes
    else
    {
        // shall we clip (kill) vertices that are outside of all clipboxes?
        #if defined (clip_outside)
            // by setting position outside of the [-1,-1,-1] to [1,1,1] cube,
            // the vertex is clipped out by WebGL and fragment shader is
            // never run for it
            //gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
            return CLIP_CURRENT_VERTEX_OUT;
        #endif
    }

    return KEEP_CURRENT_VERTEX;
}

/**
 * Performs clipping by limitboxes.
 *
 * @param   {int}   cntClipBoxes    number of limitboxes
 * @returns {int}                   CLIP_CURRENT_VERTEX_OUT, KEEP_CURRENT_VERTEX or HIGHLIGHT_CURRENT_VERTEX
 */
int clipByLimitboxes (int cntClipBoxes)
{
    // is the vertex inside any clipbox?
    bool insideAny = false;

    // (note: because of the GLSL limitation, we must iterate to
    // constant expression, however number of clipboxes is not a constant
    // expression. So we do the classic trick and iterate to a high
    // number and then break on the desired count)
    for (int i = 0; i < MAX_CLIP_BOX_COUNT; i++)
    {
        if (i == cntClipBoxes)
        {
            break;
        }

        vec4 clipPosition = clipBoxes[i] * modelMatrix * vec4(position, 1.0);

        // check if the vertex is inside the clipbox (check each axis),
        // (we short-circuit using "inside &&" if some axis gave positive result)
        bool inside =      (-0.5 <= clipPosition.x) && (clipPosition.x <= 0.5);
        inside = inside && (-0.5 <= clipPosition.y) && (clipPosition.y <= 0.5);
        inside = inside && (-0.5 <= clipPosition.z) && (clipPosition.z <= 0.5);

        insideAny = (insideAny || inside);
    }

    return resolveClipping (insideAny);
}

/////////////////////////////////////////////////////////////
// CLIPPING (FILTERING) - BY ATTRIBUTES
/////////////////////////////////////////////////////////////

/**
 *
 * @returns {boolean}  TRUE if vertex shall be kept, FALSE if it shall be clipped out
 */
bool clipByAttributes()
{
    #ifdef filter_intensity
    if (!filterVertex_intensity (intensity))
    {
      return false;
    }
    #endif

    #ifdef filter_returnNumber
    if (!filterVertex_returnNumber (returnNumber))
    {
      return false;
    }
    #endif

    #ifdef filter_numberOfReturns
    if (!filterVertex_numberOfReturns (numberOfReturns))
    {
      return false;
    }
    #endif

    #ifdef filter_scanDirectionFlag
    if (!filterVertex_scanDirectionFlag (scanDirectionFlag))
    {
      return false;
    }
    #endif

    #ifdef filter_edgeOfFlightLine
    if (!filterVertex_edgeOfFlightLine (edgeOfFlightLine))
    {
      return false;
    }
    #endif

    #ifdef filter_classification
    if (!filterVertex_classification (classification))
    {
      return false;
    }
    #endif

    #ifdef filter_scanAngleRank
    if (!filterVertex_scanAngleRank (scanAngleRank))
    {
      return false;
    }
    #endif

    #ifdef filter_userData
    if (!filterVertex_userData (userData))
    {
      return false;
    }
    #endif

    #ifdef filter_pointSourceId
    if (!filterVertex_pointSourceId (pointSourceId))
    {
      return false;
    }
    #endif

    // TODO possibly call functions to filter by height, pointIndex, etc.

    return true;
}

////////////////////////////////////////////////////////////////////////////////
// COLOR COMPUTATION
////////////////////////////////////////////////////////////////////////////////



////////////////////////////////////////////////////////////////////////////////
// MAIN
////////////////////////////////////////////////////////////////////////////////

// as default, use color correction (gamma etc.)
#define USE_COLOR_CORRECTION

void main()
{
    ////////////////////////////////////////////////////////////////////////////
    // POSITION RELATED VARYINGS
    ////////////////////////////////////////////////////////////////////////////

    vec4 worldPosition = modelMatrix * vec4(position, 1.0);

    vec4 mvPosition    = modelViewMatrix * vec4(position, 1.0);

    gl_Position = projectionMatrix * mvPosition;

    // [shadowmap] dunno with what multiply... modelMatrix? nothing? modelViewMatrix?
    //ShadowCoord = uDepthMVP * modelMatrix * vec4(position,1.0);

    ////////////////////////////////////////////////////////////////////////////
    // CLIPPING (LIMITBOX)
    ////////////////////////////////////////////////////////////////////////////

    // the use_clip_box directive causes the scene to flicker when turning
    // limitbox off, so we control it by checking number of limitboxes instead
    //#if defined use_clip_box

    int clipResolveResult = KEEP_CURRENT_VERTEX;

    #if !defined (clip_disabled)
        int cntClipBoxes = int(clipBoxCount);

        if (cntClipBoxes > 0)
        {
            clipResolveResult = clipByLimitboxes (cntClipBoxes);

            if (clipResolveResult == CLIP_CURRENT_VERTEX_OUT)
            {
                        // TODO extract to function
                        // by setting position outside of the [-1,-1,-1] to [1,1,1] cube,
                        // the vertex is clipped out by WebGL and fragment shader is
                        // never run for it
                        gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
              return;
            }
        }
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // CLIPPING (FILTERING BY ATTRIBUTES)
    ////////////////////////////////////////////////////////////////////////////

    // TODO

    //if (!filterVertex_intensity(intensity))

    if (!clipByAttributes())
    {
        gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
        return;
    }

//    #ifdef filter_returnNumber
//    if (!filterVertex_returnNumber (returnNumber))
//    {
//      gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
//      return;
//    }
//    #endif

    ////////////////////////////////////////////////////////////////////////////
    // PICKING-RELATED VARYINGS
    ////////////////////////////////////////////////////////////////////////////

    vPointIndex = pointIndex;

    if (uPickingPass != 0)
    {
        vPointIndexColor = computeColor_pointIndex();
    }

    ////////////////////////////////////////////////////////////////////////////
    // OTHER VARYINGS
    ////////////////////////////////////////////////////////////////////////////

    vViewPosition = -mvPosition.xyz;
    vLinearDepth = -mvPosition.z; // TODO try gl_Position.w

    vOpacity = opacity;

    #if defined (use_edl)
        // TODO try log2(gl_Position.w);
        vLogDepth = log2(gl_Position.w + 1.0) / log2(far + 1.0);
    #endif

    //#if defined(use_logarithmic_depth_buffer)
    //	float logarithmicZ = (2.0 * log2(gl_Position.w + 1.0) / log2(far + 1.0) - 1.0) * gl_Position.w;
    //	gl_Position.z = logarithmicZ;
    //#endif

    ////////////////////////////////////////////////////////////////////////////
    // DETERMINING CORRECT POINT SIZE
    ////////////////////////////////////////////////////////////////////////////

    float finalPointSize = 1.0;

    // TODO revise, diff in new version
    float slope = tan(fov / 2.0);
    float projFactor = 1.0 / slope;
    projFactor /= vViewPosition.z;
    projFactor *= screenHeight / 2.0;

    #if defined (fixed_point_size)
        finalPointSize = pointSize;
    #elif defined (attenuated_point_size)
        finalPointSize = pointSize * projFactor;
    #elif defined (adaptive_point_size)
        float r = spacing * 1.5;
        float worldSpaceSize = pointSize * r / getPointSizeAttenuation();

        finalPointSize = worldSpaceSize * projFactor;
    #endif

    // ensure the point isn't smaller/bigger than it could be based on the
    // min/max size restriction variables
    finalPointSize = max(minSize, finalPointSize);
    finalPointSize = min(maxSize, finalPointSize);

    gl_PointSize = finalPointSize;

    vRadius = finalPointSize / projFactor;

    ////////////////////////////////////////////////////////////////////////////
    // PASSING CORRECT POINT COLOR AS VARYING
    ////////////////////////////////////////////////////////////////////////////

    // Notice that the following code is a huge ifdef/elif, so only one part
    // of it will be actually used!

    if (uDummyColorPass == 1)
    {
      vColor = vec3(0.0,0.0,0.0);

      // we don't need to continue further
      return;
    }

    /////////////////////////////////////////////////
    // ALL FORMATS
    /////////////////////////////////////////////////

    ////////////////////////////
    // COLOR
    ////////////////////////////

    // The most usual color type used, however only for development.
    // In production version, we use composite color type to allow filtering
    // and coloring.
    #if defined (color_type_rgb)
        vColor = computeColor_color();

    ////////////////////////////
    // POINT INDEX (PICKING)
    ////////////////////////////

    // old picking style?
    #elif defined (color_type_point_index)

       // This is extremely important! We mustn't color-correct when we render
       // point by their indices, because their color express index value and
       // by color correcting it, we would changed it!
       // We also turn off color correction for some other attributes.
       #undef USE_COLOR_CORRECTION

       vPointIndexColor = computeColor_pointIndex();
       vColor = vPointIndexColor.rgb;

    ////////////////////////////

    // The following things - Height, Depth, Intensity Gradient, Tree Depth,
    // if chosen to display, are computed here in the shader from known values.

    ////////////////////////////
    // HEIGHT
    ////////////////////////////

    #elif defined color_type_height
        vColor = computeColor_height();

    #elif defined color_type_color_height
        vColor = computeColor_colorElevation();

    ////////////////////////////
    // DEPTH
    ////////////////////////////

    #elif defined (color_type_depth)
        #undef USE_COLOR_CORRECTION

        vColor = computeColor_depth (-mvPosition.z);

    ////////////////////////////
    // INTENSITY GRADIENT
    ////////////////////////////

    #elif defined (color_type_intensity_gradient)
          vColor = computeColor_intensityGradient();

    ////////////////////////////
    // TREE DEPTH
    ////////////////////////////

    #elif defined (color_type_tree_depth)
        #undef USE_COLOR_CORRECTION

        vColor = computeColor_treeDepth();

    /////////////////////////////////////////////////
    // BINARY FORMAT
    /////////////////////////////////////////////////

    ////////////////////////////
    // NORMALS
    ////////////////////////////

    #elif defined (color_type_normal)
        vColor = computeColor_normal();

    /////////////////////////////////////////////////
    // LAS / LAZ FORMAT
    /////////////////////////////////////////////////

    /////////////////////////////
    // INTENSITY
    ////////////////////////////

    // (note: Intensity is also for binary format)

    #elif defined (color_type_intensity)
        vColor = computeColor_intensity();

    // ************************************
    // Bit encoded fields:
    // ************************************

    // In LAS/LAZ, 4 attributes (return number, number of returns,
    // scan direction flag, edge of flight line) are encoded into bits of
    // a single byte. However, when our application is loading the LAS/LAZ, it
    // will "pull" those values from that byte and each attribute will be
    // "normal", i.e. it will have its own buffer and will be as attribute
    // input into shader.

    ////////////////////////////
    // RETURN NUMBER
    ////////////////////////////

    #elif defined (color_type_return_number)
        vColor = computeColor_returnNumber();

    // TODO attribute: number of returns
    // TODO attribute: scan direction flag
    // TODO attribute: edge of flight line

    // ************************************
    // End of bit encoded fields
    // ************************************

    ////////////////////////////
    // CLASSIFICATION
    ////////////////////////////

    #elif defined (color_type_classification)
        vColor = computeColor_classification();

    // TODO attribute: scan angle rank
    // TODO attribute: user data

    ////////////////////////////
    // POINT SOURCE ID
    ////////////////////////////

    #elif defined (color_type_source)
        vColor = computeColor_pointSourceId();

    #elif defined (color_type_depth_dummy_color)
        vColor = vec4(0.0,0.0,0.0,0.0);
        // don't continue further in this case, we have everything we need
        return;

    ////////////////////////////
    // ! COMPOSITE COLORING !
    ////////////////////////////

    // The color type used in production. It can mix colors of different point
    // attributes.

    #elif defined color_type_composite
        vColor = computeColor_composite();
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // COLOR CORRECTION
    ////////////////////////////////////////////////////////////////////////////

    // TODO then continue refactoring, and don't forget that we want to have individual visibility for return numbers etc. and not range visibility (since the range is just 0-7 or smth like that)
    #ifdef USE_COLOR_CORRECTION
      vColor = applyColorCorrection (vColor, rgbGamma, rgbBrightness, rgbContrast);
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // LIMITBOX - HIGHLIGHT INSIDE
    ////////////////////////////////////////////////////////////////////////////

    // take the limitbox highlight into account
    if (clipResolveResult == HIGHLIGHT_CURRENT_VERTEX)
    {
        // green-highlight
        vColor.g += 0.5;
    }
} // end of main

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*
Watch out when using built-in shader editors in web browsers. If something
doesn't seem to work, it doesn't necessarily mean that something is wrong with
the application code or shader code! Changes made in shader editors sometimes
doesn't work very well (e.g. texture data is missing).

*/

////////////////////////////////////////////////////////////////////
// ATTRIBUTE OVERVIEW
////////////////////////////////////////////////////////////////////

/*

The following table summarizes how attributes are filtered.
(additionally, it also shows in which point cloud file types the attributes
can appear; it doesn't have anything to do with filtering, it's just nice to
have it all in one place)

How to read the table:
-: no
X: yes
0: possible, but not used

Examples:

returnNumber:
It says that filtering by range is possible, but we don't use it.
Filtering by values is used.
The attribute isn't used to encode data.

pointIndex:
It says that filtering by range is possible, but we don't use it.
Filtering by values isn't possible.
The attribute is used to encode data (so we should be cautious about using color
correction on it; generally we don't want to).

-----------------------------------------------------|-------------
|     Attribute     |      Filtering      |  Encodes | File Types |
|                   |---------------------|   data   |            |
|                   | by range | by values|          |            |
-----------------------------------------------------|------------|
| position          |    -     |     -    |     -    | B L        |
| color             |    -     |     -    |     -    | B L        |
| normal            |    -     |     -    |     -    | B          |
| intensity         |    X     |     -    |     -    | B L        |
| returnNumber      |    0     |     X    |     -    | L          |
| numberOfReturns   |    0     |     X    |     -    | L          |
| scanDirectionFlag |    0     |     X    |     -    | L          |
| edgeOfFlightLine  |    0     |     X    |     -    | L          |
| classification    |    0     |     X    |     -    | L          |
| scanAngleRank     |    X     |     -    |     -    | L          |
| userData          |    X     |     -    |     -    | L          |
| pointSourceId     |    X     |     -    |     -    | L          |
|-----------------------------------------|----------|-------------
| height            |    X     |     -    |     -    | (all)      |
| pointIndex        |    X*    |     -    |     X    | (all)      |
| intensityGradient |    X     |     -    |     -    | (all)      |
| depth             |    X     |     -    |     X    | (all)      |
| treeDepth         |    X     |     -    |     X    | (all)      |
-------------------------------------------------------------------

By the way, here's how to read file type column:
File Types:
B = binary,
L = LAS/LAZ,
all = doesn't depend on file type

*/

/*

-----------------------------------------------------------
How is computed importance (weight) of point attributes:
-----------------------------------------------------------

Point attributes have weights assigned that represent how much they influence
the final image. Example:

Color = 0.77
Intensity = 0.08
Point Source = 0.15

Here, the final image colors are influenced from 77% by color attribute,
from 8% by intensity attribute, and from the remaining 15% from point source
attribute.

The weights across all point attributes always sums to 1 (100%).
It's our responsibility that this condition is always met in the shader.
To ensure that, we often need to perform calculation in the main app.

The initial weights are 0 for all attributes except color, which have 1.
(it will be displayed as 100% in the UI).
This means that the final image is influenced only by color attribute
(formally: it's influenced from 100% by color attribute and from 0% by all
other attributes).
Suppose that we now want to increase influence of intensity attribute from 0%
to 1%. How do we compute new weight for all attributes? The principle is that
the weight of increased attribute will go up, and weights of other attributes
will go down - and how much down depends on that particular attributes' weight.

The basic formula is:

var weightSumOthers = sum of weights of all attributes except the one we increased by 1%

for (all attributes except the increased one)
{
  var curWeight = curAttribute.weight;

  // 0.01 because we increased by 0.01 (1%)
  var curDelta = (curWeight / weightSumOthers) * 0.01;

  var newWeight = curWeight - curDelta;
}

So in our example:

weightSumOthers = 1 (comes from color attribute that had 100%)

for attr = color
  curWeight = 1 (the 100%)
  curDelta = (1 / 1) * 0.01 = 0.01
  newWeight = 1 - 0.01 = 0.99

New weight for color is 0.99 (99%), new weight for intensity was set by us
to 0.01 (1%). It's clearly visible and logical that when we have 2 attributes,
that when one is increased, the other one must be decreased by the same amount
to ensure that weights still sum to 1.

The case for more than 2 attributes is more complicated, but the formula holds.
Suppose weights from the first example:

Color = 0.77
Intensity = 0.08
Point Source = 0.15

Now suppose we want to increase color's weight by 1% (i.e. by +0.01):

weightSumOthers = 0.08 + 0.15 = 0.23

for attr = intensity
  curWeight = 0.08
  curDelta = (0.08 / 0.23) * 0.01 = 0.00347
  newWeight = 0.08 - 0.00347 = 0.0765

for attr = point source
  curWeight = 0.15
  curDelta = (0.15 / 0.23) * 0.01 = 0.00652
  newWeight = 0.15 - 0.00652 = 0.1434

New weight for color is 0.78 (78%) - was set by us. New weight for intensity
is 0.0765 (7.65%), and new weight for point source is 0.1434 (14.34%).
You can see that weights still sum to 1.

Now we will generalize the formula so we can increase/decrease by arbitrary
weight:

curDelta = (curWeight / weightSumOthers) * changedAttributeDelta;

... where changedAttributeDelta = 0.01 for 1% increase, -0.05 for 5% decrease etc.

------------------------
So, the final formula:
------------------------

var weightSumOthers = sum of weights of all attributes except the one we changed

for (all attributes except the changed)
{
  var curWeight = curAttribute.weight;

  var curDelta = (curWeight / weightSumOthers) * changedAttributeDelta;

  var newWeight = curWeight + changedAttributeDelta;
}

------------------------

Note that our formula expects that we're changing one attribute at a time.
This is perfectly alright, since user cannot change multiple attributes at once.
The only situation where we set all attributes at once is at the init, and it's
up to us to set it correctly. It's simple - if the data is read from JSON, we
suppose it's correct. If not, then all attributes except color have weight of 0,
and color has weight of 1.

*/





/*

// use e.g. like: generateRangeValuesInitializers ("returnNumber_rangeValue", 8)
function generateRangeValuesInitializers (defineName, rangeValuesLength)
{
  let str = `
float rangeValues[MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH];

`;

  for (let i = 0; i < rangeValuesLength; i++)
    {
      str += `
#ifdef ${defineName}${i}
    rangeValues[${i}] = float(${defineName}${i});
#endif

`;
    }

  str +=
    `
int rangeValuesLength = ${rangeValuesLength};

`

  return str;
}

*/