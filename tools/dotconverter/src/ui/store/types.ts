import {Selector} from "reselect";
import {DotconverterState} from "./state/types";

////////////////////////////////////////////////////////////////////////////////

// /**
//  * General simple selector for Dotconverter project.
//  */
// export type DcSelector<T> = Selector<DotconverterState,T>;

/**
 * Helper type for selector. See some selectors.ts file for usage.
 */
export type SliceSelector<STATE, STATE_SLICE, KEY extends keyof STATE_SLICE> = Selector<STATE, STATE_SLICE[KEY]>;
