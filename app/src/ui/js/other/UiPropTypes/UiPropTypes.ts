
////////////////////////////////////////////////////////////////////////////////

/**
 * Collection of custom property definition (validators).
 *
 * Supports chaining .isRequired, just like standard React prop definition do.
 *
 * @type {Object.<string,function>}
 */
const UiPropTypes =
  {
    numberPositive (props, propName, componentName)
    {
      const value = props[propName];

      if (typeof value !== "number" || value < 0)
      {
        return new Error (`'${propName}' in '${componentName}' must be a number >= 0.`);
      }
    },

    number0to1 (props, propName, componentName)
    {
      const value = props[propName];

      if (typeof value !== "number")
      {
        return new Error (`${propName} in ${componentName} should be number.`);
      }

      if (!((value >= 0) && (value <= 1)))
      {
        return new Error (`${propName} in ${componentName} should be between 0 and 1, but is ${value}.`);
      }
    },
  };

////////////////////////////////////////////////////////////////////////////////
// ADDING .isRequired
////////////////////////////////////////////////////////////////////////////////

// We want to have .isRequired functionality, just like in React
// standard prop definition.
// see: https://github.com/facebook/react/issues/9125

/**
 * Factory function for creating 2 versions of custom prop type validator
 * functions - one version in which the prop is optional, and one version in
 * which the prop is required.
 *
 * @param   {function}  customPropTypeValidator   validator function
 * @param   {boolean}   isRequired                defines version to generate (optional vs required)
 * @returns {Function}
 */
function createCustomPropType (customPropTypeValidator, isRequired)
{
  return function (props, propName, componentName)
  {
    const value = props[propName];

    // prop is missing
    if ((value === null) || (typeof value === "undefined"))
    {
      // prop required? throw an error
      if (isRequired)
      {
        return new Error(`'${propName}' in '${componentName}' is required, but no value was specified.`);
      }
      // else: since prop is optional, no need to do anything
    }
    // prop has been provided, all ok
    else
    {
      // call prop validator
      return customPropTypeValidator (...arguments);
    }
  }
}

Object.entries(UiPropTypes).forEach (([propName, propValidator]) =>
{
  UiPropTypes[propName] = createCustomPropType (propValidator, false);

  // we take an advantage of JS ability to be able to save a property on
  // a function (in this case, the saved property is also a function)
  UiPropTypes[propName].isRequired = createCustomPropType (propValidator, true);
});

////////////////////////////////////////////////////////////////////////////////

export {UiPropTypes};
