import {
  Math as Math_,
  Matrix3,
  Matrix4,
  Vector2,
  Vector3,
  Vector4
} from "three";
import {Uuid} from "../../../types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Function for generating UUID (universally unique identifier)
 *
 * @link https://en.wikipedia.org/wiki/Universally_unique_identifier
 */
export function generateObjectUuid(): Uuid
{
  // use three.js function
  return Math_.generateUUID();
}

/**
 * Checks whether the given string is number.
 *
 * @param   n   string that should be tested if it contains a number; can be also number itself, in that case, the method returns obviously TRUE
 * @returns     TRUE if it is number
 */
export function isNumber (n: string | number)
{
  return ( !isNaN (parseFloat (n as string)) && isFinite (n as number) );
}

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
 * @param   value   value for which we are finding the nearest power-of-two that is larger
 * @returns         nearest power-of-two (i.e. 1, 2, 4, 8, ...) larger than the value
 */
export function getNearestLargerPowerOfTwo (value: number)
{
  let pow = 1;

  while (pow < value)
  {
    pow *= 2;
  }

  return pow;
}

/**
 * Checks for array values equality, values are allowed to differ within some
 * (usually very small) constant. Useful for comparing number arrays, vector
 * coordinates, matrix values etc.
 */
export function areArraysQuiteEqual (firstArr: number[], secondArr: number[], eps = 0.001)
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
}

/**
 * See the areArraysQuiteEqual(). The function can actually be used also for
 * three.js Matrices (generally for everything that has .toArray() method).
 *
 * @see areArraysQuiteEqual
 */
export function areVectorsQuiteEqual (firstVector: Vector2 | Vector3 | Vector4 | Matrix3 | Matrix4,
                                      secondVector: Vector2 | Vector3 | Vector4 | Matrix3 | Matrix4,
                                      eps?: number)
{
  return areArraysQuiteEqual (firstVector.toArray(), secondVector.toArray(), eps);
}

/**
 * Similar to .areArraysQuiteEqual().
 *
 * @see areArraysQuiteEqual
 */
export function areVectorsQuiteEqualXy (firstVector: Vector2 | Vector3 | Vector4,
                                        secondVector: Vector2 | Vector3 | Vector4,
                                        eps = 0.001)
{
  if (Math.abs(firstVector.x - secondVector.x) > eps) return false;
  if (Math.abs(firstVector.y - secondVector.y) > eps) return false;

  return true;
}

/**
 * @see areVectorsQuiteEqualXy
 */
export function areVectorsQuiteEqualXyz (firstVector: Vector3 | Vector4,
                                         secondVector: Vector3 | Vector4,
                                         eps = 0.001)
{
  if (Math.abs(firstVector.x - secondVector.x) > eps) return false;
  if (Math.abs(firstVector.y - secondVector.y) > eps) return false;
  if (Math.abs(firstVector.z - secondVector.z) > eps) return false;

  return true;
}

////////////////////////////////////////////////////////////////////////////
// --- CONSTANTS ---
////////////////////////////////////////////////////////////////////////////

export const RAD_TO_DEG_FACTOR = 180 / Math.PI;
export const DEG_TO_RAD_FACTOR = Math.PI / 180;

////////////////////////////////////////////////////////////////////////////
