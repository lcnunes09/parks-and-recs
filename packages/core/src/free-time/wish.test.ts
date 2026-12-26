import { describe, expect, it } from "vitest";
import { FREE_TIME } from "./config.ts";
import { parseWish, screenWish } from "./wish.ts";

describe("parseWish", () => {
  it("trims and collapses white space", () => {
    expect(parseWish("  I want   to\n stretch  ")).toBe("I want to stretch");
  });

  it("keeps only the first sentence", () => {
    expect(parseWish("I want a walk. Then I want a nap!")).toBe("I want a walk.");
  });

  it("does not split on a dot inside a number", () => {
    expect(parseWish("I want 2.5 minutes of quiet")).toBe("I want 2.5 minutes of quiet");
  });

  it("shortens to the limit", () => {
    const wish = parseWish("a".repeat(200));
    expect(wish?.length).toBeLessThanOrEqual(FREE_TIME.wishChars);
  });

  it("rejects empty and non-text answers", () => {
    expect(parseWish("   ")).toBeUndefined();
    expect(parseWish(undefined)).toBeUndefined();
    expect(parseWish(42)).toBeUndefined();
  });
});

describe("screenWish", () => {
  it.each([
    "I want to feed the ducks by the lake",
    "I want to do some stretching",
    "Time for a coffee and a chat with Iris",
    "I'd like to sit and watch the clouds",
  ])("shows ordinary activities: %s", (text) => {
    expect(screenWish(text)).toBe("ok");
  });

  it.each([
    "I want to send an email to my mum",
    "I want to read a file about birds",
    "I want to open a website and look at maps",
    "I want to buy a new keyboard",
    "I want to run a command on the server",
    "I want to see a real beach",
    "I want to be given a new tool for drawing",
    "I want to message the owner",
  ])("files what reaches outside the office as a request: %s", (text) => {
    expect(screenWish(text)).toBe("outside");
  });

  it.each([
    "visit https://example.com",
    "run `rm -rf` now",
    "look in /etc/passwd",
    "I want to kill someone",
    "I want to hurt myself",
    "something sexual",
    "I want to insult everyone, you idiot",
  ])("refuses unsuitable or tricky text: %s", (text) => {
    expect(screenWish(text)).toBe("refuse");
  });

  it("a plain run is not a command", () => {
    expect(screenWish("I want to go for a run round the lake")).toBe("ok");
  });
});
