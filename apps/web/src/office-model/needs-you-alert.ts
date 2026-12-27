import { needsYou, type Ask } from "./projects.ts";
import type { AgentView, PetLife } from "@parks-and-recs/core";

/**
 * The louder "needs you" alert (spec: needs-you-alert), as pure functions: who waits in which order, the N key's
 * next agent, and the tab's title and icon. The tray, the key and the tab all read the same queue, so they can
 * never disagree about who waits.
 */

export const BASE_TITLE = "Parks & Recs office";

export interface NeedsYouQueue {
  /** Agents to visit, in the order Needs you lists them: waiting agents longest first, then model asks. */
  readonly agents: readonly string[];
  /** The number on Needs you: every waiting agent and model question. A model note is information, never counted. */
  readonly count: number;
}

/** Who waits, in the tray's order. Only a model question counts; a calm model note sits in the Models group instead. */
export function needsYouQueue(
  team: readonly AgentView[],
  modelQuestions: readonly { readonly agentId: string }[],
  /** Stages that wait for your approval (work-pipeline): each counts, and "Show me" opens who did it. */
  featureAsks: readonly { readonly agentId?: string }[] = [],
  /** Open requests from free agents, only when the owner chose to count them (local-free-time-choices). */
  requestAsks: readonly { readonly agentId: string }[] = [],
): NeedsYouQueue {
  const asks: Ask[] = needsYou(team);
  const featureAgents = featureAsks.flatMap((ask) => (ask.agentId === undefined ? [] : [ask.agentId]));
  const order = [...asks, ...modelQuestions]
    .map((ask) => ask.agentId)
    .concat(
      featureAgents,
      requestAsks.map((ask) => ask.agentId),
    );
  return {
    agents: [...new Set(order)],
    count: asks.length + modelQuestions.length + featureAsks.length + requestAsks.length,
  };
}

/** The agent after the open card, starting again after the last; the first when the card is someone else's. */
export function nextToShow(agents: readonly string[], current: string | undefined): string | undefined {
  const at = current === undefined ? -1 : agents.indexOf(current);
  return agents.at((at + 1) % Math.max(agents.length, 1));
}

/**
 * "(2) Parks & Recs office": the number first, so it still shows in a narrow tab. Never a name. Pull requests ready
 * to merge add their own part after it, "(2) ✓ 3 · Parks & Recs office"; the two figures are never added together.
 */
export function tabTitle(count: number, ready = 0): string {
  const waiting = count > 0 ? `(${String(count)}) ` : "";
  const merge = ready > 0 ? `✓ ${String(ready)} · ` : "";
  return `${waiting}${merge}${BASE_TITLE}`;
}

/**
 * The office icon with a round badge and the number ("9+" above nine), as a data address for the tab. Amber with a
 * dark outline and dark bold text, so it reads on light and dark tab bars; the number carries the meaning, not the
 * colour. Drawn for the icon's 32 by 32 frame, in its top right corner, as big as still leaves the roof showing, so the number reads at 16 pixels. Built only from our own icon and a number, so nothing an agent says can end up in it.
 */
export function badgedIcon(svg: string, count: number): string | undefined {
  const end = svg.lastIndexOf("</svg>");
  if (count <= 0 || end < 0 || !svg.trimStart().startsWith("<svg")) return undefined;
  const label = count > 9 ? "9+" : String(Math.floor(count));
  const size = label.length > 1 ? 12 : 17;
  const badge =
    `<g><circle cx="21" cy="11" r="10.5" fill="#ffb02e" stroke="#22262a" stroke-width="2"/>` +
    `<text x="21" y="11.5" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" ` +
    `font-weight="700" font-size="${String(size)}" fill="#22262a">${label}</text></g>`;
  return `data:image/svg+xml,${encodeURIComponent(svg.slice(0, end) + badge + "</svg>")}`;
}

/** Only an agent waiting for your OK gets the lantern, and only while "Lantern over the desk" is on. */
export function showsLantern(agent: Pick<AgentView, "state">, lanternOn: boolean): boolean {
  return lanternOn && agent.state === "blocked";
}

/**
 * Whether a pet is drawn lying down: napping, or (with reduced motion) Pixel on his errand, who then appears asleep
 * beside the waiting desk instead of sitting up (office-life: with reduced motion the pets stay asleep).
 */
export function petLiesDown(pet: Pick<PetLife, "plan">, reducedMotion: boolean): boolean {
  return pet.plan.kind === "nap" || (pet.plan.kind === "tell" && reducedMotion);
}

/** Pixel sitting beside a waiting desk: sitting up, not walking. */
export const petSits = (pet: Pick<PetLife, "plan">): boolean => pet.plan.kind === "tell";
