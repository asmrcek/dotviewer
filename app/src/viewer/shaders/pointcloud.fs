////////////////////////////////////////////////////////////////////////////////

// Fragment shader used for rendering the point cloud.

////////////////////////////////////////////////////////////////////////////////

// not used anymore, sometimes caused problems
// now we turn on frag depth extension in material
// using extensions.fragDepth = true
// (don't delete this yet)
//#if defined paraboloid_point_shape
	//#extension GL_EXT_frag_depth : enable
//#endif

////////////////////////////////////////////////////////////////////////////////
// PRECISION DEFINITION
////////////////////////////////////////////////////////////////////////////////

// We have to define these if we're using RawShaderMaterial
precision highp float;
precision highp int;

//precision mediump float;
//precision mediump int;

/////////////////////////////////////////////////////////////////////
// --- UNIFORMS ---
/////////////////////////////////////////////////////////////////////

// Since we are using RawShader material, we need to define following uniforms
// ourselves.
uniform mat4 projectionMatrix;

// Note: The following uniforms shall correspond to the .uniforms property
// of material which is using this shader

uniform float  screenWidth;         // rendering window width
uniform float  screenHeight;        // rendering window height
uniform float  spacing;             // octree spacing
uniform float  fov;                 // camera's field of view (in radians)
uniform float  near;                // near plane of the camera
uniform float  far;                 // far plane of the camera
uniform float  opacity;             // [copies itself into varying float vOpacity]
uniform float  uHoveredPointIndex;  // (unique) index of the point currently under the mouse pointer
uniform int    uPickingPass;        // boolean flag indicating whether we shall make "picking pass" and render the point cloud in colors derived from point indices
uniform int    uDummyColorPass;

uniform sampler2D depthMap;           // texture representing scene rendered in colors depending on point distance from the camera

uniform int uSplatWithEdlPass;

// [shadowmap]
//uniform mat4 uDepthMVP;

////////////////////////////////////////////////////////////////////////////////
// --- VARYINGS ---
////////////////////////////////////////////////////////////////////////////////

varying float  vOpacity;         // opacity of the point (doesn't apply for EDL and weighted splats) [from uniform float opacity]
varying vec3   vColor;           // color of the point (fragment)
varying float  vLinearDepth;     // for weighted splats
varying float  vLogDepth;        // for EDL
varying vec3   vViewPosition;    // to determine correct point size and for interpolation
varying float  vRadius;          // for weighted splats and interpolation

varying float  vPointIndex;      // (unique) index of the point
varying vec4   vPointIndexColor; // (unique) color based on the point index

// [shadowmap]
//varying vec4 ShadowCoord;

////////////////////////////////////////////////////////////////////////////////
// UTILITY FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

// [shadowmap] [depth classic]
// (leave here for debug)
vec4 pack_depth (const in float depth)
{
	const vec4 bit_shift = vec4( 256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0 );
	const vec4 bit_mask = vec4( 0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0 );
	vec4 res = mod( depth * bit_shift * vec4( 255 ), vec4( 256 ) ) / vec4( 255 );
	res -= res.xxyz * bit_mask;
	return res;
}

// [shadowmap]
//float unpack_depth(const in vec4 rgba_depth)
//{
//    const vec4 bit_shift = vec4(1.0/(256.0*256.0*256.0), 1.0/(256.0*256.0), 1.0/256.0, 1.0);
//    float depth = dot(rgba_depth, bit_shift);
//    return depth;
//}

////////////////////////////////////////////////////////////////////////////////
// MAIN
////////////////////////////////////////////////////////////////////////////////

