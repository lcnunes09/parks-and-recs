import { describe, expect, it } from "vitest";
import { toolWords } from "./tool-words.ts";

describe("toolWords: what a tool step means, in plain words", () => {
  it.each([
    ["Bash", "Running a command"],
    ["Edit", "Editing a file"],
    ["Read", "Reading files"],
    ["Grep", "Searching the code"],
    ["Glob", "Searching the code"],
    ["WebSearch", "Looking things up"],
    ["WebFetch", "Looking things up"],
    ["Write", "Writing a new file"],
    ["NotebookEdit", "Editing a notebook"],
    ["Agent", "Handing work to a helper"],
    ["Task", "Handing work to a helper"],
    ["TodoWrite", "Updating its to-do list"],
    ["Skill", "Using a skill"],
    ["AskUserQuestion", "Asking you a question"],
  ])("%s → %s", (tool, words) => {
    expect(toolWords(tool)).toBe(words);
  });

  it.each([
    ["read_file", "Reading files"],
    ["edit_file", "Editing a file"],
    ["write_file", "Writing a new file"],
    ["run_command", "Running a command"],
    ["search_web", "Looking things up"],
    ["ask_question", "Asking you a question"],
    ["invoke_subagent", "Handing work to a helper"],
    ["send_message", "Sending a message"],
    ["exit_plan_mode", "Finishing a plan"],
    ["update_steps", "Updating its to-do list"],
    ["update_focus", "Updating its status"],
    ["generate_image", "Generating an image"],
  ])("Antigravity %s → %s", (tool, words) => {
    expect(toolWords(tool)).toBe(words);
  });

  it.each([
    ["mcp__github__search_code", "Using GitHub"],
    ["mcp__Gmail__search_threads", "Using Gmail"],
    ["mcp__Google_Calendar__list_events", "Using Google Calendar"],
    ["mcp__claude-in-chrome__navigate", "Using Chrome"],
    ["mcp__Claude_Docs__read", "Using Claude Docs"],
    ["mcp__plugin_design_figma__get_file", "Using Figma"],
  ])("names the connector behind %s", (tool, words) => {
    expect(toolWords(tool)).toBe(words);
  });

  it.each([
    "mcp__7dbb0078-c8f8-407a-a526-5b55cc51161f__list_charges",
    "mcp__c3a91f2e__fetch",
    "mcp-sjdh33-fetch",
  ])("never shows a code-like connector name (%s)", (tool) => {
    expect(toolWords(tool)).toBe("Using a connector");
  });

  it("turns any other tool name into words", () => {
    expect(toolWords("ListMcpResources")).toBe("Using list mcp resources");
  });

  it("does not treat a built-in object key as a known tool", () => {
    expect(toolWords("constructor")).toBe("Using constructor");
  });
});
