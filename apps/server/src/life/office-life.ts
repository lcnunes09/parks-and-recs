import {
  lifeView,
  moodOf,
  spotWords,
  statusInputs,
  type Lived,
  type SaidLine,
  type SpotId,
  type CeoPlace,
  type LifeFrame,
  type LifeView,
  type Point,
  type Roster,
  type SeatedMember,
} from "@parks-and-recs/core";
import type { BanterRequest } from "../budget/fun-desk.ts";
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
  /** The fun desk, when the fun budget is on. Without it nobody meets to talk and nothing is ever asked. */
  readonly fun?: { banter(request: BanterRequest): Promise<readonly SaidLine[] | undefined> };
  /** "Pixel comes to tell you" at start (needs-you-alert); later changes come on the bus. On if left out. */
  readonly pixelAlert?: boolean;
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
  // Unique ids for inputs made here, so two at the same millisecond are still told apart (and ordered) the same way.
  let made = 0;
  const id = (kind: string, at: number) => {
    made += 1;
    return `${kind}:${String(at)}:${String(made)}`;
  };

  const host: LifeHost = new LifeHost({
    now: deps.now,
    later: deps.later,
    officeSeed: deps.officeSeed,
    settings: {
      seats: new Map(deps.team.map((member) => [member.agentId, member.seat])),
      // Meetings need the fun budget: without it nobody meets to talk.
      canTalk: deps.fun !== undefined,
      pixelAlert: deps.pixelAlert ?? true,
    },
    history: statusInputs(deps.log.replay(), deps.roster, midnight, now),
    onSecond: (lived) => {
      deps.bus.publish({
        kind: "life_lived",
        life: lifeView(lived.frame),
        at: lived.frame.tick * 1000,
        moves: lived.moves,
        said: lived.said,
      });
      askForLines(lived);
    },
  });

  /**
   * The office, and only the office, asks the fun desk: for a meeting that just started, and for an invite. The
   * answer comes back as a timestamped input, so it is part of the day like everything else.
   */
  const askForLines = (lived: Lived) => {
    const fun = deps.fun;
    if (fun === undefined) return;
    const moodsOf = (speakers: readonly string[]) =>
      speakers.map((speaker) =>
        moodOf(lived.frame.states.get(speaker) ?? "idle", lived.frame.world.agents.get(speaker)),
      );
    for (const { spot, speakers } of lived.started) {
      void fun.banter({ speakers, moods: moodsOf(speakers), place: placeLabel(spot) }).then((lines) => {
        if (lines === undefined) return;
        const at = deps.now();
        host.add({ at, id: id("lines", at), kind: "lines", spot, lines });
      });
    }
    for (const move of lived.moves) {
      if (move.kind !== "invite") continue;
      const speakers = [move.agent, move.with];
      const asked = {
        speakers,
        moods: moodsOf(speakers),
        place: placeLabel(move.spot),
        invite: true as const,
      };
      void fun.banter(asked).then((lines) => {
        const line = lines?.find((said) => said.speaker === move.agent);
        if (line === undefined) return;
        const at = deps.now();
        host.add({ at, id: id("invite", at), kind: "invite", speaker: move.agent, text: line.text });
        deps.bus.publish({
          kind: "invite_said",
          line: { at, from: move.agent, to: move.with, text: line.text, kind: "social", fun: true },
        });
      });
    }
  };

  const unsubscribe = deps.bus.subscribe((message) => {
    if (message.kind === "alerts_changed") {
      // Pixel's switch is part of the day, like a walk, so the day still plays out the same everywhere.
      const at = deps.now();
      host.add({ at, id: id("pixel_alert", at), kind: "pixel_alert", on: message.alerts.pixel });
      return;
    }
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

/** "café" for "the café": the plain place name the model's prompt uses. */
function placeLabel(spot: SpotId): string {
  return spotWords(spot).replace(/^the /, "");
}
