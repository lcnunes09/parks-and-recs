import type { AgentView } from "@parks-and-recs/core";

/** How long a working agent may go without any note before the office says it has no news (3 minutes). */
export const QUIET_NEWS_MS = 3 * 60_000;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The agent's state and when the office last heard from it: all this needs, so it works on a row or a card. */
type Heard = Pick<AgentView, "state" | "lastHeardAt">;

/**
 * "no news for 12 min" for an agent shown as working (thinking, using a tool, handing off) that the office has
 * not heard from for 3 minutes or more; otherwise undefined. A long state alone is not quiet: a long test run that
 * keeps sending notes is busy. Waiting for you, a reply, free and off shift are never quiet, because they are not
 * claims about work in progress. (When the office stops calling such an agent "working" at all is a separate
 * rule in the state engine.)
 */
export function quietNews(
  agent: Heard,
  now: number,
): { readonly words: string; readonly minutes: number } | undefined {
  if (agent.lastHeardAt === undefined) return undefined;
  if (agent.state !== "thinking" && agent.state !== "calling_tool" && agent.state !== "handoff")
    return undefined;
  const quietFor = now - agent.lastHeardAt;
  if (quietFor < QUIET_NEWS_MS) return undefined;
  const minutes = Math.floor(quietFor / MINUTE);
  return {
    words: `no news for ${quietFor >= HOUR ? `${String(Math.floor(quietFor / HOUR))} h` : `${String(minutes)} min`}`,
    minutes,
  };
}
