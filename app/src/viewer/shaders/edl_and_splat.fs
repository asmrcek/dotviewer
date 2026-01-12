////////////////////////////////////////////////////////////////////////////////

// Fragment shader for EDL and Splat shape rendering.
// It's used only if point shape is splat and EDL is on.

////////////////////////////////////////////////////////////////////////////////

// If only EDL is used, we only need image from regular pass (and bunch of other variables)
// Points in that image already have correct shape and color, and they
// have encoded info for EDL into their alpha. This shader discards some points
// based on that alpha (depth) value, and computes EDL shade which will modify
// point colors (that will produce the EDL effect).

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

/////////////////////////////////////////////////////////////////////

// (define will be inserted by Three.js, value depends on the value set
// on EdlMaterial.js)
//#define edlNeighborCount 4

////////////////////////////////////////////////////////////////////////////////
// PRECISION DEFINITION
////////////////////////////////////////////////////////////////////////////////

precision highp float;
precision highp int;

////////////////////////////////////////////////////////////////////////////////
// --- UNIFORMS ---
////////////////////////////////////////////////////////////////////////////////

#if defined (use_edl)
    uniform float screenWidth;                    // width of the rendering area
    uniform float screenHeight;                   // height of the rendering area
    uniform vec2  edlNeighbors[edlNeighborCount]; // coordinates of neighbors in EDL algorithm
    uniform float edlStrength;                    // how much the EDL will affect the entire image (larger = more EDL lines, but also more "rough" look)
    uniform float edlRadius;                      // how thick the EDL lines will be
    uniform sampler2D colorMap;                   // image from regular pass, alpha used for EDL info
#endif

#if defined (splat_point_shape)
    uniform sampler2D texture;                 // image from regular pass, alpha used for splat info
    //uniform sampler2D depthMap;
#endif

uniform float opacity;                         // opacity of the point

////////////////////////////////////////////////////////////////////////////////
// --- VARYINGS ---
////////////////////////////////////////////////////////////////////////////////

varying vec2 vUv;                             // coordinates of the currently processed fragment (used for looking into textures)

////////////////////////////////////////////////////////////////////////////////
// CONSTANTS
////////////////////////////////////////////////////////////////////////////////

//#if defined (use_edl)
//// try looking in the orig shader here: https://github.com/CloudCompare/CloudCompare/blob/master/plugins/qEDL/shaders/EDL/edl_shade.frag
//    float infinity = 1.0 / 0.0; // error in Chrome
//    //const float infinity = 1.0;
//
//    //#define infinity 1.0/0.0;
//#endif

////////////////////////////////////////////////////////////////////////////////
// UTILITY FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

#if defined (use_edl)
    float response (float depth)
    {
        // TODO optimization: edlNeighbors[i] can contain uvRadius * edlNeighbors[i] result (can compute in JS), then we can omit the following line and multiplication with uvRadius a while later
        vec2 uvRadius = edlRadius / vec2(screenWidth, screenHeight);

        float sum = 0.0;

        for (int i = 0; i < edlNeighborCount; i++)
        {
            vec2 uvNeighbor = vUv + uvRadius * edlNeighbors[i];

            float neighbourDepth = texture2D(colorMap, uvNeighbor).a;

//            if (neighbourDepth == 0.0)
//            {
//                neighbourDepth = infinity;
//                //neighbourDepth = 1.0 / 0.0;
//            }
//
//            sum += max (0.0, depth - neighbourDepth);

if(neighbourDepth != 0.0){
			if(depth == 0.0){
				sum += 100.0;
			}else{
				sum += max(0.0, depth - neighbourDepth);
			}
}
        }

        return sum / float (edlNeighborCount);
    }
#endif

////////////////////////////////////////////////////////////////////////////////
// MAIN
////////////////////////////////////////////////////////////////////////////////

void main()
{
   #if defined (use_edl)
	    vec4 colorEdl = texture2D(colorMap, vUv);
        float depth = colorEdl.a;

//    	if (depth == 0.0)
//    	{
//    		depth = infinity;
//    		//depth = 1.0 / 0.0;
//    	}

    	float res = response(depth);
    	float shade = exp(-res * 300.0 * edlStrength);

    	if ((colorEdl.a == 0.0) && (res == 0.0))
    	{
    		discard;
    	}

    	// this makes it so that application objects like thin lines (wireframes)
    	// of box volumes (i.e. limitbox), handler glyphs and such, aren't
    	// affected by the EDL, which is what we want
    	if (shade < 0.001)
        {
          shade = 1.0;
        }

        // if we're not rendering splats, we can use color from EDL pass
        // as the final color
        #if !defined (splat_point_shape)
    	    gl_FragColor = vec4(colorEdl.rgb * shade, opacity);
    	#endif
	#endif


    #if defined (splat_point_shape)
        // "normalize" to obtain the correct color of the splat
    	vec4 colorSplat = texture2D(texture, vUv);
    	colorSplat = colorSplat / colorSplat.a;

        // don't forget to apply EDL shade coefficient if EDL is used as well
        #if defined (use_edl)
            gl_FragColor = vec4(colorSplat.rgb * shade, opacity);
        #else
            gl_FragColor = vec4(colorSplat.rgb, opacity);
        #endif
	#endif
}
