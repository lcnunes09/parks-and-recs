import { describe, expect, it } from "vitest";
import { groupChat } from "./conversations.ts";
import type { ChatLine } from "@parks-and-recs/core";

const social = (at: number, from: string, text: string, conversation: string, place: string): ChatLine => ({
  at,
  from,
  text,
  kind: "social",
  conversation,
  place,
});

describe("groupChat", () => {
  it("Two spots at once: each conversation's lines show together under its place, in order", () => {
    const lines: ChatLine[] = [
      social(1, "iris", "Oat milk or regular today?", "cafe-1", "the café"),
      social(2, "leo", "Best of three?", "games-2", "the game corner"),
      social(3, "kenji", "Oat. I'm being good this week.", "cafe-1", "the café"),
      { at: 4, from: "sam", text: "I have a reply for you", kind: "work" },
      social(5, "sam", "Best of five.", "games-2", "the game corner"),
    ];

    expect(groupChat(lines)).toEqual([
      { conversation: "cafe-1", place: "the café", lines: [lines[0], lines[2]] },
      { conversation: "games-2", place: "the game corner", lines: [lines[1], lines[4]] },
      { line: lines[3] },
    ]);
  });

  it("keeps work lines, and social lines from before conversations had ids, as single rows", () => {
    const old: ChatLine = { at: 1, from: "iris", text: "Hi.", kind: "social" };
    const work: ChatLine = { at: 2, from: "leo", text: "I need your OK", kind: "work" };

    expect(groupChat([old, work])).toEqual([{ line: old }, { line: work }]);
  });
});
