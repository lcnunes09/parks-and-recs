import { describe, expect, it } from "vitest";
import { askedWords, parseCodeResult, parseOfficeCodeView } from "./office-code.ts";

describe("the office's view of the code (join-with-office-code)", () => {
  it("accepts a well-formed view and keeps only the fields it knows", () => {
    const view = parseOfficeCodeView({
      state: "ready",
      approval: true,
      waiting: [{ id: "a".repeat(32), name: "Work-PC", at: 5, extra: "x" }],
      joined: [{ name: "Home-PC", at: 4 }],
      code: "office1-secret",
    });
    expect(view).toEqual({
      state: "ready",
      approval: true,
      waiting: [{ id: "a".repeat(32), name: "Work-PC", at: 5 }],
      joined: [{ name: "Home-PC", at: 4 }],
    });
    expect(JSON.stringify(view)).not.toContain("office1-");
  });

  it("drops what is not a view, and requests whose name is not a plain device name", () => {
    expect(parseOfficeCodeView({ state: "other", approval: true, waiting: [], joined: [] })).toBeUndefined();
    expect(parseOfficeCodeView("x")).toBeUndefined();
    const view = parseOfficeCodeView({
      state: "ready",
      approval: false,
      waiting: [{ id: "a", name: "<script>", at: 1 }],
      joined: [],
    });
    expect(view?.waiting).toEqual([]);
  });

  it("reads a result of making a code, and cuts a long reason", () => {
    expect(parseCodeResult({ what: "new", ok: false, why: "x".repeat(500) })?.why).toHaveLength(200);
    expect(parseCodeResult({ what: "other", ok: true })).toBeUndefined();
  });

  it("says how long ago a computer asked", () => {
    expect(askedWords(0, 10_000)).toBe("Asked just now");
    expect(askedWords(0, 60_000)).toBe("Asked 1 minute ago");
    expect(askedWords(0, 5 * 60_000)).toBe("Asked 5 minutes ago");
    expect(askedWords(0, 2 * 3_600_000)).toBe("Asked 2 hours ago");
  });
});
