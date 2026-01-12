"use strict";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around mathematical stuff.
 *
 * @namespace
 */
var MathUtils =
  {
    /**
     * Checks whether the given string is number.
     *
     * @param   {string|number}   n   string that should be tested if it contains a number; can be also number itself, in that case, the method returns obviously TRUE
     * @returns {boolean}             TRUE if it is number
     */
    isNumber (n)
    {
      return ( !isNaN (parseFloat (n)) && isFinite (n) );
    },

    /**
     * Computes the nearest power-of-two that is larger than the given value.
     *
     * Examples:
     * getNearestLargerPowerOfTwo (8)    -> 8
     * getNearestLargerPowerOfTwo (11)   -> 16
     * getNearestLargerPowerOfTwo (12)   -> 16
     * getNearestLargerPowerOfTwo (16)   -> 16
     * getNearestLargerPowerOfTwo (16.1) -> 32
     *
     * @param   {number}  value   value for which we are finding the nearest power-of-two that is larger
     * @returns {number}          nearest power-of-two (i.e. 1, 2, 4, 8, ...) larger than the value
     */
    getNearestLargerPowerOfTwo (value)
    {
      let pow = 1;

      while (pow < value)
      {
        pow *= 2;
      }

      return pow;
    },

    areArraysQuiteEqual (firstArr, secondArr, eps = 0.001)
    {
      if (firstArr.length !== secondArr.length)
      {
        return false;
      }

      for (let i = 0; i < firstArr.length; i++)
      {
        if (Math.abs(firstArr[i] - secondArr[i]) > eps)
        {
          return false;
        }
      }

      return true;
    },
    //
    // areArraysOfVectorsQuiteEqual (firstVectorArr, secondVectorArr, eps)
    // {
    //   return GeometricUtils.areArraysQuiteEqual (
    //     firstVectorArr.map (vec => vec.toArray()),
    //     secondVectorArr.map (vec => vec.toArray()),
    //       eps
    //     );
    // },

    areVectorsQuiteEqual (firstVector, secondVector, eps)
    {
      return MathUtils.areArraysQuiteEqual (firstVector.toArray(), secondVector.toArray(), eps);
    },

    areVectorsQuiteEqualXy (firstVector, secondVector, eps = 0.001)
    {
      if (Math.abs(firstVector.x - secondVector.x) > eps) return false;
      if (Math.abs(firstVector.y - secondVector.y) > eps) return false;

      return true;
    },

    areVectorsQuiteEqualXyz (firstVector, secondVector, eps = 0.001)
    {
      if (Math.abs(firstVector.x - secondVector.x) > eps) return false;
      if (Math.abs(firstVector.y - secondVector.y) > eps) return false;
      if (Math.abs(firstVector.z - secondVector.z) > eps) return false;

      return true;
    },

    ////////////////////////////////////////////////////////////////////////////
    // --- CONSTANTS ---
    ////////////////////////////////////////////////////////////////////////////

    /**
     * @type {number}
     * @private
     */
    _RAD_TO_DEG_FACTOR: 180 / Math.PI,

    /**
     * @type {number}
     * @private
     */
    _DEG_TO_RAD_FACTOR: Math.PI / 180,
};

export {MathUtils};