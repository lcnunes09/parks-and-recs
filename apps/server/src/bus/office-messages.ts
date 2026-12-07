import type { AgentDisplayState, AgentEvent, LifeView } from "@parks-and-recs/core";
import type { SaidByOffice } from "../budget/fun-clock.ts";

/** Everything that travels on the office bus. */
export type OfficeMessage =
  | { readonly kind: "event_recorded"; readonly event: AgentEvent }
  | { readonly kind: "agent_changed"; readonly agent: AgentDisplayState }
  /** An evening thought or the star's thank-you, for every window's chat. */
  | { readonly kind: "office_said"; readonly line: SaidByOffice }
  /** Tokens were spent or a thought was kept: windows fetch the new budget report. */
  | { readonly kind: "budget_changed" }
  /** What the Cloud crew panel should say changed (the relay started or stopped refusing the read key). */
  | { readonly kind: "cloud_crew_changed" }
  /** The office lived another second of office life: every window draws it. */
  | { readonly kind: "life_lived"; readonly life: LifeView }
  /** The model rule's alerts or the owner's standing approvals changed: windows get the new view. */
  | { readonly kind: "model_rules_changed" };
