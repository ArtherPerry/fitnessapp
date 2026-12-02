/** The Player screen specifically — not its Preview, which is just browsing a day, not "during a
 * workout" (ROADMAP M1.10 #2: holds the update-ready toast off this route). */
export const isPlayerRoute = (pathname: string): boolean => /^\/workout\/[^/]+$/.test(pathname);
