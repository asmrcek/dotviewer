
////////////////////////////////////////////////////////////////////////////////

// Vertex shader for rendering the point cloud.

////////////////////////////////////////////////////////////////////////////////
// PRECISION DEFINITION
////////////////////////////////////////////////////////////////////////////////

// We have to define these if we're using RawShaderMaterial.
precision highp float;
precision highp int;

//precision mediump float;
//precision mediump int;

////////////////////////////////////////////////////////////////////////////////
// HARD-CODED DEFINES
////////////////////////////////////////////////////////////////////////////////

#define MAX_LIMITBOX_COUNT 10

// as default, use color correction (gamma etc.)
#define USE_COLOR_CORRECTION

////////////////////////////////////////////////////////////////////////////////
// --- ATTRIBUTES ---
////////////////////////////////////////////////////////////////////////////////

// Watch out for GLSL limits.
// For example, maximum safe number of vertex
// attributes is only 16, i.e. most devices will be able to handle only 16
// point attributes.

// Attributes - GLSL safe limit: 16
// see: https://webglstats.com/webgl/parameter/MAX_VERTEX_ATTRIBS

/////////////////////////
// ALL FORMATS
/////////////////////////

attribute vec3  position;
attribute vec3  color;
attribute vec3  normal;
attribute float intensity;
attribute float pointIndex; // our custom attribute, it's a (unique) index of the point

/////////////////////////
// LAS / LAZ FORMAT
/////////////////////////

// bit encoded fields
attribute float returnNumber;
attribute float numberOfReturns;
// TODO scan direction (not implemented)
// TODO edge of flight (not implemented)

attribute float classification;
// TODO scan angle rank (not implemented)
// TODO user data (not implemented)
attribute float  pointSourceId;

////////////////////////////////////////////////////////////////////////////////
// --- UNIFORMS ---
////////////////////////////////////////////////////////////////////////////////

// Uniforms - GLSL safe limit: 128
// see: https://webglstats.com/webgl/parameter/MAX_VERTEX_UNIFORM_VECTORS

// Since we are using RawShader material, we need to define following uniforms
// ourselves.
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
//uniform mat3 normalMatrix; // (doesn't make sense for points)

// Note: The following uniforms shall correspond to the .uniforms property
// of the material which is using this shader.

uniform float  uScreenWidth;               // rendering window width
uniform float  uScreenHeight;              // rendering window height

uniform float  uOctreeSize;
uniform float  uSpacing;                   // octree spacing

uniform float  uFov;                       // perspective camera's field of view (in radians)
uniform float  uNear;                      // near plane of the camera
uniform float  uNearOrthoCameraNotClipped; // near plane of the orthographic camera (no matter whether it's actually active or not) when it's NOT near-clipped (in app, it's possible to turn on "near clipping" for ortho camera, which means it will have positive near, i.e. same as the perspective camera; this value corresponds to the near value when "near clipping" is off, which is the usual setting by the way)
uniform float  uFar;                       // far plane of the camera

uniform bool   uUseOrthoCamera;            // boolean flag indicating whether the current camera is orthographic or not (i.e. perspective)
uniform float  uWidthOrthoCamera;          // width of the orthographic camera (i.e. its right - left plane distance)

uniform float  uOpacity;                   // opacity of the point (1.0 = fully visible, 0.5 = 50% visible, 0.0 = invisible)

uniform bool   uPickingPass;               // boolean flag indicating whether we shall make "picking pass" and render the point cloud in colors derived from point indices

uniform int    uUseSinglePointColor;       // whether we shall use custom color for points
uniform vec4   uSinglePointColor;          // color used for coloring point cloud in a single color; it's vec4, but only from practical reasons, the 4-th component is never used in shaders -> treat as vec3!
uniform bool   uDummyColorPass;            // used by PointCloudDummyColorMaterial, when set, the shader renders nothing and just fills the depth buffer

uniform float  uPointSize;                 // basis for point pixel size (fixed size points used this value, other modes take it into the account)
uniform float  uMinPointSize;              // minimum allowed point pixel size
uniform float  uMaxPointSize;              // maximum allowed point pixel size

uniform float  uLimitboxCount;                        // number of active limit boxes
uniform mat4   uLimitboxMatrices[MAX_LIMITBOX_COUNT]; // inverse matrix of limitboxes

uniform float uColorCorrectionGamma;      // gamma value for color correction
uniform float uColorCorrectionContrast;   // contrast value for color correction
uniform float uColorCorrectionBrightness; // brightness value for color correction

uniform sampler2D uVisibleNodesTexture;           // data texture representing currently visible octree nodes
uniform sampler2D uDepthMapSplat;                 // texture representing scene rendered using PointColorType.DEPTH (color_type_depth), typically by DepthPointCloudMaterial

uniform sampler2D uVisualizationPaletteTexture;   // texture with gradient image, used for visualizing values of e.g. height, but also other attributes
uniform sampler2D uClassificationPaletteTexture;  // 256x1 data texture that maps classification values to colors, used for visualizing classification attribute

////////////////////////////////////////////////////////////////////////////////
// --- VARYINGS ---
////////////////////////////////////////////////////////////////////////////////

