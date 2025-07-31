
// should be natively in TS 3.5+, but as of June 2019, there were still some
// problems so we include our type instead..
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;
