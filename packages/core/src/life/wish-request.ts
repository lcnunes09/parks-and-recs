import { STATUS, type StatusGroup } from "../view/status.ts";
import type { LifeFrame } from "./day-run.ts";
import type { Needs } from "./needs.ts";
import type { Point } from "./paths.ts";
import type { SpotId } from "./spots.ts";
import type { AgentLife } from "./step.ts";

/**
 * Free-time choices asks the model a little before a break, so the answer is there when the agent chooses. This
 * many seconds before the end of a rest or a stay is when to ask.
 */
export const ASK_AHEAD_SECONDS = 25;

/** Whether a free agent is close to choosing its next break and holds no offer yet. Pure. */
export function aboutToChoose(agent: AgentLife, group: StatusGroup): boolean {
  if (group !== "free" || agent.wish !== undefined) return false;
  const { plan } = agent;
  if (plan.kind === "desk") return plan.rest !== undefined && plan.rest <= ASK_AHEAD_SECONDS;
  if (plan.kind === "spot") return plan.left <= ASK_AHEAD_SECONDS;
  return plan.kind === "doing" && plan.left <= ASK_AHEAD_SECONDS;
}

/** What the office tells the model's helper about the room: facts only, taken from the frame. */
export interface RoomFacts {
  readonly needs: Needs;
  readonly at: Point;
  /** People at, or walking to, each spot (not counting the one asking). */
  readonly occupants: ReadonlyMap<SpotId, number>;
  /** Floor points other agents are doing something at, or walking to. */
  readonly floorTaken: readonly Point[];
  /** Teammates who are free and in the room, by id. */
  readonly free: readonly { readonly id: string }[];
}

export function roomFacts(
  frame: LifeFrame,
  agentId: string,
  settings: { readonly seats: ReadonlyMap<string, number> },
): RoomFacts | undefined {
  const me = frame.world.agents.get(agentId);
  if (me === undefined) return undefined;
  const occupants = new Map<SpotId, number>();
  const floorTaken: Point[] = [];
  const free: { id: string }[] = [];
  for (const other of frame.world.agents.values()) {
    if (other.id === agentId) continue;
    const { plan } = other;
    const place = plan.kind === "spot" ? plan.spot : plan.kind === "walk" ? plan.target.place : undefined;
    if (place !== undefined && place !== "desk" && place !== "door" && place !== "doing") {
      occupants.set(place, (occupants.get(place) ?? 0) + 1);
    }
    if (plan.kind === "doing") floorTaken.push(other.at);
    if (plan.kind === "walk" && plan.target.place === "doing") {
      const end = plan.route.at(-1);
      if (end !== undefined) floorTaken.push(end);
    }
    const group = STATUS[frame.states.get(other.id) ?? "idle"].group;
    if (settings.seats.has(other.id) && group === "free" && plan.kind !== "away") free.push({ id: other.id });
  }
  return { needs: me.needs, at: me.at, occupants, floorTaken, free };
}
