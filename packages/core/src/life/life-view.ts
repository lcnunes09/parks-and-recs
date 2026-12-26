import type { CeoLife } from "./ceo.ts";
import type { LifeFrame } from "./day-run.ts";
import type { PetLife } from "./pets.ts";
import type { AgentLife } from "./step.ts";
import { speaking } from "./talk.ts";

/** Office life as a window draws it: one second of the office's own day, as plain data for JSON. */
export interface LifeView {
  /** Which second this is, so a window can tell a newer moment from an older one. */
  readonly tick: number;
  readonly wings: number;
  readonly agents: readonly AgentLife[];
  readonly pets: readonly PetLife[];
  readonly ceo: CeoLife;
  /** The bubbles showing now: who is speaking and what they say. */
  readonly speaking: readonly { readonly speaker: string; readonly text: string }[];
}

/** What a window needs from a frame. The seed and random numbers stay in the office: a window only draws. */
export function lifeView(frame: LifeFrame): LifeView {
  return {
    tick: frame.tick,
    wings: frame.world.wings,
    agents: [...frame.world.agents.values()],
    pets: frame.pets,
    ceo: frame.ceo,
    speaking: [...bubbles(frame)].map(([speaker, text]) => ({ speaker, text })),
  };
}

/** Who is saying what: chat lines first, then the words of whoever is doing something of their own. */
function bubbles(frame: LifeFrame): ReadonlyMap<string, string> {
  const now = new Map(speaking(frame.chats));
  for (const agent of frame.world.agents.values()) {
    if (agent.plan.kind === "doing" && !now.has(agent.id)) now.set(agent.id, agent.plan.bubble);
  }
  return now;
}

type Shape = Record<string, unknown>;
const isShape = (value: unknown): value is Shape =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isPoint = (value: unknown) => isShape(value) && isNumber(value.x) && isNumber(value.z);
/** Everyone drawn in the room needs a place and a plan with a kind; the rest the room reads as it can. */
const isPlaced = (value: unknown) =>
  isShape(value) && isPoint(value.at) && isShape(value.plan) && typeof value.plan.kind === "string";
const isAgent = (value: unknown) => isPlaced(value) && typeof (value as Shape).id === "string";
const isBubble = (value: unknown) =>
  isShape(value) && typeof value.speaker === "string" && typeof value.text === "string";
const allOf = (value: unknown, check: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(check);

/**
 * Whether a frame from the office has what the room draws: a tick, everyone placed with a plan, and words in
 * every bubble. The office has already proved itself with the key, so this guards against a broken or older office
 * rather than an attacker; anything it says is only drawn or shown as text.
 */
export function isLifeView(value: unknown): value is LifeView {
  return (
    isShape(value) &&
    isNumber(value.tick) &&
    isNumber(value.wings) &&
    allOf(value.agents, isAgent) &&
    allOf(value.pets, isPlaced) &&
    isPlaced(value.ceo) &&
    allOf(value.speaking, isBubble)
  );
}
