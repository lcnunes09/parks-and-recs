import {
  agentStatesFrom,
  applyEvent,
  emptyEngineState,
  type AgentDisplayState,
  type Clock,
  type EngineState,
  type Roster,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { EventLog } from "../event-log/event-log.ts";

export interface OfficeProjectionDeps {
  readonly log: EventLog;
  readonly bus: EventBus<OfficeMessage>;
  readonly clock: Clock;
  readonly roster: Roster;
}

/**
 * Keeps "what the office shows right now" in memory. It is rebuilt from the history on start, follows
 * new notes from the bus, and publishes `agent_changed` only for agents whose display actually changed,
 * so windows are not flooded with repeats. All decisions come from the pure core functions.
 */
export class OfficeProjection {
  private readonly deps: OfficeProjectionDeps;
  private engine: EngineState = emptyEngineState();
  private agents: readonly AgentDisplayState[] = [];
  private unsubscribe: (() => void) | undefined;

  constructor(deps: OfficeProjectionDeps) {
    this.deps = deps;
  }

  start(): void {
    let engine = emptyEngineState();
    for (const event of this.deps.log.replay()) engine = applyEvent(engine, event);
    this.engine = engine;
    this.agents = agentStatesFrom(engine, this.deps.clock, this.deps.roster);
    this.unsubscribe = this.deps.bus.subscribe((message) => {
      if (message.kind !== "event_recorded") return;
      this.engine = applyEvent(this.engine, message.event);
      this.refresh();
    });
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }

  /** The full current picture, for a window that just connected. */
  snapshot(): readonly AgentDisplayState[] {
    return this.agents;
  }

  /** Re-evaluates every agent at the current time and publishes the ones that changed. */
  refresh(): void {
    const before = new Map(this.agents.map((agent) => [agent.agentId, JSON.stringify(agent)]));
    this.agents = agentStatesFrom(this.engine, this.deps.clock, this.deps.roster);
    for (const agent of this.agents) {
      if (before.get(agent.agentId) !== JSON.stringify(agent)) {
        this.deps.bus.publish({ kind: "agent_changed", agent });
      }
    }
    // An extra teammate whose thread is over leaves: windows are told they are free, with no extra left on them.
    const now = new Set(this.agents.map((agent) => agent.agentId));
    for (const agentId of before.keys()) {
      if (!now.has(agentId))
        this.deps.bus.publish({ kind: "agent_changed", agent: { agentId, state: "idle" } });
    }
  }
}
