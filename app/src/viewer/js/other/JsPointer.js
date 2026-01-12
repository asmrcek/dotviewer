
////////////////////////////////////////////////////////////////////////////////

/**
 * Simulates pointer in JavaScript. The underlying object can be then modified
 * also from functions which do not have access to the context where the
 * pointer was created.
 *
 * Beware of the correct usage:
 *    Accessing the value (think get/set): instanceOfPointer.ptr
 *    Passing it as a pointer (into the function, think of output parameter like in C/C++): instanceOfPointer
 *
 * Example of usage - number counter:
 *
 * Car.js constructor:
 * {
 *   ...
 *
 *   // we created pointer and assigned number 0 as its initial value
 *   var pointerNumberOfWheelsCreated = new JsPointer (0);
 *
 *   ...
 *
 *   for (i = 0; i < 4; i++)
 *   {
 *     // passing a pointer into a function
 *     GuyWhoAssemblesWheels.createWheel (pointerNumberOfWheelsCreated);
 *   }
 *
 *   ...
 *
 *   // it will print 4 wheels
 *   console.log ("This car has " + pointerNumberOfWheelsCreated.ptr + " wheels.");
 * }
 *
 *
 * GuyWhoAssemblesWheels.js:
 *
 * function createWheel (pointerNumberOfWheelsCreated)
 * {
 *   ...
 *
 *   pointerNumberOfWheelsCreated.ptr++; // accessing the value, here we modify it
 *
 *   ...
 * }
 *
 * (end of example)
 *
 * Of course it is possible to store something else in the
 * pointer, e.g. a function.
 *
 */
class JsPointer
{
  /**
   *
   * @param   {*} [initialObjectOrValue]    to what the pointer will point initially
   */
  constructor (initialObjectOrValue)
  {
    this.ptr = initialObjectOrValue;
  }
}

export {JsPointer};