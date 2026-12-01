/** Always warm-up (at the start of a day) or cool-down (at the end); never deferred, never rested after. */
export const WARMUP_IDS = new Set(['dynamic-stretch', 'warm-up-walk', 'static-stretch']);

/** Walk-to-the-next-station rest between exercises inside a circuit round. */
export const TRANSITION_REST_S = 15;
