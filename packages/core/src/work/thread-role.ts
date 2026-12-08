/** The role a thread names for itself (seat-threads-by-role): which teammate does it, and whether it is a quick fix. */
export interface ThreadRole {
  /** The teammate id whose role this is, used as the skill a thread needs. */
  readonly skill: string;
  /** Set only for a quick fix, which is the builder's role on the short chain and the cheapest model. */
  readonly quick?: true;
}

/**
 * The closed list of role tags (data, not branches: Open/Closed). A thread starts its title with one, such as
 * "Builder: Fix export". Lowercase keys; anything not here is no role.
 */
export const ROLE_TAGS: ReadonlyMap<string, ThreadRole> = new Map<string, ThreadRole>([
  ["spec writer", { skill: "spec-writer" }],
  ["ux designer", { skill: "ux-designer" }],
  ["builder", { skill: "builder" }],
  ["quick fix", { skill: "builder", quick: true }],
  ["reviewer", { skill: "reviewer" }],
  ["qa tester", { skill: "qa-tester" }],
  ["release keeper", { skill: "release-keeper" }],
  ["generalist", { skill: "generalist" }],
]);

/** Each role's name as screens write it ("QA tester"), by the teammate id the role seats. */
export const ROLE_NAMES: ReadonlyMap<string, string> = new Map<string, string>([
  ["spec-writer", "Spec writer"],
  ["ux-designer", "UX designer"],
  ["builder", "Builder"],
  ["reviewer", "Reviewer"],
  ["qa-tester", "QA tester"],
  ["release-keeper", "Release keeper"],
  ["generalist", "Generalist"],
]);

/** The role a title starts with ("Builder: ..."), or nothing. Never guessed from other words in the title. */
export function roleOfTitle(title: string | undefined): ThreadRole | undefined {
  const tag = /^\s*([A-Za-z ]{1,20}?)\s*:/.exec(title ?? "")?.[1];
  return tag === undefined ? undefined : ROLE_TAGS.get(tag.trim().replace(/\s+/g, " ").toLowerCase());
}

/** A role as a note names it: one of the closed list's tags, in lowercase ("quick fix"). */
export const ROLE_KEYS = [...ROLE_TAGS.keys()] as [string, ...string[]];

/** The role a note's `role` fact names, or nothing for a value not in the closed list. */
export const roleOfKey = (key: string | undefined): ThreadRole | undefined =>
  key === undefined ? undefined : ROLE_TAGS.get(key);

/** A title without its role tag ("Builder: Fix export" as "Fix export"), for screens that show the role elsewhere. */
export function titleWithoutRole(title: string | undefined): string | undefined {
  if (title === undefined || roleOfTitle(title) === undefined) return title;
  return title.slice(title.indexOf(":") + 1).trim();
}
