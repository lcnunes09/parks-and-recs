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

export function isCloudCrew(agentId: string): boolean {
  return agentId.startsWith(PREFIX);
}

/** What a panel row needs from a Cloud crew member: a made-up roster entry, and which patio desk it has. */
export interface CloudCrewRow extends AgentView {
  readonly title: string;
  readonly member: SeatedMember;
  readonly cloudDesk: number;
}

/** No seat in the building: Cloud crew sit on the patio (see `placeOf`). */
const NO_SEAT = -1;

/**
 * The Cloud crew members to draw, in the order they arrived (the order the office sent them), named after
 * their session, else their project. Members the office marks as gone (clocked out) get no desk, so the ones
 * after them move up; there are never more than six.
 */
export function cloudCrewRows(agents: Iterable<AgentView>): CloudCrewRow[] {
  const present = [...agents].filter((a) => isCloudCrew(a.agentId) && a.state !== "clocked_out");
  return present.slice(0, CLOUD_DESKS.length).map((agent, cloudDesk) => {
    const title = agent.sessionName ?? agent.project ?? "Cloud session";
    return {
      ...agent,
      title,
      cloudDesk,
      member: {
        agentId: agent.agentId,
        title,
        kind: "cloud-session",
        role: "Cloud crew",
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
