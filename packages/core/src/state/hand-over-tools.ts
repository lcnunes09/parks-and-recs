import type { WorkState } from "./work-states.ts";

/** What a session shows right after it hands the turn to the owner. */
export interface HandOver {
  readonly state: Extract<WorkState, "blocked" | "replied">;
  /** Set when the owner is asked something, so the row says so with the words of a question. */
  readonly asks?: true;
}

/**
 * The tools a thread uses to put something in front of the owner without waiting for the closing note of its turn
 * (fix-thread-names-and-status). One table (Open/Closed): a new tool is one more line, and the engine never names one.
 * Exact match only, so a look-alike name never counts.
 */
const HAND_OVER_TOOLS: ReadonlyMap<string, HandOver> = new Map<string, HandOver>([
  // A decision card is for the owner to answer: "Needs you".
  ["mcp__hearthbot__request_decision", { state: "blocked", asks: true }],
  // A message in the thread is a reply for the owner: "Has an answer for you".
  ["mcp__hearthbot__post_message", { state: "replied" }],
]);

/** How a finished tool call hands the turn over, or nothing when it is an ordinary tool. */
export const handOverOf = (tool: string | undefined): HandOver | undefined =>
  tool === undefined ? undefined : HAND_OVER_TOOLS.get(tool);
