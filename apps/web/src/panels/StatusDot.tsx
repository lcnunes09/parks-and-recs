import { STATUS, type AgentView } from "../office-model/index.ts";

/**
 * The coloured dot. Colour alone is never the only signal: the status word is always next to it. A hollow ring
 * means the agent is shown as working but the office has had no news from it for a while ("no news for 12 min" is
 * written beside it), so it no longer looks busy.
 */
export function StatusDot({
  agent,
  quiet = false,
}: {
  readonly agent: Pick<AgentView, "state">;
  readonly quiet?: boolean;
}) {
  return (
    <span
      className={quiet ? "dot stale" : "dot"}
      aria-hidden="true"
      style={{ backgroundColor: STATUS[agent.state].colour, color: STATUS[agent.state].colour }}
    />
  );
}
