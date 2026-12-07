import type { WorkState } from "../state/index.ts";
import { STATUS } from "../view/status.ts";
import { level, needWord, type NeedId } from "./needs.ts";
import type { AgentLife } from "./step.ts";

/** How an agent feels. One at a time, worked out in the page from status and needs: 0 tokens. */
export const MOODS = ["worried", "focused", "proud", "tired", "hungry", "bored", "happy"] as const;
export type Mood = (typeof MOODS)[number];

const WORDS: Readonly<Record<Mood, string>> = {
  worried: "Worried",
  focused: "Focused",
  proud: "Proud",
  tired: "Tired",
  hungry: "Hungry",
  bored: "Bored",
  happy: "Happy",
};

/** The mood in one word, for the agent card. */
export function moodWord(mood: Mood): string {
  // eslint-disable-next-line security/detect-object-injection -- mood is one of the fixed Moods
  return WORDS[mood];
}

const groupOf = (state: WorkState) => {
  // eslint-disable-next-line security/detect-object-injection -- state is one of the fixed WorkStates
  return STATUS[state].group;
};

const low = (life: AgentLife | undefined, need: NeedId): boolean =>
  life !== undefined && needWord(level(life.needs, need)) === "low";

const atPlay = (life: AgentLife | undefined): boolean =>
  life !== undefined && ((life.plan.kind === "spot" && life.plan.playing) || life.food !== undefined);

/**
 * The rules, in the order the owner approved: the first that fits wins (Open/Closed: a new mood is one row).
 * Work comes first, then fun at the table, then needs.
 */
const RULES: readonly (readonly [Mood, (state: WorkState, life: AgentLife | undefined) => boolean])[] = [
  ["worried", (state) => groupOf(state) === "needs-you"],
  ["focused", (state) => groupOf(state) === "working"],
  ["proud", (state) => groupOf(state) === "for-you"],
  ["happy", (_state, life) => atPlay(life)],
  ["tired", (_state, life) => low(life, "energy")],
  ["hungry", (_state, life) => low(life, "hunger")],
  ["bored", (_state, life) => low(life, "fun")],
];

/** One agent's mood now. Without office life (tests, reduced data) it goes by the status alone. */
export function moodOf(state: WorkState, life: AgentLife | undefined): Mood {
  return RULES.find(([, fits]) => fits(state, life))?.[0] ?? "happy";
}
