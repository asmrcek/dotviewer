////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__eld_and_splat_passes.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains EDL and splat passes functions that adjust final fragment color
 * so the EDL and/or splat effect can be achieved.
 */

// exports:
//      void edlColorPass (inout vec4 fragmentColor), side-effects: fragmentColor
//      void splatColorPass (inout vec4 fragmentColor), side-effects: fragmentColor

////////////////////////////////////////////////////////////////////////////////
// EDL AND SPLAT COLOR PASSES
////////////////////////////////////////////////////////////////////////////////

/**
 * Adjusts fragment color so the EDL effect can be achieved.
 *
 * @side-effects            fragmentColor
 * @param           {vec4}  fragmentColor   output parameter, current color of the fragment
 */
void edlColorPass (inout vec4 fragmentColor)
{
    fragmentColor.a = log2 (vLinearDepth);
}

/**
 * Adjusts fragment color so the splat effect can be achieved.
 *
 * @side-effects            fragmentColor
 * @param           {vec4}  fragmentColor   output parameter, current color of the fragment
 */
void splatColorPass (inout vec4 fragmentColor)
{
    float wx = 2.0 * length(2.0 * gl_PointCoord - 1.0);
    float w = exp(-wx * wx * 0.5);

    fragmentColor.rgb *= w;
    fragmentColor.a = w;
}
