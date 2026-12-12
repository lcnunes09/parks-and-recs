import { describe, expect, it } from "vitest";
import { QuestionDesk, type QuestionView } from "./question-desk.ts";

function desk(ttlMs = 600_000) {
  let clock = 0;
  let next = 0;
  const changes: (readonly QuestionView[])[] = [];
  const questions = new QuestionDesk({
    newId: () => `q${String(++next)}`,
    now: () => clock,
    ttlMs,
  });
  questions.subscribe((open) => changes.push(open));
  return {
    questions,
    changes,
    later: (ms: number) => {
      clock += ms;
    },
  };
}

const ask = { agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" };

describe("QuestionDesk", () => {
  it("opens a question and tells the windows which session asked, so each thread gets only its own", () => {
    const { questions, changes } = desk();
    const view = questions.open(ask);

    expect(view).toEqual({
      id: "q1",
      agentId: "builder",
      sessionId: "s1",
      tool: "Bash",
      preview: "npm test",
    });
    expect(changes).toEqual([[view]]);
    expect(questions.questions()).toEqual([view]);
  });

  it("hands your answer to the waiting hook once, then closes the question (Approve a command)", async () => {
    const { questions, changes } = desk();
    const { id } = questions.open(ask);
    const waiting = questions.wait(id, 5_000);

    expect(questions.answer(id, "allow")).toBe(true);

    expect(await waiting).toBe("allow");
    expect(questions.questions()).toEqual([]);
    expect(changes.at(-1)).toEqual([]);
    expect(await questions.wait(id, 10)).toBe("closed");
  });

  it("keeps an answer that came before the hook asked again", async () => {
    const { questions } = desk();
    const { id } = questions.open(ask);
    questions.answer(id, "deny");

    expect(await questions.wait(id, 10)).toBe("deny");
  });

  it("says still open when nobody answered in time, so the hook asks again", async () => {
    const { questions } = desk();
    const { id } = questions.open(ask);

    expect(await questions.wait(id, 5)).toBe("open");
  });

  it("ignores a stale or forged answer (A stale or forged answer)", () => {
    const { questions } = desk();
    const { id } = questions.open(ask);

    expect(questions.answer("q-made-up", "allow")).toBe(false);
    expect(questions.answer(id, "allow")).toBe(true);
    expect(questions.answer(id, "deny")).toBe(false);
  });

  it("closes a question after ten minutes (No answer in time)", async () => {
    const { questions, later } = desk(600_000);
    const { id } = questions.open(ask);
    later(600_000);

    expect(questions.answer(id, "allow")).toBe(false);
    expect(await questions.wait(id, 10)).toBe("closed");
    expect(questions.questions()).toEqual([]);
  });

  it("closes the buttons when the session moved on in Claude Code (Answered in Claude Code first)", async () => {
    const { questions } = desk();
    const { id } = questions.open(ask);
    const waiting = questions.wait(id, 5_000);

    questions.noteSeen({ type: "tool_started", agentId: "builder", sessionId: "s1" });
    questions.noteSeen({ type: "tool_finished", agentId: "builder", sessionId: "other" });
    expect(questions.questions()).toHaveLength(1);

    questions.noteSeen({ type: "tool_finished", agentId: "builder", sessionId: "s1" });
    expect(await waiting).toBe("closed");
    expect(questions.answer(id, "allow")).toBe(false);
  });

  it("keeps one question per session: a new one replaces the old", async () => {
    const { questions } = desk();
    const first = questions.open(ask);
    const second = questions.open({ ...ask, preview: "npm run build" });

    expect(questions.questions()).toEqual([second]);
    expect(await questions.wait(first.id, 10)).toBe("closed");
  });

  it("stops telling a listener after it unsubscribes", () => {
    const { questions } = desk();
    const heard: unknown[] = [];
    const stop = questions.subscribe((open) => heard.push(open));
    stop();
    questions.open(ask);

    expect(heard).toEqual([]);
  });
});
