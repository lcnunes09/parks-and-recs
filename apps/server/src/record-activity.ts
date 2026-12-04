import type { AgentEvent, Clock } from "@parks-and-recs/core";
import type { EventBus } from "./bus/event-bus.ts";
import type { OfficeMessage } from "./bus/office-messages.ts";
import type { AppendResult, EventLog } from "./event-log/event-log.ts";

export interface RecordActivityDeps {
  readonly log: EventLog;
  readonly bus: EventBus<OfficeMessage>;
  readonly clock: Clock;
}

/**
 * The one use case behind "POST /events": store a validated note, then tell the rest of the office.
 * Storing first means a window can never show something the history does not contain.
 */
export function recordActivity({ log, bus, clock }: RecordActivityDeps): (event: AgentEvent) => AppendResult {
  return (event) => {
    const result = log.append(event, clock.now());
    if (result === "recorded") bus.publish({ kind: "event_recorded", event });
    return result;
  };
}
