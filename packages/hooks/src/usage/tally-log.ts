import { isModelId, type ModelUsage } from "@parks-and-recs/core";

/**
 * Counting the tokens in a Claude Code session log (show-work-tokens). The log is JSON Lines: one line per
 * message part. Only `assistant` lines carry `message.usage`, and one answer is written as several lines that
 * repeat the same `message.id` and the same counts, so each answer is counted once, by its id.
 *
 * This module is pure: it turns text into numbers and keeps nothing else, so no prompt, reply, code or path can
 * leave it (spec: "Only numbers leave the log").
 */

/** The running totals for one log, and the last answer ids counted (to skip repeats across reads). */
export interface Tally {
  readonly models: Readonly<Record<string, ModelUsage>>;
  readonly seen: readonly string[];
  /** The model that wrote the last answer counted so far (model-follows-session); none before any answer. */
  readonly latest?: string;
}

export const EMPTY_TALLY: Tally = { models: {}, seen: [] };

export interface TallyScope {
  /** The session the log belongs to: in the main log, lines from any other session (a fork's copy) are skipped. */
  readonly sessionId: string;
  /** True for the session's own log, where a helper's lines (`isSidechain`) are skipped; false for a helper's log. */
  readonly main: boolean;
}

/** How many answer ids to remember. Repeats of one answer sit next to each other, so a short memory is enough. */
const SEEN_LIMIT = 200;

/** A whole, non-negative number, or 0 when the field is missing. Anything else makes the line unusable. */
function count(value: unknown): number | undefined {
  if (value === undefined) return 0;
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

interface Answer {
  readonly id: string;
  readonly model: string;
  readonly usage: ModelUsage;
}

/** The answer on one line, or undefined when the line is not a countable answer of this log. */
function answerOn(line: string, scope: TallyScope): Answer | undefined {
  // A cheap check first: most lines (prompts, tool output) have no usage at all.
  if (!line.includes('"usage"')) return undefined;
  let entry: unknown;
  try {
    entry = JSON.parse(line);
  } catch {
    return undefined;
  }
  if (typeof entry !== "object" || entry === null) return undefined;
  const e = entry as { type?: unknown; sessionId?: unknown; isSidechain?: unknown; message?: unknown };
  if (e.type !== "assistant") return undefined;
  if (scope.main && (e.isSidechain === true || e.sessionId !== scope.sessionId)) return undefined;
  const message = e.message as { id?: unknown; model?: unknown; usage?: unknown } | undefined;
  if (typeof message?.id !== "string" || typeof message.model !== "string" || !isModelId(message.model))
    return undefined;
  const u = message.usage as Record<string, unknown> | null | undefined;
  if (typeof u !== "object" || u === null) return undefined;
  const input = count(u.input_tokens);
  const cacheWrite = count(u.cache_creation_input_tokens);
  const cacheRead = count(u.cache_read_input_tokens);
  const output = count(u.output_tokens);
  if (input === undefined || cacheWrite === undefined || cacheRead === undefined || output === undefined) {
    return undefined;
  }
  return { id: message.id, model: message.model, usage: { input, cacheWrite, cacheRead, output } };
}

const plus = (a: ModelUsage | undefined, b: ModelUsage): ModelUsage => ({
  input: (a?.input ?? 0) + b.input,
  cacheWrite: (a?.cacheWrite ?? 0) + b.cacheWrite,
  cacheRead: (a?.cacheRead ?? 0) + b.cacheRead,
  output: (a?.output ?? 0) + b.output,
});

/** Adds the answers in `text` (whole lines) to `start`, each answer once. */
export function tallyLines(text: string, scope: TallyScope, start: Tally = EMPTY_TALLY): Tally {
  const models = new Map(Object.entries(start.models));
  const seen = [...start.seen];
  const known = new Set(seen);
  let latest = start.latest;
  for (const line of text.split("\n")) {
    const answer = answerOn(line, scope);
    if (answer === undefined || known.has(answer.id)) continue;
    known.add(answer.id);
    seen.push(answer.id);
    models.set(answer.model, plus(models.get(answer.model), answer.usage));
    latest = answer.model;
  }
  return {
    models: Object.fromEntries(models),
    seen: seen.slice(-SEEN_LIMIT),
    ...(latest !== undefined ? { latest } : {}),
  };
}
