////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__coloring.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains functions that compute color for point attributes or color types.
 * Also contains general ("master") function for finding out the correct point
 * color, depending on the settings active in shader.
 */

// exports:
//      bool resolvePointColor(), output parameters: pointColor, pointIndexColor

// (yes, it "exports" only one functions, the computeColor_ functions are ever
// used only by resolvePointColor(), so they're considered as private)

////////////////////////////////////////////////////////////////////////////////
// COMPUTING COLOR OF SPECIFIC ATTRIBUTES
////////////////////////////////////////////////////////////////////////////////

// tex = texture, w = coordinate into texture
#define MACRO_getVisualizationRgbColorFromTexture(tex, w) texture2D (tex, vec2 (w, 1.0 - w)).rgb

/////////////////////////////////////////
// COLOR BY ATTRIBUTES
/////////////////////////////////////////

// @extern visualize_.*;
// @extern INJECT_filterRange_.*;

#ifdef visualize_color
vec3 computeColor_color (const vec3 color)
{
    if (uUseSinglePointColor == 1)
    {
      // the single point color is actually vec4, so we have to do this
      return vec3(uSinglePointColor);
    }
    else
    {
      return color;
    }
}
#endif

#ifdef visualize_normal
vec3 computeColor_normal (const vec3 normal)
{
    return (modelMatrix * vec4(normal, 0.0)).xyz;
}
#endif

#ifdef visualize_intensity
vec3 computeColor_intensity (const float intensity)
{
    // #INJECT_filterRange_intensity

    // Will inject something like this:
    // float rangeMin = float(0);
    // float rangeMax = float(65535);

    // TODO We should inject not just rangeMin and rangeMax, but also default rangeMin and rangeMax.
    //      maxValue should then be equal to default rangeMax.
    //      But since we currently don't allow changing range of intensity, it's ok like this.
    float maxValue = rangeMax;

    float w = (intensity - rangeMin) / (maxValue - rangeMin);

    return vec3 (w,w,w);
}
#endif

#ifdef visualize_returnNumber
vec3 computeColor_returnNumber (const float returnNumber, const float numberOfReturns)
{
    // if only one return, then there couldn't be multiple return numbers
    if (numberOfReturns == 1.0)
    {
        // yellow
        return MACRO_rgbColorYELLOW;
    }
    // more returns -> multiple return numbers
    else
    {
        if (returnNumber == 1.0)
        {
            // red
            return MACRO_rgbColorRED;
        }
        else if (returnNumber == numberOfReturns)
        {
            // blue
            return MACRO_rgbColorBLUE;
        }
        else
        {
            // green
            return MACRO_rgbColorGREEN;
        }
    }
}
#endif

// TODO computeColor_numberOfReturns()
// TODO computeColor_scanDirectionFlag()
// TODO computeColor_edgeOfFlightLine()

#ifdef visualize_classification
vec3 computeColor_classification (const float classification)
{
    // compute coordinates into the classification lookup table (texture)
    // classification is an integer (well it's a float but it represents int),
    // we have 255 possible classification values, so by dividing we get
    // the x-coordinate of pixel where the color for the classification is stored
    // y-coordinate is always 0, since the texture is 256x1
    vec2 uv = vec2(classification / 255.0, 0);

    // lookup color for the classification of the point (fragment)
    vec4 classificationColor = texture2D(uClassificationPaletteTexture, uv);

    return vec3 (classificationColor);
}
#endif

// TODO computeColor_scanAngleRank()
// TODO computeColor_userData()

#ifdef visualize_pointSourceId
vec3 computeColor_pointSourceId (const float pointSourceId)
{
    // There's no very good way to visualize point source, since it has large
    // range between 0 and 65535. So this approach is a kind-of "better than nothing".
    float w = mod(pointSourceId, 10.0) / 10.0;

    return MACRO_getVisualizationRgbColorFromTexture (uVisualizationPaletteTexture, w);
}
#endif

/////////////////////////////////////////
// COLOR BY NON-ATTRIBUTES
/////////////////////////////////////////

