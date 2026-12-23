/**
 * Whether the page is older than the office behind it (say-when-pr-checks-unread). The page remembers the first
 * release it saw; when the office later reports a different one, the code the page runs is out of date. Never
 * before both are known, and never for "dev" (a copy of the code has no release to compare).
 */
export function isPageStale(loaded: string | undefined, current: string | undefined): boolean {
  if (loaded === undefined || current === undefined) return false;
  if (loaded === "dev" || current === "dev") return false;
  return loaded !== current;
}
