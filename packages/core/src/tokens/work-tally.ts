import { localDay } from "../budget/rules.ts";
import type { AgentEvent, ModelUsage } from "../events/index.ts";

/**
 * Work tokens per agent, model and day (show-work-tokens). Notes carry each log's totals so far; this keeps the
 * last totals per log and model and counts only the difference, like reading an odometer, so a repeated or late
 * note never counts twice. Days are on this computer's clock.
 *
 * It is built by replaying every note in order (the event log is the only record), so a restart gets the same
 * figures. Holding state in one small class keeps the replay fast; it has no I/O and no clock of its own.
 */

export interface ModelToday {
  readonly model: string;
  readonly today: number;
}

export interface AgentWork {
  readonly today: number;
  readonly week: number;
  /** Today's tokens per model, most first. */
  readonly models: readonly ModelToday[];
  /** What today's number is made of. */
  readonly parts: ModelUsage;
}

/** One thread (a Claude Code session) and its work tokens, helpers included (thread-usage). */
export interface ThreadWork {
  readonly sessionId: string;
  /** The session's latest title; left out when it never had one (the page says "Untitled session"). */
  readonly title?: string;
  /** The agent the session last showed as. */
  readonly agentId: string;
  readonly today: number;
  readonly week: number;
}

export interface WorkView {
  readonly agents: Readonly<Record<string, AgentWork>>;
  /** Threads with work this week, biggest week first. */
  readonly threads: readonly ThreadWork[];
  /** The last seven days, oldest first, the whole team's work tokens each. */
  readonly days: readonly { readonly day: string; readonly work: number }[];
}

const ZERO: ModelUsage = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
const KEYS = ["input", "cacheWrite", "cacheRead", "output"] as const;

export const totalOf = (u: ModelUsage): number => u.input + u.cacheWrite + u.cacheRead + u.output;

const plus = (a: ModelUsage, b: ModelUsage): ModelUsage => ({
  input: a.input + b.input,
  cacheWrite: a.cacheWrite + b.cacheWrite,
  cacheRead: a.cacheRead + b.cacheRead,
  output: a.output + b.output,
});

/** New totals minus the last ones; a smaller total means a new log, which counts in full. */
function difference(now: ModelUsage, before: ModelUsage | undefined): ModelUsage {
  if (before === undefined) return now;
  // eslint-disable-next-line security/detect-object-injection -- key is one of the four fixed KEYS
  if (KEYS.some((key) => now[key] < before[key])) return now;
  return {
    input: now.input - before.input,
    cacheWrite: now.cacheWrite - before.cacheWrite,
    cacheRead: now.cacheRead - before.cacheRead,
    output: now.output - before.output,
  };
}

/** A day string moved by whole days, at noon so a clock change never skips or repeats a day. */
function shift(day: string, days: number): string {
  const noon = new Date(`${day}T12:00:00`);
  noon.setDate(noon.getDate() + days);
  return localDay(noon);
}

