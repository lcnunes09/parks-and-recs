import { describe, expect, it } from "vitest";
import { askForRow, denyQuestion, isQuestion, type AskTarget, type Question } from "./questions.ts";

describe("questions", () => {
  it("knows a question's shape", () => {
    expect(
      isQuestion({ id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" }),
    ).toBe(true);
    expect(isQuestion({ id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash" })).toBe(false);
    // An ask that does not say which thread asked is dropped: no thread could safely claim it.
    expect(isQuestion({ id: "q1", agentId: "builder", tool: "Bash", preview: "npm test" })).toBe(false);
    expect(isQuestion(null)).toBe(false);
  });

  it("asks once before a Deny, in plain words", () => {
    expect(denyQuestion("Leo", "Bash")).toBe("Deny Leo running this command?");
    expect(denyQuestion("Leo", "Edit")).toBe("Deny Leo changing this file?");
    expect(denyQuestion("Leo", "WebFetch")).toBe("Deny Leo using this tool?");
  });
});

describe("askForRow: an ask belongs to the thread that made it", () => {
  const q = (id: string, sessionId: string, agentId = "builder"): Question => ({
    id,
    agentId,
    sessionId,
    tool: "Bash",
    preview: id === "q1" ? "rm -rf build/" : "npm test",
  });
  const one: AskTarget = { holderId: "builder", sessionId: "s1" };
  const two: AskTarget = { holderId: "builder", sessionId: "s2" };

  it("gives each of two threads on one teammate only its own ask", () => {
    const asks = [q("q1", "s1")];
    expect(askForRow(one, [one, two], asks)?.preview).toBe("rm -rf build/");
    expect(askForRow(two, [one, two], asks)).toBeUndefined();
  });

  it("gives both threads their own asks when both asked", () => {
    const asks = [q("q1", "s1"), q("q2", "s2")];
    expect(askForRow(one, [one, two], asks)?.id).toBe("q1");
    expect(askForRow(two, [one, two], asks)?.id).toBe("q2");
  });

  it("never hands a row another teammate's ask", () => {
    expect(askForRow(one, [one], [q("q1", "s1", "reviewer")])).toBeUndefined();
  });

  it("gives a row that does not know its thread the teammate's only ask, when nothing else shares the teammate", () => {
    const step: AskTarget = { holderId: "builder", sessionId: undefined };
    expect(askForRow(step, [step], [q("q1", "s1")])?.id).toBe("q1");
  });

  it("gives a row that does not know its thread nothing when another row shares the teammate, or two asks wait", () => {
    const step: AskTarget = { holderId: "builder", sessionId: undefined };
    expect(askForRow(step, [step, one], [q("q1", "s1")])).toBeUndefined();
    expect(askForRow(step, [step], [q("q1", "s1"), q("q2", "s2")])).toBeUndefined();
  });

  it("gives a row with no holder nothing", () => {
    expect(askForRow({ holderId: undefined, sessionId: "s1" }, [], [q("q1", "s1")])).toBeUndefined();
  });
});