// Varyings - GLSL safe limit: 8
// see: https://webglstats.com/webgl/parameter/MAX_VARYING_VECTORS

varying vec3   vColor;           // color of the point (fragment)
varying float  vLinearDepth;     // for weighted splats and EDL
varying vec3   vViewPosition;    // to determine correct point size and for interpolation
varying float  vRadius;          // for weighted splats and paraboloid point shape

varying vec4   vPointIndexColor; // (unique) color based on the point index

////////////////////////////////////////////////////////////////////////////////
// SHADER CHUNKS IMPORT AND "SIGNATURES"
////////////////////////////////////////////////////////////////////////////////

// --- UTILITY MACROS ---
//      MACRO_VS_clipVertexOutAndTerminateMain
#include <pointcloud__macros>

// --- UTILITY FUNCTIONS ---
//      vec4 pack_depth (const float depth)
$depth_packing

// --- CLIPPING ---
//      CLIP_CURRENT_VERTEX_OUT
//      KEEP_CURRENT_VERTEX
//      HIGHLIGHT_CURRENT_VERTEX
//      int clipByLimitboxes ()
$pointcloud__clipping

// --- FILTERING ---
//      MAX_FILTER_VALUES_ARRAY_LENGTH
//      bool filterVertexByValues (float[MAX_FILTER_VALUES_ARRAY_LENGTH] filterValues, bool inverted, float vertexValue)
//      bool filterVertexByRange (float rangeMin, float rangeMax, bool inverted, float vertexValue)
//      bool filterVertex_classification (float classification)
$pointcloud__filtering

// --- FILTERING BY ATTRIBUTES ---
$pointcloud__filtering_attributes

// --- POINT SIZING ---
//      float getLocalTreeDepth()
//      float getPointSizeAttenuation()
//      float resolvePointSize (inout float vRadius), side-effects: vRadius
$pointcloud__point_sizing

// --- COLOR UTILITY FUNCTIONS ---
//      void applyColorCorrection (vec3 inputColor, const float contrast, const float gamma, const float brightness)
$pointcloud__color_correction

// --- COLOR COMPUTATION ---
//      bool resolvePointColor (inout vec3 pointColor, inout vec4 pointIndexColor, const int clipResolveResult), output parameters (side-effects): pointColor, pointIndexColor
$pointcloud__coloring

////////////////////////////////////////////////////////////////////////////////
// MAIN
////////////////////////////////////////////////////////////////////////////////

void main()
{
    /////////////////////////////////////////////////////////////////////
    // POSITION COMPUTATION
    /////////////////////////////////////////////////////////////////////

    vec4 worldPosition = modelMatrix * vec4 (position, 1.0);

    vec4 mvPosition    = modelViewMatrix * vec4 (position, 1.0);

    gl_Position        = projectionMatrix * mvPosition;

    #ifdef use_logarithmic_depth_buffer
        float logarithmicZ = (2.0 * log2(gl_Position.w + 1.0) / log2(uFar + 1.0) - 1.0) * gl_Position.w;
        gl_Position.z = logarithmicZ;
    #endif

    /////////////////////////////////////////////////////////////////////
    // CLIPPING (LIMITBOX)
    /////////////////////////////////////////////////////////////////////

    int clipResolveResult = clipByLimitboxes();

    if (clipResolveResult == CLIP_CURRENT_VERTEX_OUT)
    {
        MACRO_VS_clipVertexOutAndTerminateMain;
    }

    /////////////////////////////////////////////////////////////////////
    // CLIPPING (FILTERING BY ATTRIBUTES)
    /////////////////////////////////////////////////////////////////////

    if (filterByAttributes() == false)
    {
        MACRO_VS_clipVertexOutAndTerminateMain;
    }

    /////////////////////////////////////////////////////////////////////
    // VARYINGS
    /////////////////////////////////////////////////////////////////////

    if (uPickingPass)
    {
        vPointIndexColor = computeColor_pointIndex (pointIndex);
    }

    vViewPosition = -mvPosition.xyz;
    vLinearDepth  = -mvPosition.z;

    /////////////////////////////////////////////////////////////////////
    // DETERMINING CORRECT POINT SIZE
    /////////////////////////////////////////////////////////////////////

    // side-effects: vRadius
    gl_PointSize = resolvePointSize (vRadius);

    /////////////////////////////////////////////////////////////////////
    // PASSING CORRECT POINT COLOR AS VARYING
    /////////////////////////////////////////////////////////////////////

    // side-effects: vColor, vPointIndexColor
    if (resolvePointColor (vColor, vPointIndexColor, clipResolveResult) == false)
    {
      return;
    }
}

////////////////////////////////////////////////////////////////////////////////
// NOTES
////////////////////////////////////////////////////////////////////////////////

/*
Watch out when using built-in shader editors in web browsers. If something
doesn't seem to work, it doesn't necessarily mean that something is wrong with
the application code or shader code! Changes made in shader editors sometimes
doesn't work very well (e.g. texture data is missing).
*/

////////////////////////////////////////////////////////////////////////////////
