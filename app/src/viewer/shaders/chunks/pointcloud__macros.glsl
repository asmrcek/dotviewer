////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__macros.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Utility macros.
 */

// exports:
//      - Vertex Shader Macros -
//      MACRO_VS_clipVertexOut
//      MACRO_VS_clipVertexOutAndTerminateMain
//
//      - Fragment Shader Macros -
//      MACRO_FS_getDepth
//      MACRO_FS_colorPointByItsIndexAndTerminateMain
//
//      - General Macros -
//      MACRO_zeroRgbaColor
//      MACRO_zeroRgbColor
//      MACRO_rgbColorRED
//      MACRO_rgbColorGREEN
//      MACRO_rgbColorBLUE
//      MACRO_rgbColorYELLOW

////////////////////////////////////////////////////////////////////////////////

// By setting position outside of the [-1,-1,-1] to [1,1,1] cube,
// the vertex is clipped out by WebGL and fragment shader is
// never run for it.
#define MACRO_VS_clipVertexOut gl_Position = vec4 (9999.0, 9999.0, 9999.0, 1.0)

#define MACRO_VS_clipVertexOutAndTerminateMain MACRO_VS_clipVertexOut; return

#define MACRO_FS_getDepth gl_FragCoord.z
#define MACRO_FS_colorPointByItsIndexAndTerminateMain gl_FragColor = vPointIndexColor; return
#define MACRO_FS_assignZeroColorAndTerminateMain gl_FragColor = MACRO_zeroRgbaColor; return

#define MACRO_zeroRgbaColor vec4 (0.0, 0.0, 0.0, 0.0)
#define MACRO_zeroRgbColor vec3 (0.0, 0.0, 0.0)

#define MACRO_rgbColorRED vec3 (1.0, 0.0, 0.0)
#define MACRO_rgbColorGREEN vec3 (0.0, 1.0, 0.0)
#define MACRO_rgbColorBLUE vec3 (0.0, 0.0, 1.0)
#define MACRO_rgbColorYELLOW vec3 (1.0, 1.0, 0.0)


