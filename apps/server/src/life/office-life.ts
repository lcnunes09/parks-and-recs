import {
  aboutToChoose,
  lifeView,
  moodOf,
  QUIET_LOOK_MS,
  roomFacts,
  spotWords,
  STATUS,
  statusInputs,
  wishFromPlan,
  workAt,
  type AgentEvent,
  type EngineState,
  type Lived,
  type SaidLine,
  type SpotId,
  type LifeFrame,
  type LifeView,
  type Roster,
  type SeatedMember,
  type WalkTo,
} from "@parks-and-recs/core";
import type { BanterRequest } from "../budget/fun-desk.ts";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { EventLog } from "../event-log/event-log.ts";
import type { WishMade, WishRequest } from "../free-time/free-time.ts";
import { LifeHost } from "./life-host.ts";

/** Where you asked to walk: a point on the floor, or one of your places (checked by the live window). */
export type { WalkTo } from "@parks-and-recs/core";

export interface OfficeLifeDeps {
  /** The office's record of notes (with sharing on, every computer's), read once at start; new ones come on the bus. */
  readonly log: Pick<EventLog, "replay">;
  readonly roster: Roster;
  readonly team: readonly SeatedMember[];
  /** Who sits where; when given, it is read in place so a hire gets a desk without a restart (new-agents-join-office). */
  readonly seats?: Map<string, number>;
  readonly bus: EventBus<OfficeMessage>;
  readonly now: () => number;
  readonly later: (run: () => void, ms: number) => () => void;
  /** The text this office's days are seeded from: this install's id. */
  readonly officeSeed: string;
  /** This computer's name, in the ids of the walks and lines made here, so no two computers' ids ever clash. */
  readonly computer: string;
  /**
   * Only for the browser tests, which hold the time of day (OFFICE_LIFE_TIME): how far life's clock is from the
   * real one, so work notes, stamped with real time, land in the held day. 0 in a real office.
   */
  readonly shiftMs?: number;
  /** The fun desk, when the fun budget is on. Without it nobody meets to talk and nothing is ever asked. */
  readonly fun?: { banter(request: BanterRequest): Promise<readonly SaidLine[] | undefined> };
  /**
   * Whether anything is able to write lines right now: a paid key, or Local fun switched on. Asked every second, so
   * turning Local fun on or off needs no restart. Left out, a fun desk means yes.
   */
  readonly canTalk?: () => boolean;
  /** "Pixel comes to tell you" at start (needs-you-alert); later changes come on the bus. On if left out. */
  readonly pixelAlert?: boolean;
  /**
   * Free-time choices (local-free-time-choices), only when both switches are on. A little before a free agent
   * chooses its break the office asks, and what comes back reaches life as a timestamped input, like a walk.
   */
  readonly wishes?: {
    on(): boolean;
    wanted(request: WishRequest): Promise<WishMade | undefined>;
  };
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
  const midnightOf = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
  // Unique ids for inputs made here, the same on every computer that hears of them: this computer's name, the
  // moment, and a count, so two at the same millisecond are still told apart (and ordered) the same way.
  const computer = deps.computer.replace(/[^\w.-]/g, "_").slice(0, 40);
  let made = 0;
  const id = (kind: string, at: number) => {
    made += 1;
    return `${kind}:${computer}:${String(at)}:${String(made)}`;
  };

  // Agent statuses are worked out from the notes themselves, at the moments the notes say, never from when this
  // office heard them. So every computer, however late its notes come, plays the same day (continuous-office).
  const shift = deps.shiftMs ?? 0;
  const held = (event: AgentEvent): AgentEvent =>
    shift === 0
      ? event
      : { ...event, occurredAt: new Date(Date.parse(event.occurredAt) + shift).toISOString() };
  const events: AgentEvent[] = [...deps.log.replay()].map(held);
  // The work as it stood at the start of today, worked out once a day (again only if a note from before today
  // turns up late), so working out today's statuses again stays quick even with a long history.
  let start: { readonly day: number; readonly work: EngineState } | undefined;
  const statusesAt = (to: number) => {
    const day = midnightOf(to);
    if (start?.day !== day) start = { day, work: workAt(events, day) };
    return statusInputs(events, deps.roster, day, to, start.work);
  };
  let heardNew = false;
  let lastLook = Math.floor(now / QUIET_LOOK_MS);
  const bringNewsIn = () => {
    const to = deps.now();
    const look = Math.floor(to / QUIET_LOOK_MS);
    if (!heardNew && look === lastLook) return;
    heardNew = false;
    lastLook = look;
    host.setStatus(statusesAt(to));
  };

