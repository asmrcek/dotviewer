////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__point_sizing.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains function for finding out correct point size, and also utility
 * functions that aid in computing adaptive point size.
 */

// exports:
//      float getLocalTreeDepth()
//      float getPointSizeAttenuation()
//      float resolvePointSize (inout float vRadius), side-effects: vRadius

////////////////////////////////////////////////////////////////////////////////
// ADAPTIVE POINT SIZE UTILITY FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

#if (defined(point_size_adaptive) || defined(color_type_octreeDepth))
    /**
     * Number of 1-bits up to inclusive index position.
     * Number is treated as if it were an integer in the range 0-255.
     * For Octree.
     *
     * @private
     */
    float numberOfOnes(float number, float index)
    {
        float tmp = mod (number, pow(2.0, index + 1.0));
        float numOnes = 0.0;

        for (float i = 0.0; i < 8.0; i++)
        {
            if (mod(tmp, 2.0) != 0.0)
            {
                numOnes++;
            }

            tmp = floor(tmp / 2.0);
        }

        return numOnes;
    }

    /**
     * Checks whether the bit at index is 1.
     * Number is treated as if it were an integer in the range 0-255.
     * For Octree.
     * (unfortunately, GLSL doesn't have bitshift operators, so we have to do
     * it like this)
     *
     * @private
     */
    bool isBitSet(float number, float index)
    {
        return mod(floor(number / pow(2.0, index)), 2.0) != 0.0;
    }

    // TODO I still don't fully understand this...
    /**
     * Finds the tree depth at the point position. For Octree.
     *
     * @public
     */
    float getLocalTreeDepth()
    {
        vec3 offset = vec3(0.0, 0.0, 0.0);

        float iOffset = 0.0;

        // (note: the new version of shaders assign uniform variable "level" here, but
        //  it's always 0, so no need to incorporate)
        float depth = 0.0;

        for (float i = 0.0; i <= 1000.0; i++) // no idea why 1000.0, probably if there was 1000 octree levels?
        {
            //float nodeSizeAtLevel = uOctreeSize  / pow(2.0, i + level + 0.0); // weird results
            float nodeSizeAtLevel = uOctreeSize  / pow(2.0, i);

            vec3 index3d = (position - offset) / nodeSizeAtLevel;
            index3d = floor(index3d + 0.5); // + 0.5 and floor because of rounding issues??? I think it's a common trick
            float index = 4.0*index3d.x + 2.0*index3d.y + index3d.z;

            // 2048.0 because visibility texture has width of 2048
            // 0.0 because visibility texture has height of 1 (so our y-coordinate is 0, i.e. the first and only row of the texture pixels)
            // TODO what if there are more than 2048 visible nodes... ? Can we handle it with 2048x1 texture? I'm not sure.
            vec4 value = texture2D(uVisibleNodesTexture, vec2(iOffset / 2048.0, 0.0));

            // RED chanel has bitmask that stores visible children of the node
            // (which is probably iOffset-th in the .uVisibleNodesTexture array in the main app)
            // * 255.0 converts from [0,1] in texture to [0,255] range
            float mask = value.r * 255.0;

            // now we check if index-th bit in mask number is flipped
            if (isBitSet(mask, index))
            {
                // if it is, it means that current node has i-th child that is visible
                // ... which means there are more visible child nodes at this position

                // old version, probably could cause problems if stored number
                // is bigger than 256 (see comments in JavaScript)
                //iOffset += (value.g * 255.0) + numberOfOnes(mask, index - 1.0);

                iOffset += (value.g * 255.0) * 256.0 + (value.b * 255.0) + numberOfOnes(mask, index - 1.0);

                //iOffset = iOffset + value.g * 255.0 + numberOfOnes(mask, index - 1.0);

                depth++;
            }
            else
            {
                // no more visible child nodes at this position

                // IMPORTANT:

                // I have no idea why, but when we do this, the application
                // crashes in Chrome. Maybe it's just my PC.
                //return depth;

                // ... but if we do this, everything works :o)
                // (How did we found out? By experimenting a lot of hours..)
                if (depth == 0.0) return depth;
                if (depth != 0.0) return depth;
            }

            offset += (vec3(1.0, 1.0, 1.0) * nodeSizeAtLevel * 0.5) * index3d;
        }

        return depth;
    }

    /**
     * @public
     */
    float getPointSizeAttenuation()
    {
        return pow(1.9, getLocalTreeDepth());
    }

#endif

////////////////////////////////////////////////////////////////////////////////
// POINT SIZE COMPUTATION
////////////////////////////////////////////////////////////////////////////////

/**
 * Finds out appropriate point (vertex) size depending on shader settings and
 * type of the camera (perspective vs orthographic).
 *
 * @param   {number}    vRadius output parameter
 * @returns {number}            computed point size
 */
float resolvePointSize (inout float vRadius)
{
    float projFactor = 0.0;

    if (uUseOrthoCamera)
    {
       projFactor = uScreenWidth / uWidthOrthoCamera;
    }
    else
    {
       float slope = tan(uFov / 2.0);

       projFactor = 1.0 / slope;
       projFactor /= vViewPosition.z;
       projFactor *= uScreenHeight / 2.0;
    }

    float finalPointSize = 1.0;

    #if defined (point_size_fixed)
        finalPointSize = uPointSize;
    #elif defined (point_size_attenuated)
        finalPointSize = uPointSize * projFactor;
    #elif defined (point_size_adaptive)
        float r = uSpacing * 1.7; // 1.5
        float worldSpaceSize = uPointSize * r / getPointSizeAttenuation();

        finalPointSize = worldSpaceSize * projFactor;
    #endif

    // ensure the point isn't smaller/bigger than it could be based on the
    // min/max size restriction variables
    finalPointSize = max(uMinPointSize, finalPointSize);
    finalPointSize = min(uMaxPointSize, finalPointSize);

    vRadius = finalPointSize / projFactor;

    return finalPointSize;
}

////////////////////////////////////////////////////////////////////////////////
