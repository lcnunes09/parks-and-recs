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
    speaking: [...speaking(frame.chats)].map(([speaker, text]) => ({ speaker, text })),
  };
}
