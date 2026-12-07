import {
  MODEL_NAME,
  modelAlerts,
  verdict,
  type AlertTeamMember,
  type ModelAlert,
  type ModelApproval,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";

/** Where standing approvals are kept (the SQLite store, or a fake in tests). */
export interface ApprovalStore {
  list(): ModelApproval[];
  add(approval: ModelApproval): void;
  remove(agentId: string, model: string): boolean;
}

/** What a window shows for the model rule: the owner's standing approvals and every open alert. */
export interface ModelRulesView {
  readonly approvals: readonly ModelApproval[];
  readonly alerts: readonly ModelAlert[];
}

export interface ModelRulesDeps {
  readonly store: ApprovalStore;
  readonly team: readonly AlertTeamMember[];
  /** What each agent's deciding session reported right now (the projection's snapshot). */
  readonly agents: () => readonly { readonly agentId: string; readonly model?: string | undefined }[];
  readonly bus: EventBus<OfficeMessage>;
  /** Today's local date, "2026-12-08", for the approval's date. */
  readonly today: () => string;
}

/** "2026-12-08" on this computer's clock (times use the local time zone). */
export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The office's side of the model rule: it keeps the owner's approvals and works out the alerts, and tells
 * windows when either changes. The rule itself is core's (`verdict`, `modelAlerts`); this class only wires it
 * to the store and the bus (Single Responsibility).
 */
export class ModelRules {
  readonly #deps: ModelRulesDeps;
  #shown = "";
  #unsubscribe: (() => void) | undefined;

  constructor(deps: ModelRulesDeps) {
    this.#deps = deps;
  }

  start(): void {
    this.#shown = JSON.stringify(this.view());
    this.#unsubscribe = this.#deps.bus.subscribe((message) => {
      if (message.kind === "agent_changed") this.#publishIfChanged();
    });
  }

  stop(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  view(): ModelRulesView {
    const approvals = this.#deps.store.list();
    return {
      approvals,
      alerts: modelAlerts({ team: this.#deps.team, agents: this.#deps.agents(), approvals }),
    };
  }

  /** Whether this agent may use this model: by the house rule or a standing approval. */
  isApproved(agentId: string, model: string): boolean {
    return verdict(agentId, model, this.#deps.store.list()).ok;
  }

  /**
   * The owner pressed Approve on an alert. Only a model that is an open alert for that agent can be approved
   * here, so a window cannot grant an agent a model nobody asked about.
   */
  approveAlert(agentId: string, model: string): boolean {
    const open = this.view().alerts.some((alert) => alert.agentId === agentId && alert.model === model);
    if (!open) return false;
    this.#deps.store.add({ agentId, model, approvedOn: this.#deps.today() });
    this.#publishIfChanged();
    return true;
  }

  /**
   * The owner pressed "Always for <name>" on a model question in Needs you. Only the live window calls this, and
   * only for a question the hook really asked.
   */
  approveAsked(agentId: string, model: string): void {
    if (!MODEL_NAME.test(model)) return;
    this.#deps.store.add({ agentId, model, approvedOn: this.#deps.today() });
    this.#publishIfChanged();
  }

  /** The owner pressed Remove: the next use asks again. */
  remove(agentId: string, model: string): boolean {
    const removed = this.#deps.store.remove(agentId, model);
    if (removed) this.#publishIfChanged();
    return removed;
  }

  #publishIfChanged(): void {
    const now = JSON.stringify(this.view());
    if (now === this.#shown) return;
    this.#shown = now;
    this.#deps.bus.publish({ kind: "model_rules_changed" });
  }
}
