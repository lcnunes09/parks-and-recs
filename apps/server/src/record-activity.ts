import type { AgentEvent, Clock } from "@parks-and-recs/core";
import type { EventBus } from "./bus/event-bus.ts";
import type { OfficeMessage } from "./bus/office-messages.ts";
import type { AppendResult, EventLog } from "./event-log/event-log.ts";

export interface RecordActivityDeps {
  readonly log: EventLog;
  readonly bus: EventBus<OfficeMessage>;
  readonly clock: Clock;
  /**
   * Decides whether a note belongs in the office before anything is stored (new-agents-join-office): "record" lets it
   * in, "hold" and "drop" keep it out (a stranger waiting to be asked about, or a let-go agent). Left out, every note
   * is recorded.
   */
  readonly gate?: (event: AgentEvent) => "record" | "hold" | "drop";
}

/**
 * The words of your prompt (the opt-in topic) are shown live but never saved: the history keeps everything
 * else, so after a restart the topic is simply gone (For you design, "The topic is your words").
 */
function forTheHistory(event: AgentEvent): AgentEvent {
  const { topic: _topic, ...kept } = event;
  return kept;
}

/**
 * The one use case behind "POST /events": store a validated note, then tell the rest of the office.
 * Storing first means a window can never show something the history does not contain, apart from the
 * opt-in topic, which is never stored.
 */
export function recordActivity({
  log,
  bus,
  clock,
  gate,
}: RecordActivityDeps): (event: AgentEvent) => AppendResult {
  return (event) => {
    // A held or dropped note is "done" for its sender, so it is answered like a note the history already has.
    if (gate !== undefined && gate(event) !== "record") return "duplicate";
    const result = log.append(forTheHistory(event), clock.now());
    if (result === "recorded") bus.publish({ kind: "event_recorded", event });
    return result;
  };
}
