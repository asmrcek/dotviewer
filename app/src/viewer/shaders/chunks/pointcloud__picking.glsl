////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__picking.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Contains function for handling picking pass of the shader.
 */

// exports:
//      bool resolvePicking (), side-effects: gl_FragColor

////////////////////////////////////////////////////////////////////////////////

/**
 * Handles picking pass of the shader.
 *
 * @side-effect             gl_FragColor
 * @returns     {boolean}                   FALSE when it's a picking pass and main thread should be terminated, TRUE otherwise
 */
bool resolvePicking ()
{
    // We have to assign a color to the fragment and terminate right away if
    // this is a picking pass, otherwise we won't be able to produce a picking
    // image for weighted splats.

    // picking pass
    if (uPickingPass)
    {
      gl_FragColor = vPointIndexColor;

      // we can terminate right away - this is a picking pass and we already
      // know which color we shall use, so no reason to continue further
      return false;
    }

    // regular pass
    return true;
}
