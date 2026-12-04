import { STATUS, type AgentView } from "../office-model/index.ts";

/** The coloured dot. Colour alone is never the only signal: the status word is always next to it. */
export function StatusDot({ agent }: { readonly agent: Pick<AgentView, "state"> }) {
  return <span className="dot" aria-hidden="true" style={{ backgroundColor: STATUS[agent.state].colour }} />;
}
