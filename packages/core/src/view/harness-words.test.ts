import { describe, expect, it } from "vitest";
import {
  COMMON_TOOLS,
  gateWords,
  toolActionWords,
  howItRuns,
  LIGHTS,
  lightFor,
  modeWords,
  permissionChips,
  runBadge,
  signOffWords,
  toolKind,
  towerRow,
  atGate,
  handOffs,
  outsideToolChip,
} from "./harness-words.ts";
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

describe("where it runs, across your computers (one-office)", () => {
  it("Runs on Laptop: names the computer on the badge, the card and the Control tower", () => {
    const leo = { device: "Laptop", member: { harness: builderHarness } };

    expect(runBadge(leo, titleOf)).toEqual({ kind: "computer", words: "Runs on Laptop" });
    expect(new Map(howItRuns(leo, titleOf, 0)).get("Runs on")).toBe("Laptop");
    expect(towerRow(leo, titleOf, 0).runsOn).toBe("Laptop");
  });

  it("cloud work stays cloud work, whatever computer it is named after", () => {
    expect(runBadge({ device: "Laptop", runsIn: "cloud", member: {} }, titleOf).words).toBe(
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

  it("A stop names the action as a short label, the way the drawing words it", () => {
    expect(toolActionWords("Bash")).toBe("Run a command");
    expect(toolActionWords("Edit")).toBe("Change files");
    expect(toolActionWords("Read")).toBe("Read files");
    expect(toolActionWords("WebFetch")).toBe("Look things up online");
    expect(toolActionWords("Mystery")).toBe("Use a tool");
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

  it("Nothing reported: a cloud session's card says Not reported, where it runs and what it starts with", () => {
    const facts = new Map(howItRuns({ runsIn: "cloud", member: {} }, titleOf, NOW));

    expect(facts.get("Runs on")).toBe("Claude's cloud");
    expect(facts.get("Model")).toBe("Not reported");
    expect(facts.get("Permission mode")).toBe("Not reported");
    expect(facts.get("Starts with")).toBe("The project's CLAUDE.md");
  });

  it("Two environments: names the cloud environment you set, after Claude's cloud", () => {
    const facts = new Map(howItRuns({ runsIn: "cloud", cloudEnv: "Default", member: {} }, titleOf, NOW));
    expect(facts.get("Runs on")).toBe("Claude's cloud · Default");
  });

  it.each([
    ["From a Claude project", "remote_projects", "A Claude project"],
    ["A start the office doesn't know yet", "remote_mobile", "remote_mobile"],
  ])("%s: says where the request came from", (_why, startedFrom, words) => {
    const facts = howItRuns({ runsIn: "cloud", startedFrom, member: {} }, titleOf, NOW);
    expect(facts.slice(0, 2)).toEqual([
      ["Runs on", "Claude's cloud"],
      ["Started from", words],
    ]);
  });

  it("No code: leaves Started from out, and never shows it for work on your computers", () => {
    expect(new Map(howItRuns({ runsIn: "cloud", member: {} }, titleOf, NOW)).has("Started from")).toBe(false);
    const local = new Map(
      howItRuns({ runsIn: "terminal", startedFrom: "cli", cloudEnv: "X", member: {} }, titleOf, NOW),
    );
    expect(local.has("Started from")).toBe(false);
    expect(local.get("Runs on")).toBe("Your computer");
  });

  it("shows the model and mode a cloud session reported", () => {
    const facts = new Map(
      howItRuns(
        { runsIn: "cloud", model: "claude-opus-5-5", permissionMode: "auto", member: {} },
        titleOf,
        NOW,
      ),
    );

    expect(facts.get("Model")).toBe("claude-opus-5-5");
    expect(facts.get("Permission mode")).toBe("Auto");
  });

  it("shows a reported model on a team member too, before the definition's", () => {
    const facts = new Map(
      howItRuns(
        { model: "claude-sonnet-5-5", member: { harness: { ...builderHarness, model: "opus" } } },
        titleOf,
        NOW,
      ),
    );

    expect(facts.get("Model")).toBe("claude-sonnet-5-5");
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

describe("Control tower", () => {
  it("Overview: one row of six facts per agent", () => {
    const row = towerRow(
      {
        lastHeardAt: NOW - 5 * MIN,
        permissionMode: "plan",
        member: { harness: { ...builderHarness, model: "sonnet" } },
      },
      titleOf,
      NOW,
    );

    expect(row).toEqual({
      runsOn: "Your computer",
      model: "sonnet",
      mode: "Plan only",
      canUse: "Read, Grep, Glob, Write, Edit, Bash",
      needsOk: "Merge to main, Add a dependency",
      asks: ["Merge to main", "Add a dependency"],
      tools: ["Read", "Grep", "Glob", "Write", "Edit", "Bash"],
      lastHeard: "5 min ago",
      quiet: false,
    });
  });

  it("Quiet agent: not heard from for over an hour says Quiet, with hours", () => {
    const row = towerRow({ lastHeardAt: NOW - 2 * 60 * MIN, member: {} }, titleOf, NOW);

    expect(row).toMatchObject({
      lastHeard: "Quiet, last heard 2 h ago",
      quiet: true,
      canUse: "Unknown",
      needsOk: "Unknown",
      asks: [],
      tools: [],
    });
    expect(towerRow({ lastHeardAt: NOW - 3 * 24 * 60 * MIN, member: {} }, titleOf, NOW).lastHeard).toBe(
      "Quiet, last heard 3 days ago",
    );
  });

  it("says Never, All tools and Nothing when that is what the office knows", () => {
    const row = towerRow(
      { member: { harness: { runsOn: "schedule", tools: "all", signOff: [] } } },
      titleOf,
      NOW,
    );

    expect(row).toMatchObject({
      runsOn: "A schedule",
      canUse: "All tools",
      needsOk: "Nothing",
      asks: [],
      tools: [],
      lastHeard: "Never",
      quiet: false,
    });
  });
});

describe("gates and hand-offs on the desks", () => {
  it("Stopped at a gate and Gate passed: the padlock shows only while the agent waits for your OK", () => {
    expect(atGate({ state: "blocked" })).toBe(true);
    expect(atGate({ state: "calling_tool" })).toBe(false);
  });

  it("Hand-off: pairs each helper with the agent that started it, while both are in the office", () => {
    const rows = [
      { agentId: "generalist" },
      { agentId: "reviewer", helperOf: "generalist" },
      { agentId: "qa", helperOf: "someone-gone" },
    ];

    expect(handOffs(rows)).toEqual([{ from: "generalist", to: "reviewer" }]);
  });
});

describe("Outside tools are marked (add-codex-agent)", () => {
  const codexHarness = {
    runsOn: "computer",
    outsideTool: "OpenAI Codex",
    tools: "all",
    signOff: [],
  } as const;
  const remy = { member: { harness: codexHarness } };

  it("Codex badge: a short chip on the name tag, read aloud as 'Runs in OpenAI Codex'", () => {
    expect(outsideToolChip(remy)).toEqual({ text: "Codex", words: "Runs in OpenAI Codex" });
  });

  it("has no chip for Claude Code agents, or when the office has no harness", () => {
    expect(outsideToolChip({ member: { harness: builderHarness } })).toBeUndefined();
    expect(outsideToolChip({ member: {} })).toBeUndefined();
  });

  it("Codex model on the card: Runs in, and the model Codex reported, with no Claude Code default", () => {
    const lines = new Map(
      howItRuns({ ...remy, model: "gpt-5.3-codex", lastHeardAt: NOW - MIN }, titleOf, NOW),
    );
    expect(lines.get("Runs in")).toBe("OpenAI Codex");
    expect(lines.get("Runs on")).toBe("Your computer");
    expect(lines.get("Model")).toBe("gpt-5.3-codex");
    expect(lines.get("Starts with")).toBe("Set in OpenAI Codex (not reported)");
    expect([...lines.keys()][0]).toBe("Runs in");
  });

  it("says Not reported, never Claude Code's default, before Codex has sent a model", () => {
    expect(new Map(howItRuns(remy, titleOf, NOW)).get("Model")).toBe("Not reported");
  });

  it("says its tools are set in Codex, never Claude Code's 'All tools', on the card and in the Control tower", () => {
    expect(permissionChips(codexHarness)).toEqual([
      { level: "can", words: "Set in OpenAI Codex (not reported)" },
    ]);
    expect(towerRow(remy, titleOf, NOW).canUse).toBe("Set in OpenAI Codex (not reported)");
  });

  it("leaves a Claude Code agent's card without a Runs in line", () => {
    expect(new Map(howItRuns({ member: { harness: builderHarness } }, titleOf, NOW)).has("Runs in")).toBe(
      false,
    );
  });
});

describe("Session-level outside tool and Antigravity tools (add-antigravity-agent)", () => {
  it("shows the Antigravity badge and Runs in line while a shared teammate runs an Antigravity session", () => {
    const leoInAntigravity = {
      outsideTool: "Antigravity",
      model: "gemini-pro",
      lastHeardAt: NOW - MIN,
      member: { harness: builderHarness },
    };
    expect(outsideToolChip(leoInAntigravity)).toEqual({
      text: "Antigravity",
      words: "Runs in Antigravity",
    });
    const lines = new Map(howItRuns(leoInAntigravity, titleOf, NOW));
    expect(lines.get("Runs in")).toBe("Antigravity");
    expect(lines.get("Model")).toBe("gemini-pro");
    expect(lines.get("Starts with")).toBe("Set in Antigravity (not reported)");
    expect(permissionChips(builderHarness, "Antigravity")).toEqual([
      { level: "can", words: "Set in Antigravity (not reported)" },
    ]);
    expect(towerRow(leoInAntigravity, titleOf, NOW).canUse).toBe("Set in Antigravity (not reported)");
  });

  it("says Not reported instead of Claude Code's default when an Antigravity session omits its model", () => {
    const leoInAntigravity = { outsideTool: "Antigravity", member: { harness: builderHarness } };
    expect(new Map(howItRuns(leoInAntigravity, titleOf, NOW)).get("Model")).toBe("Not reported");
  });

  it("clears the badge and restores Claude Code behavior when outsideTool is absent", () => {
    const leoInClaude = { member: { harness: builderHarness } };
    expect(outsideToolChip(leoInClaude)).toBeUndefined();
    expect(new Map(howItRuns(leoInClaude, titleOf, NOW)).has("Runs in")).toBe(false);
    expect(new Map(howItRuns(leoInClaude, titleOf, NOW)).get("Model")).toBe("Default (set in Claude Code)");
  });

  it("classifies Antigravity snake_case tool names into reading, editing, command, and web", () => {
    expect(["read_file", "edit_file", "write_file", "run_command", "search_web"].map(toolKind)).toEqual([
      "reading",
      "editing",
      "editing",
      "command",
      "web",
    ]);
  });
});
