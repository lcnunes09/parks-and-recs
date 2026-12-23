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
  it("keeps a good record exactly", () => {
    const result = parseLibraryRecord(good);
    expect(result.ok && result.record).toEqual({ ...good, model: undefined, tools: [] });
  });

  it("refuses the same things the office refuses, with fixed words that never echo the text", () => {
    const secret = parseLibraryRecord({ ...good, rules: "sk-abcdefghijklmnop" });
    const long = parseLibraryRecord({ ...good, short: "s".repeat(91) });
    const bad = parseLibraryRecord({ ...good, slug: "Bad Slug" });
    const version = parseLibraryRecord({ ...good, version: 0 });
    for (const result of [secret, long, bad, version]) expect(result.ok).toBe(false);
    expect(JSON.stringify(secret)).not.toContain("sk-abc");
  });

  it.each([
    ["more than 20 projects", { projects: Array.from({ length: 21 }, (_, i) => `p${String(i)}`) }],
    ["a project name over 60 characters", { projects: ["p".repeat(61)] }],
    ["a model that needs the owner's OK", { model: "claude-opus-5-6" }],
    ["an unknown tool", { tools: ["Read", "Hack"] }],
    ["a name over 40 characters", { name: "n".repeat(41) }],
    ["a negative change time", { changedAt: -1 }],
    ["a version above the limit", { version: 1_000_001 }],
    ["the address word index", { slug: "index" }],
    ["the address word address", { slug: "address" }],
    ["a bar in the name", { name: "iOS | builder" }],
    ["a bar in the short line", { short: "Builds | fast." }],
  ])("refuses %s", (_label, over) => {
    expect(parseLibraryRecord({ ...good, ...over }).ok).toBe(false);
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
