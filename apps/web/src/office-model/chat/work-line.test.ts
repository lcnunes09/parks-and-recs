import { describe, expect, it } from "vitest";
import type { AgentView } from "../status.ts";
import { workLine } from "./work-line.ts";

const NAMES = new Map([
  ["builder", "Leo"],
  ["qa", "Priya"],
  ["generalist", "Sam"],
]);
const names = (id: string) => NAMES.get(id) ?? id;
const at = 1_000;
const view = (agentId: string, rest: Partial<AgentView> = {}): AgentView => ({
  agentId,
  state: "idle",
  ...rest,
});

describe("workLine", () => {
  it("says a hand-off from the agent that started the helper (A hand-off)", () => {
    const before = view("qa", { state: "idle" });
    const after = view("qa", { state: "thinking", helperOf: "builder", project: "parks" });
    expect(workLine(before, after, names, at)).toEqual({
      at,
      from: "builder",
      to: "qa",
      text: "Over to you, Priya",
      kind: "work",
      project: "parks",
    });
  });

  it("says when a helper hands back", () => {
    const before = view("qa", { state: "calling_tool", helperOf: "builder" });
    const after = view("qa", { state: "done" });
    expect(workLine(before, after, names, at)).toMatchObject({
      from: "qa",
      to: "builder",
      text: "Done, back to you, Leo",
    });
  });

  it("asks for your OK in gate words (Waiting for you)", () => {
    const before = view("generalist", { state: "calling_tool", tool: "Bash" });
    const after = view("generalist", { state: "blocked", tool: "Bash" });
    expect(workLine(before, after, names, at)?.text).toBe("I need your OK to run a command");
    expect(workLine(before, view("generalist", { state: "blocked" }), names, at)?.text).toBe(
      "I need your OK",
    );
  });

  it("never repeats the command or any label (Nothing private)", () => {
    const after = view("generalist", {
      state: "blocked",
      tool: "Bash",
      statusLine: "rm -rf build",
      topic: "secret plan",
    });
    const line = workLine(view("generalist", { state: "calling_tool" }), after, names, at);
    expect(JSON.stringify(line)).not.toMatch(/rm -rf|secret plan|Bash/);
  });

  it("says when it has a reply for you", () => {
    const line = workLine(
      view("builder", { state: "thinking" }),
      view("builder", { state: "replied" }),
      names,
      at,
    );
    expect(line?.text).toBe("I have a reply for you");
  });

  it("says when a free agent starts, with or without a project", () => {
    const started = view("builder", { state: "thinking", project: "parks" });
    expect(workLine(view("builder"), started, names, at)).toMatchObject({
      text: "Starting on parks",
      project: "parks",
    });
    expect(workLine(undefined, view("builder", { state: "thinking" }), names, at)?.text).toBe(
      "Starting work",
    );
  });

  it("stays quiet when nothing worth saying changed", () => {
    const working = view("builder", { state: "thinking" });
    expect(
      workLine(working, view("builder", { state: "calling_tool", tool: "Edit" }), names, at),
    ).toBeUndefined();
    expect(
      workLine(view("builder", { state: "blocked" }), view("builder", { state: "blocked" }), names, at),
    ).toBeUndefined();
    expect(workLine(view("builder", { state: "replied" }), view("builder"), names, at)).toBeUndefined();
  });
});
