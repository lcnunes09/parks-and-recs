import type { SpotId } from "../life/spots.ts";

export type Category = "drink" | "meal" | "rest" | "play" | "walk" | "chat" | "other";

/**
 * The keyword table: data, not code (Open/Closed). A new activity the office can show is a new row. The first
 * row with a matching whole word wins. `spots` are the fitting places, in the order to try.
 */
export interface CategoryRow {
  readonly category: Exclude<Category, "other">;
  readonly words: readonly string[];
  readonly spots: readonly SpotId[];
}

export const CATEGORY_ROWS: readonly CategoryRow[] = [
  { category: "chat", words: ["chat", "talk", "gossip", "catch up", "ask", "visit"], spots: [] },
  { category: "drink", words: ["coffee", "tea", "drink", "espresso", "latte", "cocoa"], spots: ["cafe"] },
  {
    category: "meal",
    words: ["lunch", "eat", "meal", "sandwich", "ramen", "sushi", "snack", "hungry", "picnic"],
    spots: ["lunch", "cafe"],
  },
  {
    category: "play",
    words: ["play", "game", "games", "ping-pong", "pong", "arcade", "puzzle"],
    spots: ["games"],
  },
  {
    category: "walk",
    words: [
      "walk",
      "stroll",
      "outside",
      "fresh air",
      "stretch",
      "stretching",
      "lake",
      "ducks",
      "run",
      "jog",
      "sunshine",
      "park",
    ],
    spots: ["park"],
  },
  {
    category: "rest",
    words: ["nap", "rest", "sleep", "relax", "read", "sofa", "doze", "daydream", "lie down", "sit"],
    spots: ["sofa", "park"],
  },
];

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One compiled pattern per row, built once. */
const COMPILED = CATEGORY_ROWS.map((row) => ({
  row,
  // eslint-disable-next-line security/detect-non-literal-regexp -- the words come from the table above, escaped
  pattern: new RegExp(`(?<![\\p{L}\\p{N}])(${row.words.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "iu"),
}));

export function categoryRow(text: string): CategoryRow | undefined {
  return COMPILED.find(({ pattern }) => pattern.test(text))?.row;
}

export function categoryOf(text: string): Category {
  return categoryRow(text)?.category ?? "other";
}
