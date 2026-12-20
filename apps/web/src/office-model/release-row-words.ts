import type { ReleaseEntry } from "./releases.ts";

/** "Published v0.17.0": what the finished row says, in the row and in the Archive. */
export const publishedWords = (version: string): string => `Published ${version}`;

const MAX_REASON = 120;

/**
 * Where the release of a Ship row stands, in plain words, from the card its thread asked for. Undefined when no card
 * belongs to the thread, so the row keeps its usual words. A card that was published says nothing here: the row is
 * finished by the office's own record, not by the card.
 */
export function releaseRowWords(
  sessionId: string | undefined,
  cards: readonly ReleaseEntry[] | undefined,
): string | undefined {
  if (sessionId === undefined || cards === undefined) return undefined;
  const card = [...cards].reverse().find((c) => c.askedBy?.thread === sessionId && c.state !== "done");
  if (card === undefined) return undefined;
  if (card.state === "ready") return "Release is waiting for you";
  if (card.state === "held") return "Release on hold";
  if (card.link !== undefined) return "Saved as a draft";
  const reason = card.reason?.trim();
  return reason === undefined || reason === ""
    ? "Release stopped"
    : `Release stopped: ${reason.slice(0, MAX_REASON)}`;
}
