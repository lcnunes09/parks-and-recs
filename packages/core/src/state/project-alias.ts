/** Which project each project is shown under, by project key (the owner's "Show under" choice). */
export type ProjectAliases = Readonly<Record<string, string>>;

/**
 * The project a key is shown under. One step only: a chain (a under b under c) uses its first step, and a loop or a
 * project shown under itself changes nothing, so no choice can lose a project or send the office round in circles.
 * Only the owner's own entries count (never an inherited property such as "constructor").
 */
export function shownUnder(key: string, aliases: ProjectAliases): string {
  const book = new Map(Object.entries(aliases));
  const target = book.get(key);
  if (target === undefined || target === key) return key;
  // A loop (target is shown under key) would hide both: keep each project where it is.
  if (book.get(target) === key) return key;
  return target;
}
