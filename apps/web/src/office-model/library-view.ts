import {
  HISTORY_SHOWN,
  type LibraryAddressView,
  UNKNOWN_PROJECT,
  type LibraryCard,
  type LibraryDetail,
  type LibraryHistoryEntry,
  type LibraryMark,
  type LibraryResult,
} from "@parks-and-recs/core";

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

/** "Today 09:12" or "21 Dec 09:12", in the computer's own time. */
export function whenWords(changedAt: number, now: number): string {
  const at = new Date(changedAt);
  const today = new Date(now);
  const time = `${two(at.getHours())}:${two(at.getMinutes())}`;
  const sameDay =
    at.getFullYear() === today.getFullYear() &&
    at.getMonth() === today.getMonth() &&
    at.getDate() === today.getDate();
  return `${sameDay ? "Today" : `${String(at.getDate())} ${MONTHS[at.getMonth()] ?? ""}`} ${time}`;
}

/** "v4 · Edited by you · Today 09:12" in the computer's own time; just version and mark when it was never changed. */
export function headerWords(
  agent: { readonly version: number; readonly mark: LibraryMark; readonly changedAt?: number },
  now: number,
): string {
  const base = `v${String(agent.version)} · ${agent.mark}`;
  return agent.changedAt === undefined ? base : `${base} · ${whenWords(agent.changedAt, now)}`;
}

/** Who can read the agent. */
export const sharingWords = (shared: boolean): string => (shared ? "Shared" : "Only here");

const ACTIONS = ["save", "create", "default", "restore"] as const;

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

/** The address the office told this window: a web address ending in /l/ and 32 hex characters, never anything else. */
export function parseLibraryAddress(message: Record<string, unknown>): LibraryAddressView | undefined {
  if (message["state"] === "needs-sharing") return { state: "needs-sharing" };
  if (message["state"] === "unavailable") return { state: "unavailable" };
  const address = message["address"];
  if (message["state"] !== "ready" || typeof address !== "string" || address.length > 300) return undefined;
  try {
    const url = new URL(address);
    const word = url.pathname.split("/").at(-1) ?? "";
    const before = url.pathname.split("/").at(-2);
    const plain = url.search === "" && url.hash === "" && url.username === "" && url.password === "";
    const web = url.protocol === "https:" || url.protocol === "http:";
    return web && plain && before === "l" && /^[0-9a-f]{32}$/.test(word) && !address.includes(" ")
      ? { state: "ready", address }
      : undefined;
  } catch {
    return undefined;
  }
}

/** Most projects a new agent can offer to recommend: a long list helps nobody. */
export const MAX_RECOMMENDED_PROJECTS = 50;

/**
 * The project names a new agent can recommend: those reported by hooks and those seen on threads, each once and
 * sorted. The group for threads with no project name, empty names and names over 60 characters are left out.
 */
export function projectsForLibrary(heard: readonly string[], seen: Iterable<string>): string[] {
  return [...new Set([...heard, ...seen])]
    .filter((name) => name !== "" && name !== UNKNOWN_PROJECT && name.length <= 60)
    .sort((x, y) => x.localeCompare(y))
    .slice(0, MAX_RECOMMENDED_PROJECTS);
}

/** The kept versions the office sent: whole entries only, never more than History shows. */
export function parseLibraryHistory(value: unknown): LibraryHistoryEntry[] | undefined {
  if (!Array.isArray(value) || value.length > HISTORY_SHOWN) return undefined;
  return value.flatMap((one: unknown) => {
    if (!isObject(one)) return [];
    const { version, label, short, rules, changedAt, shipped } = one;
    if (!isCount(version, MAX_VERSION) || version < 1) return [];
    if (!isText(label, 60) || !isText(short, LIMITS.short) || !isText(rules, LIMITS.rules)) return [];
    if (changedAt !== undefined && !isCount(changedAt, Number.MAX_SAFE_INTEGER)) return [];
    return [
      {
        version,
        label,
        short,
        rules,
        ...(changedAt === undefined ? {} : { changedAt }),
        ...(shipped === true ? { shipped: true as const } : {}),
      },
    ];
  });
}

export interface DiffLine {
  readonly kind: "same" | "removed" | "added";
  readonly text: string;
}

/** Longest text Compare will line up: more lines than this on either side and it says so instead of freezing. */
export const DIFF_MAX_LINES = 600;

/**
 * Compare: the old words against the current ones, line by line (longest common lines kept as they are).
 * Returns undefined when either side is longer than DIFF_MAX_LINES lines ("too long to compare").
 */
export function diffLines(before: string, after: string): DiffLine[] | undefined {
  const a = before === "" ? [] : before.split(/\r?\n/);
  const b = after === "" ? [] : after.split(/\r?\n/);
  if (a.length > DIFF_MAX_LINES || b.length > DIFF_MAX_LINES) return undefined;
  // Lengths of the longest common run of lines for every pair of suffixes, in one flat numeric table.
  const width = b.length + 1;
  const common = new Uint32Array((a.length + 1) * width);
  const at = (i: number, j: number): number => common.at(i * width + j) ?? 0;
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      common[i * width + j] =
        a.at(i) === b.at(j) ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const left = a.at(i);
    const right = b.at(j);
    if (left !== undefined && left === right) {
      out.push({ kind: "same", text: left });
      i += 1;
      j += 1;
    } else if (left !== undefined && (right === undefined || at(i + 1, j) >= at(i, j + 1))) {
      out.push({ kind: "removed", text: left });
      i += 1;
    } else if (right !== undefined) {
      out.push({ kind: "added", text: right });
      j += 1;
    }
  }
  return out;
}
