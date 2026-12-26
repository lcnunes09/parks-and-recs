import { describe, expect, it } from "vitest";
import { explainNetworkError } from "./network-reason.ts";

/** What Node's fetch throws: a generic TypeError with the real reason in `cause`. */
const fetchFailed = (code: string): Error =>
  Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error("x"), { code }) });

describe("explainNetworkError (spec: A stop says the real reason)", () => {
  it.each([
    ["UND_ERR_CONNECT_TIMEOUT", "GitHub did not answer in time"],
    ["ETIMEDOUT", "GitHub did not answer in time"],
    ["ENOTFOUND", "this computer could not find github.com"],
    ["EAI_AGAIN", "this computer could not find github.com"],
    ["ECONNRESET", "the connection was reset"],
    ["ENETUNREACH", "this computer has no route to GitHub"],
    ["UND_ERR_SOCKET", "the connection closed before GitHub finished answering"],
    ["EPIPE", "the connection closed before GitHub finished answering"],
    ["UND_ERR_BODY_TIMEOUT", "GitHub did not answer in time"],
    ["ECONNREFUSED", "this computer could not open a connection to GitHub"],
  ])("%s reads in plain words", (code, words) => {
    expect(explainNetworkError(fetchFailed(code))).toBe(words);
  });

  it("an aborted call (time limit) reads as no answer in time", () => {
    expect(explainNetworkError(new DOMException("timed out", "TimeoutError"))).toBe(
      "GitHub did not answer in time",
    );
  });

  it("reads through a nested cause (an AggregateError from trying both address kinds)", () => {
    const inner = Object.assign(new Error("x"), { code: "ENETUNREACH" });
    const error = Object.assign(new TypeError("fetch failed"), {
      cause: Object.assign(new AggregateError([inner]), { code: "ETIMEDOUT" }),
    });
    expect(explainNetworkError(error)).toBe("GitHub did not answer in time");
  });

  it("never shows a bare technical message", () => {
    expect(explainNetworkError(new TypeError("fetch failed"))).toBe("GitHub could not be reached");
    expect(explainNetworkError("boom")).toBe("GitHub could not be reached");
  });

  it("keeps a plain HTTP wording the office wrote itself", () => {
    expect(explainNetworkError(new Error("GitHub answered 502"))).toBe("GitHub answered 502");
  });
});
