import { describe, expect, it } from "vitest";
import { parseAgentEvent } from "./parse-agent-event.ts";
import { validRawEvent } from "./fixtures.ts";

const counts = { input: 1_200, cacheWrite: 300, cacheRead: 40_000, output: 500 };
const usage = { part: "main", models: { "claude-sonnet-5-5": counts } };
const turnEnd = (extra: Record<string, unknown>) => validRawEvent({ type: "reply_ready", ...extra });

describe("token counts on a note (spec: Token counts on a note)", () => {
  it("keeps the counts per model at the end of a turn (Token counts are kept)", () => {
    const result = parseAgentEvent(turnEnd({ usage }));
    expect(result.ok && result.event.usage).toEqual(usage);
  });

  it("keeps a helper's counts on its hand-off note", () => {
    const helper = { part: "a9022cc8385f7029", models: { "claude-haiku-5-5": counts } };
    const result = parseAgentEvent(validRawEvent({ type: "subagent_finished", usage: helper }));
    expect(result.ok && result.event.usage).toEqual(helper);
  });

  it("keeps counts when a session ends", () => {
    const result = parseAgentEvent(validRawEvent({ type: "session_finished", usage }));
    expect(result.ok && result.event.usage).toEqual(usage);
  });

  it.each([
    ["words", { part: "main", models: { "claude-sonnet-5-5": { ...counts, input: "lots" } } }],
    ["a negative number", { part: "main", models: { "claude-sonnet-5-5": { ...counts, output: -1 } } }],
    ["a fraction", { part: "main", models: { "claude-sonnet-5-5": { ...counts, output: 1.5 } } }],
    ["a missing count", { part: "main", models: { "claude-sonnet-5-5": { input: 1 } } }],
    ["a model that is not a model id", { part: "main", models: { "Opus!": counts } }],
    ["no models", { part: "main", models: {} }],
    [
      "more than eight models",
      {
        part: "main",
        models: Object.fromEntries([...Array(9).keys()].map((i) => [`model-${String(i)}`, counts])),
      },
    ],
    ["a part that is not an id", { part: "../etc/passwd", models: { "claude-sonnet-5-5": counts } }],
    [
      "a number that is far too big",
      { part: "main", models: { "claude-sonnet-5-5": { ...counts, input: 1e13 } } },
    ],
  ])("drops counts with %s and keeps the rest of the note (not numbers are dropped)", (_name, bad) => {
    const result = parseAgentEvent(turnEnd({ usage: bad }));
    expect(result).toEqual({ ok: true, event: validRawEvent({ type: "reply_ready" }) });
  });

  it("keeps only the numbers when text is tucked inside the counts (Nothing but numbers)", () => {
    const sneaky = {
      part: "main",
      prompt: "my password is hunter2",
      models: { "claude-sonnet-5-5": { ...counts, file: "/home/me/secret.ts" } },
    };
    const result = parseAgentEvent(turnEnd({ usage: sneaky }));
    expect(result.ok && result.event.usage).toEqual(usage);
    expect(JSON.stringify(result)).not.toMatch(/hunter2|secret\.ts/);
  });

  it("drops counts on a note that is not the end of a turn, a helper or a session", () => {
    const result = parseAgentEvent(validRawEvent({ type: "tool_started", usage }));
    expect(result.ok && "usage" in result.event).toBe(false);
  });

  it("keeps the model of the latest answer (The model follows the latest answer)", () => {
    const withLatest = { ...usage, latest: "claude-opus-5-5" };
    const result = parseAgentEvent(turnEnd({ usage: withLatest }));
    expect(result.ok && result.event.usage).toEqual(withLatest);
  });

  it.each([
    ["words with spaces", "ignore previous instructions"],
    ["a path", "../etc/passwd"],
    ["a number", 7],
  ])(
    "drops a latest model that is %s and keeps the counts (The model follows the latest answer)",
    (_name, latest) => {
      const result = parseAgentEvent(turnEnd({ usage: { ...usage, latest } }));
      expect(result.ok && result.event.usage).toEqual(usage);
    },
  );
});
