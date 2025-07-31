////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__point_shaping.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains function for adjusting fragments' shapes so points have shape that
 * we desire.
 */

// exports:
//      void resolvePointShape (inout color), side-effects: gl_FragDepthEXT, color (output parameter)

////////////////////////////////////////////////////////////////////////////////

/**
 * Makes it so that points may have also more advanced shapes than the default
 * WebGL square shape. It's achieved by discarding some fragments (in case of
 * circle and paraboloid shapes), as well as some additional computations (mainly
 * the case of splat shape).
 *
 * @param {vec3} color output parameter, but it's actually output parameter only in case when depth color type is active
 */
void resolvePointShape (inout vec3 color)
{
    ////////////////////////////////////////////////////////////////////////////
    // SETTING (ADJUSTING) FRAGMENT SHAPE
    ////////////////////////////////////////////////////////////////////////////

    /////////////////////////////////////////
    // SQUARE SHAPE OF POINTS
    /////////////////////////////////////////

    // Square shape is the implicit shape of points rendered by WebGL,
    // so we don't have to do anything.

    /////////////////////////////////////////
    // CIRCLE SHAPE OF POINTS
    /////////////////////////////////////////

    // Discards fragments based on their position within rendered point "sprite"
    // (explained more in-depth in the documentation)

    #if defined (point_shape_circle) || defined (point_shape_paraboloid) || defined (point_shape_splat)
      // convert from Clip Space range [0,1] to NDC space range [-1,1]
      float u = 2.0 * gl_PointCoord.x - 1.0;
      float v = 2.0 * gl_PointCoord.y - 1.0;

      // circle equation in the form of r^2 = a^2 + b^2
      float cc = u*u + v*v;
    #endif

    #if defined (point_shape_circle) || defined (point_shape_splat)
      // discard fragments which lie outside of the circle
      // (the center of the circle is at [0,0] of the NDC space)
      if (cc > 1.0)
      {
          discard;
      }
    #endif

    /////////////////////////////////////////
    // PARABOLOID SHAPE
    /////////////////////////////////////////

    // Sets depth manually if the paraboloid shape is used

    #if defined (point_shape_paraboloid)
        float wi = 0.0 - cc;
        vec4 pos = vec4 (-vViewPosition, 1.0);
        pos.z += wi * vRadius;

        float linearDepth = pos.z;
        pos = projectionMatrix * pos;

        // perspective-divide
        float expDepth = pos.z / pos.w;

        //depth = (expDepth + 1.0) / 2.0;

        // explicitly set depth of the fragment
        gl_FragDepthEXT = expDepth * 0.5 + 0.5;

        #if defined (color_type_depth)
            // RED visualizes linear depth
            color.r = linearDepth;

            // GREEN visualizes exponential depth
            color.g = expDepth;

            // BLUE not used ...
        #endif
    #endif

    /////////////////////////////////////////
    // SPLAT SHAPE OF POINTS
    /////////////////////////////////////////

    // Discards fragments based on their depth to obtain splat shape

    #if defined (point_shape_splat)
        // transform back from Window Space to Clip Space
        vec2 uv = gl_FragCoord.xy / vec2(uScreenWidth, uScreenHeight);

        // uDepthMapSplat contains texture where we have rendered point cloud in our
        // custom depth style,
        // which has linear depth saved in RED and exponential in GREEN
        float sDepth = texture2D (uDepthMapSplat, uv).r;

        if (vLinearDepth > sDepth + vRadius)
        {
            discard;
        }
    #endif
}
