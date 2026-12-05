import type { AgentView } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

/** A panel row for tests: an agent on the roster with the given live state. */
export function row(agentId: string, title: string, view: Omit<AgentView, "agentId">, seat = 0): AgentRow {
  return {
    agentId,
    ...view,
    title,
    member: { agentId, title, kind: "claude-code-subagent", desk: [], seat },
  };
}

/** The same row for an agent the roster gives a personal name, such as Leo the Builder. */
export function named(
  agentId: string,
  name: string,
  title: string,
  view: Omit<AgentView, "agentId">,
  role?: string,
): AgentRow {
  const base = row(agentId, title, view);
  return { ...base, member: { ...base.member, name, ...(role === undefined ? {} : { role }) } };
}
