import type { LibraryCard, LibraryDetail, LibraryMark, LibraryResult } from "@parks-and-recs/core";

/**
 * The agent library as the Details page reads it (shared-agent-library). Everything the office sends is checked here
 * before the page draws it, and a card or an agent that is not exactly the expected shape is dropped, never shown
 * half-way. Texts are drawn as plain text by the page, never as markup.
 */

const MARKS: readonly LibraryMark[] = ["Default", "Edited by you", "From the retrospective"];
const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const MAX_VERSION = 1_000_000;
/** The limits the office itself enforces, so a longer text is not something it sent. */
const LIMITS = { name: 40, short: 90, description: 240, rules: 16_384, project: 60, projects: 20, tools: 20 };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length <= max;
const isCount = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
const isStrings = (value: unknown, max: number, each: number): value is string[] =>
  Array.isArray(value) && value.length <= max && value.every((one) => isText(one, each));

function parseCard(value: unknown): LibraryCard | undefined {
  if (!isObject(value)) return undefined;
  const { slug, name, short, version, mark, shared, recommended, hasDefault, newerDefault, suggestions } =
    value;
  if (typeof slug !== "string" || !SLUG.test(slug)) return undefined;
  if (!isText(name, LIMITS.name) || name === "" || !isText(short, LIMITS.short)) return undefined;
  if (!isCount(version, MAX_VERSION) || version < 1) return undefined;
  if (typeof mark !== "string" || !MARKS.some((one) => one === mark)) return undefined;
  if (typeof shared !== "boolean" || typeof newerDefault !== "boolean" || typeof hasDefault !== "boolean")
    return undefined;
  if (!isCount(recommended, LIMITS.projects) || !isCount(suggestions, 1)) return undefined;
  return {
    slug,
    name,
    short,
    version,
    mark: mark as LibraryMark,
    shared,
    recommended,
    hasDefault,
    newerDefault,
    suggestions,
  };
}

/** The cards the office sent, whole ones only; nothing at all when it did not send a list. */
export function parseLibraryCards(value: unknown): LibraryCard[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((one) => {
    const card = parseCard(one);
    return card === undefined ? [] : [card];
  });
}

/** One agent's words for its pop-up, or nothing when the office's answer is not exactly an agent. */
export function parseLibraryDetail(value: unknown): LibraryDetail | undefined {
  const card = parseCard(value);
  if (card === undefined || !isObject(value)) return undefined;
  const { description, rules, model, tools, projects, changedAt } = value;
  if (!isText(description, LIMITS.description) || !isText(rules, LIMITS.rules)) return undefined;
  if (!isStrings(tools, LIMITS.tools, 40) || !isStrings(projects, LIMITS.projects, LIMITS.project))
    return undefined;
  if (model !== undefined && !isText(model, 80)) return undefined;
  if (changedAt !== undefined && !isCount(changedAt, Number.MAX_SAFE_INTEGER)) return undefined;
  return {
    ...card,
    description,
    rules,
    tools,
    projects,
    ...(model === undefined ? {} : { model }),
    ...(changedAt === undefined ? {} : { changedAt }),
  };
}

export interface RulesPart {
  /** "Role", "Mission", "Core directives", "Workflow", or "" for text before the first heading. */
  readonly heading: string;
  readonly text: string;
}

/** The rules in their parts: one part for each `## Heading` line, with any text before the first one kept as its own. */
export function rulesInParts(rules: string): RulesPart[] {
  const parts: { heading: string; lines: string[] }[] = [];
  for (const line of rules.split(/\r?\n/)) {
    const heading = /^#{1,3}\s+(.+?)\s*$/.exec(line)?.[1];
    if (heading !== undefined) parts.push({ heading, lines: [] });
    else {
      if (parts.length === 0) parts.push({ heading: "", lines: [] });
      parts.at(-1)?.lines.push(line);
    }
  }
  return parts
    .map(({ heading, lines }) => ({ heading, text: lines.join("\n").trim() }))
    .filter((part) => part.heading !== "" || part.text !== "");
}

const two = (n: number): string => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "v4 · Edited by you · Today 09:12" in the computer's own time; just version and mark when it was never changed. */
export function headerWords(
  agent: { readonly version: number; readonly mark: LibraryMark; readonly changedAt?: number },
  now: number,
): string {
  const base = `v${String(agent.version)} · ${agent.mark}`;
  if (agent.changedAt === undefined) return base;
  const at = new Date(agent.changedAt);
  const today = new Date(now);
  const time = `${two(at.getHours())}:${two(at.getMinutes())}`;
  const sameDay =
    at.getFullYear() === today.getFullYear() &&
    at.getMonth() === today.getMonth() &&
    at.getDate() === today.getDate();
  return `${base} · ${sameDay ? "Today" : `${String(at.getDate())} ${MONTHS[at.getMonth()] ?? ""}`} ${time}`;
}

/** Who can read the agent. */
export const sharingWords = (shared: boolean): string => (shared ? "Shared" : "Only here");

const ACTIONS = ["save", "create", "default"] as const;

/** The office's answer to a save, create or reset: a version, or one to ten refusals in fixed words. */
export function parseLibraryResult(value: unknown): LibraryResult | undefined {
  if (!isObject(value)) return undefined;
  const { action, slug, ok } = value;
  const named = ACTIONS.find((one) => one === action);
  // A create that was refused has no address word yet, so the slug may be empty.
  if (named === undefined || typeof slug !== "string" || (slug !== "" && !SLUG.test(slug))) return undefined;
  if (ok === true) {
    const { version, changed } = value;
    if (!isCount(version, MAX_VERSION) || version < 1 || typeof changed !== "boolean") return undefined;
    return { action: named, slug, ok: true, version, changed };
  }
  const { errors } = value;
  if (ok !== false || !Array.isArray(errors) || errors.length < 1 || errors.length > 10) return undefined;
  const kept = errors.flatMap((one: unknown) =>
    isObject(one) && isText(one["field"], 40) && isText(one["reason"], 200)
      ? [{ field: one["field"], reason: one["reason"] }]
      : [],
  );
  return kept.length === errors.length ? { action: named, slug, ok: false, errors: kept } : undefined;
}