/** The Monday that starts the week of `day` (weeks run Monday to Sunday, as for Agent of the Week). */
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T12:00:00`).getDay(); // 0 = Sunday
  return shift(day, -((weekday + 6) % 7));
}

export class WorkTally {
  /** The last totals per log and model: "session \0 part \0 model". */
  private readonly marks = new Map<string, ModelUsage>();
  /** Tokens per day → agent → model. */
  private readonly byDay = new Map<string, Map<string, Map<string, ModelUsage>>>();
  /** Tokens per day → session: a helper's tokens count for the session that started it. */
  private readonly threadDays = new Map<string, Map<string, number>>();
  /** The latest title and agent each session showed. */
  private readonly threadInfo = new Map<string, { title?: string; agentId: string }>();

  /** Counts one note's totals; a note without totals changes nothing. */
  add(event: AgentEvent): void {
    const { usage } = event;
    if (usage === undefined) return;
    // A helper's own log counts for the helper when it is on the roster, else for the one who handed off.
    const agent = usage.part !== "main" && event.helper !== undefined ? event.helper : event.agentId;
    const day = localDay(new Date(event.occurredAt));
    for (const [model, totals] of Object.entries(usage.models)) {
      const key = `${event.sessionId}\0${usage.part}\0${model}`;
      const added = difference(totals, this.marks.get(key));
      this.marks.set(key, totals);
      if (totalOf(added) === 0) continue;
      this.addThread(day, event, totalOf(added));
      const agents = this.byDay.get(day) ?? new Map<string, Map<string, ModelUsage>>();
      const models = agents.get(agent) ?? new Map<string, ModelUsage>();
      models.set(model, plus(models.get(model) ?? ZERO, added));
      agents.set(agent, models);
      this.byDay.set(day, agents);
    }
  }

  private addThread(day: string, event: AgentEvent, tokens: number): void {
    const sessions = this.threadDays.get(day) ?? new Map<string, number>();
    sessions.set(event.sessionId, (sessions.get(event.sessionId) ?? 0) + tokens);
    this.threadDays.set(day, sessions);
    const before = this.threadInfo.get(event.sessionId);
    const title = event.sessionName ?? before?.title;
    this.threadInfo.set(event.sessionId, {
      ...(title === undefined ? {} : { title }),
      agentId: event.agentId,
    });
  }

  private threads(today: string, monday: string): ThreadWork[] {
    const week = new Map<string, { today: number; week: number }>();
    for (const [day, sessions] of this.threadDays) {
      if (day < monday || day > today) continue;
      for (const [sessionId, tokens] of sessions) {
        const entry = week.get(sessionId) ?? { today: 0, week: 0 };
        entry.week += tokens;
        if (day === today) entry.today += tokens;
        week.set(sessionId, entry);
      }
    }
    return [...week]
      .map(([sessionId, used]): ThreadWork => {
        const info = this.threadInfo.get(sessionId);
        return {
          sessionId,
          ...(info?.title === undefined ? {} : { title: info.title }),
          agentId: info?.agentId ?? "",
          ...used,
        };
      })
      .sort((a, b) => b.week - a.week);
  }

  /** Today and this week per agent, and the last seven days, for `today` on this computer's clock. */
  view(today: string): WorkView {
    const monday = mondayOf(today);
    const agents: Record<string, { today: number; week: number; models: ModelToday[]; parts: ModelUsage }> =
      {};
    const entry = (agent: string) => (agents[agent] ??= { today: 0, week: 0, models: [], parts: ZERO }); // eslint-disable-line security/detect-object-injection -- agent ids from validated notes
    for (const [day, byAgent] of this.byDay) {
      if (day < monday || day > today) continue;
      for (const [agent, models] of byAgent) {
        const work = entry(agent);
        for (const [model, used] of models) {
          const total = totalOf(used);
          work.week += total;
          if (day !== today) continue;
          work.today += total;
          work.parts = plus(work.parts, used);
          work.models.push({ model, today: total });
        }
      }
    }
    for (const work of Object.values(agents)) work.models.sort((a, b) => b.today - a.today);
    const days = Array.from({ length: 7 }, (_, i) => shift(today, i - 6)).map((day) => {
      let work = 0;
      for (const models of this.byDay.get(day)?.values() ?? [])
        for (const used of models.values()) work += totalOf(used);
      return { day, work };
    });
    return { agents, threads: this.threads(today, monday), days };
  }

  /** Each agent's work tokens for the week that starts on `monday` (Monday to Sunday), for the Agent of the Week. */
  weekTotals(monday: string): Map<string, number> {
    const end = shift(monday, 7);
    const totals = new Map<string, number>();
    for (const [day, byAgent] of this.byDay) {
      if (day < monday || day >= end) continue;
      for (const [agent, models] of byAgent) {
        let sum = totals.get(agent) ?? 0;
        for (const used of models.values()) sum += totalOf(used);
        totals.set(agent, sum);
      }
    }
    return totals;
  }
}
