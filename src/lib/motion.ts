/** Ease-out cubic: fast start, slowing into the finish — used by `CountUp` (ROADMAP M2.3 "Record
 * on summary: count-up of the number"). `t` is progress from 0 to 1. */
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
