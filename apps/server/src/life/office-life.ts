import {
  lifeView,
  statusInputs,
  type CeoPlace,
  type LifeFrame,
  type LifeView,
  type Point,
  type Roster,
  type SeatedMember,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { EventLog } from "../event-log/event-log.ts";
import { LifeHost } from "./life-host.ts";

/** Where you asked to walk: a point on the floor, or one of your places (checked by the live window). */
export type WalkTo = { readonly to: Point } | { readonly place: CeoPlace };

export interface OfficeLifeDeps {
  /** The office's record of notes, read once at start to replay today so far. */
  readonly log: Pick<EventLog, "replay">;
  readonly roster: Roster;
  readonly team: readonly SeatedMember[];
  readonly bus: EventBus<OfficeMessage>;
  readonly now: () => number;
  readonly later: (run: () => void, ms: number) => () => void;
  /** The text this office's days are seeded from: this install's id. */
  readonly officeSeed: string;
}

export interface OfficeLife {
  /** Office life as of the last second, for a window that just opened. */
  view(): LifeView;
  /** The whole frame, for tests and for the chat (task 2.4). */
  frame(): LifeFrame;
  /** You asked to walk somewhere, from one of the open windows. */
  walk(to: WalkTo): void;
  stop(): void;
}

/**
 * Wires office life into the office: today's history on start, every agent status change as it happens, your walks,
 * and each lived second out to the windows on the bus. The life rules themselves stay in core and the host.
 */
export function startOfficeLife(deps: OfficeLifeDeps): OfficeLife {
  const now = deps.now();
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const host = new LifeHost({
    now: deps.now,
    later: deps.later,
    officeSeed: deps.officeSeed,
    settings: {
      seats: new Map(deps.team.map((member) => [member.agentId, member.seat])),
      // Meetings need the fun budget, which the office asks itself in task 2.5. Until then, nobody meets to talk.
      canTalk: false,
    },
    history: statusInputs(deps.log.replay(), deps.roster, midnight, now),
    onSecond: (lived) => {
      deps.bus.publish({
        kind: "life_lived",
        life: lifeView(lived.frame),
        at: lived.frame.tick * 1000,
        moves: lived.moves,
      });
    },
  });

  // Unique ids for inputs made here, so two at the same millisecond are still told apart (and ordered) the same way.
  let made = 0;
  const id = (kind: string, at: number) => {
    made += 1;
    return `${kind}:${String(at)}:${String(made)}`;
  };
  const unsubscribe = deps.bus.subscribe((message) => {
    if (message.kind !== "agent_changed") return;
    const at = deps.now();
    const { agentId, state } = message.agent;
    host.add({ at, id: id(`status:${agentId}`, at), kind: "status", agentId, state });
  });
  host.start();

  return {
    view: () => lifeView(host.frame()),
    frame: () => host.frame(),
    walk: (to) => {
      const at = deps.now();
      host.add({ at, id: id("walk", at), kind: "walk", ...to });
    },
    stop: () => {
      unsubscribe();
      host.stop();
    },
  };
}
