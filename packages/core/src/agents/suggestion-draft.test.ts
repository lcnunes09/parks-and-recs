import { describe, expect, it } from "vitest";
import type { AgentDefinition } from "./definition.ts";
import { suggestionDraft } from "./suggestion-draft.ts";

const current: AgentDefinition = {
  slug: "builder",
  name: "Builder",
  short: "Builds.",
  description: "Builds things test first.",
  rules: "## Role\nYou build.",
  parts: {},
  model: "claude-sonnet-5-5",
  tools: ["Read", "Edit"],
  version: 4,
};
const library = { definition: current, shared: true, projects: ["next-game"] };

describe("suggestionDraft (weekly-retrospective: a suggestion is a proposed version)", () => {
  it("keeps the model, tools, sharing and projects of the current version and takes only the new words", () => {
    const result = suggestionDraft(library, { rules: "## Role\nYou build, then re-read." });
    expect(result).toEqual({
      ok: true,
      draft: {
        short: "Builds.",
        description: "Builds things test first.",
        rules: "## Role\nYou build, then re-read.",
        model: "claude-sonnet-5-5",
        tools: ["Read", "Edit"],
        shared: true,
        projects: ["next-game"],
      },
    });
  });

  it("refuses a suggestion that names a different model, even a cheaper one", () => {
    expect(suggestionDraft(library, { rules: "## Role\nNew", model: "claude-haiku-5-5" })).toEqual({
      ok: false,
      reason: "widens",
    });
  });

  it("refuses a suggestion that adds or removes a tool", () => {
    expect(
      suggestionDraft(library, { rules: "## Role\nNew", tools: ["Read", "Edit", "Bash"] }),
    ).toMatchObject({
      reason: "widens",
    });
    expect(suggestionDraft(library, { rules: "## Role\nNew", tools: ["Read"] })).toMatchObject({
      reason: "widens",
    });
  });

  it("accepts the same model and the same tools in any order", () => {
    const result = suggestionDraft(library, {
      rules: "## Role\nNew",
      model: "claude-sonnet-5-5",
      tools: ["Edit", "Read"],
    });
    expect(result.ok).toBe(true);
  });

  it("offers nothing when the words are the same as today", () => {
    expect(suggestionDraft(library, { rules: current.rules })).toEqual({ ok: false, reason: "same" });
  });
});
