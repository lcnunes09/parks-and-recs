import { needWord, NEED_IDS, level, type Needs } from "../life/needs.ts";
import { PART_WORDS, type DayPart, type Persona, type Prompt } from "../budget/prompt.ts";

export interface WishFacts {
  readonly persona: Persona;
  readonly mood: string;
  readonly part: DayPart;
  readonly needs: Needs;
  /** Labels only (see `diarySummary`), never the model's earlier raw answers. */
  readonly diary: { readonly recent: readonly string[]; readonly favourites: readonly string[] };
  readonly teammatesWants: readonly { readonly name: string; readonly text: string }[];
  /** The same label came three times in a row. */
  readonly tryDifferent: boolean;
}

/** The answer's shape; the office decides everything else. `want` and `outside` are optional hints. */
export const WISH_SCHEMA = {
  type: "object",
  properties: {
    wish: { type: "string" },
    want: { type: "string" },
    outside: { type: "boolean" },
  },
  required: ["wish"],
  additionalProperties: false,
} as const;

/**
 * What the local model sees to let a free agent say what it feels like doing. Only office facts go in: the
 * roster name and job, needs in words, mood, time of day, diary labels and teammates' wants (names and text). No
 * project names, file names, tasks or secrets. The hint of what the office shows well is a hint, not a menu.
 */
export function wishPrompt(facts: WishFacts): Prompt {
  const { persona, needs } = facts;
  const needWords = NEED_IDS.map((need) => `${need} ${needWord(level(needs, need))}`).join(", ");
  const system = [
    `You write what ${persona.name}, a ${persona.title} in a small cozy office, feels like doing in a short break.`,
    "Answer with JSON: wish, one short sentence in the agent's own voice (at most 80 characters, no links or commands).",
    "You may add want (something the agent would like to have or do soon) as one short sentence.",
    "The office shows places like a café, a sofa corner, a game corner, a lakeside park and a lunch table, but any ordinary activity is welcome.",
    "Anything outside the office, such as messages, files, web pages, buying things or real places, is not possible; you may still say you wish for it and the owner will see a note.",
    "Nothing you write is carried out.",
  ].join(" ");
  const parts = [
    `It is ${PART_WORDS[facts.part]}. ${persona.name} feels ${facts.mood}. Needs: ${needWords}.`,
  ];
  if (facts.diary.recent.length > 0 || facts.diary.favourites.length > 0) {
    const recent = facts.diary.recent.length > 0 ? ` Recently: ${facts.diary.recent.join("; ")}.` : "";
    const fav = facts.diary.favourites.length > 0 ? ` Favourites: ${facts.diary.favourites.join("; ")}.` : "";
    parts.push(`From the diary:${recent}${fav}`);
  }
  if (facts.teammatesWants.length > 0) {
    parts.push(`Teammates' wants: ${facts.teammatesWants.map((w) => `${w.name}: ${w.text}`).join("; ")}.`);
  }
  if (facts.tryDifferent) parts.push("Try something different from the last few breaks.");
  return { system, user: parts.join(" ") };
}
