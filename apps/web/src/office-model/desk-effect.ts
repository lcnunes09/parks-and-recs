import { toolEffect, type AgentView, type ToolEffect } from "@parks-and-recs/core";
import { forYou } from "./for-you.ts";

/** What the desk shows: a tool's effect, the quiet glow of an answer waiting for you, or nothing. */
export type DeskEffect = Exclude<ToolEffect, "none"> | "glow" | "none";

/**
 * The glow under the chair while an answer waits: teal like the Replied status, and softer than the Needs you
 * ring (which pulses between 0.45 and 0.85), so the loudest thing in the room is still an agent that needs you.
 */
export const GLOW = { opacity: 0.35, breath: 0.1, colour: "#0f8f87" } as const;

/**
 * Which effect to draw for an agent (show-tool-effects). A tool's effect only while it uses that tool at its desk.
 * The glow only while its answer is in For you, so "Got it" ends it exactly as it ends the For you entry; it stays
 * under the chair even when the agent has wandered off to the café, so the desk still says "an answer waits".
 */
export function deskEffect(
  agent: Pick<AgentView, "agentId" | "state" | "since" | "tool">,
  seen: ReadonlySet<string>,
  atDesk: boolean,
): DeskEffect {
  if (agent.state === "calling_tool") return atDesk ? toolEffect(agent.tool) : "none";
  return forYou([agent], seen).length > 0 ? "glow" : "none";
}

/**
 * The moving part of an effect at time `t` (seconds): the radar beam's angle, how far a spark has risen (0 to 1),
 * whether the cursor is lit (0 or 1), or the glow's opacity. With reduced motion every value is fixed, so the
 * effect stays visible but never moves (the same rule as `motionAt` for poses).
 */
export function effectMotionAt(effect: DeskEffect, t: number, reducedMotion: boolean): number {
  switch (effect) {
    case "search":
      return reducedMotion ? 0.9 : -t * 1.2;
    case "edit":
      return reducedMotion ? 0.45 : (((t * 1.6) % 1) + 1) % 1;
    case "run":
      return reducedMotion || Math.floor(t * 4) % 2 === 0 ? 1 : 0;
    case "glow":
      return reducedMotion ? GLOW.opacity : GLOW.opacity + GLOW.breath * Math.sin(t * 1.6);
    case "none":
      return 0;
  }
}