#ifdef visualize_height
vec3 computeColor_height (const vec3 position)
{
    // #INJECT_filterRange_height

    // Will inject something like this:
    // float rangeMin = float(0);
    // float rangeMax = float(350);

    // TODO Similarly as with intensity - we should allow adjusting the range.

    vec4 worldPosition = modelMatrix * vec4 (position, 1.0);

    // Note: new Potree versions have world.z here, but it doesn't work (they
    // have probably flipped y/z in main JS files)
    float w = (worldPosition.y - rangeMin) / rangeMax;

    return MACRO_getVisualizationRgbColorFromTexture (uVisualizationPaletteTexture, w);
}
#endif

// used for picking passes, and for [dev]
vec4 computeColor_pointIndex (const float pointIndex)
{
  return pack_depth (pointIndex);
}

// used for [dev] (note that this kind of depth map is visually not very
// discernible, i.e. it's almost a single color, except for VERY near points)
vec3 computeColor_depth (const float linearDepth)
{
    float expDepth = (gl_Position.z / gl_Position.w) * 0.5 + 0.5;

    // saves linear depth into RED, exponential into GREEN
    return vec3 (linearDepth, expDepth, 0.0);
}

#if (defined(point_size_adaptive) || defined(color_type_octreeDepth))
// used for [dev]
vec3 computeColor_octreeDepth()
{
    float depth = getLocalTreeDepth();
    float w = depth / 5.0;
    
    return MACRO_getVisualizationRgbColorFromTexture (uVisualizationPaletteTexture, w);
}
#endif


///////////////////////////////////////////////////////
// COMPOSITE COLOR FUNCTION
///////////////////////////////////////////////////////

// @extern coloringWeight_.*;

// When using composite coloring, color of the vertex doesn't depend on a color
// of a single attribute; instead, it depends on colors of multiple attributes.
// How much each attribute contributes to the vertex color is expressed by
// its weight, which is a number between 0 and 1. Moreover, weights across all
// filtered attributes (i.e. those which should be visualized) must sum to 1.

#ifdef color_type_composite
vec3 computeColor_composite()
{
    vec3 finalColor = MACRO_zeroRgbColor;

    //////////////////////////////////////
    // COLOR BY ATTRIBUTES
    //////////////////////////////////////

    #ifdef visualize_color
        finalColor += float(coloringWeight_color) * computeColor_color (color);
    #endif

    #ifdef visualize_normal
        finalColor += float(coloringWeight_normal) * computeColor_normal (normal);
    #endif

    #ifdef visualize_intensity
        finalColor += float(coloringWeight_intensity) * computeColor_intensity (intensity);
    #endif

    #ifdef visualize_returnNumber
        finalColor += float(coloringWeight_returnNumber) * computeColor_returnNumber (returnNumber, numberOfReturns);
    #endif

    // TODO number of returns (not implemented)
    // TODO scan direction flag (not implemented)
    // TODO edge of flight line (not implemented)

    #ifdef visualize_classification
        finalColor += float(coloringWeight_classification) * computeColor_classification (classification);
    #endif

    // TODO scan angle rank (not implemented)
    // TODO user data (not implemented)

    #ifdef visualize_pointSourceId
        finalColor += float(coloringWeight_pointSourceId) * computeColor_pointSourceId (pointSourceId);
    #endif

    //////////////////////////////////////
    // COLOR BY NON-ATTRIBUTES
    //////////////////////////////////////

    #ifdef visualize_height
        finalColor += float(coloringWeight_height) * computeColor_height (position);
    #endif

    // Note: other color types, like point index etc., never part in
    // composite coloring, because their color information encode data.

    return finalColor;
}
#endif

////////////////////////////////////////////////////////////////////////////////
// COMPUTING COLOR OF VERTEX
////////////////////////////////////////////////////////////////////////////////

/**
 * Resolves a color of the current vertex (point).
 *
 * @param   {vec3}      pointColor          output parameter, color is assigned here
 * @param   {vec4}      pointIndexColor     output parameter, point's index encoded as color is assigned here
 * @param   {int}       clipResolveResult   result of vertex clipping, either KEEP_CURRENT_VERTEX or HIGHLIGHT_CURRENT_VERTEX
 * @returns {boolean}                       if FALSE is returned, main thread should terminate
 */
