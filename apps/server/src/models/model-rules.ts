import {
  MODEL_NAME,
  type RunsIn,
  modelAlerts,
  verdict,
  type AlertTeamMember,
  type ModelAlert,
  type ApprovalScope,
  type ModelApproval,
  type ModelSubject,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";

/** Where standing approvals are kept (the SQLite store, or a fake in tests). */
export interface ApprovalStore {
  list(): ModelApproval[];
  add(approval: ModelApproval): void;
  remove(scope: ApprovalScope, key: string, model: string): boolean;
}

/** What a window shows for the model rule: the owner's standing approvals and every open alert. */
export interface ModelRulesView {
  readonly approvals: readonly ModelApproval[];
  readonly alerts: readonly ModelAlert[];
  /** The thread each teammate's deciding session is, so a window can tell which approval covers which chip. */
  readonly sessions: Readonly<Record<string, string>>;
}

export interface ModelRulesDeps {
  readonly store: ApprovalStore;
  readonly team: readonly AlertTeamMember[];
  /** What each agent's deciding session reported right now (the projection's snapshot). */
  readonly agents: () => readonly {
    readonly agentId: string;
    readonly model?: string | undefined;
    readonly sessionId?: string | undefined;
    readonly project?: string | undefined;
    readonly runsIn?: RunsIn | undefined;
    readonly outsideTool?: string | undefined;
  }[];
  /**
   * The threads still running. A thread approval ends with its thread: once its session is not in this set, the
   * next change drops it. Left out, thread approvals stay until you remove them.
   */
  readonly liveSessions?: () => ReadonlySet<string>;
  /** The project a thread belongs to, as far as the office has heard (for "Allow <model> for <project>" on a question). */
  readonly projectOf?: (sessionId: string) => string | undefined;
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
      if (message.kind !== "agent_changed") return;
      this.#dropEndedThreads();
      this.#publishIfChanged();
    });
  }

  stop(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  view(): ModelRulesView {
    const approvals = this.#deps.store.list();
    const agents = this.#deps.agents();
    return {
      approvals,
      alerts: modelAlerts({ team: this.#deps.team, agents, approvals }),
      sessions: Object.fromEntries(
        agents.flatMap((agent) => (agent.sessionId === undefined ? [] : [[agent.agentId, agent.sessionId]])),
      ),
    };
  }

  /** Whether this subject may use this model: by the house rule or a standing approval of any reach. */
  isApproved(subject: ModelSubject, model: string): boolean {
    return verdict(subject, model, this.#deps.store.list()).ok;
  }

  /**
   * The owner pressed an "Allow <model> for ..." button on a note. Only a model that is an open note for that
   * teammate can be approved here, so a window cannot grant a model nobody asked about. The reach's key (the
   * thread, the project, the teammate) comes from the note itself, never from the window, so a press can only
   * ever approve what the note is about. A thread or project the office cannot name is refused.
   */
  approveNote(agentId: string, model: string, scope: ApprovalScope): boolean {
    const note = this.view().alerts.find((alert) => alert.agentId === agentId && alert.model === model);
    if (note === undefined) return false;
    const key =
      scope === "agent"
        ? agentId
        : note.where !== "session"
          ? undefined
          : scope === "thread"
            ? note.sessionId
            : note.project;
    if (key === undefined) return false;
    this.#deps.store.add({ scope, key, model, approvedOn: this.#deps.today() });
    this.#publishIfChanged();
    return true;
  }

  /**
   * The owner pressed "Allow <model> for this thread" on a helper question in Needs you. Only the live window
   * calls this, and only for a question the hook really asked; the thread is the question's own session.
   */
  approveAsked(
    asker: { readonly agentId: string; readonly sessionId: string },
    model: string,
    scope: ApprovalScope,
  ): void {
    if (!MODEL_NAME.test(model)) return;
    const key =
      scope === "thread"
        ? asker.sessionId
        : scope === "project"
          ? this.#deps.projectOf?.(asker.sessionId)
          : asker.agentId;
    if (key === undefined) return;
    this.#deps.store.add({ scope, key, model, approvedOn: this.#deps.today() });
    this.#publishIfChanged();
  }

  /** Hiring an agent on a bigger model is the owner's OK for that teammate, everywhere. */
  approveForTeammate(agentId: string, model: string): void {
    this.approveAsked({ agentId, sessionId: agentId }, model, "agent");
  }

  /** The owner pressed Remove: the next use asks again. */
  remove(scope: ApprovalScope, key: string, model: string): boolean {
    const removed = this.#deps.store.remove(scope, key, model);
    if (removed) this.#publishIfChanged();
    return removed;
  }

  /** A thread approval ends with its thread: drop each one whose thread is no longer running. */
  #dropEndedThreads(): void {
    const live = this.#deps.liveSessions?.();
    if (live === undefined) return;
    for (const approval of this.#deps.store.list())
      if (approval.scope === "thread" && !live.has(approval.key))
        this.#deps.store.remove("thread", approval.key, approval.model);
  }

  #publishIfChanged(): void {
    const now = JSON.stringify(this.view());
    if (now === this.#shown) return;
    this.#shown = now;
    this.#deps.bus.publish({ kind: "model_rules_changed" });
  }
}
