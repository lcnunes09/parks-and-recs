import { describe, expect, it } from "vitest";
import { hearingWords } from "./hearing-words.ts";

const none = { projects: [], threads: 0 };
const NOW = Date.parse("2026-12-20T12:00:00Z");

describe("hearingWords: the quiet line about cloud threads heard in the last hour", () => {
  it("says so plainly when nothing was heard", () => {
    expect(
      hearingWords({ heard: 0, hidden: { quiet: 0, chat: 0 }, projects: [], silent: [] }, {}, none),
    ).toEqual({ heard: "In the last hour the office heard no cloud threads.", silent: [] });
  });

  it("names each project with its count, using the name you gave it", () => {
    const words = hearingWords(
      {
        heard: 3,
        hidden: { quiet: 0, chat: 0 },
        silent: [],
        projects: [
          { project: "garden-app", heard: 2, hidden: 0 },
          { project: "kitchen", heard: 1, hidden: 0 },
        ],
      },
      { "garden-app": "Garden" },
      none,
    );
    expect(words).toEqual({
      heard: "In the last hour the office heard 3 cloud threads: Garden 2, kitchen 1.",
      silent: [],
    });
  });

  it("says why heard threads are not drawn, one reason after another", () => {
    const words = hearingWords(
      {
        heard: 1,
        hidden: { quiet: 2, chat: 1 },
        silent: [],
        projects: [{ project: "kitchen", heard: 1, hidden: 0 }],
      },
      {},
      { projects: ["Garden"], threads: 3 },
    );
    expect(words.hidden).toBe(
      "Not drawn: 2 quiet for 30 minutes or more, 1 project chat, 3 hidden by your project choice (Garden).",
    );
  });

  it("says no cloud thread was heard from a project heard before, and for how long", () => {
    const words = hearingWords(
      {
        heard: 0,
        hidden: { quiet: 0, chat: 0 },
        projects: [],
        silent: [
          { project: "next-game", lastHeardAt: NOW - 7 * 3_600_000 },
          { project: "tiny", lastHeardAt: NOW - 90 * 60_000 },
          { project: "old", lastHeardAt: NOW - 50 * 3_600_000 },
        ],
      },
      { "next-game": "Next game" },
      none,
      NOW,
    );
    expect(words.silent).toEqual([
      "No cloud thread heard from Next game in 7 hours.",
      "No cloud thread heard from tiny in 1 hour.",
      "No cloud thread heard from old in 2 days.",
    ]);
  });

  it("uses the singular for one thread", () => {
    const words = hearingWords(
      {
        heard: 1,
        hidden: { quiet: 0, chat: 0 },
        silent: [],
        projects: [{ project: "kitchen", heard: 1, hidden: 0 }],
      },
      {},
      none,
    );
    expect(words.heard).toBe("In the last hour the office heard 1 cloud thread: kitchen 1.");
  });
});