void main()
{
    //float depth = gl_FragCoord.z;

    //gl_FragColor = vPointIndexColor;
    //return;

    vec3 color = vColor;

    #if defined color_type_depth_classic
      vec4 dColor = pack_depth (gl_FragCoord.z);
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // SETTING FRAGMENT SHAPE
    ////////////////////////////////////////////////////////////////////////////

    /////////////////////////////////////////
    // SQUARE SHAPE OF POINTS
    /////////////////////////////////////////

    // Square shape is implicit shape of points rendered by WebGL, so we don't
    // have to do anything.

    /////////////////////////////////////////
    // CIRCLE SHAPE OF POINTS
    /////////////////////////////////////////

    // Discards fragments based on their position within rendered point "sprite"
    // (explained more in-depth in the documentation)

    #if defined (circle_point_shape) || defined (paraboloid_point_shape) || defined (splat_point_shape)
      // convert from Clip Space range [0,1] to NDC space range [-1,1]
      float u = 2.0 * gl_PointCoord.x - 1.0;
      float v = 2.0 * gl_PointCoord.y - 1.0;

      // maybe not evident at the first sight, but it's a circle
      // equation in the form of r^2 = a^2 + b^2
      float cc = u*u + v*v;
    #endif
	
    #if defined (circle_point_shape) || defined (splat_point_shape)
      // discard fragments which lie outside of the circle
      // (the center of the circle is at [0,0] of the NDC space)
      if (cc > 1.0)
      {
          #ifdef DISPLAY_CIRCLE_DISCARDED_FRAGMENTS
              gl_FragColor = vec4(0.0,1.0,0.0,1.0);
              return;
          #endif

          discard;
      }
    #endif

    /////////////////////////////////////////
    // PARABOLOID SHAPE
    /////////////////////////////////////////

    // Sets depth manually if the paraboloid shape is used
    // (note: formerly was called "interpolation")

	float linearDepth;
    #if defined (paraboloid_point_shape)
        float wi = 0.0 - cc;
        vec4 pos = vec4(-vViewPosition, 1.0);
        pos.z += wi * vRadius;

        //float linearDepth = pos.z;
        linearDepth = pos.z;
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
	
    #if defined (splat_point_shape)
        // transform back from Window Space to Clip Space
        vec2 uv = gl_FragCoord.xy / vec2(screenWidth, screenHeight);

        // depthMap contains texture where we have rendered point cloud in our
        // custom depth style, which has linear depth saved in RED and exponential in GREEN
        float sDepth = texture2D(depthMap, uv).r;

        //float sDepth = 124.0;//debug

        if (vLinearDepth > sDepth + vRadius)
        {
            discard;
        }
    #endif

    ////////////////////////////////////////////////////////////////////////////
    // SETTING FRAGMENT COLOR
    ////////////////////////////////////////////////////////////////////////////

    if (uDummyColorPass == 1)
    {
      gl_FragColor = vec4(0.0,0.0,0.0,0.0);

      // we don't need to continue further
      return;
    }

    #if defined (color_type_depth_dummy_color)
      gl_FragColor = vec4(0.0,0.0,0.0,0.0);
      return;
    #endif

    /////////////////////////////////////////
    // PICKING PASS?
    /////////////////////////////////////////

    // We have to assign a color to the fragment and terminate right away if
    // this is a picking pass, otherwise we won't be able to produce a picking
    // image for weighted splats

    // picking pass
    if (uPickingPass != 0)
    {
      gl_FragColor = vPointIndexColor;

      // we can terminate right away - this is a picking pass and we already
      // know which color we shall use, so no reason to continue further
      return;
    }
    // not a picking pass, but the currently processed point is being hovered
    else if (vPointIndex == uHoveredPointIndex)
    {
      // TODO pass the color into the shader (probably usine a define)
      // highlight hovered point only in non-picking pass
      gl_FragColor = vec4(0.0,0.0,1.0,1.0);

      // terminate right away - we want to have hovered point colored in
      // the chosen color
      return;
    }

    /////////////////////////////////////////
    // CHOOSING COLOR
    /////////////////////////////////////////

    // Note: be careful, the order of blocks is important - we assign the color
    // into gl_FragColor in the first block and use gl_FragColor in
    // consecutive blocks

    #if defined (color_type_point_index)
        gl_FragColor = vPointIndexColor;
    #elif defined (color_type_depth_classic)
        gl_FragColor = dColor;
    #else
        gl_FragColor = vec4(color, vOpacity);

        // the opacity is written to the buffer, but not "visible", for it to be visible:
        //gl_FragColor = vec4(color * vOpacity, vOpacity);
    #endif

    #if defined (splat_point_shape)
        #if defined (use_edl)
            if (uSplatWithEdlPass == 1)
        #endif
            {
                // old version
                float w = pow(1.0 - cc, 2.0);

                // new version - barely any difference, maybe a tiny little bit smoother
                //float wx = 2.0 * length(2.0 * gl_PointCoord - 1.0);
                //float w = exp(-wx * wx * 0.5);

                gl_FragColor.rgb *= w;
                gl_FragColor.a = w;
            }
    #endif

    #if defined (use_edl)
        #if defined (splat_point_shape)
            if (uSplatWithEdlPass == 0)
        #endif
            {
                gl_FragColor.a = vLogDepth;
            }
    #endif
}
