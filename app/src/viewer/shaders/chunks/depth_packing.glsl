////////////////////////////////////////////////////////////////////////////////
// shader chunk name: depth_packing.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Functions that un/pack depth (generally a float value) into a RGBA color.
 */

// exports:
//      vec4 pack_depth (const float depth)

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
vec4 pack_depth (const float depth)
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

//float unpack_depth(const in vec4 rgba_depth)
//{
//    const vec4 bit_shift = vec4(1.0/(256.0*256.0*256.0), 1.0/(256.0*256.0), 1.0/256.0, 1.0);
//    float depth = dot(rgba_depth, bit_shift);
//    return depth;
//}

////////////////////////////////////////////////////////////////////////////////
