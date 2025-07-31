
////////////////////////////////////////////////////////////////////////////////

// Fragment shader used for rendering the point cloud.

////////////////////////////////////////////////////////////////////////////////
// PRECISION DEFINITION
////////////////////////////////////////////////////////////////////////////////

precision highp float;
precision highp int;

////////////////////////////////////////////////////////////////////////////////
// --- UNIFORMS ---
////////////////////////////////////////////////////////////////////////////////

uniform mat4 projectionMatrix;

uniform float     uScreenWidth;          // rendering window width
uniform float     uScreenHeight;         // rendering window height

uniform float     uSpacing;              // octree spacing

uniform float     uFov;                  // camera's field of view (in radians)
uniform float     uNear;                 // near plane of the camera
uniform float     uFar;                  // far plane of the camera

uniform bool      uUseOrthoCamera;       // boolean flag indicating whether the current camera is orthographic or not (i.e. perspective)

uniform float     uOpacity;              // opacity of the point (1.0 = fully visible, 0.5 = 50% visible, 0.0 = invisible)

uniform bool      uPickingPass;          // boolean flag indicating whether we shall make "picking pass" and render the point cloud in colors derived from point indices
uniform bool      uDummyColorPass;       // used by PointCloudDummyColorMaterial, when set, the shader renders nothing and just fills the depth buffer
uniform bool      uSplatColorPass;       // boolean flag, we have to set it correctly when splats and EDL are on at the same time

uniform sampler2D uDepthMapSplat;        // texture representing scene rendered using PointColorType.DEPTH (color_type_depth), typically by DepthPointCloudMaterial

////////////////////////////////////////////////////////////////////////////////
// --- VARYINGS ---
////////////////////////////////////////////////////////////////////////////////

varying vec3   vColor;              // color of the point (fragment)
varying float  vLinearDepth;        // for weighted splats and EDL
varying vec3   vViewPosition;       // to determine correct point size and for interpolation
varying float  vRadius;             // for weighted splats and paraboloid point shape
varying vec4   vPointIndexColor;    // (unique) color based on the point index

////////////////////////////////////////////////////////////////////////////////
// SHADER CHUNKS IMPORT AND "SIGNATURES"
////////////////////////////////////////////////////////////////////////////////

// --- UTILITY MACROS ---
//      MACRO_VS_clipVertexOutAndTerminateMain
$pointcloud__macros

// --- UTILITY FUNCTIONS ---
//      vec4 pack_depth (const float depth)
$depth_packing

// --- POINT SHAPE ADJUST ---
//      void resolvePointShape (inout color), side-effects: gl_FragDepthEXT, color (output parameter)
$pointcloud__point_shaping

// --- PICKING PASS ---
//      bool resolvePicking (), side-effects: gl_FragColor
$pointcloud__picking

#if defined(point_shape_splat) || defined(use_edl)
// --- EDL AND SPLAT PASSES ---
//      void edlColorPass (inout vec4 fragmentColor), side-effects: fragmentColor
//      void splatColorPass (inout vec4 fragmentColor), side-effects: fragmentColor
$pointcloud__edl_and_splat_passes
#endif

// --- FRAGMENT COLORING ---
//      vec4 resolveFragmentColor (const vec3 currentPointColor)
$pointcloud__fragment_coloring

////////////////////////////////////////////////////////////////////////////////
// MAIN
////////////////////////////////////////////////////////////////////////////////

void main()
{
    vec3 currentPointColor = vColor;

    /////////////////////////////////////////////////////////////////////
    // SETTING FRAGMENT SHAPE
    /////////////////////////////////////////////////////////////////////

    resolvePointShape (currentPointColor);

    /////////////////////////////////////////////////////////////////////
    // DUMMY PASSES
    /////////////////////////////////////////////////////////////////////

    if (uDummyColorPass)
    {
      // assign zero color and terminate - we don't need to continue further
      MACRO_FS_assignZeroColorAndTerminateMain;
    }

    #if defined (color_type_depthDummyColor)
      MACRO_FS_assignZeroColorAndTerminateMain;
    #endif

    /////////////////////////////////////////////////////////////////////
    // PICKING PASS
    /////////////////////////////////////////////////////////////////////

    if (resolvePicking() == false)
    {
      return;
    }

    /////////////////////////////////////////////////////////////////////
    // SETTING FRAGMENT COLOR
    /////////////////////////////////////////////////////////////////////

    gl_FragColor = resolveFragmentColor (currentPointColor);
}
