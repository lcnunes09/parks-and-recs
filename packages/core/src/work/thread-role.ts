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
  ["coordinator", { skill: "generalist" }],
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

/** A tag with capitals, spaces and hyphens ignored: "Quick-fix", "Quickfix" and "QUICK FIX" all read "quickfix". */
const compact = (tag: string): string => tag.replace(/[\s-]+/g, "").toLowerCase();

/** The table's keys by their compact spelling, so every spelling of a tag finds the one key. */
const KEYS_BY_SPELLING: ReadonlyMap<string, string> = new Map(
  [...ROLE_TAGS.keys()].map((key) => [compact(key), key]),
);

/**
 * The one table key a written tag stands for ("Quick-fix" as "quick fix"), or nothing for a word outside the table.
 * The office and the reporter both read tags through this, so there is one list and one way of reading it.
 */
export function roleKeyOfTag(tag: string | undefined): string | undefined {
  return tag === undefined ? undefined : KEYS_BY_SPELLING.get(compact(tag));
}

/** The words before the first colon of a title: letters, spaces and hyphens only, up to 20 characters. */
export const TITLE_TAG = /^\s*([A-Za-z -]{1,20}?)\s*:/;

/** The role a title starts with ("Builder: ..."), or nothing. Never guessed from other words in the title. */
export function roleOfTitle(title: string | undefined): ThreadRole | undefined {
  const key = roleKeyOfTag(TITLE_TAG.exec(title ?? "")?.[1]);
  return key === undefined ? undefined : ROLE_TAGS.get(key);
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
