import { describe, expect, it } from "vitest";
import { denyQuestion, isQuestion } from "./questions.ts";

describe("questions", () => {
  it("knows a question's shape", () => {
    expect(isQuestion({ id: "q1", agentId: "builder", tool: "Bash", preview: "npm test" })).toBe(true);
    expect(isQuestion({ id: "q1", agentId: "builder", tool: "Bash" })).toBe(false);
    expect(isQuestion(null)).toBe(false);
  });

  it("asks once before a Deny, in plain words", () => {
    expect(denyQuestion("Leo", "Bash")).toBe("Deny Leo running this command?");
    expect(denyQuestion("Leo", "Edit")).toBe("Deny Leo changing this file?");
    expect(denyQuestion("Leo", "WebFetch")).toBe("Deny Leo using this tool?");
  });
});
