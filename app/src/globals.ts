/**
 * This file contains global variables. Try not to abuse it and keep count of
 * globals as low as possible.
 *
 * Note: The file was initially "d.ts" (not just ".ts" like now), but webpack
 * wasn't able to compile the app - probably due to the fact that this file
 * contains import statement, so TypeScript treats it as module. And, well,
 * d.ts files aren't included in TypeScript builds... however, we NEED to be
 * able to access the globals, mainly the ones injected by webpack. So as a
 * workaround, we declare type of global variable, and assign it to another
 * variable that is exported. Our code then imports the exported variable.
 */

////////////////////////////////////////////////////////////////////////////////

import {AppInfo} from "./types/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Injected by webpack at compilation time.
 */
declare var __global__APP_INFO__: AppInfo; // we have to declare the global injected by webpack so we can assign it below

/**
 * (injected by webpack at compilation time).
 */
export const __APP_INFO__ = __global__APP_INFO__;
