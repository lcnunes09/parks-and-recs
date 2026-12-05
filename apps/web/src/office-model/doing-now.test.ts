import { describe, expect, it } from "vitest";
import { doingNow } from "./doing-now.ts";

describe("doingNow", () => {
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
    ["mcp__github__search_code", "Using GitHub"],
  ])("says what the %s tool means in plain words", (tool, words) => {
    expect(doingNow({ agentId: "builder", state: "calling_tool", tool })).toBe(words);
  });

  it("prefers the agent's own status line", () => {
    expect(
      doingNow({
        agentId: "reviewer",
        state: "calling_tool",
        tool: "Read",
        statusLine: "Reviewing the server change",
      }),
    ).toBe("Reviewing the server change");
  });

  it('says "Needs your OK" when waiting for you without a status line', () => {
    expect(doingNow({ agentId: "reviewer", state: "blocked" })).toBe("Needs your OK");
  });

  it("falls back to the status word", () => {
    expect(doingNow({ agentId: "builder", state: "thinking" })).toBe("Thinking");
    expect(doingNow({ agentId: "builder", state: "idle" })).toBe("Free");
  });

  it("does not treat a tool name that matches a built-in object key as a known tool", () => {
    expect(doingNow({ agentId: "builder", state: "calling_tool", tool: "constructor" })).toBe(
      "Using constructor",
    );
  });
});
