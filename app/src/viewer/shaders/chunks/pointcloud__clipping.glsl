////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__clipping.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Functions for clipping out points by limitbox.
 */

// exports:
// CLIP_CURRENT_VERTEX_OUT
// KEEP_CURRENT_VERTEX
// HIGHLIGHT_CURRENT_VERTEX
// int clipByLimitboxes ()

////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// CLIPPING
////////////////////////////////////////////////////////////////////////////////

#define CLIP_CURRENT_VERTEX_OUT 0
#define KEEP_CURRENT_VERTEX 1
#define HIGHLIGHT_CURRENT_VERTEX 2

// @extern clip_highlight_inside;
// @extern clip_inside;
// @extern clip_outside;

/**
 * Resolves clipping of the current vertex depending on the clipping mode.
 * It either discard the vertex, keeps it or keeps it and highlights it.
 *
 * @private
 * @param   {bool} insideSomeLimitbox   whether the current vertex is inside any limitbox
 * @returns {int}                       CLIP_CURRENT_VERTEX_OUT, KEEP_CURRENT_VERTEX or HIGHLIGHT_CURRENT_VERTEX
 */
int resolveClipping (const bool insideSomeLimitbox)
{
    // vertex is inside of some clipbox
    if (insideSomeLimitbox)
    {
        // shall we highlight vertices that are inside some clipbox?
        #if defined (clip_highlight_inside)
            return HIGHLIGHT_CURRENT_VERTEX;
        // shall we clip (kill) vertices that are inside some clipbox?
        #elif defined (clip_inside)
            return CLIP_CURRENT_VERTEX_OUT;
        #endif
    }
    // vertex is outside of all clipboxes
    else
    {
        // shall we clip (kill) vertices that are outside of all clipboxes?
        #if defined (clip_outside)
            return CLIP_CURRENT_VERTEX_OUT;
        #endif
    }

    return KEEP_CURRENT_VERTEX;
}

/**
 * Performs clipping by limitboxes.
 *
 * @public
 * @param   {int}   cntLimitboxes   number of limitboxes
 * @returns {int}                   CLIP_CURRENT_VERTEX_OUT, KEEP_CURRENT_VERTEX or HIGHLIGHT_CURRENT_VERTEX
 */
int clipByLimitboxes ()
{
    int clipResolveResult = KEEP_CURRENT_VERTEX;

    #if !defined (clip_disabled)
        int cntLimitboxes = int(uLimitboxCount);

        if (cntLimitboxes > 0)
        {
                // is the vertex inside any clipbox (limitbox)?
                bool insideAny = false;

                // (note: because of the GLSL limitation, we must iterate to
                // constant expression, however number of clipboxes is not a constant
                // expression. So we do the classic trick and iterate to a high
                // number and then break on the desired count)
                for (int i = 0; i < MAX_LIMITBOX_COUNT; i++)
                {
                    if (i == cntLimitboxes)
                    {
                        break;
                    }

                    vec4 clipPosition = uLimitboxMatrices[i] * modelMatrix * vec4(position, 1.0);

                    // check if the vertex is inside the clipbox (check each axis),
                    // (we short-circuit using "inside &&" if some axis gave positive result)
                    // (note: remember that NDC is a [-1,-1,-1] to [1,1,1] cube
                    // space, so that's why we can check it like this)
                    bool inside =      (-0.5 <= clipPosition.x) && (clipPosition.x <= 0.5);
                    inside = inside && (-0.5 <= clipPosition.y) && (clipPosition.y <= 0.5);
                    inside = inside && (-0.5 <= clipPosition.z) && (clipPosition.z <= 0.5);

                    insideAny = (insideAny || inside);
                }

                clipResolveResult = resolveClipping (insideAny);
        }
    #endif

    return clipResolveResult;
}

////////////////////////////////////////////////////////////////////////////////
