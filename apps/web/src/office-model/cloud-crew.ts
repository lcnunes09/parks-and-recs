import type { SeatedMember } from "@parks-and-recs/core";
import { placeForSeat, type Place } from "./places.ts";
import type { AgentView } from "./status.ts";

/**
 * The Cloud crew: Claude sessions running in the cloud (a thread on your phone, a scheduled task), each drawn
 * at a desk on the patio in front of the office. The server decides who is in the crew and who has gone quiet
 * (core's `cloudCrewFrom`); the page only seats them and names them. They stay at their desks: office life
 * (breaks, lunch, walks) is for the roster team in the building.
 */
const PREFIX = "cloud:";

/** Facing the camera, with the desk in front of them, like a row of laptops on a terrace. */
const TOWARDS_THE_STREET = Math.PI;

/** Six desks in a row on the patio, right of the front door (in view beside the panels) and clear of the path. */
export const CLOUD_DESKS: readonly Place[] = [5.8, 7.6, 9.4, 11.2, 13, 14.8].map((x) => ({
  area: "cloud-crew",
  x,
  z: 13.4,
  facing: TOWARDS_THE_STREET,
}));

/** The middle of the patio, where the camera looks when you ask to see the Cloud crew. */
export const PATIO_CENTRE: { readonly x: number; readonly z: number } = {
  x: ((CLOUD_DESKS.at(0)?.x ?? 0) + (CLOUD_DESKS.at(-1)?.x ?? 0)) / 2,
  z: CLOUD_DESKS.at(0)?.z ?? 0,
};

export function isCloudCrew(agentId: string): boolean {
  return agentId.startsWith(PREFIX);
}

/** What a panel row needs from a Cloud crew member: a made-up roster entry, and which patio desk it has. */
export interface CloudCrewRow extends AgentView {
  readonly title: string;
  readonly member: SeatedMember;
  readonly cloudDesk: number;
}

/**
 * Names for cloud sessions: none of them on the roster, so a cloud session is never mistaken for a team member.
 * There are more names than patio desks, so everyone at a desk can have their own.
 */
export const CLOUD_NAMES = ["Nova", "Juno", "Milo", "Ada", "Remy", "Theo", "Lux", "Kai"] as const;

/** A small, stable number from the session's id, so the same session gets the same name every time. */
function hashOf(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

/**
 * Each member's name: the one its id points to, or the next free one if an earlier arrival already has it, so
 * two sessions at once never share a name and a session keeps its name while it stays.
 */
function namesFor(agentIds: readonly string[]): string[] {
  const taken = new Set<string>();
  return agentIds.map((id) => {
    const start = hashOf(id) % CLOUD_NAMES.length;
    for (let step = 0; step < CLOUD_NAMES.length; step++) {
      const name = CLOUD_NAMES[(start + step) % CLOUD_NAMES.length] ?? "Nova";
      if (!taken.has(name)) {
        taken.add(name);
        return name;
      }
    }
    return "Nova";
  });
}

/** No seat in the building: Cloud crew sit on the patio (see `placeOf`). */
const NO_SEAT = -1;

/**
 * The Cloud crew members to draw, in the order they arrived (the order the office sent them). Each gets a name of
 * its own ("Nova") with its project as the job ("Nova | parks-and-recs"), and its session's title on the card.
 * Members the office marks as gone (clocked out) get no desk, so the ones after them move up; there are never
 * more than six.
 */
export function cloudCrewRows(agents: Iterable<AgentView>): CloudCrewRow[] {
  const present = [...agents]
    .filter((a) => isCloudCrew(a.agentId) && a.state !== "clocked_out")
    .slice(0, CLOUD_DESKS.length);
  const names = namesFor(present.map((a) => a.agentId));
  return present.map((agent, cloudDesk) => {
    const name = names.at(cloudDesk) ?? "Nova";
    const job = agent.project ?? "Cloud session";
    return {
      ...agent,
      title: name,
      cloudDesk,
      member: {
        agentId: agent.agentId,
        name,
        title: job,
        kind: "cloud-session",
        role: agent.sessionName === undefined ? "Cloud crew" : `Cloud crew · ${agent.sessionName}`,
        desk: [],
        seat: NO_SEAT,
      },
    };
  });
}

/** Where an agent's desk is: a patio desk for the Cloud crew, else its own seat in the building. */
export function placeOf(row: {
  readonly cloudDesk?: number | undefined;
  readonly member: { readonly seat: number };
}): Place {
  const patio = row.cloudDesk === undefined ? undefined : CLOUD_DESKS.at(row.cloudDesk);
  return patio ?? placeForSeat(row.member.seat);
}

/**
 * True for a roster agent that is working in the cloud right now: it keeps its own desk, with an "In the cloud"
 * chip. Cloud crew members do not need the chip; the patio already says it.
 */
export function inTheCloud(row: {
  readonly runsIn?: AgentView["runsIn"];
  readonly cloudDesk?: number;
}): boolean {
  return row.runsIn === "cloud" && row.cloudDesk === undefined;
}
