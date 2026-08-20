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
 * Adjusts fragment color's alpha so the EDL effect can be achieved (uses alpha
 * of the fragment for storing "EDL depth".
 *
 * @side-effects            fragmentColor
 * @param           {vec4}  fragmentColor   output parameter, current color of the fragment
 */
void edlColorPass (inout vec4 fragmentColor)
{
    #if defined(edl_pass_type_original)
    {
        // The original EDL depth formula. Blows up for linear depths <= 0
        // since logarithm for negative numbers is not defined, causing missing
        // EDL for points behind the camera's near plane.
        // This doesn't affect perspective cameras, since their near plane is
        // always positive. But it's a huge problem for (orthographic) cameras
        // which have negative nears.

        fragmentColor.a = log2(vLinearDepth);
    }
    #elif defined(edl_pass_type_standard)
    {
        if (uNear < 0.0)
        {
            // Improved EDL depth formula which works for cameras with negative nears.
            // We avoid negative numbers ending up in the logarithm by taking an
            // absolute value of the linear depth, and we avoid 0 by adding a small
            // constant.
            // The downside of this formula is that it has a local extreme at 0,
            // which ultimately causes EDL algorithm to produce sharp transition
            // ("black halo") for points with linear depths around 0.

            // Constant to use in logarithm to avoid blowing up when the absolute
            // depth ends up 0.

            const float K = 1.0;

            // By multiplying with the sign of the original (non-absolute) linear
            // depth, we improve the visuals a little bit. If we didn't do this,
            // then we would get a tiny white strip for points with linear depths
            // approaching 0 (because EDL algorithm works by comparing EDL depth
            // differences, and linear depths of e.g. 0.001 and -0.001 would have
            // both same EDL depth, so they would be considered... well, having
            // the same depth -> no EDL effect -> white strip).

            fragmentColor.a = sign(vLinearDepth) * log2(abs(vLinearDepth) + K);
        }
        else
        {
            // In case of perspective camera, because it always have positive near,
            // `vLinearDepth` is also always positive. So we can use the original
            // formula. Well, we actually must use it - it would be incorrect
            // to use the formula for orthographic camera, because even though
            // the `sign` and `abs` would end up the same, orthographic formula
            // adds the `K` into the logarithm to avoid 0.
            //
            // If we use the formula, all linear depths would end up being slightly
            // larger. It may not seem like a big deal, but it is in perspective case,
            // as it noticeably affects shading of points very close to
            // the camera (shading is less strong, which is bad). We don't need
            // the K in perspective case at all, so... we just don't use it!

            fragmentColor.a = log2(vLinearDepth);
        }
    }
    #elif defined(edl_pass_type_balanced)
    {
        // Another EDL formula working for camera with negative nears. This one
        // doesn't have any local extreme, so no sharp transition.
        //
        // It works by shifting linear depth by value of the orthographic's
        // camera near plane so that everything which ends up rendered on the screen
        // has linear depth >= 0.
        // This is important for orthographic camera, however we do it also for
        // perspective camera so that depths of points will be the same no matter
        // the camera - by doing this, EDL shading looks same for both
        // cameras (otherwise, shading would be different).

        float d = vLinearDepth - uNearOrthoCameraNotClipped;

        // To distinguish between pixels where we wrote something vs background
        // pixels (where nothing ends up rendered, and are thus not modified by
        // us; background pixels will have their alpha typically 0.0, which is
        // why we add 1.0 as a small bias).

        const float BIAS = 1.0;

        // Constant to use in logarithm to avoid blowing up when `d` ends up 0.
        // It also makes logarithm to avoid negative values, which are normally
        // produced for numbers between (0,1).

        const float K = 1.0;

        fragmentColor.a = BIAS + log2(d + K);
    }
    #endif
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
