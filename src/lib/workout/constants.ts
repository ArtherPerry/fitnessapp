/** Always warm-up (at the start of a day) or cool-down (at the end); never deferred, never rested after. */
export const WARMUP_IDS = new Set(['dynamic-stretch', 'warm-up-walk', 'static-stretch']);

/** Walk-to-the-next-station rest between exercises inside a circuit round. */
export const TRANSITION_REST_S = 15;

/** Preview of the next pose, or the pause between a unilateral hold's Left and Right halves
 * (ROADMAP M2.15 #3) — short, since there's no equipment to reset between yoga poses. */
export const HOLD_TRANSITION_S = 8;
