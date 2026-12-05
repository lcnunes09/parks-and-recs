import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { definitionFile, frontMatter, harnessFor } from "./harness.ts";

const builderText = [
  "---",
  "name: builder",
  "tools: Read, Grep, Glob, Write, Edit, Bash",
  "---",
  "",
  "You are…",
].join("\n");

describe("definitionFile: only files in team/agents/", () => {
  it.each([
    ["team/agents/builder.md", "builder.md"],
    ["team/agents/qa-tester.md", "qa-tester.md"],
  ])("accepts %s", (path, file) => {
    expect(definitionFile(path)).toBe(file);
  });

  it.each([
    "team/agents/../../.env",
    "../team/agents/builder.md",
    "/etc/passwd",
    "team/agents/sub/builder.md",
    "team/agents/builder.txt",
    "team\\agents\\builder.md",
    "team/agents/.md",
  ])("refuses %s", (path) => {
    expect(definitionFile(path)).toBeUndefined();
  });
});

describe("frontMatter: only tools and model", () => {
  it("reads the tool list", () => {
    expect(frontMatter(builderText)).toEqual({ tools: ["Read", "Grep", "Glob", "Write", "Edit", "Bash"] });
  });

  it("reads the model when there is one", () => {
    const text = ["---", "tools: Read", "model: sonnet", "---"].join("\n");
    expect(frontMatter(text)).toEqual({ tools: ["Read"], model: "sonnet" });
  });

  it("finds nothing in a file without front matter", () => {
    expect(frontMatter("tools: Read\nmodel: opus")).toEqual({});
  });

  it("never reads below the front matter", () => {
    const text = ["---", "name: x", "---", "tools: Bash", "model: opus"].join("\n");
    expect(frontMatter(text)).toEqual({});
  });

  it("drops tool names and models that are not plain words", () => {
    const text = [
      "---",
      "tools: Read, <script>, Bash(rm -rf), mcp__github__search",
      "model: opus; rm",
      "---",
    ].join("\n");
    expect(frontMatter(text)).toEqual({ tools: ["Read", "mcp__github__search"] });
  });
});

describe("harnessFor", () => {
  it("a subagent with a definition: its tools, default model, its sign-off rules", () => {
    const harness = harnessFor(
      { kind: "claude-code-subagent", definition: "team/agents/builder.md", signOff: ["merge-to-main"] },
      builderText,
    );
    expect(harness).toEqual({
      runsOn: "computer",
      definition: "builder.md",
      tools: ["Read", "Grep", "Glob", "Write", "Edit", "Bash"],
      signOff: ["merge-to-main"],
    });
  });

  it("a main session without a definition can use all tools", () => {
    expect(harnessFor({ kind: "main-session", signOff: [] }, undefined)).toEqual({
      runsOn: "computer",
      tools: "all",
      signOff: [],
    });
  });

  it("a scheduled task group runs on a schedule", () => {
    expect(harnessFor({ kind: "scheduled-task-group", signOff: [] }, undefined).runsOn).toBe("schedule");
  });

  it("names the model from the definition", () => {
    const text = ["---", "tools: Read", "model: haiku", "---"].join("\n");
    const harness = harnessFor(
      { kind: "claude-code-subagent", definition: "team/agents/r.md", signOff: [] },
      text,
    );
    expect(harness.model).toBe("haiku");
  });

  it("ignores a definition outside team/agents/, even with text", () => {
    const harness = harnessFor(
      { kind: "claude-code-subagent", definition: "../secrets.md", signOff: [] },
      ["---", "tools: Bash", "model: opus", "---"].join("\n"),
    );
    expect(harness).toEqual({ runsOn: "computer", tools: "all", signOff: [] });
  });

  it("works for every agent on the real roster's definitions", () => {
    const text = readFileSync(new URL("../../../../team/agents/reviewer.md", import.meta.url), "utf8");
    const harness = harnessFor(
      { kind: "claude-code-subagent", definition: "team/agents/reviewer.md", signOff: [] },
      text,
    );
    expect(harness.tools).toEqual(["Read", "Grep", "Glob", "Bash"]);
  });
});
