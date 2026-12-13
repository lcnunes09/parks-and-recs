import { describe, expect, it } from "vitest";
import { releaseTitle } from "./release-title.ts";

describe("the name of a release follows the project's earlier releases (spec: Rosa publishes a release)", () => {
  it("keeps the last release's wording and swaps in the new version", () => {
    expect(releaseTitle("Parks & Recs v0.16.0", "v0.16.1", "lcnunes09/parks-and-recs")).toBe(
      "Parks & Recs v0.16.1",
    );
  });

  it("keeps a dash or other wording around the version", () => {
    expect(releaseTitle("Compass - v1.2.3 (stable)", "v1.3.0", "o/compass")).toBe(
      "Compass - v1.3.0 (stable)",
    );
  });

  it("without an earlier release, uses the project's name in words and the version", () => {
    expect(releaseTitle(undefined, "v0.1.0", "lcnunes09/parks-and-recs")).toBe("Parks and Recs v0.1.0");
  });

  it("when the earlier name has no version in it, falls back to the project's name", () => {
    expect(releaseTitle("Big launch", "v2.0.0", "o/my-app")).toBe("My App v2.0.0");
  });
});
