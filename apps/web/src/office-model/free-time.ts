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
  /** Set when the wish was filed as a request in the Requests group. */
  readonly requestId?: string;
}

export interface FreeTimeView {
  /** Newest first, at most fifty. */
  readonly log: readonly FreeTimeLogRow[];
  /** Wishes the office did not show today: a count only, the words are never kept. */
  readonly notShownToday: number;
  /** Open requests and the ones answered lately. */
  readonly requests: readonly RequestRow[];
  /** Open wants, at most three per agent. */
  readonly wants: readonly WantRow[];
  /** Each agent's diary, newest first, at most twenty rows per agent. */
  readonly diary: readonly DiaryRow[];
  /** While the hour's chat lines are used up: when the pause ends. */
  readonly chatPausedUntil?: number;
}

export const NO_FREE_TIME: FreeTimeView = { log: [], notShownToday: 0, requests: [], wants: [], diary: [] };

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
  const until = value.chatPausedUntil;
  return {
    log,
    notShownToday,
    requests: rowsOf(value.requests, parseRequest, REQUESTS_MAX),
    wants: perAgent(rowsOf(value.wants, parseWant, 100), WANTS_PER_AGENT),
    diary: perAgent(rowsOf(value.diary, parseDiary, 400), DIARY_PER_AGENT),
    ...(typeof until === "number" && Number.isFinite(until) ? { chatPausedUntil: until } : {}),
  };
}

const REQUESTS_MAX = 60;
const WANTS_PER_AGENT = 3;
const DIARY_PER_AGENT = 20;
const REQUEST_STATES: ReadonlySet<unknown> = new Set(["open", "accepted", "declined", "snoozed", "expired"]);
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function rowsOf<T>(value: unknown, parse: (row: unknown) => T | undefined, max: number): T[] {
  if (!Array.isArray(value)) return [];
  return (value as unknown[])
    .map(parse)
    .filter((row) => row !== undefined)
    .slice(0, max);
}

/** Keeps the first few rows of each agent, in the order the office sent them. */
function perAgent<T extends { readonly agent: string }>(rows: readonly T[], most: number): T[] {
  const seen = new Map<string, number>();
  return rows.filter((row) => {
    const n = (seen.get(row.agent) ?? 0) + 1;
    seen.set(row.agent, n);
    return n <= most;
  });
}

function parseRequest(value: unknown): RequestRow | undefined {
  if (!isObject(value)) return undefined;
  const { id, agent, text, state, at, openedAt, answeredAt } = value;
  if (!isText(id) || !isText(agent) || !isText(text) || !REQUEST_STATES.has(state)) return undefined;
  if (!isTime(at) || !isTime(openedAt)) return undefined;
  return {
    id,
    agent,
    text,
    state: state as RequestState,
    at,
    openedAt,
    ...(isTime(answeredAt) ? { answeredAt } : {}),
    ...(value.snoozedBefore === true ? { snoozedBefore: true as const } : {}),
  };
}

function parseWant(value: unknown): WantRow | undefined {
  if (!isObject(value)) return undefined;
  const { agent, text, at } = value;
  return isText(agent) && isText(text) && isTime(at) ? { agent, text, at } : undefined;
}