  const daySettings = {
    // Shared and changed in place when the team changes, so a hire sits at its desk with no restart.
    seats: deps.seats ?? new Map(deps.team.map((member) => [member.agentId, member.seat])),
    // Meetings need the fun budget: without it nobody meets to talk.
    get canTalk() {
      return deps.fun !== undefined && (deps.canTalk?.() ?? true);
    },
    pixelAlert: deps.pixelAlert ?? true,
  };
  const host: LifeHost = new LifeHost({
    now: deps.now,
    later: deps.later,
    officeSeed: deps.officeSeed,
    settings: daySettings,
    history: statusesAt(now),
    beforeSecond: () => {
      bringNewsIn();
    },
    onSecond: (lived) => {
      deps.bus.publish({
        kind: "life_lived",
        life: lifeView(lived.frame),
        at: lived.frame.tick * 1000,
        moves: lived.moves,
        said: lived.said,
      });
      askForLines(lived);
      askForWishes(lived.frame);
    },
  });

  // Who has been asked about the break they are about to choose; cleared once they have chosen.
  const asked = new Set<string>();
  let wasOn = false;
  /**
   * A little before a free agent chooses its next break, ask free-time choices what it feels like doing. The answer
   * is an offer: it comes back as an input a few seconds later, and life uses it only if the agent is still free and
   * still waiting; otherwise it is dropped.
   */
  const askForWishes = (frame: LifeFrame) => {
    const wishes = deps.wishes;
    if (wishes === undefined || !wishes.on()) {
      asked.clear();
      if (wasOn) {
        // Switched off: offers are forgotten and anyone doing something of their own stops, at this second.
        wasOn = false;
        const at = deps.now();
        host.add({ at, id: id("wishes_off", at), kind: "wishes_off" });
      }
      return;
    }
    wasOn = true;
    for (const agent of frame.world.agents.values()) {
      const state = frame.states.get(agent.id) ?? "idle";
      // eslint-disable-next-line security/detect-object-injection -- state is a typed WorkState, a fixed list
      const close = aboutToChoose(agent, STATUS[state].group);
      if (!close) {
        asked.delete(agent.id);
        continue;
      }
      if (asked.has(agent.id)) continue;
      asked.add(agent.id);
      const facts = roomFacts(frame, agent.id, daySettings);
      if (facts === undefined) continue;
      const request: WishRequest = {
        agent: agent.id,
        needs: facts.needs,
        mood: moodOf(state, agent),
        at: facts.at,
        occupants: facts.occupants,
        floorTaken: facts.floorTaken,
        free: facts.free.map(({ id: mate }) => ({ id: mate, name: mate })),
      };
      void wishes.wanted(request).then(
        (made) => {
          const wish = made === undefined ? undefined : wishFromPlan(made.plan);
          if (made === undefined || wish === undefined) return;
          const at = deps.now();
          host.add({ at, id: id("wish", at), kind: "wish", agent: made.agent, wish });
        },
        () => undefined,
      );
    }
  };

  /**
   * The office, and only the office, asks the fun desk: for a meeting that just started, and for an invite. The
   * answer comes back as a timestamped input, so it is part of the day like everything else.
   */
  const askForLines = (lived: Lived) => {
    const fun = deps.fun;
    if (fun === undefined || deps.canTalk?.() === false) return;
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
          line: {
            at,
            from: move.agent,
            to: move.with,
            text: line.text,
            kind: "social",
            // The model on this computer costs nothing, so its lines carry "local" and never "fun tokens".
            ...(line.source === "local" ? { local: true as const } : { fun: true as const }),
          },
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
    if (message.kind !== "event_recorded") return;
    const event = held(message.event);
    events.push(event);
    if (start !== undefined && Date.parse(event.occurredAt) < start.day) start = undefined;
    heardNew = true;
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
