import type { AgentEvent } from "../events/index.ts";
import { localDay } from "./rules.ts";
import type { FinishedTurn } from "./star.ts";

/** One agent's day, from its activity notes: the only work facts a reflection may use (as counts). */
export interface DayCount {
  /** Finished turns (a reply ready for you). */
  readonly turns: number;
  /** Tool names, in the order first used. */
  readonly tools: readonly string[];
  /** Project folder names; the prompt builder turns these into a count. */
  readonly projects: readonly string[];
  /** Minutes from each prompt to its reply, added up. */
  readonly minutesWorked: number;
}

const FINISHED = "reply_ready";

/** Every finished turn, for the Agent of the Week. */
export function finishedTurns(events: Iterable<AgentEvent>): FinishedTurn[] {
  const turns: FinishedTurn[] = [];
  for (const event of events) {
    if (event.type === FINISHED) turns.push({ agentId: event.agentId, at: Date.parse(event.occurredAt) });
  }
  return turns;
}

/** Each agent's counts for one local day. Agents that finished no turn that day are left out (a quiet agent). */
export function dayCounts(events: Iterable<AgentEvent>, day: string): Map<string, DayCount> {
  const tally = new Map<
    string,
    { turns: number; tools: Set<string>; projects: Set<string>; minutes: number; since?: number }
  >();
  for (const event of events) {
    const when = Date.parse(event.occurredAt);
    if (localDay(new Date(when)) !== day) continue;
    const agent = tally.get(event.agentId) ?? { turns: 0, tools: new Set(), projects: new Set(), minutes: 0 };
    tally.set(event.agentId, agent);
    agent.projects.add(event.project);
    if (event.type === "prompt_received") agent.since = when;
    if (event.type === "tool_started" && event.tool !== undefined) agent.tools.add(event.tool);
    if (event.type === FINISHED) {
      agent.turns += 1;
      if (agent.since !== undefined) agent.minutes += Math.round((when - agent.since) / 60_000);
      delete agent.since;
    }
  }
  const counts = new Map<string, DayCount>();
  for (const [agentId, agent] of tally) {
    if (agent.turns === 0) continue;
    counts.set(agentId, {
      turns: agent.turns,
      tools: [...agent.tools],
      projects: [...agent.projects],
      minutesWorked: agent.minutes,
    });
  }
  return counts;
}
