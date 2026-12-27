import { describe, expect, it } from "vitest";
import { parseDefinition, type AgentDefinition } from "./definition.ts";
import { helperFileName, renderHelperFile } from "./helper-file.ts";

const agent: AgentDefinition = {
  slug: "reviewer",
  name: "reviewer",
  short: "Reviews: spec, security.",
  description: 'Reviews a change "against" its spec: first, security.',
  rules: "## Role\nYou review.\n\n## Workflow\n1. Read the spec.",
  parts: {},
  model: "claude-sonnet-5-5",
  tools: ["Read", "Grep"],
  version: 3,
};

describe("renderHelperFile (local helpers from the library)", () => {
  it("is named after the agent's slug", () => {
    expect(helperFileName("reviewer")).toBe("reviewer.md");
  });

  it("carries the version in the front matter and reads back as the same agent", () => {
    const text = renderHelperFile(agent);
    expect(text.startsWith("---\n")).toBe(true);
    expect(text).toContain("version: 3");
    const back = parseDefinition(text, "reviewer");
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.definition).toMatchObject({
        name: "reviewer",
        short: agent.short,
        description: agent.description,
        model: agent.model,
        tools: agent.tools,
        version: 3,
      });
      expect(back.definition.rules.trim()).toBe(agent.rules);
    }
  });

  it("leaves out model and tools when the agent has none", () => {
    const text = renderHelperFile({ ...agent, model: undefined, tools: [] });
    expect(text).not.toContain("model:");
    expect(text).not.toContain("tools:");
  });

  it("a line break in a name or description cannot add front matter keys", () => {
    const text = renderHelperFile({ ...agent, description: "Reviews.\nmodel: claude-opus-5-6" });
    const front = text.split("\n---\n")[0] ?? "";
    expect(front.match(/^model:/gm)?.length).toBe(1);
  });
});
