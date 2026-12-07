import { placeForSeat, type Place } from "@parks-and-recs/core";
import { STATUS, type AgentView } from "@parks-and-recs/core";

/**
 * Cloud work at the team's desks (cloud-work-at-desks): a cloud thread drives the roster team, so everyone sits at
 * their own seat in the building. Where the work runs is secondary: a small cloud chip and the card's lines.
 */

/** Where an agent's desk is: its own seat in the building, wherever its work runs. */
export function placeOf(row: { readonly member: { readonly seat: number } }): Place {
  return placeForSeat(row.member.seat);
}

/** True while the agent's deciding session runs in the cloud: its name tag shows the small cloud chip. */
export function inTheCloud(row: { readonly runsIn?: AgentView["runsIn"] }): boolean {
  return row.runsIn === "cloud";
}

/** "Claude's cloud · Default", a computer's name, or "This computer": where one busy session runs. */
function placeName(place: NonNullable<AgentView["places"]>[number]): string {
  if (place.cloud === true)
    return place.cloudEnv === undefined ? "Claude's cloud" : `Claude's cloud · ${place.cloudEnv}`;
  return place.device ?? "This computer";
}

/** ["Home-PC: Working", "Claude's cloud: Thinking"]: each busy session on the card, one line each. */
export function placesWords(places: NonNullable<AgentView["places"]>): readonly string[] {
  return places.map((place) => `${placeName(place)}: ${STATUS[place.state].word}`);
}

/**
 * True when work is running and all of it is in the cloud. A cloud thread runs no status line, so the plan meter
 * cannot fill in from it; the Tokens tab then says to open a terminal session (spec thread-usage).
 */
export function onlyCloud(rows: readonly { readonly runsIn?: AgentView["runsIn"] }[]): boolean {
  return rows.some(inTheCloud) && rows.every((row) => row.runsIn === undefined || inTheCloud(row));
}
