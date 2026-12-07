import { describe, expect, it } from "vitest";
import { answerPlace, threadUrl } from "./answer-place.ts";

const THREAD = "cse_01ABCDEFGHJKMNPQRSTVWXYZ12";

describe("threadUrl", () => {
  it("builds the claude.ai address of a cloud thread from its id alone", () => {
    expect(threadUrl(THREAD)).toBe("https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12");
  });

  it.each([
    "https://evil.example/x",
    "cse_short",
    "cse_../../x1234567890",
    "",
    "session_01ABCDEFGHJKMNPQRSTVWXYZ12",
  ])("never builds an address from %s", (id) => {
    expect(threadUrl(id)).toBeUndefined();
  });
});

describe("answerPlace (spec: tidy-office-panels, Where the answer is)", () => {
  it("offers Open the thread for a cloud thread that told the office its thread", () => {
    expect(answerPlace({ runsIn: "cloud", threadId: THREAD })).toEqual({
      words: "Open the thread",
      href: "https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12",
    });
  });

  it("says so in words, with no link, for a cloud thread that did not say which", () => {
    expect(answerPlace({ runsIn: "cloud" })).toEqual({ words: "The answer is in a Claude cloud thread" });
  });

  it("does not link a thread id of the wrong shape", () => {
    expect(answerPlace({ runsIn: "cloud", threadId: "../../etc" })).toEqual({
      words: "The answer is in a Claude cloud thread",
    });
  });

  it("names the computer when the session runs on another one", () => {
    expect(answerPlace({ runsIn: "terminal", device: "Home-PC" })).toEqual({
      words: "The answer is in that session on Home-PC",
    });
  });

  it("says it is in that session when nothing more is known", () => {
    expect(answerPlace({})).toEqual({ words: "The answer is in that session" });
    expect(answerPlace({ runsIn: "terminal" })).toEqual({ words: "The answer is in that session" });
  });

  it("never links a session that is not in the cloud, even with a thread id", () => {
    expect(answerPlace({ runsIn: "terminal", threadId: THREAD })).toEqual({
      words: "The answer is in that session",
    });
  });
});
