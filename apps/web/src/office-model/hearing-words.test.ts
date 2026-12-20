import { describe, expect, it } from "vitest";
import { hearingWords } from "./hearing-words.ts";

const none = { projects: [], threads: 0 };

describe("hearingWords: the quiet line about cloud threads heard in the last hour", () => {
  it("says so plainly when nothing was heard", () => {
    expect(hearingWords({ heard: 0, hidden: { quiet: 0, chat: 0 }, projects: [] }, {}, none)).toEqual({
      heard: "In the last hour the office heard no cloud threads.",
    });
  });

  it("names each project with its count, using the name you gave it", () => {
    const words = hearingWords(
      {
        heard: 3,
        hidden: { quiet: 0, chat: 0 },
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
    });
  });

  it("says why heard threads are not drawn, one reason after another", () => {
    const words = hearingWords(
      {
        heard: 1,
        hidden: { quiet: 2, chat: 1 },
        projects: [{ project: "kitchen", heard: 1, hidden: 0 }],
      },
      {},
      { projects: ["Garden"], threads: 3 },
    );
    expect(words.hidden).toBe(
      "Not drawn: 2 quiet for 30 minutes or more, 1 project chat, 3 hidden by your project choice (Garden).",
    );
  });

  it("uses the singular for one thread", () => {
    const words = hearingWords(
      { heard: 1, hidden: { quiet: 0, chat: 0 }, projects: [{ project: "kitchen", heard: 1, hidden: 0 }] },
      {},
      none,
    );
    expect(words.heard).toBe("In the last hour the office heard 1 cloud thread: kitchen 1.");
  });
});
