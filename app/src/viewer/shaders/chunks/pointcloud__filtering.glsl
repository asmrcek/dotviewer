////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__filtering.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Functions for filtering points based on some of their's attribute value.
 * Contains functions for general filtering (filter points with values in given
 * range, filter points with specific values), as well as functions that actually
 * carry out the filtering for specific attributes.
 */

// exports:
//      MAX_FILTER_VALUES_ARRAY_LENGTH
//      bool filterVertexByValues (const float[MAX_FILTER_VALUES_ARRAY_LENGTH] filterValues, const bool inverted, const float vertexValue)
//      bool filterVertexByRange (const float rangeMin, const float rangeMax, const bool inverted, const float vertexValue)
//      bool filterVertex_classification (const float classification)

////////////////////////////////////////////////////////////////////////////////
// GENERAL FILTERING FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

// used by .filterVertexByRange() and .filterVertexByValues(),
// it's a workaround around the fact that WebGL 1.0 shaders are required to
// use array with constant sizes. Increase if you want to support more values.
#define MAX_FILTER_VALUES_ARRAY_LENGTH 16

/**
 * Method used to filter vertex against specific values.
 *
 * @public
 * @see [documentation] point_attributes_visualization.md
 * @param   {float[]} filterValues        array with boolean flags (which are actually int flags 0 or 1) for all possible vertexValues
 * @param   {int}     filterValuesLength  actual length of the filterValues array (!!! must be always <= MAX_FILTER_RANGE_VALUES_ARRAY_LENGTH)
 * @param   {bool}    inverted            whether the filtering runs in inverted mode or not
 * @param   {float}   vertexValue         vertex attribute value (i.e. value of returnNumber attribute for that vertex, value of classification attribute, ...)
 * @returns {bool}                        TRUE if vertex shall be kept (it passed the filtering), FALSE if it shall be thrown away (didn't pass the filtering)
 */
bool filterVertexByValues (const float[MAX_FILTER_VALUES_ARRAY_LENGTH] filterValues, const int filterValuesLength, const bool inverted, const float vertexValue)
{
    // The .filterValues array contains all possible values
    // of an attribute. If the vertexValue is found among the .filterValues,
    // it's allowed (i.e. passes the filtering). If you're wondering why we're
    // not just doing something like "if (filterValues[vertexValue]", see
    // the documentation (it's because of GLSL limitation).

    bool filterResult = false;

    for (int i = 0; i < MAX_FILTER_VALUES_ARRAY_LENGTH; i++)
        {
            if (i == filterValuesLength) break;

            // vertex value is in the passed array
            if (vertexValue == filterValues[i])
            {
                filterResult = true;
            }
        }

    // when not-inverted and filter result is negative, OR
    // when inverted and filter result is positive,
    // ... then vertex didn't pass filtering
    if ((!inverted && !filterResult) || (inverted && filterResult))
    {
      return false;
    }

    // otherwise vertex did pass filtering
    return true;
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
 * @public
 * @param   {float} rangeMin        starting value of the interval (inclusive)
 * @param   {float} rangeMax        ending value of the interval (inclusive)
 * @param   {bool}  inverted        whether the filtering runs in inverted mode or not
 * @param   {float} vertexValue     vertex attribute value (i.e. value of returnNumber attribute for that vertex, value of classification attribute, ...)
 * @returns {bool}                  TRUE if vertex shall be kept (it passed the filtering), FALSE if it shall be thrown away (didn't pass the filtering)
 */
bool filterVertexByRange (const float rangeMin, const float rangeMax, const bool inverted, const float vertexValue)
{
    bool filterResult = (vertexValue >= rangeMin) && (vertexValue <= rangeMax);

    // (the below is same as in .filterVertexByValues() )

    if ((!inverted && !filterResult) || (inverted && filterResult))
    {
        return false;
    }

    return true;
}

////////////////////////////////////////////////////////////////////////////////
