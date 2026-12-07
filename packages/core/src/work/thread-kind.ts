import type { WorkKind } from "../events/index.ts";

/**
 * What a thread is for (seat-threads-by-role). The branch words (`WorkKind`) are the only ones that ever travel
 * from a computer; the extra kinds below are read by the office from a thread's title, which it already has.
 */
export type ThreadKind = WorkKind | "investigate" | "research" | "review" | "design";

/**
 * The first verb of a title to the kind of work. Data, not branches (Open/Closed): a new verb is one new row.
 * "Write a spec" starts with "write", so that word is listed too and reads as a proposal.
 */
export const TITLE_VERB_TO_KIND: ReadonlyMap<string, ThreadKind> = new Map<string, ThreadKind>([
  ["fix", "fix"],
  ["build", "feat"],
  ["add", "feat"],
  ["implement", "feat"],
  ["refactor", "refactor"],
  ["find", "investigate"],
  ["investigate", "investigate"],
  ["debug", "investigate"],
  ["research", "research"],
  ["compare", "research"],
  ["explore", "research"],
  ["spec", "spec"],
  ["plan", "spec"],
  ["propose", "spec"],
  ["write", "spec"],
  ["document", "docs"],
  ["review", "review"],
  ["audit", "review"],
  ["test", "test"],
  ["check", "test"],
  ["verify", "test"],
  ["release", "release"],
  ["ship", "release"],
  ["publish", "release"],
  ["design", "design"],
  ["ui", "design"],
]);

/** The kind a thread's title says, from its first word only (letters; a colon or capitals do not matter). */
export function kindOfTitle(title: string | undefined): ThreadKind | undefined {
  const first = title
    ?.trim()
    .split(/\s+/, 1)[0]
    ?.toLowerCase()
    .replace(/[^a-z]/g, "");
  return first === undefined || first === "" ? undefined : TITLE_VERB_TO_KIND.get(first);
}
