import { describe, expect, it } from "vitest";
import { ASKING_TOOLS, isAskingTool } from "./asking-tools.ts";

describe("asking tools", () => {
  it("names exactly the decision card, Claude's question tool, and Antigravity's question tool", () => {
    expect([...ASKING_TOOLS].sort()).toEqual([
      "AskUserQuestion",
      "ask_question",
      "mcp__hearthbot__request_decision",
    ]);
  });

  it("matches exact names only", () => {
    expect(isAskingTool("AskUserQuestion")).toBe(true);
    expect(isAskingTool("ask_question")).toBe(true);
    expect(isAskingTool("mcp__hearthbot__request_decision")).toBe(true);
    expect(isAskingTool("askuserquestion")).toBe(false);
    expect(isAskingTool("AskUserQuestionX")).toBe(false);
    expect(isAskingTool("mcp__other__request_decision")).toBe(false);
    expect(isAskingTool(undefined)).toBe(false);
  });
});
