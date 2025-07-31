
////////////////////////////////////////////////////////////////////////////////

/**
 * Simulates (number) pointer in JavaScript.
 *
 * Beware of the correct usage:
 *    Accessing the value (think get/set): instanceOfPointer.ptr
 *    Passing it as a pointer (into the function, think of output parameter like in C/C++): instanceOfPointer
 *
 * @example
 * Example of usage - number counter:
 *
 * Car.js constructor:
 * {
 *   ...
 *
 *   // we created pointer and assigned number 0 as its initial value
 *   var pointerNumberOfWheelsCreated = new NumberPointer (0);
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
 *   // it will print "4 wheels"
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
 */
class NumberPointer
{
  ptr: number;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (initialPointerValue: number = 0)
  {
    this.ptr = initialPointerValue;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  resetPointer()
  {
    this.ptr = 0;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {NumberPointer};
