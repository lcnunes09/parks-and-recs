import { SPOTS, type SpotId } from "./spots.ts";
import type { AgentLife, World } from "./step.ts";

/**
 * What really happened in office life between two ticks, for the chat's log (chat-without-scripts). These are
 * facts read from where everyone is, never lines anyone says, so they cost 0 tokens and need no script.
 */
export type Move =
  | { readonly kind: "went"; readonly agent: string; readonly spot: SpotId }
  | { readonly kind: "ping-pong"; readonly agent: string; readonly with: string }
  | { readonly kind: "clocked-out"; readonly agent: string }
  | { readonly kind: "clocked-in"; readonly agent: string }
  /** `agent` was at (or heading to) `spot` when `with` set off to join them: `agent`'s invite. */
  | { readonly kind: "invite"; readonly agent: string; readonly with: string; readonly spot: SpotId };

const spotOf = (agent: AgentLife | undefined): SpotId | undefined => {
  if (agent?.plan.kind === "spot") return agent.plan.spot;
  if (agent?.plan.kind !== "walk") return undefined;
  const { place } = agent.plan.target;
  if (place !== "desk" && place !== "door" && place !== "doing") return place;
  return undefined;
};
const sittingAt = (agent: AgentLife | undefined, spot: SpotId) =>
  agent?.plan.kind === "spot" && agent.plan.spot === spot;
const playing = (agent: AgentLife | undefined) => agent?.plan.kind === "spot" && agent.plan.playing;

/** The moves from `before` to `after`. Agents new in `after` (the first picture) have no move. */
export function movesBetween(before: World, after: World): Move[] {
  const moves: Move[] = [];
  for (const now of after.agents.values()) {
    const then = before.agents.get(now.id);
    if (then === undefined) continue;
    const id = now.id;
    if (then.plan.kind !== "away" && now.plan.kind === "away") moves.push({ kind: "clocked-out", agent: id });
    if (then.plan.kind === "away" && now.plan.kind !== "away") moves.push({ kind: "clocked-in", agent: id });
    if (now.plan.kind === "spot" && !sittingAt(then, now.plan.spot))
      moves.push({ kind: "went", agent: id, spot: now.plan.spot });
    if (now.plan.kind === "spot" && now.plan.playing && !playing(then)) {
      const spot = now.plan.spot;
      const partner = [...after.agents.values()].find((o) => o.id !== id && sittingAt(o, spot) && playing(o));
      // Once for the pair: the one whose id comes first says it.
      if (partner !== undefined && id < partner.id)
        moves.push({ kind: "ping-pong", agent: id, with: partner.id });
    }
    const heading = spotOf(now);
    if (now.plan.kind === "walk" && heading !== undefined && spotOf(then) !== heading) {
      const host = [...before.agents.values()]
        .filter((o) => o.id !== id && spotOf(o) === heading)
        .map((o) => o.id)
        .sort()
        .at(0);
      if (host !== undefined) moves.push({ kind: "invite", agent: host, with: id, spot: heading });
    }
  }
  return moves;
}

/** "the café": a spot as a sentence says it. */
export const spotWords = (spot: SpotId): string => SPOTS.find((s) => s.id === spot)?.words ?? spot;

/** The log line for a move, or undefined for an invite (its words come from the model, or not at all). */
export function moveWords(move: Move, nameOf: (agentId: string) => string): string | undefined {
  switch (move.kind) {
    case "went":
      // Walking to a spot is drawn in the room and on the card; it is not a line (slim-chat-lines).
      return undefined;
    case "ping-pong":
      return `${nameOf(move.agent)} and ${nameOf(move.with)} started ping-pong`;
    case "clocked-out":
      return `${nameOf(move.agent)} clocked out`;
    case "clocked-in":
      return `${nameOf(move.agent)} clocked in`;
    case "invite":
      return undefined;
  }
}
