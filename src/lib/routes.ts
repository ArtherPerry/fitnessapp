/** The Player screen specifically — not its Preview, which is just browsing a day, not "during a
 * workout" (ROADMAP M1.10 #2: holds the update-ready toast off this route). Matches a routine's
 * Player too (ROADMAP M2.15 #5) — leaving mid-routine loses progress the same way. */
export const isPlayerRoute = (pathname: string): boolean => /^\/(workout|routine)\/[^/]+$/.test(pathname);
