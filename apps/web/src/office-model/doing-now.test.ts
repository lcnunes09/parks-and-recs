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

  it("says what a thinking agent is on: the topic you shared, else the session's name", () => {
    expect(doingNow({ agentId: "g", state: "thinking", topic: "Fix the sofa", sessionName: "Polish" })).toBe(
      "Fix the sofa",
    );
    expect(doingNow({ agentId: "g", state: "thinking", sessionName: "Polish" })).toBe("Thinking · Polish");
    expect(doingNow({ agentId: "g", state: "idle", sessionName: "Polish" })).toBe("Free");
  });

  it('says "Has an answer for you" for a reply', () => {
    expect(doingNow({ agentId: "g", state: "replied" })).toBe("Has an answer for you");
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
