import type { AgentEvent } from "../events/index.ts";
import { localDay } from "./rules.ts";
import type { Week } from "./star.ts";

/**
 * The Agent of the Week contest (fairer-agent-of-the-week). Instead of counting replies, each regular teammate
 * gets a share of the team's week on three measures (time spent working, working turns, work tokens) and the
 * star goes to the highest average. A week where one teammate did nearly everything, or too few teammates did a
 * real week, has no star: a star that only says "everything was on Sam" means nothing.
 *
 * Pure: it takes the notes and the roster and returns the facts it used, so the winner, the thank-you and the
 * table the owner sees can never disagree. The same notes give the same result on every computer.
 */

/** A turn counts at most this long, so a session left open for a day cannot pile up hours. */
export const TURN_CAP_MS = 30 * 60_000;
/** More than this share of the team's work (the average of the shares) is too one-sided for a star. */
export const SHARE_LIMIT = 0.75;
/** A teammate needs this many working turns to count as having had a real week. */
export const MIN_TURNS = 5;

export interface ContestRow {
  readonly agentId: string;
  /** Finished turns, with or without a tool. */
  readonly turns: number;
  /** Finished turns in which a tool was used. */
  readonly workingTurns: number;
  /** Time from request to reply, each turn capped. */
  readonly workMs: number;
  /** Different local days with a finished turn. */
  readonly daysWorked: number;
  /** Work tokens for the week; undefined when they are not known for anyone. */
  readonly tokens: number | undefined;
  /** The average of the shares, 0 to 1. */
  readonly score: number;
  /** When the last reply came, in milliseconds. */
  readonly last: number;
}

export type NoStarReason = "too-few" | "one-sided";

export interface Contest {
  readonly winner: string | undefined;
  readonly reason: NoStarReason | undefined;
  /** Every regular teammate with a finished turn that week, best score first. */
  readonly rows: readonly ContestRow[];
  readonly tokensKnown: boolean;
}

interface Tally {
  turns: number;
  workingTurns: number;
  workMs: number;
  days: Set<string>;
  last: number;
}

/** Replies are paired with the request of the same session, so parallel threads never mix. */
function tallyTurns(
  events: readonly AgentEvent[],
  week: Week,
  onRoster: ReadonlySet<string>,
): Map<string, Tally> {
  const ordered = [...events].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
  const open = new Map<string, { since: number | undefined; tool: boolean }>();
  const tally = new Map<string, Tally>();
  for (const event of ordered) {
    if (!onRoster.has(event.agentId)) continue;
    const key = `${event.agentId}\0${event.sessionId}`;
    const when = Date.parse(event.occurredAt);
    if (event.type === "prompt_received") open.set(key, { since: when, tool: false });
    else if (event.type === "tool_started") open.set(key, { since: open.get(key)?.since, tool: true });
    else if (event.type === "reply_ready") {
      const turn = open.get(key);
      open.delete(key);
      if (when < week.start || when >= week.end) continue;
      const seen = tally.get(event.agentId) ?? {
        turns: 0,
        workingTurns: 0,
        workMs: 0,
        days: new Set(),
        last: 0,
      };
      seen.turns += 1;
      if (turn?.tool === true) seen.workingTurns += 1;
      if (turn?.since !== undefined) seen.workMs += Math.min(Math.max(when - turn.since, 0), TURN_CAP_MS);
      seen.days.add(localDay(new Date(when)));
      seen.last = Math.max(seen.last, when);
      tally.set(event.agentId, seen);
    }
  }
  return tally;
}

const share = (value: number, total: number) => (total === 0 ? 0 : value / total);

/**
 * `tokens` is each agent's work tokens for the week, when the office knows them (an empty or missing map means
 * not known, and tokens are then left out for everyone).
 */
export function weekContest(
  events: readonly AgentEvent[],
  week: Week,
  roster: readonly string[],
  tokens?: ReadonlyMap<string, number>,
): Contest {
  const tally = tallyTurns(events, week, new Set(roster));
  const agents = [...tally.keys()];
  const tokenTotal = agents.reduce((sum, id) => sum + (tokens?.get(id) ?? 0), 0);
  const tokensKnown = tokenTotal > 0;
  const timeTotal = agents.reduce((sum, id) => sum + (tally.get(id)?.workMs ?? 0), 0);
  const turnTotal = agents.reduce((sum, id) => sum + (tally.get(id)?.workingTurns ?? 0), 0);

  const rows: ContestRow[] = agents.map((agentId) => {
    const t = tally.get(agentId) as Tally;
    const shares = [share(t.workMs, timeTotal), share(t.workingTurns, turnTotal)];
    if (tokensKnown) shares.push(share(tokens?.get(agentId) ?? 0, tokenTotal));
    return {
      agentId,
      turns: t.turns,
      workingTurns: t.workingTurns,
      workMs: t.workMs,
      daysWorked: t.days.size,
      tokens: tokensKnown ? (tokens?.get(agentId) ?? 0) : undefined,
      score: shares.reduce((a, b) => a + b, 0) / shares.length,
      last: t.last,
    };
  });
  // Best first; a tie goes to the earliest last reply.
  rows.sort((a, b) => b.score - a.score || a.last - b.last);

  const regulars = rows.filter((row) => row.workingTurns >= MIN_TURNS).length;
  if (regulars < 2) return { winner: undefined, reason: "too-few", rows, tokensKnown };
  if ((rows[0]?.score ?? 0) > SHARE_LIMIT)
    return { winner: undefined, reason: "one-sided", rows, tokensKnown };
  return { winner: rows[0]?.agentId, reason: undefined, rows, tokensKnown };
}
