/**
 * What the window knows about free-time choices on this computer (local-free-time-choices): the Free-time log and
 * a quiet count. Words and numbers only, read with a strict shape check; the words are only ever shown as text.
 */
export type Treatment = "as_written" | "filed_as_request" | "not_shown";

export interface FreeTimeLogRow {
  readonly agent: string;
  /** What the agent said it wanted to do, cleaned by the office. */
  readonly label: string;
  readonly treatment: Treatment;
  /** Where it happened in words ("the lakeside park", "on the floor"). */
  readonly place: string;
  readonly at: number;
  /** Set when the wish was filed as a request in For you. */
  readonly requestId?: string;
}

export interface FreeTimeView {
  /** Newest first, at most fifty. */
  readonly log: readonly FreeTimeLogRow[];
  /** Wishes the office did not show today: a count only, the words are never kept. */
  readonly notShownToday: number;
}

export const NO_FREE_TIME: FreeTimeView = { log: [], notShownToday: 0 };

const LOG_MAX = 50;
const TEXT_MAX = 200;
const TREATMENTS: ReadonlySet<unknown> = new Set(["as_written", "filed_as_request", "not_shown"]);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= TEXT_MAX;

function parseRow(value: unknown): FreeTimeLogRow | undefined {
  if (!isObject(value)) return undefined;
  const { agent, label, treatment, place, at, requestId } = value;
  if (!isText(agent) || !isText(label) || !isText(place)) return undefined;
  if (!TREATMENTS.has(treatment) || typeof at !== "number" || !Number.isFinite(at)) return undefined;
  return {
    agent,
    label,
    treatment: treatment as Treatment,
    place,
    at,
    ...(isText(requestId) ? { requestId } : {}),
  };
}

/** Reads the office's view; a row that does not fit is dropped, a view that does not fit is nothing. */
export function parseFreeTimeView(value: unknown): FreeTimeView | undefined {
  if (!isObject(value) || !Array.isArray(value.log)) return undefined;
  const { notShownToday } = value;
  if (typeof notShownToday !== "number" || !Number.isInteger(notShownToday) || notShownToday < 0) {
    return undefined;
  }
  const log = (value.log as unknown[])
    .map(parseRow)
    .filter((row) => row !== undefined)
    .slice(0, LOG_MAX);
  return { log, notShownToday };
}

const TREATMENT_WORDS: Record<Treatment, string> = {
  as_written: "As written",
  filed_as_request: "Filed as request",
  not_shown: "Not shown",
};

/** How the office showed an entry, in words (the chip also has a shape, so colour never carries it). */
export const treatmentWords = (treatment: Treatment): string => TREATMENT_WORDS[treatment]; // eslint-disable-line security/detect-object-injection -- a closed set of three

/** The one quiet line about wishes the office did not show; nothing when there were none. */
export function notShownWords(count: number): string | undefined {
  if (count <= 0) return undefined;
  return count === 1 ? "1 wish was not shown today." : `${String(count)} wishes were not shown today.`;
}
