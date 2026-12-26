import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GUIDE_CHANGES, GUIDE_URL, GUIDE_VERSION, guideVersionLine } from "./version.ts";
import { guideBlock } from "./block.ts";
import { STANDING_RULES } from "./rules.ts";

/*
 * The guide's version is one whole number. These tests keep three things honest at once: the number, the change list
 * that explains it, and the rules text it stands for. Changing the rules without raising the version fails here.
 */

/** The fingerprint of the rules text for each released version. Add a line here when you raise GUIDE_VERSION. */
const RULES_FINGERPRINTS = new Map<number, string>([
  [1, "dcc8607c11084e84"],
  [2, "af6dd17463c53bdc"],
  [3, "99a038a756ddbce1"],
  [4, "288cc640e0fa402d"],
  [5, "51b5185550ff001a"],
  [6, "0f3cc247a3a25bd8"],
  [7, "fe09182bdaf81c79"],
  [8, "bd567698af4de860"],
  [9, "a2b397c657fed397"],
  [10, "a2b397c657fed397"],
]);

const fingerprint = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 16);

describe("the guide version", () => {
  it("is a positive whole number", () => {
    expect(Number.isInteger(GUIDE_VERSION)).toBe(true);
    expect(GUIDE_VERSION).toBeGreaterThanOrEqual(1);
  });

  it("has a change list that rises by one and ends at the current version", () => {
    const versions = GUIDE_CHANGES.map((change) => change.version);
    expect(versions[0]).toBe(1);
    expect(versions).toEqual(versions.map((_, index) => index + 1));
    expect(versions.at(-1)).toBe(GUIDE_VERSION);
  });

  it("says in plain words what changed and what a project does, for every version", () => {
    for (const change of GUIDE_CHANGES) {
      expect(change.summary.trim().length).toBeGreaterThan(10);
      expect(change.projectDoes.trim().length).toBeGreaterThan(5);
    }
  });

  it("changes whenever the rules text changes", () => {
    const expected = RULES_FINGERPRINTS.get(GUIDE_VERSION);
    expect(
      fingerprint(STANDING_RULES.join("\n")),
      "The shared rules changed: raise GUIDE_VERSION, add a GUIDE_CHANGES entry and a fingerprint line here.",
    ).toBe(expected);
  });

  it("writes a version line that names the version and the guide's address", () => {
    expect(guideVersionLine()).toBe(`Parks & Recs guide, version ${GUIDE_VERSION}  (${GUIDE_URL})`);
  });
});

describe("the copy-this block", () => {
  it("is the version line, the rules one per line, then the kept differences", () => {
    const lines = guideBlock().split("\n");
    expect(lines[0]).toBe(guideVersionLine());
    expect(lines.slice(1, -2)).toEqual([...STANDING_RULES]);
    expect(lines.at(-2)).toBe("Differences kept on purpose by this project: none");
    expect(lines.at(-1)).toBe("Default model: none");
  });

  it("carries the differences a project kept, on one line", () => {
    expect(guideBlock("the default process is build, review, ship").split("\n").at(-2)).toBe(
      "Differences kept on purpose by this project: the default process is build, review, ship",
    );
  });

  it("holds the three new shared rules: release, command help and the guide version", () => {
    const text = STANDING_RULES.join("\n");
    expect(text).toMatch(/release is needed/i);
    expect(text).toMatch(/Release keeper/);
    expect(text).toMatch(/only the owner/i);
    expect(text).toMatch(/command line tool/i);
    expect(text).toMatch(/same change/i);
    expect(text).toMatch(/never apply it silently/i);
  });
});
