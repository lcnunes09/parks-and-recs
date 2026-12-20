import { describe, expect, it } from "vitest";
import { isSettled, latestPublished, type PublishedVersion } from "./settled.ts";

const record = (...rows: [string, string][]): PublishedVersion[] =>
  rows.map(([repo, version]) => ({ repo, version }));

describe("a version is settled once it is out", () => {
  const mine = "o/mine";
  const other = "o/other";

  it("is settled when the record shows it was published in that project", () => {
    expect(isSettled(record([mine, "v0.18.0"]), mine, "v0.18.0")).toBe(true);
  });

  it("is settled when it is not newer than the latest, and not when it is newer", () => {
    const published = record([mine, "v0.17.0"], [mine, "v0.18.0"]);
    for (const old of ["v0.17.2", "v0.18.0", "v0.2.0"]) expect(isSettled(published, mine, old)).toBe(true);
    for (const next of ["v0.18.1", "v0.19.0", "v1.0.0"]) expect(isSettled(published, mine, next)).toBe(false);
  });

  it("compares numbers, not text (v0.9.0 is older than v0.10.0)", () => {
    const published = record([mine, "v0.10.0"]);
    expect(isSettled(published, mine, "v0.9.0")).toBe(true);
    expect(isSettled(published, mine, "v0.11.0")).toBe(false);
  });

  it("keeps projects separate", () => {
    const published = record([mine, "v0.18.0"], [other, "v0.3.1"]);
    expect(isSettled(published, other, "v0.4.0")).toBe(false);
    expect(isSettled(published, other, "v0.3.0")).toBe(true);
  });

  it("settles a version that cannot be compared only through the record", () => {
    const published = record([mine, "v0.18.0"], [mine, "release-2"]);
    expect(isSettled(published, mine, "release-2")).toBe(true);
    expect(isSettled(published, mine, "release-3")).toBe(false);
    expect(isSettled(published, mine, "v0.18")).toBe(false);
  });

  it("settles nothing in a project that never published", () => {
    expect(isSettled([], mine, "v0.1.0")).toBe(false);
    expect(isSettled(record([other, "v9.9.9"]), mine, "v0.1.0")).toBe(false);
  });

  it("finds the latest published version of a project, ignoring odd tags", () => {
    const published = record([mine, "v0.9.0"], [mine, "v0.10.0"], [mine, "odd"], [other, "v5.0.0"]);
    expect(latestPublished(published, mine)).toBe("v0.10.0");
    expect(latestPublished(published, "o/none")).toBeUndefined();
  });
});
