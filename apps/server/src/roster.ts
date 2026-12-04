import type { RosterAgent } from "@parks-and-recs/core";

const AGENT_START = /^\s*-\s+id:\s*(\S+)/;
const KIND = /^\s+kind:\s*(\S+)/;
const PLAIN_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const SCHEDULED_KIND = "scheduled-task-group";

/**
 * Reads the agent ids and kinds from `team/roster.yaml`. It reads only these two fields, on purpose:
 * a full YAML parser would be a new dependency for two values. If the roster ever needs more, swap
 * this for a real parser behind the same function.
 */
export function parseRoster(text: string): RosterAgent[] {
  const agents: { id: string; scheduled: boolean }[] = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.replace(/\s+#.*$/, "");
    const start = AGENT_START.exec(line);
    if (start?.[1] !== undefined) {
      if (!PLAIN_ID.test(start[1])) throw new Error(`The roster has an invalid agent id: "${start[1]}".`);
      agents.push({ id: start[1], scheduled: false });
      continue;
    }
    const kind = KIND.exec(line);
    const current = agents.at(-1);
    if (kind && current) current.scheduled = kind[1] === SCHEDULED_KIND;
  }
  if (agents.length === 0) throw new Error("The roster has no agents.");
  return agents;
}
