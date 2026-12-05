import { describe, expect, it } from "vitest";
import {
  COMMON_TOOLS,
  gateWords,
  howItRuns,
  LIGHTS,
  lightFor,
  modeWords,
  permissionChips,
  runBadge,
  signOffWords,
  toolKind,
} from "./harness.ts";
import { STATUS } from "./status.ts";

const NOW = Date.UTC(2026, 11, 5, 17, 0);
const MIN = 60_000;
const titles = new Map([["generalist", "Generalist"]]);
const titleOf = (id: string) => titles.get(id) ?? id;

const builderHarness = {
  runsOn: "computer",
  definition: "builder.md",
  tools: ["Read", "Grep", "Glob", "Write", "Edit", "Bash"],
  signOff: ["merge-to-main", "add-dependency"],
} as const;

describe("run badges", () => {
  it("Scheduled agent: a scheduled agent's badge says it runs on a schedule", () => {
    expect(
      runBadge({ member: { harness: { runsOn: "schedule", tools: "all", signOff: [] } } }, titleOf),
    ).toEqual({
      kind: "schedule",
      words: "Runs on a schedule",
    });
  });

  it("Helper badge: a helper's badge names who started it, which wins over where it runs", () => {
    expect(runBadge({ helperOf: "generalist", member: { harness: builderHarness } }, titleOf)).toEqual({
      kind: "helper",
      words: "Helper of Generalist",
    });
  });

  it("says your computer for Claude Code sessions, and the cloud for cloud work", () => {
    expect(runBadge({ member: { harness: builderHarness } }, titleOf).words).toBe("Runs on your computer");
    expect(runBadge({ member: {} }, titleOf).words).toBe("Runs on your computer");
    expect(runBadge({ runsIn: "cloud", member: { harness: builderHarness } }, titleOf).words).toBe(
      "Runs in the cloud",
    );
  });
});

describe("tool kinds", () => {
  it("sorts tools into reading, editing, command, web and other", () => {
    expect(
      ["Read", "Grep", "Glob", "Edit", "Write", "Bash", "WebFetch", "WebSearch", "mcp__github__x"].map(
        toolKind,
      ),
    ).toEqual(["reading", "reading", "reading", "editing", "editing", "command", "web", "web", "other"]);
  });

  it("Stopped at a gate: names what the agent wants to do in plain words, never the command", () => {
    expect(gateWords("Bash")).toBe("wants to run a command");
    expect(gateWords("Edit")).toBe("wants to change files");
    expect(gateWords(undefined)).toBe("needs your OK");
  });
});

describe("sign-off words and permission modes", () => {
  it("says sign-off steps in words, and makes a readable phrase from one it does not know", () => {
    expect(signOffWords("merge-to-main")).toBe("Merge to main");
    expect(signOffWords("add-dependency")).toBe("Add a dependency");
    expect(signOffWords("rotate-keys")).toBe("Rotate keys");
  });

  it("names each permission mode, and Unknown when none was reported", () => {
    expect(modeWords("default")).toBe("Ask first (default)");
    expect(modeWords("plan")).toBe("Plan only");
    expect(modeWords("acceptEdits")).toBe("Accept edits");
    expect(modeWords(undefined)).toBe("Unknown");
  });
});

describe("permission chips", () => {
  it("Builder's permissions: its tools can be used, sign-off steps need your OK, other common tools can't", () => {
    const chips = permissionChips(builderHarness);

    expect(chips.filter((c) => c.level === "can").map((c) => c.words)).toEqual(
      expect.arrayContaining(["Read", "Edit", "Bash"]),
    );
    expect(chips.filter((c) => c.level === "ask").map((c) => c.words)).toEqual([
      "Merge to main",
      "Add a dependency",
    ]);
    expect(chips.filter((c) => c.level === "cannot").map((c) => c.words)).toEqual([
      "Web search",
      "Web pages",
    ]);
  });

  it("says All tools when the definition sets no list, and leaves out Can't use", () => {
    const chips = permissionChips({ runsOn: "computer", tools: "all", signOff: [] });

    expect(chips).toEqual([{ level: "can", words: "All tools (no list set)" }]);
  });

  it("has no chips when the office has no harness for the agent", () => {
    expect(permissionChips(undefined)).toEqual([]);
    expect(COMMON_TOOLS).toContain("WebSearch");
  });
});

describe("How it runs", () => {
  it("Card for a helper: runs on, started by, definition and last heard", () => {
    const facts = howItRuns(
      {
        helperOf: "generalist",
        lastHeardAt: NOW - 3 * MIN,
        permissionMode: "acceptEdits",
        member: { harness: builderHarness },
      },
      titleOf,
      NOW,
    );

    expect(facts).toEqual([
      ["Runs on", "Your computer"],
      ["Started by", "Generalist"],
      ["Model", "Default (set in Claude Code)"],
      ["Permission mode", "Accept edits"],
      ["Starts with", "builder.md and the project's CLAUDE.md"],
      ["Last heard", "3 min ago"],
    ]);
  });

  it("Missing model and Nothing heard yet: says Default, Never and Unknown instead of guessing", () => {
    const facts = new Map(
      howItRuns({ member: { harness: { runsOn: "schedule", tools: "all", signOff: [] } } }, titleOf, NOW),
    );

    expect(facts.get("Runs on")).toBe("A schedule");
    expect(facts.get("Model")).toBe("Default (set in Claude Code)");
    expect(facts.get("Last heard")).toBe("Never");
    expect(facts.get("Permission mode")).toBe("Unknown");
    expect(facts.get("Starts with")).toBe("The project's CLAUDE.md");
    expect(facts.has("Started by")).toBe(false);
  });

  it("names the model from the definition, and says Unknown when the office has no harness at all", () => {
    const named = new Map(
      howItRuns({ member: { harness: { ...builderHarness, model: "sonnet" } } }, titleOf, NOW),
    );
    expect(named.get("Model")).toBe("sonnet");

    const unknown = new Map(howItRuns({ member: {} }, titleOf, NOW));
    expect(unknown.get("Model")).toBe("Unknown");
    expect(unknown.get("Starts with")).toBe("Unknown");
  });
});

describe("desk lights", () => {
  it("Waiting turns amber: green while working, amber while waiting, dark otherwise, from the status table", () => {
    expect(lightFor("thinking")).toBe("green");
    expect(lightFor("calling_tool")).toBe("green");
    expect(lightFor("blocked")).toBe("amber");
    expect(lightFor("idle")).toBe("dark");
    expect(lightFor("clocked_out")).toBe("dark");
    for (const { group } of Object.values(STATUS)) expect(LIGHTS.has(group)).toBe(true);
  });
});
