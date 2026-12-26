import { describe, expect, it } from "vitest";
import { STANDING_RULES } from "./rules.ts";
import {
  MAX_RULES_BYTES,
  MAX_RULE_CHARS,
  MAX_RULE_LINES,
  buildRulesDocument,
  readRulesDocument,
} from "./rules-document.ts";

const base = {
  n: 3,
  guide: 9,
  signedAt: "2026-12-26T01:00:00.000Z",
  rules: ["Never merge.", "Write in neutral product language."],
  library: "https://relay.example/l/0123456789abcdef0123456789abcdef",
};

describe("building the rules document", () => {
  it("makes one plain text out of the owner's list, the guide number and the library address", () => {
    const built = buildRulesDocument(base);
    expect(built.ok).toBe(true);
    if (built.ok) expect(readRulesDocument(built.text)).toEqual({ v: 1, ...base });
  });

  it("allows no library yet", () => {
    const built = buildRulesDocument({ ...base, library: null });
    expect(built.ok && readRulesDocument(built.text)?.library).toBeNull();
  });

  it.each([
    ["too many lines", { rules: Array.from({ length: MAX_RULE_LINES + 1 }, () => "x") }],
    ["a line that is too long", { rules: ["x".repeat(MAX_RULE_CHARS + 1)] }],
    ["too many bytes", { rules: Array.from({ length: 20 }, () => "é".repeat(MAX_RULE_CHARS)) }],
    ["no rules", { rules: [] }],
    ["a control character", { rules: ["fine\u0007bell"] }],
    ["a line break inside a rule", { rules: ["one\ntwo"] }],
    ["a secret-looking value", { rules: ["token ghp_" + "a".repeat(36)] }],
    ["a library address that is not https", { library: "http://relay.example/l/x" }],
    ["a library address that is too long", { library: "https://x.example/" + "a".repeat(200) }],
    ["a library address with a space", { library: "https://x.example/a b" }],
    ["a number that is not whole", { n: 1.5 }],
    ["a negative number", { n: -1 }],
    ["a guide number that is not whole", { guide: 0.5 }],
  ])("refuses %s with a fixed reason", (_name, change) => {
    const built = buildRulesDocument({ ...base, ...change });
    expect(built.ok).toBe(false);
    if (!built.ok) expect(built.reason).toMatch(/^[A-Za-z ,.']+$/);
  });

  it("never repeats the refused text in its reason", () => {
    const built = buildRulesDocument({ ...base, rules: ["token ghp_" + "a".repeat(36)] });
    expect(!built.ok && built.reason).not.toContain("ghp_");
  });

  it("stays under the byte limit it states", () => {
    const built = buildRulesDocument(base);
    expect(built.ok && new TextEncoder().encode(built.text).length).toBeLessThan(MAX_RULES_BYTES);
  });
});

describe("the real list of standing rules", () => {
  it("fits the bounds, so the office can always publish it (a rule may grow, but never past a bound unnoticed)", () => {
    const built = buildRulesDocument({ ...base, rules: STANDING_RULES });
    expect(built, "The standing rules no longer fit the signed document's bounds.").toMatchObject({
      ok: true,
    });
  });
});

describe("reading a rules document", () => {
  it.each([
    ["not JSON", "nope"],
    ["not an object", "[1]"],
    ["another version", JSON.stringify({ v: 2, ...base })],
    ["an extra field", JSON.stringify({ v: 1, ...base, extra: "x" })],
    ["rules that are not text", JSON.stringify({ v: 1, ...base, rules: [1] })],
    [
      "a missing library field",
      JSON.stringify({ v: 1, n: 1, guide: 9, signedAt: base.signedAt, rules: ["a"] }),
    ],
    ["a bad signing time", JSON.stringify({ v: 1, ...base, signedAt: "yesterday" })],
  ])("returns nothing for %s", (_name, text) => {
    expect(readRulesDocument(text)).toBeUndefined();
  });

  it("applies the same bounds when reading as when building", () => {
    const text = JSON.stringify({ v: 1, ...base, rules: ["x".repeat(MAX_RULE_CHARS + 1)] });
    expect(readRulesDocument(text)).toBeUndefined();
  });
});
