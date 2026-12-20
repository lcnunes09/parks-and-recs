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
  const thread = (extra: Partial<AgentView> = {}) => ({
    sessionName: "Reviewer: Role seating",
    project: "parks-and-recs",
    ...extra,
  });

  it("A step starts: a thread's first working state names the step and the thread", () => {
    const line = workLine(view("qa"), view("qa", thread({ state: "thinking" })), names, at);
    expect(line).toEqual({
      at,
      from: "qa",
      text: "Started Review in Role seating",
      kind: "work",
      project: "parks-and-recs",
      thread: { key: "qa:Reviewer: Role seating", title: "Role seating" },
    });
  });

  it("A thread of a feature is named as the Threads panel's row names it, so the two read alike", () => {
    const line = workLine(
      view("builder"),
      view(
        "builder",
        thread({ sessionName: "Builder: Check lantern", feature: "lantern", state: "thinking" }),
      ),
      names,
      at,
    );
    expect(line?.text).toBe("Started Build in Lantern");
    expect(line?.thread?.title).toBe("Lantern");
    // Its key still tells two threads of one feature apart.
    expect(line?.thread?.key).toBe("builder:Builder: Check lantern");
  });

  it("A step wraps up: an ended thread says so, with the same step word", () => {
    const line = workLine(
      view("builder", thread({ sessionName: "Builder: Role seating", state: "calling_tool" })),
      view("builder", thread({ sessionName: "Builder: Role seating", state: "done" })),
      names,
      at,
    );
    expect(line?.text).toBe("Wrapped up Build in Role seating");
  });

  it("A thread with no step name: a Generalist or a thread with no role says only Started / Wrapped up", () => {
    const generalist = thread({ sessionName: "Generalist: Odd job", state: "thinking" });
    expect(workLine(view("generalist"), view("generalist", generalist), names, at)?.text).toBe(
      "Started in Odd job",
    );
    const bare = thread({ sessionName: "Fix login", state: "done" });
    expect(
      workLine(view("generalist", { state: "thinking" }), view("generalist", bare), names, at)?.text,
    ).toBe("Wrapped up in Fix login");
  });

  it("A thread with no title still starts, with no thread attached", () => {
    const line = workLine(view("qa"), view("qa", { state: "thinking" }), names, at);
    expect(line?.text).toBe("Started");
    expect(line?.thread).toBeUndefined();
  });

  it("A reply and a helper say nothing", () => {
    expect(
      workLine(
        view("qa", thread({ state: "thinking" })),
        view("qa", thread({ state: "replied" })),
        names,
        at,
      ),
    ).toBeUndefined();
    expect(
      workLine(view("qa"), view("qa", thread({ state: "thinking", helperOf: "builder" })), names, at),
    ).toBeUndefined();
    expect(
      workLine(
        view("qa", thread({ state: "calling_tool", helperOf: "builder" })),
        view("qa", thread({ state: "done" })),
        names,
        at,
      ),
    ).toBeUndefined();
  });

  it("A stop for you uses the panel's own words, marked as a stop, and never the command", () => {
    const before = view("generalist", thread({ state: "calling_tool", tool: "Bash" }));
    const after = view(
      "generalist",
      thread({ state: "blocked", tool: "Bash", statusLine: "rm -rf build", topic: "secret plan" }),
    );
    const line = workLine(before, after, names, at);
    expect(line).toMatchObject({ text: "Allow this action · Run a command", stop: true });
    expect(JSON.stringify(line)).not.toMatch(/rm -rf|secret plan|Bash/);
    expect(workLine(before, view("generalist", thread({ state: "blocked" })), names, at)?.text).toBe(
      "Needs you",
    );
  });

  it("Starting in the cloud marks cloud work and carries the thread's address", () => {
    const line = workLine(
      view("qa"),
      view("qa", thread({ state: "thinking", runsIn: "cloud", threadId: "cse_ABC" })),
      names,
      at,
    );
    expect(line).toMatchObject({ cloud: true, thread: { address: "cse_ABC" } });
  });

  it("limits a long title and keeps nothing else of the session", () => {
    const long = "x".repeat(300);
    const line = workLine(
      view("qa"),
      view("qa", thread({ sessionName: `Builder: ${long}`, state: "thinking" })),
      names,
      at,
    );
    expect(line?.thread?.title.length).toBeLessThanOrEqual(120);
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
    text: "Started Review in Role seating",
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
    ["a role that is not text", { skill: 7 }],
  ])("refuses a line with %s", (_, broken) => {
    expect(isChatLine({ ...line, ...broken })).toBe(false);
  });

  it("accepts the role an extra teammate was hired for", () => {
    expect(isChatLine({ ...line, from: "extra:ada", skill: "builder" })).toBe(true);
  });

  it("refuses anything that is not a line", () => {
    expect(isChatLine(null)).toBe(false);
    expect(isChatLine("Hi")).toBe(false);
  });
});

describe("isChatLine with a thread", () => {
  const base: ChatLine = { at: 1, from: "qa", text: "Started", kind: "work" };
  it("accepts a thread with a title and optional address, and a stop mark", () => {
    expect(isChatLine({ ...base, thread: { key: "k", title: "T" }, stop: true })).toBe(true);
    expect(isChatLine({ ...base, thread: { key: "k", title: "T", address: "cse_1" } })).toBe(true);
  });
  it("rejects a thread without a title, or a title that is too long", () => {
    expect(isChatLine({ ...base, thread: { key: "k" } })).toBe(false);
    expect(isChatLine({ ...base, thread: { key: "k", title: "x".repeat(500) } })).toBe(false);
    expect(isChatLine({ ...base, stop: false })).toBe(false);
  });
});
