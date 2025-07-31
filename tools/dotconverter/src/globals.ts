import {ConverterAppInfo} from "../utils/types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Injected by webpack at compilation time.
 */
declare var __global__CONVERTER_APP_INFO__: ConverterAppInfo; // we have to declare the global injected by webpack so we can assign it below

/**
 * (injected by webpack at compilation time).
 */
export const __CONVERTER_APP_INFO__ = __global__CONVERTER_APP_INFO__;
