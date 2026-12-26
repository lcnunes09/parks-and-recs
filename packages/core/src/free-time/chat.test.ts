import { describe, expect, it } from "vitest";
import { FREE_TIME } from "./config.ts";
import {
  checkChatLine,
  chatLeft,
  chatPaused,
  chatPausedUntil,
  chatRoom,
  recordChat,
  type ChatLog,
} from "./chat.ts";

const HOUR = 3_600_000;

describe("checkChatLine", () => {
  it("keeps an ordinary short line", () => {
    expect(checkChatLine("  Want to join me for a walk?  ")).toBe("Want to join me for a walk?");
  });

  it("drops a line that is too long, empty, multi-line or unsafe", () => {
    expect(checkChatLine("x".repeat(FREE_TIME.chatChars + 1))).toBeUndefined();
    expect(checkChatLine("   ")).toBeUndefined();
    expect(checkChatLine("one\ntwo")).toBeUndefined();
    expect(checkChatLine("see https://example.com")).toBeUndefined();
    expect(checkChatLine("you idiot")).toBeUndefined();
  });

  it("a line of exactly 100 characters is kept", () => {
    expect(checkChatLine("ab ".repeat(33) + "a")).toHaveLength(FREE_TIME.chatChars);
  });
});

describe("chat limits", () => {
  const log = (entries: ChatLog) => entries;

  it("allows up to 12 lines an hour overall", () => {
    let entries: ChatLog = [];
    for (let i = 0; i < FREE_TIME.chatPerHour; i += 1) {
      expect(chatRoom(entries, `a${String(i)}`, `b${String(i)}`, i)).toBe(true);
      entries = recordChat(entries, `a${String(i)}`, `b${String(i)}`, i);
    }
    expect(chatRoom(entries, "x", "y", 100)).toBe(false);
    expect(chatPaused(entries, 100)).toBe(true);
  });

  it("allows 3 per pair per hour, whoever speaks first", () => {
    let entries: ChatLog = [];
    for (let i = 0; i < FREE_TIME.chatPerPair; i += 1)
      entries = recordChat(entries, i % 2 ? "sam" : "iris", i % 2 ? "iris" : "sam", i);
    expect(chatRoom(entries, "sam", "iris", 10)).toBe(false);
    expect(chatRoom(entries, "sam", "leo", 10)).toBe(true);
    expect(chatPaused(entries, 10)).toBe(false);
  });

  it("says when the pause ends: an hour after the oldest line still counted, and not at all when not paused", () => {
    let entries: ChatLog = [];
    for (let i = 0; i < FREE_TIME.chatPerHour - 1; i += 1)
      entries = recordChat(entries, "a", `b${String(i)}`, i + 5);
    expect(chatPausedUntil(entries, 100)).toBeUndefined();
    entries = recordChat(entries, "a", "z", 50);
    expect(chatPausedUntil(entries, 100)).toBe(HOUR + 5);
    expect(chatPausedUntil(entries, HOUR + 6)).toBeUndefined();
  });

  it("the hour turns and room comes back", () => {
    let entries: ChatLog = [];
    for (let i = 0; i < FREE_TIME.chatPerHour; i += 1) entries = recordChat(entries, "a", `b${String(i)}`, i);
    expect(chatRoom(entries, "x", "y", HOUR + 100)).toBe(true);
    expect(chatPaused(entries, HOUR + 100)).toBe(false);
    expect(log(recordChat(entries, "x", "y", HOUR + 100))).toHaveLength(1);
  });
});

describe("chatLeft", () => {
  it("is the smaller of what the pair and the hour still allow", () => {
    let entries: ChatLog = [];
    expect(chatLeft(entries, "sam", "iris", 0)).toBe(FREE_TIME.chatPerPair);
    entries = recordChat(recordChat(entries, "sam", "iris", 1), "iris", "sam", 2);
    expect(chatLeft(entries, "sam", "iris", 3)).toBe(1);
    for (let i = 0; i < 9; i += 1) entries = recordChat(entries, `a${String(i)}`, `b${String(i)}`, 4);
    // 11 of 12 used overall: one left for another pair, none beyond that.
    expect(chatLeft(entries, "x", "y", 5)).toBe(1);
    entries = recordChat(entries, "x", "y", 6);
    expect(chatLeft(entries, "p", "q", 7)).toBe(0);
  });
});
