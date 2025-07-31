////////////////////////////////////////////////////////////////////////////////
// shader chunk name: pointcloud__color_correction.glsl
////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions for color correction (better visualization).
 */

// exports:
//      void applyColorCorrection (inout vec3 inputColor, const float contrast, const float gamma, const float brightness), side-effects (output parameters): inputColor

////////////////////////////////////////////////////////////////////////////////

//////////////////////////////////////////////////////
// COLOR UTILITY FUNCTIONS
//////////////////////////////////////////////////////

/**
 * Computes contrast factor for the given contrast.
 *
 * @private
 * @param   {float} contrast    value of the contrast
 * @returns {float}             computed contrast factor appropriate for the given contrast
 */
float getContrastFactor (const float contrast)
{
    return (1.0158730158730156 * (contrast + 1.0)) / (1.0158730158730156 - contrast);
}

/**
 * Corrects (adjusts) the color depending on the configuration of gamma,
 * brightness and contrast.
 *
 * Note: Since color is modified by this operation, make sure you don't
 * inadvertently use it when color bears some information, e.g. during picking
 * pass.
 *
 * @public
 * @param   {vec3}  inputColor      output parameter, color that will be adjusted
 * @param   {float} gamma           gamma to be applied (value for default, i.e. no color adjustment, is 1)
 * @param   {float} brightness      brightness to be applied (0 for no color adjustment)
 * @param   {float} contrast        contrast to be applied (0 for no color adjustment)
 */
void applyColorCorrection (inout vec3 inputColor, const float contrast, const float gamma, const float brightness)
{
    inputColor = pow (inputColor, vec3(gamma));
    inputColor = inputColor + brightness;
    inputColor = (inputColor - 0.5) * getContrastFactor(contrast) + 0.5;
    inputColor = clamp(inputColor, 0.0, 1.0);
}

////////////////////////////////////////////////////////////////////////////////