bool resolvePointColor (inout vec3 pointColor, inout vec4 pointIndexColor, const int clipResolveResult)
{
    // Notice that the following code is a huge ifdef/elif, so only one part
    // of it will be actually used!

    if (uDummyColorPass)
    {
      pointColor = MACRO_zeroRgbColor;

      // We don't need to continue further. Note that when we return false from
      // this function, the main thread will terminate.
      return false;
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
    #if defined (color_type_color)
        pointColor = computeColor_color (color);

    ////////////////////////////
    // POINT INDEX (PICKING)
    ////////////////////////////

    #elif defined (color_type_pointIndex)

       // This is extremely important! We mustn't color-correct when we render
       // point by their indices, because their color express index value and
       // by color correcting it, we would changed it!
       // (btw, we also turn off color correction for some other attributes,
       //  not just for this one)
       #undef USE_COLOR_CORRECTION

       pointIndexColor = computeColor_pointIndex (pointIndex);
       pointColor = pointIndexColor.rgb;

    ////////////////////////////

    // The following things - Height, Depth, Intensity Gradient, Tree Depth,
    // if chosen to display, are computed here in the shader from known values.

    ////////////////////////////
    // HEIGHT
    ////////////////////////////

    #elif defined color_type_height
        pointColor = computeColor_height (position);

    ////////////////////////////
    // DEPTH
    ////////////////////////////

    #elif defined (color_type_depth)
        #undef USE_COLOR_CORRECTION

        pointColor = computeColor_depth (vLinearDepth);

    ////////////////////////////
    // TREE DEPTH
    ////////////////////////////

    #elif defined (color_type_octreeDepth)
        #undef USE_COLOR_CORRECTION

        pointColor = computeColor_octreeDepth();

    /////////////////////////////////////////////////
    // BINARY FORMAT
    /////////////////////////////////////////////////

    ////////////////////////////
    // NORMALS
    ////////////////////////////

    #elif defined (color_type_normal)
        pointColor = computeColor_normal (normal);

    /////////////////////////////////////////////////
    // LAS / LAZ FORMAT
    /////////////////////////////////////////////////

    /////////////////////////////
    // INTENSITY
    ////////////////////////////

    // (note: Intensity is also for binary format)

    #elif defined (color_type_intensity)
        pointColor = computeColor_intensity (intensity);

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

    #elif defined (color_type_returnNumber)
        pointColor = computeColor_returnNumber (returnNumber, numberOfReturns);

    // TODO attribute: number of returns (how to visualize?)
    // TODO attribute: scan direction flag (not implemented)
    // TODO attribute: edge of flight line (not implemented)

    // ************************************
    // End of bit encoded fields
    // ************************************

    ////////////////////////////
    // CLASSIFICATION
    ////////////////////////////

    #elif defined (color_type_classification)
        pointColor = computeColor_classification (classification);

    // TODO attribute: scan angle rank (not implemented)
    // TODO attribute: user data (not implemented)

    ////////////////////////////
    // POINT SOURCE ID
    ////////////////////////////

    #elif defined (color_type_pointSourceId)
        pointColor = computeColor_pointSourceId (pointSourceId);

    #elif defined (color_type_depthDummyColor)
        pointColor = MACRO_zeroRgbaColor;

        // don't continue further in this case, we have everything we need
        return false;

    ////////////////////////////
    // ! COMPOSITE COLORING !
    ////////////////////////////

    // The color type used in production. It can mix colors of different point
    // attributes.

    #elif defined color_type_composite
        pointColor = computeColor_composite();
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // COLOR CORRECTION
    ////////////////////////////////////////////////////////////////////////////

    #ifdef USE_COLOR_CORRECTION
        applyColorCorrection (pointColor, uColorCorrectionContrast, uColorCorrectionGamma, uColorCorrectionBrightness);
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // POTENTIALLY HIGHLIGHT VERTEX INSIDE LIMITBOX
    ////////////////////////////////////////////////////////////////////////////

    // take the limitbox highlight into the account
    if (clipResolveResult == HIGHLIGHT_CURRENT_VERTEX)
    {
        // green-highlight
        pointColor.g += 0.5;

        pointColor.g = min (pointColor.g, 1.0);
    }

    /////////////////////////////////////////////////////////////////////

    return true;
}

////////////////////////////////////////////////////////////////////////////////
