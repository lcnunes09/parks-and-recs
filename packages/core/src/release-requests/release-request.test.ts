import { describe, expect, it } from "vitest";
import { MAX_RELEASE_REQUEST_BYTES, parseReleaseRequest } from "./release-request.ts";

const valid = {
  repo: "lcnunes09/parks-and-recs",
  version: "v1.2.3",
  sessionId: "abc-123",
  role: "release keeper",
  line: "Main is green and two fixes are in.",
};

describe("parseReleaseRequest", () => {
  it("accepts the full shape", () => {
    const parsed = parseReleaseRequest(valid);
    expect(parsed).toEqual({ ok: true, request: valid });
  });

  it("accepts a request without a version or a line", () => {
    const { version: _v, line: _l, ...small } = valid;
    expect(parseReleaseRequest(small)).toEqual({ ok: true, request: small });
  });

  it("refuses fields it does not know (a thread cannot decide what blocks a release)", () => {
    const parsed = parseReleaseRequest({ ...valid, mustGoFirst: [1] });
    expect(parsed.ok).toBe(false);
  });

  it.each([
    ["repo", { repo: "not a repo" }],
    ["repo", { repo: "../etc/passwd" }],
    ["version", { version: "1.2.3" }],
    ["version", { version: "v1.2.3-rc1" }],
    ["version", { version: "v12345.0.0" }],
    ["sessionId", { sessionId: "has space" }],
    ["role", { role: "emperor" }],
    ["line", { line: "two\nlines" }],
    ["line", { line: "<b>bold</b>" }],
    ["line", { line: "x".repeat(141) }],
    ["line", { line: `token ghp_${"a".repeat(36)}` }],
  ])("refuses a bad %s", (field, change) => {
    const parsed = parseReleaseRequest({ ...valid, ...change });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.map((e) => e.field)).toContain(field);
  });

  it("refuses what is not an object, and an oversized body", () => {
    expect(parseReleaseRequest("x").ok).toBe(false);
    expect(parseReleaseRequest(null).ok).toBe(false);
    expect(parseReleaseRequest([valid]).ok).toBe(false);
    expect(parseReleaseRequest({ ...valid, padding: "x".repeat(MAX_RELEASE_REQUEST_BYTES) }).ok).toBe(false);
  });

  it("never repeats what was sent in an error", () => {
    const parsed = parseReleaseRequest({ ...valid, line: "secret\nvalue" });
    expect(JSON.stringify(parsed)).not.toContain("secret");
  });
});
