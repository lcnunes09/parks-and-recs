import type { AgentWork, ModelUsage, ThreadWork, WorkView } from "@parks-and-recs/core";
import { k } from "./budget.ts";

export type { AgentWork, ThreadWork, WorkView } from "@parks-and-recs/core";

/**
 * Work tokens on the page (show-work-tokens): what your agents used on your Claude plan, counted by the office from
 * Claude Code's session logs. Numbers only. Kept apart from the fun budget (`budget.ts`) on purpose: the two are
 * never added together.
 */

export const NO_WORK: WorkView = { agents: {}, threads: [], days: [] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0;
const PART_KEYS = ["input", "cacheWrite", "cacheRead", "output"] as const;

function isAgentWork(value: unknown): value is AgentWork {
  return (
    isObject(value) &&
    isCount(value.today) &&
    isCount(value.week) &&
    Array.isArray(value.models) &&
    value.models.every((m) => isObject(m) && typeof m.model === "string" && isCount(m.today)) &&
    isObject(value.parts) &&
    // eslint-disable-next-line security/detect-object-injection -- key is one of the four fixed PART_KEYS
    PART_KEYS.every((key) => isCount((value.parts as Record<string, unknown>)[key]))
  );
}

function isThread(value: unknown): value is ThreadWork {
  return (
    isObject(value) &&
    typeof value.sessionId === "string" &&
    typeof value.agentId === "string" &&
    (value.title === undefined || typeof value.title === "string") &&
    isCount(value.today) &&
    isCount(value.week)
  );
}

/** True for the office's work figures: the page never draws anything else. */
export function isWorkView(value: unknown): value is WorkView {
  return (
    isObject(value) &&
    isObject(value.agents) &&
    Object.values(value.agents).every(isAgentWork) &&
    Array.isArray(value.threads) &&
    value.threads.every(isThread) &&
    Array.isArray(value.days) &&
    value.days.every((d) => isObject(d) && typeof d.day === "string" && isCount(d.work))
  );
}

export function workOf(work: WorkView, agentId: string): AgentWork | undefined {
  return new Map(Object.entries(work.agents)).get(agentId);
}

/** Today's work tokens in short form ("1.2M") for the name tag and Team row; nothing on a quiet day. */
export function todayWords(work: AgentWork | undefined): string | undefined {
  return work === undefined || work.today === 0 ? undefined : k(work.today);
}

/** What today's number is made of, in plain words. */
export function partsWords(parts: ModelUsage): string {
  return [
    `New ${k(parts.input)}`,
    `Written to cache ${k(parts.cacheWrite)}`,
    `Re-read from cache ${k(parts.cacheRead)}`,
    `Written by the model ${k(parts.output)}`,
  ].join(" · ");
}
