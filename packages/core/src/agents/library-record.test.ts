import { describe, expect, it } from "vitest";
import { parseLibraryRecord, plainRulesText } from "./library-record.ts";

const good = {
  slug: "ios-builder",
  name: "iOS builder",
  short: "Builds iPhone apps.",
  description: "Builds and tests iPhone apps.",
  rules: "## Role\nYou build.",
  version: 3,
  changedAt: 1_700_000_000_000,
  shared: true,
  projects: ["Pocket game"],
};

describe("parseLibraryRecord (what the relay keeps for the shared address)", () => {
  it("keeps a good record and drops fields it does not know", () => {
    const result = parseLibraryRecord({ ...good, extra: "x" });
    expect(result.ok && result.record).toEqual({ ...good, model: undefined, tools: [] });
    expect(result.ok && "extra" in result.record).toBe(false);
  });

  it("refuses the same things the office refuses, with fixed words that never echo the text", () => {
    const secret = parseLibraryRecord({ ...good, rules: "sk-abcdefghijklmnop" });
    const long = parseLibraryRecord({ ...good, short: "s".repeat(91) });
    const bad = parseLibraryRecord({ ...good, slug: "Bad Slug" });
    const version = parseLibraryRecord({ ...good, version: 0 });
    for (const result of [secret, long, bad, version]) expect(result.ok).toBe(false);
    expect(JSON.stringify(secret)).not.toContain("sk-abc");
  });

  it("refuses anything that is not an object", () => {
    expect(parseLibraryRecord("x").ok).toBe(false);
    expect(parseLibraryRecord(null).ok).toBe(false);
    expect(parseLibraryRecord([]).ok).toBe(false);
  });
});

describe("plainRulesText", () => {
  it("puts the version first, then a blank line, then the rules", () => {
    expect(plainRulesText({ version: 3, rules: "## Role\nYou build." })).toBe(
      "version: 3\n\n## Role\nYou build.\n",
    );
  });
});
