import { describe, expect, it } from "vitest";
import type { AgentView } from "../view/status.ts";
import { ECHO_MS, echoes, isChatLine, workLine, type ChatLine } from "./work-line.ts";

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

  it("Starting in the cloud: says what the agent starts doing in status words, and marks cloud work", () => {
    const started = view("generalist", {
      state: "calling_tool",
      tool: "Read",
      project: "parks-and-recs",
      runsIn: "cloud",
    });
    expect(workLine(view("generalist"), started, names, at)).toEqual({
      at,
      from: "generalist",
      text: "Reading files",
      kind: "work",
      project: "parks-and-recs",
      cloud: true,
    });
  });

  it("says the status word when the agent starts thinking, and never the session's name or topic", () => {
    const started = view("builder", { state: "thinking", sessionName: "Fix login", topic: "the sofa" });
    const line = workLine(undefined, started, names, at);
    expect(line?.text).toBe("Thinking");
    expect(line?.cloud).toBeUndefined();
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

describe("echoes", () => {
  const line = (from: string, text: string, when: number): ChatLine => ({
    at: when,
    from,
    text,
    kind: "work",
  });
  const log = [line("generalist", "Reading files", 0)];

  it("No echo: the same agent saying the same work line within 10 minutes is an echo", () => {
    expect(ECHO_MS).toBe(10 * 60_000);
    expect(echoes(log, line("generalist", "Reading files", 5 * 60_000))).toBe(true);
  });

  it("is not an echo after 10 minutes, from someone else, or with other words", () => {
    expect(echoes(log, line("generalist", "Reading files", ECHO_MS))).toBe(false);
    expect(echoes(log, line("builder", "Reading files", 60_000))).toBe(false);
    expect(echoes(log, line("generalist", "Thinking", 60_000))).toBe(false);
  });

  it("A calm log: the same life line for the same agent within 10 minutes is an echo too", () => {
    const went: ChatLine = { at: 0, from: "spec-writer", text: "Iris went to the café", kind: "life" };
    expect(echoes([went], { ...went, at: 5 * 60_000 })).toBe(true);
    expect(echoes([went], { ...went, at: ECHO_MS })).toBe(false);
    // A work line with the same words is a different thing.
    expect(echoes([{ ...went, kind: "work" }], { ...went, at: 60_000 })).toBe(false);
  });

  it("never counts a social line as an echo", () => {
    const social: ChatLine = { ...line("generalist", "Reading files", 60_000), kind: "social" };
    expect(echoes(log, social)).toBe(false);
  });
});

describe("isChatLine", () => {
  const line: ChatLine = {
    at: 1_000,
    from: "builder",
    to: "qa",
    text: "Over to you, Priya",
    kind: "work",
    project: "parks",
  };

  it("accepts a line the office kept, with any of its small print", () => {
    expect(isChatLine(line)).toBe(true);
    expect(
      isChatLine({ ...line, kind: "social", fun: true, conversation: "cafe-1", place: "the café" }),
    ).toBe(true);
  });

  it.each([
    ["no time", { at: "now" }],
    ["no speaker", { from: 3 }],
    ["no words", { text: undefined }],
    ["a kind the chat does not show", { kind: "growth" }],
    ["small print that is not text", { place: 4 }],
  ])("refuses a line with %s", (_, broken) => {
    expect(isChatLine({ ...line, ...broken })).toBe(false);
  });

  it("refuses anything that is not a line", () => {
    expect(isChatLine(null)).toBe(false);
    expect(isChatLine("Hi")).toBe(false);
  });
});
