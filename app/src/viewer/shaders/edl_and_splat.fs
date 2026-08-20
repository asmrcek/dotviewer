////////////////////////////////////////////////////////////////////////////////

// Fragment shader for EDL and Splat shape rendering.
// Used if point shape is splat or if EDL is on.

////////////////////////////////////////////////////////////////////////////////

/**
 * This is where the screen pass happens.
 *
 * The shader is modified version of EDL shader from Potree, which is modified
 * version of EDL shader from CloudCompare.
 *
 * An important function related to EDL rendering is `edlColorPass`, which is
 * used to produce pointcloud color and depth map for EDL (depth encoded into
 * alpha) which we get hold of through `uColorAndDepthMapEdl`. It's defined in
 * `pointcloud__edl_and_splat_passes.glsl` and called through `resolveFragmentColor`
 * (in `pointcloud__fragment_coloring.glsl`) from the main fragment shader (`pointcloud.fs`).
 *
 * Unlike Potree EDL shader (not sure about the CloudCompare one), this one works
 * also for points behind the camera (which may happen if you use an orthographic
 * camera with a negative near plane value).
 *
 * @see docs/text/edl-orthographic/edl.md
 * @see CloudCompare EDL shader on github - https://github.com/CloudCompare/CloudCompare/blob/b726c0026cb9dc00f18cc5ae78ed46cf18567629/plugins/core/qEDL/shaders/EDL/edl_shade.frag
 */

////////////////////////////////////////////////////////////////////////////////
// COMMENTS
////////////////////////////////////////////////////////////////////////////////

// If only EDL is used, we only need image from regular pass (and bunch of other variables)
// Points in that image already have correct shape and color, and they
// have encoded info for EDL into their alpha. This shader discards some points
// based on that alpha (depth) value, and computes EDL shade which will modify
// point colors (that will produce the EDL effect). The EDL shade is computed
// only from color map (i.e. image from regular pass)!

// If only splats are used, we only need image from regular pass. We say regular
// pass, but it's not the same pass as in the EDL case. In this regular pass,
// we don't write EDL info into alpha values of points; instead we write splat
// info into alpha values of points. This shader then just performs so-called
// "normalization", where each pixel's color from regular pass image is divided
// by its alpha.

// If both EDL and splats are used, then we need variables and pass images from
// both EDL and splats. The difference is that we use EDL to discard points and
// compute EDL shade coefficient. However, since we want splat shape, we will
// use colors from splat's regular pass image, and we will also apply the EDL
// shade coefficient.

////////////////////////////////////////////////////////////////////////////////
// PRECISION DEFINITION
////////////////////////////////////////////////////////////////////////////////

precision highp float;
precision highp int;

////////////////////////////////////////////////////////////////////////////////
// --- UNIFORMS ---
////////////////////////////////////////////////////////////////////////////////

#ifdef use_edl
uniform float     uScreenWidth;                    // width of the rendering area
uniform float     uScreenHeight;                   // height of the rendering area

uniform vec2      uEdlNeighbors[edlNeighborCount]; // coordinates of neighbors in EDL algorithm
uniform float     uEdlStrength;                    // how much the EDL will affect the entire image (larger = more EDL lines, but also more "rough" look)
uniform float     uEdlRadius;                      // how thick the EDL lines will be

uniform sampler2D uColorAndDepthMapEdl;            // image from EDL regular (color) pass, alpha used for EDL info (= actually an encoded depth)

uniform float     uNearOrthoCameraNotClipped;      // near plane of the orthographic camera (no matter whether it's actually active or not) when it's NOT near-clipped (in app, it's possible to turn on "near clipping" for ortho camera, which means it will have positive near, i.e. same as the perspective camera; this value corresponds to the near value when "near clipping" is off, which is the usual setting by the way)
#endif

#ifdef point_shape_splat
uniform sampler2D uColorMapSplat;                  // image from splat regular (color) pass, alpha used for splat info
#endif

uniform float     uOpacity;                        // opacity of the point

////////////////////////////////////////////////////////////////////////////////
// --- VARYINGS ---
////////////////////////////////////////////////////////////////////////////////

varying vec2      vUv;                             // coordinates of the currently processed fragment (used for looking into textures)

////////////////////////////////////////////////////////////////////////////////
// UTILITY FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

// @extern edlNeighborCount;

#ifdef use_edl
    float response (const float depth)
    {
        vec2 uvRadius = uEdlRadius / vec2(uScreenWidth, uScreenHeight);

        float sum = 0.0;

        // edlNeighborCount is a define injected automatically into the shader,
        // and possible values are powers of 2 - e.g. 4, 8, 16
        for (int i = 0; i < edlNeighborCount; i++)
        {
            // side note: possible to pre-compute (uvRadius * uEdlNeighbors[i]) in
            // the main app, but we wanted to have all computations in one place
            vec2 uvNeighbor = vUv + uvRadius * uEdlNeighbors[i];

            float neighbourDepth = texture2D (uColorAndDepthMapEdl, uvNeighbor).a;

            if (neighbourDepth != 0.0)
            {
                if (depth == 0.0)
                {
                    sum += 100.0;
                }
			    else
			    {
				    sum += max(0.0, depth - neighbourDepth);
			    }
            }
        }

        return (sum / float(edlNeighborCount));
    }
#endif

////////////////////////////////////////////////////////////////////////////////
// MAIN
////////////////////////////////////////////////////////////////////////////////

/**
 * The main() is run for each fragment/pixel of the screen plane, so by writing
 * a value into gl_FragColor, we produce the final image.
 */
void main()
{
    #ifdef use_edl
        vec4 colorEdl = texture2D (uColorAndDepthMapEdl, vUv);
        float depth = colorEdl.a;

        float res = response (depth);

        // those background pixels whose neighbors didn't end up adding anything
        // to EDL response (which means the pixel is not part of
        // the "outline highlight" against the background) - discard them,
        // we don't need them
        if ((depth == 0.0) && (res == 0.0))
        {
            discard;
        }

        float edlGainScale = 1.0;

        #if defined(edl_pass_type_balanced)
        {
            // Empirically found that the scale should be always at least 5,
            // for large pointclouds it's better to increase a bit. It's not
            // a very sophisticated formula, but it kinda works.
            edlGainScale = max(5.0, 5.0 * (-uNearOrthoCameraNotClipped / 1500.0));
        }
        #endif

        float edlShade = exp (-res * 300.0 * edlGainScale * uEdlStrength);

        // if we're NOT rendering splats, we can use color from EDL pass
        // as the final color
        #if !defined (point_shape_splat)
    	    gl_FragColor = vec4 (colorEdl.rgb * edlShade, uOpacity);
    	#endif
    #endif


    #ifdef point_shape_splat
        // "normalize" to obtain the correct color of the splat
    	vec4 colorSplat = texture2D (uColorMapSplat, vUv);
    	colorSplat = colorSplat / colorSplat.a;

        // don't forget to apply EDL shade coefficient if EDL is used as well
        #ifdef use_edl
            gl_FragColor = vec4 (colorSplat.rgb * edlShade, uOpacity);
        #else
            gl_FragColor = vec4 (colorSplat.rgb, uOpacity);
        #endif
	#endif
}
