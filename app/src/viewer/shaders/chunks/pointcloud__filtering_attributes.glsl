////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__filtering_attributes.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Functions for clipping (filtering) by specific point attributes, and also
 * a "master" function that encompasses filtering by all point attributes that
 * should participate in filtering.
 *
 * Note on glossary:
 * We sometimes use the terms "clipping" and "filtering" interchangeably.
 * "Vertex clipped out" = vertex didn't pass filtering
 * "Vertex kept" = vertex passed filtering
 */

// exports:
// bool filterVertex_classification (const float classification)
// bool filterByAttributes()

////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// FILTERING OF INDIVIDUAL ATTRIBUTES
////////////////////////////////////////////////////////////////////////////////

// @extern filter_.*;
// @extern filter_inverted.*;
// @extern INJECT_filterValues_.*;

//////////////////////////////////////////////////////
// FILTERING BY: CLASSIFICATION (values)
//////////////////////////////////////////////////////

#ifdef visualize_classification
#ifdef filter_classification
/**
 * @public
 * @returns {boolean}  TRUE if vertex shall be kept (it passed filtering), FALSE if it shall be clipped out (didn't pass filtering)
 */
bool filterVertex_classification (const float classification)
{
    float filterValues[MAX_FILTER_VALUES_ARRAY_LENGTH];

    // #INJECT_filterValues_classification

    // Will inject e.g. something like:
    //    filterValues[0] = 0.0;
    //    filterValues[1] = 1.0;
    //    filterValues[2] = 2.0;
    //    filterValues[3] = 3.0;
    //    filterValues[4] = 4.0;
    //    filterValues[5] = 7.0;
    //    filterValues[6] = 8.0;
    //
    //    int filterValuesLength = 7;

    return filterVertexByValues (filterValues, filterValuesLength, bool(filter_inverted_classification), classification);
}
#endif
#endif

////////////////////////////////////////////////////////////////////////////////
// FILTERING OF ATTRIBUTES
////////////////////////////////////////////////////////////////////////////////

/**
 *
 * @public
 * @returns {boolean}  TRUE if vertex shall be kept (it passed filtering), FALSE if it shall be clipped out (didn't pass filtering)
 */
bool filterByAttributes()
{
    // We have to filter by all attributes that have active filtering (and are visualized).
    // When we find out that a vertex (point) is clipped by any of them, we can
    // do an early exit.

    #ifdef visualize_intensity
    #ifdef filter_intensity
    if (!filterVertex_intensity (intensity))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_returnNumber
    #ifdef filter_returnNumber
    if (!filterVertex_returnNumber (returnNumber))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_numberOfReturns
    #ifdef filter_numberOfReturns
    if (!filterVertex_numberOfReturns (numberOfReturns))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_scanDirectionFlag
    #ifdef filter_scanDirectionFlag
    if (!filterVertex_scanDirectionFlag (scanDirectionFlag))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_edgeOfFlightLine
    #ifdef filter_edgeOfFlightLine
    if (!filterVertex_edgeOfFlightLine (edgeOfFlightLine))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_classification
    #ifdef filter_classification
    if (!filterVertex_classification (classification))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_scanAngleRank
    #ifdef filter_scanAngleRank
    if (!filterVertex_scanAngleRank (scanAngleRank))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_userData
    #ifdef filter_userData
    if (!filterVertex_userData (userData))
    {
      return false;
    }
    #endif
    #endif

    #ifdef visualize_pointSourceId
    #ifdef filter_pointSourceId
    if (!filterVertex_pointSourceId (pointSourceId))
    {
      return false;
    }
    #endif
    #endif

    return true;
}

////////////////////////////////////////////////////////////////////////////////