function parseDiary(value: unknown): DiaryRow | undefined {
  if (!isObject(value)) return undefined;
  const { agent, label, count, lastAt, favourite } = value;
  if (!isText(agent) || !isText(label) || !isTime(lastAt) || typeof favourite !== "boolean") return undefined;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return undefined;
  return { agent, label, count, lastAt, favourite };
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

export type RequestState = "open" | "accepted" | "declined" | "snoozed" | "expired";

/** One request for the owner: an agent's words and what became of it. Plain text only. */
export interface RequestRow {
  readonly id: string;
  readonly agent: string;
  readonly text: string;
  readonly state: RequestState;
  /** When it was filed. */
  readonly at: number;
  /** When it last became open. */
  readonly openedAt: number;
  readonly answeredAt?: number;
  /** It was snoozed once already: no second Snooze is offered. */
  readonly snoozedBefore?: true;
}

/** One open want of an agent, in its own words. */
export interface WantRow {
  readonly agent: string;
  readonly text: string;
  readonly at: number;
}

/** One diary entry; the star is for something done more than once. */
export interface DiaryRow {
  readonly agent: string;
  readonly label: string;
  readonly count: number;
  readonly lastAt: number;
  readonly favourite: boolean;
}

const DAY_MS = 24 * 3_600_000;
const EXPIRY_MS = 7 * DAY_MS;
const sameDay = (a: number, b: number): boolean => new Date(a).toDateString() === new Date(b).toDateString();

/** When a request stopped being open: her answer, or the moment it expired. */
const settledAt = (r: RequestRow): number => r.answeredAt ?? r.openedAt + EXPIRY_MS;

/**
 * What the Requests group lists: every open request, newest first, then those answered or expired today, newest
 * first. Answered entries leave at the end of the day; when there is nothing the group is not drawn.
 */
export function requestsShown(requests: readonly RequestRow[], now: number): readonly RequestRow[] {
  const open = requests.filter((r) => r.state === "open").sort((a, b) => b.at - a.at);
  const today = requests
    .filter((r) => r.state !== "open" && sameDay(settledAt(r), now))
    .sort((a, b) => settledAt(b) - settledAt(a));
  return [...open, ...today];
}

/** "2 h ago": how long ago the agent asked. */
export function requestAgeWords(at: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${String(minutes)} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${String(hours)} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${String(days)} days ago`;
}

/** "Expires in 6 days": an unanswered request goes after seven days. */
export function expiresWords(request: RequestRow, now: number): string {
  const days = Math.floor((request.openedAt + EXPIRY_MS - now) / DAY_MS);
  if (days < 1) return "Expires today";
  return days === 1 ? "Expires in 1 day" : `Expires in ${String(days)} days`;
}

/** Which of the four an answered request is, in words (the entry also has a shape). Nothing for an open one. */
export function requestAnswerWords(state: RequestState, name: string): string | undefined {
  switch (state) {
    case "accepted":
      return "Accepted. Only your answer was recorded.";
    case "declined":
      return `Declined. ${name} was told, nothing else changes.`;
    case "snoozed":
      return "Snoozed, back tomorrow.";
    case "expired":
      return "Expired after 7 days with no answer.";
    default:
      return undefined;
  }
}

/** The open requests that count in Needs you: none unless the owner turned the switch on. */
export function countedRequests(view: FreeTimeView, counting: boolean): readonly RequestRow[] {
  return counting ? view.requests.filter((r) => r.state === "open") : [];
}

export const wantsOf = (view: FreeTimeView, agent: string): readonly WantRow[] =>
  view.wants.filter((w) => w.agent === agent);

export const diaryOf = (view: FreeTimeView, agent: string): readonly DiaryRow[] =>
  view.diary.filter((d) => d.agent === agent);

/** The hour's chat lines are used up, and the hour has not turned yet. */
export const chatIsPaused = (view: FreeTimeView, now: number): boolean =>
  view.chatPausedUntil !== undefined && now < view.chatPausedUntil;

const clockWords = (at: number): string =>
  new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const dayGap = (at: number, now: number): number => {
  const start = (t: number) => new Date(new Date(t).toDateString()).getTime();
  return Math.round((start(now) - start(at)) / DAY_MS);
};

/** "Today 2:41", "Yesterday", "4 days ago": a time column for the diary. */
export function dayTimeWords(at: number, now: number): string {
  const gap = dayGap(at, now);
  if (gap <= 0) return `Today ${clockWords(at)}`;
  return gap === 1 ? "Yesterday" : `${String(gap)} days ago`;
}

/** "Said 2:41 pm", "Said yesterday", with "· asked you" when the agent also put it to the owner as a request. */
export function saidWords(at: number, now: number, asked: boolean): string {
  const gap = dayGap(at, now);
  const when = gap <= 0 ? clockWords(at) : gap === 1 ? "yesterday" : `${String(gap)} days ago`;
  return `Said ${when}${asked ? " · asked you" : ""}`;
}

const plain = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/** The agent also asked the owner for this want, and that request still waits (open or snoozed). */
export function askedYou(view: FreeTimeView, want: WantRow): boolean {
  return view.requests.some(
    (r) =>
      r.agent === want.agent &&
      (r.state === "open" || r.state === "snoozed") &&
      plain(r.text) === plain(want.text),
  );
}
