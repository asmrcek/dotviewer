////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__fragment_coloring.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains function that computes final color for the fragment. It may or may
 * not be the same as color computed in vertex shader.
 */

// exports:
//      vec4 resolveFragmentColor (const vec3 currentPointColor)

////////////////////////////////////////////////////////////////////////////////
// RESOLVING FINAL COLOR OF FRAGMENT
////////////////////////////////////////////////////////////////////////////////

/**
 * Computes final color for the fragment, potentially performs passes necessary
 * for special effects like splat point shape or EDL shading.
 *
 * @param   {vec3}  currentPointColor   current color of the point (fragment)
 * @returns {vec4}                      final fragment color
 */
vec4 resolveFragmentColor (const vec3 currentPointColor)
{
    vec4 fragmentColor;

    /////////////////////////////////////////////
    // DETERMINATION OF FRAGMENT COLOR
    /////////////////////////////////////////////

    #if defined (color_type_pointIndex)
        fragmentColor = vPointIndexColor;
    #elif defined (color_type_depthClassic)
        fragmentColor = pack_depth (MACRO_FS_getDepth);
    #else
        fragmentColor = vec4 (currentPointColor, 1.0);
    #endif

    /////////////////////////////////////////////
    // EDL AND SPLAT PASSES
    /////////////////////////////////////////////

    #if defined(point_shape_splat) && defined(use_edl)
        if (uSplatColorPass)
        {
            splatColorPass (fragmentColor);
        }
        else
        {
            edlColorPass (fragmentColor);
        }
    #endif

    #if defined(point_shape_splat) && !defined(use_edl)
        splatColorPass (fragmentColor);
    #endif

    #if !defined(point_shape_splat) && defined(use_edl)
        edlColorPass (fragmentColor);
    #endif

    /////////////////////////////////////////////
    // OPACITY
    /////////////////////////////////////////////

    // Apply opacity, but only when EDL and Splats are off - the image is
    // rendered in screen pass in their case, so we must apply
    // opacity in edl_and_splat shader.
    // Also don't apply opacity for color types that encode some kind of data.
    #if !defined(use_edl) && !defined(point_shape_splat) && !defined(color_type_pointIndex) && !defined(color_type_depthClassic) && !defined(color_type_depth)
        // (frankly, dunno why we need to do it like this, I just experimented..)
        fragmentColor.rgb *= uOpacity;
        fragmentColor.a = uOpacity;
    #endif

    return fragmentColor;
}
