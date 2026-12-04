import type { AgentDisplayState, AgentEvent } from "@parks-and-recs/core";

/** Everything that travels on the office bus. */
export type OfficeMessage =
  | { readonly kind: "event_recorded"; readonly event: AgentEvent }
  | { readonly kind: "agent_changed"; readonly agent: AgentDisplayState };
