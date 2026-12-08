import { describe, expect, it } from "vitest";
import { EMPTY_TALLY, tallyLines } from "./tally-log.ts";

const SESSION = "6b1f0c2e-1111-2222-3333-444455556666";

/** One log line shaped like Claude Code's (checked on a real log, 2026-12-07). */
function answer(
  id: string,
  usage: {
    input_tokens: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
    output_tokens: number;
  },
  extra: Record<string, unknown> = {},
): string {
  return JSON.stringify({
    type: "assistant",
    sessionId: SESSION,
    isSidechain: false,
    message: {
      id,
      model: "claude-sonnet-5-5",
      role: "assistant",
      content: [{ type: "text", text: "secret code" }],
      usage,
    },
    ...extra,
  });
}
const prompt = JSON.stringify({
  type: "user",
  sessionId: SESSION,
  message: { role: "user", content: "my password is hunter2" },
});
const U = {
  input_tokens: 10,
  cache_creation_input_tokens: 200,
  cache_read_input_tokens: 3_000,
  output_tokens: 40,
};
const lines = (...parts: string[]) => parts.join("\n") + "\n";

describe("tallyLines (spec: Token counts come from the session's own log)", () => {
  it("adds up each answer's counts per model", () => {
    const tally = tallyLines(lines(prompt, answer("msg_1", U), answer("msg_2", U)), {
      sessionId: SESSION,
      main: true,
    });
    expect(tally.models).toEqual({
      "claude-sonnet-5-5": { input: 20, cacheWrite: 400, cacheRead: 6_000, output: 80 },
    });
  });

  it("counts an answer written over three lines once (An answer written in several pieces is counted once)", () => {
    const tally = tallyLines(lines(answer("msg_1", U), answer("msg_1", U), answer("msg_1", U)), {
      sessionId: SESSION,
      main: true,
    });
    expect(tally.models["claude-sonnet-5-5"]).toEqual({
      input: 10,
      cacheWrite: 200,
      cacheRead: 3_000,
      output: 40,
    });
  });

  it("remembers answers already counted in an earlier read", () => {
    const first = tallyLines(lines(answer("msg_1", U)), { sessionId: SESSION, main: true });
    const second = tallyLines(
      lines(answer("msg_1", U), answer("msg_2", U)),
      { sessionId: SESSION, main: true },
      first,
    );
    expect(second.models["claude-sonnet-5-5"]?.input).toBe(20);
  });

  it("keeps one count per model", () => {
    const haiku = JSON.stringify({
      ...JSON.parse(answer("msg_9", U)),
      message: { id: "msg_9", model: "claude-haiku-5-5", usage: U },
    });
    const tally = tallyLines(lines(answer("msg_1", U), haiku), { sessionId: SESSION, main: true });
    expect(Object.keys(tally.models).sort()).toEqual(["claude-haiku-5-5", "claude-sonnet-5-5"]);
  });

  it("skips a helper's lines in the main log, and lines from another session (a forked log's history)", () => {
    const tally = tallyLines(
      lines(
        answer("msg_1", U),
        answer("msg_2", U, { isSidechain: true }),
        answer("msg_3", U, { sessionId: "other" }),
      ),
      { sessionId: SESSION, main: true },
    );
    expect(tally.models["claude-sonnet-5-5"]?.input).toBe(10);
  });

  it("counts every answer in a helper's own log", () => {
    const tally = tallyLines(
      lines(answer("msg_1", U, { isSidechain: true }), answer("msg_2", U, { isSidechain: true })),
      {
        sessionId: SESSION,
        main: false,
      },
    );
    expect(tally.models["claude-sonnet-5-5"]?.input).toBe(20);
  });

  it("skips synthetic answers, odd models, bad lines and missing numbers", () => {
    const synthetic = JSON.stringify({
      type: "assistant",
      sessionId: SESSION,
      message: { id: "s", model: "<synthetic>", usage: U },
    });
    const noUsage = JSON.stringify({
      type: "assistant",
      sessionId: SESSION,
      message: { id: "n", model: "claude-sonnet-5-5" },
    });
    const nullUsage = JSON.stringify({
      type: "assistant",
      sessionId: SESSION,
      message: { id: "z", model: "claude-sonnet-5-5", usage: null },
    });
    const badNumber = answer("b", { input_tokens: -5, output_tokens: 1 });
    const tally = tallyLines(
      lines(synthetic, noUsage, nullUsage, "{not json", badNumber, "", answer("msg_1", U)),
      {
        sessionId: SESSION,
        main: true,
      },
    );
    expect(tally.models).toEqual({
      "claude-sonnet-5-5": { input: 10, cacheWrite: 200, cacheRead: 3_000, output: 40 },
    });
  });

  it("treats missing cache counts as 0", () => {
    const tally = tallyLines(lines(answer("msg_1", { input_tokens: 5, output_tokens: 6 })), {
      sessionId: SESSION,
      main: true,
    });
    expect(tally.models["claude-sonnet-5-5"]).toEqual({ input: 5, cacheWrite: 0, cacheRead: 0, output: 6 });
  });

  it("keeps only numbers and answer ids, never text from the log (Only numbers leave the log)", () => {
    const tally = tallyLines(lines(prompt, answer("msg_1", U)), { sessionId: SESSION, main: true });
    expect(JSON.stringify(tally)).not.toMatch(/hunter2|secret code|password/);
  });

  it("remembers at most the last 200 answer ids", () => {
    const many = Array.from({ length: 250 }, (_, i) => answer(`msg_${String(i)}`, U));
    const tally = tallyLines(lines(...many), { sessionId: SESSION, main: true }, EMPTY_TALLY);
    expect(tally.seen).toHaveLength(200);
    expect(tally.seen.at(-1)).toBe("msg_249");
  });

  it("remembers the model of the last answer, not of the most-used model (The model follows the latest answer)", () => {
    const answerBy = (id: string, model: string) =>
      JSON.stringify({ ...JSON.parse(answer(id, U)), message: { id, model, usage: U } });
    const scope = { sessionId: SESSION, main: true };
    const first = tallyLines(
      lines(answerBy("msg_1", "claude-opus-5-5"), answerBy("msg_2", "claude-opus-5-5")),
      scope,
    );
    const second = tallyLines(lines(answerBy("msg_3", "claude-sonnet-5-5")), scope, first);
    expect(first.latest).toBe("claude-opus-5-5");
    expect(second.latest).toBe("claude-sonnet-5-5");
  });

  it("does not move the latest model when an answer repeats", () => {
    const answerBy = (id: string, model: string) =>
      JSON.stringify({ ...JSON.parse(answer(id, U)), message: { id, model, usage: U } });
    const scope = { sessionId: SESSION, main: true };
    const first = tallyLines(lines(answerBy("msg_1", "claude-sonnet-5-5")), scope);
    const again = tallyLines(lines(answerBy("msg_1", "claude-opus-5-5")), scope, first);
    expect(again.latest).toBe("claude-sonnet-5-5");
  });

  it("has no latest model before any answer", () => {
    expect(tallyLines(lines(prompt), { sessionId: SESSION, main: true }).latest).toBeUndefined();
  });
});
