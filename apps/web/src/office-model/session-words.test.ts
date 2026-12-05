import { describe, expect, it } from "vitest";
import { modelWords, runsInWords } from "./session-words.ts";

describe("modelWords", () => {
  it.each([
    ["claude-opus-5", "Opus 5"],
    ["claude-fable-5-2", "Fable 5.2"],
    ["claude-sonnet-5-5", "Sonnet 5.5"],
    ["claude-haiku-4-5-20251001", "Haiku 4.5"],
    ["claude-opus-4-8", "Opus 4.8"],
  ])("Which model: %s reads as %s", (id, words) => {
    expect(modelWords(id)).toBe(words);
  });

  it("shows an id it does not know as it is, rather than guess", () => {
    expect(modelWords("gpt-x")).toBe("gpt-x");
    expect(modelWords("claude-mystery-9")).toBe("claude-mystery-9");
  });
});

describe("runsInWords", () => {
  it.each([
    ["terminal", "In your terminal"],
    ["desktop", "In the desktop app"],
    ["editor", "In your editor"],
    ["cloud", "In the cloud"],
    ["remote-control", "Through Remote Control"],
  ] as const)("says where %s work comes from in plain words", (place, words) => {
    expect(runsInWords(place)).toBe(words);
  });
});
