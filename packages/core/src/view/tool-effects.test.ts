import { describe, expect, it } from "vitest";
import { toolEffect } from "./tool-effects.ts";

describe("toolEffect: which desk effect a tool shows, from its name only (show-tool-effects)", () => {
  it.each([
    ["Grep", "search"],
    ["Glob", "search"],
    ["ToolSearch", "search"],
    ["WebSearch", "search"],
    ["WebFetch", "search"],
    ["Edit", "edit"],
    ["Write", "edit"],
    ["NotebookEdit", "edit"],
    ["Bash", "run"],
  ])("Claude Code's %s → %s", (tool, effect) => {
    expect(toolEffect(tool)).toBe(effect);
  });

  it("Codex: a patch is an edit and a shell command runs, so Remy gets sparks and the terminal", () => {
    expect(toolEffect("apply_patch")).toBe("edit");
    expect(toolEffect("Bash")).toBe("run");
  });

  it.each([
    ["edit_file", "edit"],
    ["write_file", "edit"],
    ["run_command", "run"],
    ["search_web", "search"],
    ["read_file", "none"],
  ])("Antigravity's %s → %s", (tool, effect) => {
    expect(toolEffect(tool)).toBe(effect);
  });

  it.each([
    ["Read"],
    ["Agent"],
    ["TodoWrite"],
    ["mcp__github__search_code"],
    ["SuperSearch"],
    ["bash"],
    ["update_plan"],
  ])("anything else (%s) just types", (tool) => {
    expect(toolEffect(tool)).toBe("none");
  });

  it("no tool named, no effect", () => {
    expect(toolEffect(undefined)).toBe("none");
  });
});
